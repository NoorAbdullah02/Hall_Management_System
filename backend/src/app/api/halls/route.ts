import { NextRequest } from 'next/server';
import { db } from '@/db';
import { halls, floors } from '@/db/schema';
import { eq, sql } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { createHallSchema } from '@/lib/validations';
import { successResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

// GET all halls
export async function GET(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin', 'student'], async () => {
        try {
            const allHalls = await db
                .select({
                    id: halls.id,
                    name: halls.name,
                    address: halls.address,
                    description: halls.description,
                    createdAt: halls.createdAt,
                    floorCount: sql<number>`cast(count(${floors.id}) as integer)`,
                })
                .from(halls)
                .leftJoin(floors, eq(floors.hallId, halls.id))
                .groupBy(halls.id)
                .orderBy(halls.createdAt);

            return successResponse({ halls: allHalls });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// POST create new hall
export async function POST(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin'], async (req, user) => {
        try {
            const body = await request.json();

            const parsed = createHallSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { name, address, description } = parsed.data;

            const newHall = await db
                .insert(halls)
                .values({
                    name,
                    address,
                    description,
                    createdBy: user.userId,
                })
                .returning();

            await audit.create(user.userId, 'halls', newHall[0].id, { name });

            return successResponse({ hall: newHall[0] }, 201);
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
