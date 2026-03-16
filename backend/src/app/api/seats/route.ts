import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { seats, users, rooms, floors, halls } from '@/db/schema';
import { eq, and, isNull } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { assignSeatSchema } from '@/lib/validations';
import { successResponse, errorResponse, validationErrorResponse, notFoundResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';
import { sendEmail, roomAssignmentEmail } from '@/lib/brevo';

// POST assign student to seat
export async function POST(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin'], async (req, user) => {
        try {
            const body = await request.json();

            const parsed = assignSeatSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { roomId, seatNumber, studentId } = parsed.data;

            // Verify room exists
            const roomResult = await db.select().from(rooms).where(eq(rooms.id, roomId)).limit(1);
            if (roomResult.length === 0) {
                return notFoundResponse('Room');
            }

            // Verify student exists and is active
            const student = await db
                .select()
                .from(users)
                .where(and(eq(users.id, studentId), eq(users.role, 'student')))
                .limit(1);

            if (student.length === 0) {
                return errorResponse('Student not found or not registered as student', 404);
            }

            // Check if student already has a seat
            const existingSeat = await db
                .select()
                .from(seats)
                .where(eq(seats.studentId, studentId))
                .limit(1);

            if (existingSeat.length > 0) {
                return errorResponse('Student is already assigned to a seat. Remove them first.', 400);
            }

            let targetSeat;

            if (seatNumber) {
                // Find specific seat
                const seat = await db
                    .select()
                    .from(seats)
                    .where(and(eq(seats.roomId, roomId), eq(seats.seatNumber, seatNumber)))
                    .limit(1);

                if (seat.length === 0) {
                    return errorResponse('Seat not found in this room', 404);
                }

                if (seat[0].studentId) {
                    return errorResponse('Seat is already occupied', 400);
                }
                targetSeat = seat[0];
            } else {
                // Find first available seat
                const availableSeats = await db
                    .select()
                    .from(seats)
                    .where(and(eq(seats.roomId, roomId), isNull(seats.studentId)))
                    .orderBy(seats.seatNumber)
                    .limit(1);

                if (availableSeats.length === 0) {
                    return errorResponse('No available seats in this room', 400);
                }
                targetSeat = availableSeats[0];
            }

            // Assign student
            const updated = await db
                .update(seats)
                .set({ studentId, assignedAt: new Date() })
                .where(eq(seats.id, targetSeat.id))
                .returning();

            await audit.create(user.userId, 'seat_assignment', updated[0].id, { roomId, seatNumber: updated[0].seatNumber, studentId });

            // Send room assignment email to student
            try {
                const roomDetails = await db
                    .select({
                        roomNumber: rooms.roomNumber,
                        hallName: halls.name,
                        floorName: floors.floorNumber
                    })
                    .from(rooms)
                    .innerJoin(floors, eq(rooms.floorId, floors.id))
                    .innerJoin(halls, eq(floors.hallId, halls.id))
                    .where(eq(rooms.id, roomId))
                    .limit(1);

                if (roomDetails.length > 0) {
                    const emailContent = roomAssignmentEmail(
                        student[0].name,
                        roomDetails[0].roomNumber,
                        roomDetails[0].hallName,
                        `Floor ${roomDetails[0].floorName}`
                    );
                    await sendEmail({ to: student[0].email, ...emailContent });
                }
            } catch (emailError) {
                console.error('Failed to send room assignment email:', emailError);
                // Don't fail the request if email fails
            }

            return successResponse({
                message: 'Student assigned to seat successfully',
                seat: updated[0],
                student: { id: student[0].id, name: student[0].name },
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// DELETE remove student from seat
export async function DELETE(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin'], async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const seatId = searchParams.get('seatId');

            if (!seatId) {
                return errorResponse('Seat ID is required', 400);
            }

            const seat = await db.select().from(seats).where(eq(seats.id, seatId)).limit(1);
            if (seat.length === 0) {
                return notFoundResponse('Seat');
            }

            if (!seat[0].studentId) {
                return errorResponse('Seat is not occupied', 400);
            }

            const updated = await db
                .update(seats)
                .set({ studentId: null, assignedAt: null })
                .where(eq(seats.id, seatId))
                .returning();

            await audit.delete(user.userId, 'seat_assignment', seatId);

            return successResponse({ message: 'Student removed from seat', seat: updated[0] });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
