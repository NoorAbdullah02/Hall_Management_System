import { NextRequest } from 'next/server';
import { db } from '@/db';
import { dailyMealCosts } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';
import { successResponse, errorResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { withRole } from '@/middleware/rbac';
import { audit } from '@/lib/audit';

const bulkDailyCostSchema = z.object({
    costs: z.array(z.object({
        date: z.coerce.date(),
        breakfastCost: z.number().int().nonnegative(),
        lunchCost: z.number().int().nonnegative(),
        dinnerCost: z.number().int().nonnegative(),
    })).min(1)
});

export async function POST(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    return withRole(request, ['hall_admin', 'super_admin', 'meal_admin'], async (req, user) => {
        try {
            const hallId = params.id;
            const body = await request.json();

            const parsed = bulkDailyCostSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { costs } = parsed.data;
            const results = [];

            // Execute in transaction for safety
            await db.transaction(async (tx) => {
                for (const costItem of costs) {
                    const date = new Date(costItem.date);
                    date.setUTCHours(0, 0, 0, 0);

                    // Check if entry exists for this day
                    const existing = await tx
                        .select()
                        .from(dailyMealCosts)
                        .where(
                            and(
                                eq(dailyMealCosts.hallId, hallId),
                                eq(dailyMealCosts.date, date)
                            )
                        )
                        .limit(1);

                    if (existing.length > 0) {
                        // Update
                        const [updated] = await tx
                            .update(dailyMealCosts)
                            .set({
                                breakfastCost: costItem.breakfastCost,
                                lunchCost: costItem.lunchCost,
                                dinnerCost: costItem.dinnerCost,
                                updatedBy: user.userId,
                                updatedAt: new Date(),
                            })
                            .where(eq(dailyMealCosts.id, existing[0].id))
                            .returning();
                        results.push(updated);
                    } else {
                        // Insert
                        const [inserted] = await tx.insert(dailyMealCosts).values({
                            hallId,
                            date,
                            breakfastCost: costItem.breakfastCost,
                            lunchCost: costItem.lunchCost,
                            dinnerCost: costItem.dinnerCost,
                            updatedBy: user.userId,
                        }).returning();
                        results.push(inserted);
                    }
                }
            });

            await audit.create(user.userId, 'daily_meal_costs', hallId, { action: 'bulk_update', count: results.length });

            return successResponse({
                message: `Successfully processed ${results.length} meal cost entries`,
                count: results.length
            });
        } catch (error) {
            console.error('Bulk daily costs update error:', error);
            return serverErrorResponse(error);
        }
    });
}
