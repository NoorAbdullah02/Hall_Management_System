import { NextRequest } from 'next/server';
import { db } from '@/db';
import { floors, rooms, users } from '@/db/schema';
import { eq, sql } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { createFloorSchema } from '@/lib/validations';
import { successResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

// GET all floors
export async function GET(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin', 'student'], async () => {
        try {
            const allFloors = await db
                .select({
                    id: floors.id,
                    hallId: floors.hallId,
                    floorNumber: floors.floorNumber,
                    name: floors.name,
                    adminId: floors.adminId,
                    createdAt: floors.createdAt,
                    roomCount: sql<number>`cast(count(${rooms.id}) as integer)`,
                    adminName: users.name,
                    adminEmail: users.email,
                })
                .from(floors)
                .leftJoin(rooms, eq(rooms.floorId, floors.id))
                .leftJoin(users, eq(floors.adminId, users.id))
                .groupBy(floors.id, users.id)
                .orderBy(floors.createdAt);

            const formattedFloors = allFloors.map(f => ({
                ...f,
                admin: f.adminId ? { id: f.adminId, name: f.adminName, email: f.adminEmail } : null,
            }));

            return successResponse({ floors: formattedFloors });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// POST create new floor
export async function POST(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin'], async (req, user) => {
        try {
            const body = await request.json();

            const parsed = createFloorSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { hallId, floorNumber, name, adminId } = parsed.data;

            const newFloor = await db
                .insert(floors)
                .values({
                    hallId,
                    floorNumber,
                    name: name || `Floor ${floorNumber}`,
                    adminId,
                })
                .returning();

            await audit.create(user.userId, 'floors', newFloor[0].id, { hallId, floorNumber });

            return successResponse({ floor: newFloor[0] }, 201);
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
