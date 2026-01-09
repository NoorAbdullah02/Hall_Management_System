import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { mealSchedules } from '@/db/schema';
import { eq, and, gte, lte, desc } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { createMealScheduleSchema } from '@/lib/validations';
import { successResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

// GET: Fetch meal schedules (optional filter by date range)
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const startDate = searchParams.get('startDate');
        const endDate = searchParams.get('endDate');
        const hallId = searchParams.get('hallId');

        let query = db.select().from(mealSchedules);
        const conditions = [];

        if (hallId) conditions.push(eq(mealSchedules.hallId, hallId));

        if (startDate) {
            conditions.push(gte(mealSchedules.date, new Date(startDate)));
        } else {
            // Default to today and future
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            conditions.push(gte(mealSchedules.date, today));
        }

        if (endDate) {
            conditions.push(lte(mealSchedules.date, new Date(endDate)));
        }

        const schedules = await query
            .where(and(...conditions))
            .orderBy(mealSchedules.date, desc(mealSchedules.createdAt));

        return successResponse({ schedules });
    } catch (error) {
        return serverErrorResponse(error);
    }
}

// POST: Create a new meal schedule
export async function POST(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin', 'meal_admin'], async (req, user) => {
        try {
            const body = await request.json();

            const parsed = createMealScheduleSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { hallId, date, mealType, menuItems, description, calories, isVegetarian, isSpecial, mealCost } = parsed.data;

            // Check if schedule already exists for this slot
            const existing = await db
                .select()
                .from(mealSchedules)
                .where(and(
                    eq(mealSchedules.hallId, hallId),
                    eq(mealSchedules.date, date),
                    eq(mealSchedules.mealType, mealType)
                ))
                .limit(1);

            if (existing.length > 0) {
                // Update existing
                const updated = await db
                    .update(mealSchedules)
                    .set({
                        menuItems,
                        description,
                        calories,
                        isVegetarian,
                        isSpecial,
                        mealCost: mealCost ?? 0,
                        updatedAt: new Date(),
                    })
                    .where(eq(mealSchedules.id, existing[0].id))
                    .returning();

                await audit.update(user.userId, 'meal_schedules', existing[0].id, parsed.data);
                return successResponse({ schedule: updated[0], message: 'Meal schedule updated' });
            }

            // Create new
            const newSchedule = await db
                .insert(mealSchedules)
                .values({
                    hallId,
                    date,
                    mealType,
                    menuItems,
                    description,
                    calories,
                    isVegetarian,
                    isSpecial,
                    mealCost: mealCost ?? 0, // Default to 0 if undefined
                    createdBy: user.userId,
                })
                .returning();

            await audit.create(user.userId, 'meal_schedules', newSchedule[0].id, parsed.data);

            return successResponse({ schedule: newSchedule[0], message: 'Meal schedule created' }, 201);
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
