import { NextRequest } from 'next/server';
import { db } from '@/db';
import { mealSchedules } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { bulkMealScheduleSchema } from '@/lib/validations';
import { successResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { withRole } from '@/middleware/rbac';
import { audit } from '@/lib/audit';

export async function POST(
    request: NextRequest
) {
    return withRole(request, ['hall_admin', 'super_admin', 'meal_admin'], async (req, user) => {
        try {
            const body = await request.json();
            const parsed = bulkMealScheduleSchema.safeParse(body);

            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { hallId, schedules } = parsed.data;
            const results = [];

            // Execute in transaction
            await db.transaction(async (tx) => {
                for (const item of schedules) {
                    const date = new Date(item.date);
                    date.setUTCHours(0, 0, 0, 0);

                    // Check if exists
                    const existing = await tx
                        .select()
                        .from(mealSchedules)
                        .where(and(
                            eq(mealSchedules.hallId, hallId),
                            eq(mealSchedules.date, date),
                            eq(mealSchedules.mealType, item.mealType)
                        ))
                        .limit(1);

                    if (existing.length > 0) {
                        // Update
                        const [updated] = await tx
                            .update(mealSchedules)
                            .set({
                                menuItems: item.menuItems,
                                description: item.description,
                                calories: item.calories,
                                isVegetarian: item.isVegetarian,
                                isSpecial: item.isSpecial,
                                mealCost: item.mealCost ?? 0,
                                updatedAt: new Date(),
                            })
                            .where(eq(mealSchedules.id, existing[0].id))
                            .returning();
                        results.push(updated);
                    } else {
                        // Insert
                        const [inserted] = await tx
                            .insert(mealSchedules)
                            .values({
                                hallId,
                                date,
                                mealType: item.mealType,
                                menuItems: item.menuItems,
                                description: item.description,
                                calories: item.calories,
                                isVegetarian: item.isVegetarian,
                                isSpecial: item.isSpecial,
                                mealCost: item.mealCost ?? 0,
                                createdBy: user.userId,
                            })
                            .returning();
                        results.push(inserted);
                    }
                }
            });

            await audit.create(user.userId, 'meal_schedules', hallId, { action: 'bulk_update', count: results.length });

            return successResponse({
                message: `Successfully processed ${results.length} menu items`,
                count: results.length
            });
        } catch (error) {
            console.error('Bulk meal schedule update error:', error);
            return serverErrorResponse(error);
        }
    });
}
