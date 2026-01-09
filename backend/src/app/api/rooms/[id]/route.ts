import { NextRequest } from 'next/server';
import { db } from '@/db';
import { rooms, seats, users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { updateRoomSchema } from '@/lib/validations';
import { successResponse, notFoundResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

interface RouteParams {
    params: Promise<{ id: string }>;
}

// GET single room with seats and students
export async function GET(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin', 'student'], async () => {
        try {
            const roomResult = await db
                .select()
                .from(rooms)
                .where(eq(rooms.id, id))
                .limit(1);

            if (roomResult.length === 0) {
                return notFoundResponse('Room');
            }

            // Get seats with student details using a join
            const seatsWithStudents = await db
                .select({
                    id: seats.id,
                    seatNumber: seats.seatNumber,
                    studentId: seats.studentId,
                    assignedAt: seats.assignedAt,
                    student: {
                        id: users.id,
                        name: users.name,
                        email: users.email,
                        phone: users.phone,
                    },
                })
                .from(seats)
                .leftJoin(users, eq(seats.studentId, users.id))
                .where(eq(seats.roomId, id))
                .orderBy(seats.seatNumber);

            // Post-process to fix null student record if seat is empty
            const formattedSeats = seatsWithStudents.map(seat => ({
                ...seat,
                student: seat.studentId ? seat.student : null,
            }));

            return successResponse({
                room: roomResult[0],
                seats: formattedSeats,
                occupancy: formattedSeats.filter(s => s.studentId).length,
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// PUT update room
export async function PUT(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin'], async (req, user) => {
        try {
            const body = await request.json();

            const parsed = updateRoomSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const existing = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
            if (existing.length === 0) {
                return notFoundResponse('Room');
            }

            const updated = await db
                .update(rooms)
                .set({ ...parsed.data, updatedAt: new Date() })
                .where(eq(rooms.id, id))
                .returning();

            await audit.update(user.userId, 'rooms', id, parsed.data);

            return successResponse({ room: updated[0] });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// DELETE room
export async function DELETE(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin', 'hall_admin'], async (req, user) => {
        try {
            const existing = await db.select().from(rooms).where(eq(rooms.id, id)).limit(1);
            if (existing.length === 0) {
                return notFoundResponse('Room');
            }

            await db.delete(rooms).where(eq(rooms.id, id));
            await audit.delete(user.userId, 'rooms', id);

            return successResponse({ message: 'Room deleted successfully' });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
