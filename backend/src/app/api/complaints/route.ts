import { NextRequest } from 'next/server';
import { db } from '@/db';
import { complaints, rooms, users } from '@/db/schema';
import { eq, desc, and } from 'drizzle-orm';
import { withAuth, withRole } from '@/middleware/rbac';
import { createComplaintSchema, updateComplaintSchema } from '@/lib/validations';
import { successResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { sendEmail, complaintStatusEmail, complaintReceivedEmail } from '@/lib/brevo';
import { audit } from '@/lib/audit';

// GET all complaints
export async function GET(request: NextRequest) {
    return withAuth(request, async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const status = searchParams.get('status');

            const allComplaints = await db
                .select({
                    id: complaints.id,
                    roomId: complaints.roomId,
                    studentId: complaints.studentId,
                    title: complaints.title,
                    description: complaints.description,
                    category: complaints.category,
                    status: complaints.status,
                    priority: complaints.priority,
                    assignedTo: complaints.assignedTo,
                    escalatedTo: complaints.escalatedTo,
                    adminNotes: complaints.adminNotes,
                    createdAt: complaints.createdAt,
                    updatedAt: complaints.updatedAt,
                    roomNumber: rooms.roomNumber,
                    student: {
                        id: users.id,
                        name: users.name,
                        email: users.email
                    }
                })
                .from(complaints)
                .leftJoin(rooms, eq(complaints.roomId, rooms.id))
                .leftJoin(users, eq(complaints.studentId, users.id))
                .where(and(
                    user.role === 'student' ? eq(complaints.studentId, user.userId) : undefined,
                    status ? eq(complaints.status, status as any) : undefined
                ))
                .orderBy(desc(complaints.createdAt));

            const formattedComplaints = allComplaints.map(c => ({
                ...c,
                room: c.roomId ? { id: c.roomId, roomNumber: c.roomNumber } : null,
                student: c.student
            }));

            return successResponse({ complaints: formattedComplaints });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// POST create complaint
export async function POST(request: NextRequest) {
    return withAuth(request, async (req, user) => {
        try {
            const body = await request.json();

            const parsed = createComplaintSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { roomId, title, description, category, priority } = parsed.data;

            const newComplaint = await db
                .insert(complaints)
                .values({
                    roomId,
                    studentId: user.userId,
                    title,
                    description,
                    category,
                    priority,
                })
                .returning();

            await audit.create(user.userId, 'complaints', newComplaint[0].id, { title, category });

            // Send complaint received email to student
            try {
                const ticketNumber = newComplaint[0].id.slice(0, 8).toUpperCase();
                const emailContent = complaintReceivedEmail(user.name || 'User', title, newComplaint[0].id, ticketNumber);
                await sendEmail({ to: user.email, ...emailContent });
            } catch (emailError) {
                console.error('Failed to send complaint email:', emailError);
                // Don't fail the request if email fails
            }

            return successResponse({ complaint: newComplaint[0] }, 201);
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
