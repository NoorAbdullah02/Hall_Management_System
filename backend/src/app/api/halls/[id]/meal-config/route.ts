import { NextRequest } from 'next/server';
import { db } from '@/db';
import { mealConfigs, halls } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { mealConfigSchema } from '@/lib/validations';
import { successResponse, errorResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

// GET meal config for a hall
export async function GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin', 'student'], async () => {
        try {
            const hallId = params.id;

            const config = await db
                .select()
                .from(mealConfigs)
                .where(eq(mealConfigs.hallId, hallId))
                .limit(1);

            if (config.length === 0) {
                return errorResponse('Meal configuration not found for this hall', 404);
            }

            return successResponse({ config: config[0] });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// POST/PUT update meal config
export async function POST(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    return withRole(request, ['hall_admin', 'super_admin'], async (req, user) => {
        try {
            const hallId = params.id;
            const body = await request.json();

            const parsed = mealConfigSchema.safeParse({ ...body, hallId });
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const {
                breakfastCost, lunchCost, dinnerCost,
                breakfastStartTime, breakfastEndTime,
                lunchStartTime, lunchEndTime,
                dinnerStartTime, dinnerEndTime,
                toggleDeadlineTime,
                hallCharge, otherCharges
            } = parsed.data;

            // Check if hall exists
            const hall = await db.select().from(halls).where(eq(halls.id, hallId)).limit(1);
            if (hall.length === 0) {
                return errorResponse('Hall not found', 404);
            }

            // Upsert config
            const existingConfig = await db
                .select()
                .from(mealConfigs)
                .where(eq(mealConfigs.hallId, hallId))
                .limit(1);

            let result;
            if (existingConfig.length > 0) {
                result = await db
                    .update(mealConfigs)
                    .set({
                        breakfastCost, lunchCost, dinnerCost,
                        breakfastStartTime, breakfastEndTime,
                        lunchStartTime, lunchEndTime,
                        dinnerStartTime, dinnerEndTime,
                        toggleDeadlineTime,
                        hallCharge, otherCharges,
                        updatedBy: user.userId,
                        updatedAt: new Date(),
                    })
                    .where(eq(mealConfigs.hallId, hallId))
                    .returning();
            } else {
                result = await db
                    .insert(mealConfigs)
                    .values({
                        hallId,
                        breakfastCost, lunchCost, dinnerCost,
                        breakfastStartTime, breakfastEndTime,
                        lunchStartTime, lunchEndTime,
                        dinnerStartTime, dinnerEndTime,
                        toggleDeadlineTime,
                        hallCharge, otherCharges,
                        updatedBy: user.userId,
                    })
                    .returning();
            }

            await audit.updateMealConfig(user.userId, hallId, { breakfastCost, lunchCost, dinnerCost });

            return successResponse({ config: result[0] }, existingConfig.length > 0 ? 200 : 210);
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
