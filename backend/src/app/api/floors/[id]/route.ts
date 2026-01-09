import { NextRequest } from 'next/server';
import { db } from '@/db';
import { floors, rooms, users, seats } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { updateFloorSchema } from '@/lib/validations';
import { successResponse, notFoundResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

interface RouteParams {
    params: Promise<{ id: string }>;
}

// GET single floor with rooms
export async function GET(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin'], async () => {
        try {
            const floor = await db
                .select()
                .from(floors)
                .where(eq(floors.id, id))
                .limit(1);

            if (floor.length === 0) {
                return notFoundResponse('Floor');
            }

            // Get admin info
            let admin = null;
            if (floor[0].adminId) {
                const adminResult = await db
                    .select({ id: users.id, name: users.name, email: users.email })
                    .from(users)
                    .where(eq(users.id, floor[0].adminId))
                    .limit(1);
                admin = adminResult[0] || null;
            }

            // Get rooms for this floor with occupancy
            const floorRooms = await db
                .select({
                    id: rooms.id,
                    roomNumber: rooms.roomNumber,
                    capacity: rooms.capacity,
                    isLocked: rooms.isLocked,
                })
                .from(rooms)
                .where(eq(rooms.floorId, id))
                .orderBy(rooms.roomNumber);

            // Get occupancy for each room
            const roomsWithOccupancy = await Promise.all(
                floorRooms.map(async (room) => {
                    const occupied = await db
                        .select()
                        .from(seats)
                        .where(eq(seats.roomId, room.id));
                    const occupiedSeats = occupied.filter(s => s.studentId !== null);
                    return {
                        ...room,
                        occupancy: occupiedSeats.length,
                        available: room.capacity - occupiedSeats.length,
                    };
                })
            );

            return successResponse({
                floor: { ...floor[0], admin },
                rooms: roomsWithOccupancy,
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// PUT update floor
export async function PUT(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin', 'hall_admin'], async (req, user) => {
        try {
            const body = await request.json();

            const parsed = updateFloorSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const existing = await db.select().from(floors).where(eq(floors.id, id)).limit(1);
            if (existing.length === 0) {
                return notFoundResponse('Floor');
            }

            const updated = await db
                .update(floors)
                .set({ ...parsed.data, updatedAt: new Date() })
                .where(eq(floors.id, id))
                .returning();

            await audit.update(user.userId, 'floors', id, parsed.data);

            return successResponse({ floor: updated[0] });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// DELETE floor
export async function DELETE(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin', 'hall_admin'], async (req, user) => {
        try {
            const existing = await db.select().from(floors).where(eq(floors.id, id)).limit(1);
            if (existing.length === 0) {
                return notFoundResponse('Floor');
            }

            await db.delete(floors).where(eq(floors.id, id));
            await audit.delete(user.userId, 'floors', id);

            return successResponse({ message: 'Floor deleted successfully' });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
