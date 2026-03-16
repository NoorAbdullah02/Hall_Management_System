import { NextRequest } from 'next/server';
import { db } from '@/db';
import { notices, users, seats, rooms, floors, halls } from '@/db/schema';
import { eq, and, desc, or, isNull, gt } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { createNoticeSchema } from '@/lib/validations';
import { successResponse, validationErrorResponse, serverErrorResponse, errorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';
import { sendEmail, noticePublishedEmail } from '@/lib/brevo';

// GET all relevant notices
export async function GET(request: NextRequest) {
    return withRole(request, ['student', 'hall_admin', 'super_admin', 'floor_admin'], async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const hallId = searchParams.get('hallId');

            let whereClause;
            const now = new Date();

            if (user.role === 'student') {
                // Students see:
                // 1. Global notices
                // 2. Notices for their assigned hall
                // 3. Notices that haven't expired

                // Find student's hall
                const studentSeat = await db
                    .select({ hallId: floors.hallId })
                    .from(seats)
                    .innerJoin(rooms, eq(seats.roomId, rooms.id))
                    .innerJoin(floors, eq(rooms.floorId, floors.id))
                    .where(eq(seats.studentId, user.userId))
                    .limit(1);

                const userHallId = studentSeat[0]?.hallId;

                whereClause = and(
                    or(
                        eq(notices.isGlobal, true),
                        userHallId ? eq(notices.hallId, userHallId) : undefined
                    ),
                    or(isNull(notices.expiresAt), gt(notices.expiresAt, now))
                );
            } else {
                // Admins see:
                // 1. All notices if super_admin
                // 2. Hall notices if hall_admin
                if (user.role === 'super_admin') {
                    whereClause = undefined; // All notices
                } else if (hallId) {
                    whereClause = eq(notices.hallId, hallId);
                }
            }

            const allNotices = await db
                .select({
                    id: notices.id,
                    title: notices.title,
                    content: notices.content,
                    isGlobal: notices.isGlobal,
                    createdAt: notices.createdAt,
                    expiresAt: notices.expiresAt,
                    hallId: notices.hallId,
                    createdBy: {
                        id: users.id,
                        name: users.name,
                        role: users.role
                    }
                })
                .from(notices)
                .leftJoin(users, eq(notices.createdBy, users.id))
                .where(whereClause)
                .orderBy(desc(notices.createdAt));

            return successResponse({ notices: allNotices });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// POST create notice
export async function POST(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin'], async (req, user) => {
        try {
            const body = await request.json();
            const parsed = createNoticeSchema.safeParse(body);

            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { title, content, isGlobal, hallId, expiresAt } = parsed.data;

            // Only super_admin can create global notices
            if (isGlobal && user.role !== 'super_admin') {
                return errorResponse('Only Super Admin can create global notices', 403);
            }

            // Hall admin must provide hallId
            if (!isGlobal && !hallId && user.role === 'hall_admin') {
                // ideally fetch hallId associated with admin, for now assume passed in body or required
                return errorResponse('Hall ID is required for hall notices', 400);
            }

            const newNotice = await db
                .insert(notices)
                .values({
                    title,
                    content,
                    isGlobal: isGlobal || false,
                    hallId: isGlobal ? null : hallId,
                    createdBy: user.userId,
                    expiresAt: expiresAt ? new Date(expiresAt) : null,
                })
                .returning();

            await audit.create(user.userId, 'notices', newNotice[0].id, { title, isGlobal });

            // Send notice email to relevant users asynchronously (don't block the response)
            setImmediate(async () => {
                try {
                    let recipientEmails: { email: string; name: string }[] = [];

                    if (isGlobal) {
                        // Send to all active users
                        const allUsers = await db
                            .select({ email: users.email, name: users.name })
                            .from(users)
                            .where(eq(users.isActive, true));
                        recipientEmails = allUsers;
                    } else if (hallId) {
                        // Send to all users in the specific hall
                        const hallUsers = await db
                            .select({ email: users.email, name: users.name })
                            .from(users)
                            .innerJoin(seats, eq(users.id, seats.studentId))
                            .innerJoin(rooms, eq(seats.roomId, rooms.id))
                            .innerJoin(floors, eq(rooms.floorId, floors.id))
                            .innerJoin(halls, eq(floors.hallId, halls.id))
                            .where(and(
                                eq(halls.id, hallId),
                                eq(users.isActive, true),
                                eq(users.role, 'student')
                            ));
                        recipientEmails = hallUsers.map(u => ({ email: u.email, name: u.name }));
                    }

                    // Send emails to all recipients
                    for (const recipient of recipientEmails) {
                        const emailContent = noticePublishedEmail(
                            recipient.name,
                            title,
                            content,
                            isGlobal ? undefined : 'Your Hall'
                        );
                        await sendEmail({ to: recipient.email, ...emailContent });
                    }
                } catch (emailError) {
                    console.error('Failed to send notice emails:', emailError);
                    // Don't fail the request if email sending fails
                }
            });

            return successResponse({ notice: newNotice[0] }, 201);
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// DELETE notice
export async function DELETE(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin'], async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const id = searchParams.get('id');

            if (!id) return errorResponse('Notice ID is required', 400);

            const notice = await db.select().from(notices).where(eq(notices.id, id)).limit(1);
            if (notice.length === 0) return errorResponse('Notice not found', 404);

            // Permission check: only creator or super_admin can delete
            if (user.role !== 'super_admin' && notice[0].createdBy !== user.userId) {
                return errorResponse('Forbidden', 403);
            }

            await db.delete(notices).where(eq(notices.id, id));
            await audit.delete(user.userId, 'notices', id);

            return successResponse({ message: 'Notice deleted' });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
