import { NextRequest } from 'next/server';
import { db } from '@/db';
import { dailyMealCosts } from '@/db/schema';
import { eq, and, gte, lte } from 'drizzle-orm';
import { dailyMealCostSchema } from '@/lib/validations';
import { successResponse, errorResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { withRole } from '@/middleware/rbac';
import { audit } from '@/lib/audit';

export async function GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const hallId = params.id;
        const { searchParams } = new URL(request.url);
        const dateStr = searchParams.get('date');
        const startDateStr = searchParams.get('startDate');
        const endDateStr = searchParams.get('endDate');

        // Handle single date query
        if (dateStr) {
            const date = new Date(dateStr);
            date.setUTCHours(0, 0, 0, 0);

            const costs = await db
                .select()
                .from(dailyMealCosts)
                .where(
                    and(
                        eq(dailyMealCosts.hallId, hallId),
                        eq(dailyMealCosts.date, date)
                    )
                )
                .limit(1);

            return successResponse({ config: costs[0] || null });
        }

        // Handle range query
        if (startDateStr && endDateStr) {
            const startDate = new Date(startDateStr);
            startDate.setUTCHours(0, 0, 0, 0);
            const endDate = new Date(endDateStr);
            endDate.setUTCHours(23, 59, 59, 999);

            const costs = await db
                .select()
                .from(dailyMealCosts)
                .where(
                    and(
                        eq(dailyMealCosts.hallId, hallId),
                        gte(dailyMealCosts.date, startDate),
                        lte(dailyMealCosts.date, endDate)
                    )
                )
                .orderBy(dailyMealCosts.date);

            return successResponse({ costs });
        }

        return errorResponse('Either date or startDate/endDate is required', 400);
    } catch (error) {
        return serverErrorResponse(error);
    }
}

export async function POST(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    return withRole(request, ['hall_admin', 'super_admin'], async (req, user) => {
        try {
            const hallId = params.id;
            const body = await request.json();

            const parsed = dailyMealCostSchema.safeParse({ ...body, hallId });
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { date: dateInput, breakfastCost, lunchCost, dinnerCost } = parsed.data;
            const date = new Date(dateInput);
            date.setUTCHours(0, 0, 0, 0);

            // Check if exists
            const existing = await db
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
                await db
                    .update(dailyMealCosts)
                    .set({
                        breakfastCost,
                        lunchCost,
                        dinnerCost,
                        updatedBy: user.userId,
                        updatedAt: new Date(),
                    })
                    .where(eq(dailyMealCosts.id, existing[0].id));
            } else {
                // Insert
                await db.insert(dailyMealCosts).values({
                    hallId,
                    date,
                    breakfastCost,
                    lunchCost,
                    dinnerCost,
                    updatedBy: user.userId,
                });
            }

            return successResponse({ message: 'Daily meal costs updated successfully' });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
