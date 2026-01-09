import { NextRequest } from 'next/server';
import { db } from '@/db';
import { dailyMealCosts } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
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

        if (!dateStr) {
            return errorResponse('Date is required', 400);
        }

        const date = new Date(dateStr);
        // Normalize date to start of day
        date.setHours(0, 0, 0, 0);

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
            date.setHours(0, 0, 0, 0);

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
