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

        console.log('Fetching meal schedules with params:', { startDate, endDate, hallId });

        const conditions = [];

        if (hallId) {
            conditions.push(eq(mealSchedules.hallId, hallId));
        }

        if (startDate) {
            const date = new Date(startDate);
            date.setUTCHours(0, 0, 0, 0);
            conditions.push(gte(mealSchedules.date, date));
        } else {
            // Default to today and future
            const today = new Date();
            today.setUTCHours(0, 0, 0, 0);
            conditions.push(gte(mealSchedules.date, today));
        }

        if (endDate) {
            const date = new Date(endDate);
            // Include entire end day
            date.setUTCHours(23, 59, 59, 999);
            conditions.push(lte(mealSchedules.date, date));
        }

        let query = db.select().from(mealSchedules).$dynamic();

        if (conditions.length > 0) {
            query = query.where(and(...conditions));
        }

        const schedules = await query
            .orderBy(mealSchedules.date, desc(mealSchedules.createdAt));

        return successResponse({ schedules });
    } catch (error: any) {
        console.error('Error in GET /api/meals/schedule:', error);
        return serverErrorResponse(error);
    }
}

// POST: Create a new meal schedule
export async function POST(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin', 'meal_admin'], async (req, user) => {
        try {
            const body = await request.json();
            console.log('Creating/Updating meal schedule:', body);

            const parsed = createMealScheduleSchema.safeParse(body);
            if (!parsed.success) {
                console.warn('Validation failed for meal schedule:', parsed.error.format());
                return validationErrorResponse(parsed.error);
            }

            const { hallId, date: rawDate, mealType, menuItems, description, calories, isVegetarian, isSpecial, mealCost } = parsed.data;

            // Normalize date to start of day
            const date = new Date(rawDate);
            date.setUTCHours(0, 0, 0, 0);

            console.log('Normalized date for schedule:', date.toISOString());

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
                console.log('Updating existing schedule:', existing[0].id);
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

            console.log('Creating new schedule for:', { hallId, mealType, date: date.toISOString() });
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
                    mealCost: mealCost ?? 0,
                    createdBy: user.userId,
                })
                .returning();

            await audit.create(user.userId, 'meal_schedules', newSchedule[0].id, parsed.data);

            return successResponse({ schedule: newSchedule[0], message: 'Meal schedule created' }, 201);
        } catch (error: any) {
            console.error('Error in POST /api/meals/schedule:', error);
            return serverErrorResponse(error);
        }
    });
}
