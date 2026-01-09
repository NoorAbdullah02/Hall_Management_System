import { NextRequest } from 'next/server';
import { db } from '@/db';
import { halls, floors, rooms } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { updateHallSchema } from '@/lib/validations';
import { successResponse, notFoundResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

interface RouteParams {
    params: Promise<{ id: string }>;
}

// GET single hall with floors
export async function GET(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin'], async () => {
        try {
            const hall = await db
                .select()
                .from(halls)
                .where(eq(halls.id, id))
                .limit(1);

            if (hall.length === 0) {
                return notFoundResponse('Hall');
            }

            // Get floors for this hall
            const hallFloors = await db
                .select({
                    id: floors.id,
                    floorNumber: floors.floorNumber,
                    name: floors.name,
                    adminId: floors.adminId,
                })
                .from(floors)
                .where(eq(floors.hallId, id))
                .orderBy(floors.floorNumber);

            // Get room count per floor
            const floorsWithRooms = await Promise.all(
                hallFloors.map(async (floor) => {
                    const roomCount = await db
                        .select()
                        .from(rooms)
                        .where(eq(rooms.floorId, floor.id));
                    return { ...floor, roomCount: roomCount.length };
                })
            );

            return successResponse({
                hall: hall[0],
                floors: floorsWithRooms,
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// PUT update hall
export async function PUT(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin', 'hall_admin'], async (req, user) => {
        try {
            const body = await request.json();

            const parsed = updateHallSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const existing = await db
                .select()
                .from(halls)
                .where(eq(halls.id, id))
                .limit(1);

            if (existing.length === 0) {
                return notFoundResponse('Hall');
            }

            const updated = await db
                .update(halls)
                .set({ ...parsed.data, updatedAt: new Date() })
                .where(eq(halls.id, id))
                .returning();

            await audit.update(user.userId, 'halls', id, parsed.data);

            return successResponse({ hall: updated[0] });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// DELETE hall
export async function DELETE(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin'], async (req, user) => {
        try {
            const existing = await db
                .select()
                .from(halls)
                .where(eq(halls.id, id))
                .limit(1);

            if (existing.length === 0) {
                return notFoundResponse('Hall');
            }

            await db.delete(halls).where(eq(halls.id, id));

            await audit.delete(user.userId, 'halls', id);

            return successResponse({ message: 'Hall deleted successfully' });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
