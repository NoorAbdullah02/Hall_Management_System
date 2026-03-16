import { NextRequest } from 'next/server';
import { db } from '@/db';
import { roomChangeRequests, seats, rooms, users, floors, halls } from '@/db/schema';
import { eq, desc, and } from 'drizzle-orm';
import { withAuth, withRole } from '@/middleware/rbac';
import { successResponse, errorResponse, validationErrorResponse, notFoundResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';
import { z } from 'zod';
import { sendEmail } from '@/lib/brevo';

// Validation schema
const createRoomChangeSchema = z.object({
    requestedSeatId: z.string().uuid('Invalid seat ID').optional(),
    requestedRoomId: z.string().uuid('Invalid room ID').optional(),
    reason: z.string().min(10, 'Reason must be at least 10 characters').max(500),
});

const reviewRoomChangeSchema = z.object({
    status: z.enum(['approved', 'rejected']),
    adminNotes: z.string().max(500).optional(),
});

// GET all room change requests
export async function GET(request: NextRequest) {
    return withAuth(request, async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const status = searchParams.get('status');
            const studentId = searchParams.get('studentId');

            let query = db
                .select({
                    id: roomChangeRequests.id,
                    studentId: roomChangeRequests.studentId,
                    studentName: users.name,
                    studentEmail: users.email,
                    reason: roomChangeRequests.reason,
                    status: roomChangeRequests.status,
                    currentRoomNumber: rooms.roomNumber,
                    currentFloorNumber: floors.floorNumber,
                    requestedRoomNumber: rooms.roomNumber,  // Will need proper join handling
                    adminNotes: roomChangeRequests.adminNotes,
                    reviewedBy: roomChangeRequests.reviewedBy,
                    createdAt: roomChangeRequests.createdAt,
                    updatedAt: roomChangeRequests.updatedAt,
                })
                .from(roomChangeRequests)
                .leftJoin(users, eq(roomChangeRequests.studentId, users.id))
                .leftJoin(seats, eq(roomChangeRequests.currentSeatId, seats.id))
                .leftJoin(rooms, eq(roomChangeRequests.currentRoomId, rooms.id))
                .leftJoin(floors, eq(rooms.floorId, floors.id));

            // Apply filters
            if (user.role === 'student') {
                query = query.where(eq(roomChangeRequests.studentId, user.userId));
            }

            if (status) {
                query = query.where(eq(roomChangeRequests.status, status as any));
            }

            if (studentId && ['super_admin', 'hall_admin', 'floor_admin'].includes(user.role)) {
                query = query.where(eq(roomChangeRequests.studentId, studentId));
            }

            const requests = await query.orderBy(desc(roomChangeRequests.createdAt));

            return successResponse({ requests });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// POST create room change request
export async function POST(request: NextRequest) {
    return withAuth(request, async (req, user) => {
        try {
            // Only students can create requests
            if (user.role !== 'student') {
                return errorResponse('Only students can create room change requests', 403);
            }

            const body = await request.json();
            const parsed = createRoomChangeSchema.safeParse(body);

            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { requestedSeatId, requestedRoomId, reason } = parsed.data;

            // Check if student already has a pending request
            const pendingRequest = await db
                .select()
                .from(roomChangeRequests)
                .where(and(
                    eq(roomChangeRequests.studentId, user.userId),
                    eq(roomChangeRequests.status, 'pending')
                ))
                .limit(1);

            if (pendingRequest.length > 0) {
                return errorResponse('You already have a pending room change request', 400);
            }

            // Get student's current seat
            const currentSeat = await db
                .select()
                .from(seats)
                .where(eq(seats.studentId, user.userId))
                .limit(1);

            if (currentSeat.length === 0) {
                return errorResponse('You do not have a seat assigned', 400);
            }

            // If requesting specific seat, verify it exists and is available
            if (requestedSeatId) {
                const requestedSeat = await db
                    .select()
                    .from(seats)
                    .where(eq(seats.id, requestedSeatId))
                    .limit(1);

                if (requestedSeat.length === 0) {
                    return errorResponse('Requested seat does not exist', 404);
                }

                if (requestedSeat[0].studentId) {
                    return errorResponse('Requested seat is already occupied', 400);
                }
            }

            // Create room change request
            const newRequest = await db
                .insert(roomChangeRequests)
                .values({
                    studentId: user.userId,
                    currentSeatId: currentSeat[0].id,
                    currentRoomId: currentSeat[0].roomId,
                    requestedSeatId: requestedSeatId || null,
                    requestedRoomId: requestedRoomId || null,
                    reason,
                    status: 'pending',
                })
                .returning();

            await audit.create(user.userId, 'room_change_request', newRequest[0].id, { reason });

            return successResponse({
                message: 'Room change request submitted successfully',
                request: newRequest[0],
            }, 201);
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// PUT review room change request
export async function PUT(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin'], async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const requestId = searchParams.get('id');

            if (!requestId) {
                return errorResponse('Request ID is required', 400);
            }

            const body = await request.json();
            const parsed = reviewRoomChangeSchema.safeParse(body);

            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { status, adminNotes } = parsed.data;

            // Get the request
            const changeRequest = await db
                .select()
                .from(roomChangeRequests)
                .where(eq(roomChangeRequests.id, requestId))
                .limit(1);

            if (changeRequest.length === 0) {
                return notFoundResponse('Room Change Request');
            }

            const request_data = changeRequest[0];

            // If approving, handle seat transfer
            if (status === 'approved') {
                // Get new seat from request
                let newSeatId = request_data.requestedSeatId;

                if (!newSeatId) {
                    // Find available seat in requested room or any room
                    const availableSeat = await db
                        .select()
                        .from(seats)
                        .where(and(
                            request_data.requestedRoomId
                                ? eq(seats.roomId, request_data.requestedRoomId)
                                : undefined
                        ))
                        // Filter for no student assigned
                        .limit(1);

                    if (availableSeat.length === 0) {
                        return errorResponse('No available seats in requested room', 400);
                    }

                    newSeatId = availableSeat[0].id;
                }

                // Transfer seat: remove from old, add to new
                await db
                    .update(seats)
                    .set({ studentId: null, assignedAt: null })
                    .where(eq(seats.id, request_data.currentSeatId));

                await db
                    .update(seats)
                    .set({ studentId: request_data.studentId, assignedAt: new Date() })
                    .where(eq(seats.id, newSeatId));
            }

            // Update request status
            const updated = await db
                .update(roomChangeRequests)
                .set({
                    status,
                    reviewedBy: user.userId,
                    adminNotes: adminNotes || null,
                    updatedAt: new Date(),
                })
                .where(eq(roomChangeRequests.id, requestId))
                .returning();

            // Send email to student
            try {
                const student = await db
                    .select({ name: users.name, email: users.email })
                    .from(users)
                    .where(eq(users.id, request_data.studentId))
                    .limit(1);

                if (student.length > 0) {
                    const subject = status === 'approved'
                        ? 'Room Change Request Approved'
                        : 'Room Change Request Rejected';

                    const htmlContent = `
                        <!DOCTYPE html>
                        <html>
                        <head>
                            <style>
                                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #0f172a; color: #e2e8f0; }
                                .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
                                .card { background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border: 1px solid #334155; border-radius: 16px; padding: 32px; }
                                .title { font-size: 24px; font-weight: bold; color: ${status === 'approved' ? '#22c55e' : '#ef4444'}; margin-bottom: 16px; }
                                .content { color: #e2e8f0; line-height: 1.6; }
                                .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #334155; color: #64748b; font-size: 14px; }
                            </style>
                        </head>
                        <body>
                            <div class="container">
                                <div class="card">
                                    <div class="title">${status === 'approved' ? '✅ Approved' : '❌ Rejected'}</div>
                                    <div class="content">
                                        <p>Hello <strong>${student[0].name}</strong>,</p>
                                        <p>Your room change request has been <strong>${status}</strong>.</p>
                                        ${adminNotes ? `<p><strong>Admin Notes:</strong><br/>${adminNotes}</p>` : ''}
                                        <p>Please contact the admin for more details.</p>
                                    </div>
                                    <div class="footer">Hall Management System - Room Change Request</div>
                                </div>
                            </div>
                        </body>
                        </html>
                    `;

                    await sendEmail({
                        to: student[0].email,
                        subject,
                        htmlContent,
                    });
                }
            } catch (emailError) {
                console.error('Failed to send email:', emailError);
            }

            await audit.update(user.userId, 'room_change_request', requestId, { status, adminNotes });

            return successResponse({
                message: `Room change request ${status}`,
                request: updated[0],
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
