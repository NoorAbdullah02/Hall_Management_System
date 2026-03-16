import { NextRequest } from 'next/server';
import { db } from '@/db';
import { mealSchedules } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { successResponse, errorResponse, validationErrorResponse, notFoundResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';
import { z } from 'zod';

// Validation schemas
const openMealSchema = z.object({
    mealScheduleId: z.string().uuid('Invalid meal schedule ID'),
    extensionMinutes: z.number().int().min(15).max(480).optional(), // 15 mins to 8 hours
});

const extendMealSchema = z.object({
    mealScheduleId: z.string().uuid('Invalid meal schedule ID'),
    extensionMinutes: z.number().int().min(15).max(480),
});

// POST open meal
export async function POST(request: NextRequest) {
    return withRole(request, ['meal_admin'], async (req, user) => {
        try {
            const body = await request.json();
            const parsed = openMealSchema.safeParse(body);

            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { mealScheduleId, extensionMinutes = 60 } = parsed.data;

            // Get meal schedule
            const meal = await db
                .select()
                .from(mealSchedules)
                .where(eq(mealSchedules.id, mealScheduleId))
                .limit(1);

            if (meal.length === 0) {
                return notFoundResponse('Meal Schedule');
            }

            const mealData = meal[0];
            const now = new Date();

            // Check if meal is already open
            if (mealData.isOpen) {
                return errorResponse('Meal is already open', 400);
            }

            // Calculate times
            const closeTime = mealData.closeTime || new Date(now.getTime() + 60 * 60 * 1000); // Default to 1 hour from now
            const isAfterCloseTime = now > closeTime;
            const extendedUntil = isAfterCloseTime
                ? new Date(now.getTime() + extensionMinutes * 60 * 1000) // Extend from now
                : closeTime; // Use normal close time

            // Update meal to open it
            const updated = await db
                .update(mealSchedules)
                .set({
                    isOpen: true,
                    closeTime: isAfterCloseTime ? extendedUntil : closeTime,
                    adminExtendedUntil: isAfterCloseTime ? extendedUntil : null,
                    updatedAt: new Date(),
                })
                .where(eq(mealSchedules.id, mealScheduleId))
                .returning();

            await audit.create(user.userId, 'meal_open', mealScheduleId, {
                action: 'opened_meal',
                isAfterCloseTime,
                extensionMinutes: isAfterCloseTime ? extensionMinutes : 0,
            });

            return successResponse({
                message: isAfterCloseTime
                    ? `Meal opened! Auto-closing in ${extensionMinutes} minutes`
                    : 'Meal opened successfully',
                meal: updated[0],
                autoCloseIn: isAfterCloseTime ? extensionMinutes * 60 * 1000 : null, // Milliseconds
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// PUT extend meal service time
export async function PUT(request: NextRequest) {
    return withRole(request, ['meal_admin'], async (req, user) => {
        try {
            const body = await request.json();
            const parsed = extendMealSchema.safeParse(body);

            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { mealScheduleId, extensionMinutes } = parsed.data;

            // Get meal schedule
            const meal = await db
                .select()
                .from(mealSchedules)
                .where(eq(mealSchedules.id, mealScheduleId))
                .limit(1);

            if (meal.length === 0) {
                return notFoundResponse('Meal Schedule');
            }

            const mealData = meal[0];
            const now = new Date();

            // Check if meal is open
            if (!mealData.isOpen) {
                return errorResponse('Meal is not open. Open the meal first.', 400);
            }

            // Calculate new close time
            const currentCloseTime = mealData.adminExtendedUntil || mealData.closeTime || new Date();
            const newCloseTime = new Date(currentCloseTime.getTime() + extensionMinutes * 60 * 1000);

            // Update meal close time
            const updated = await db
                .update(mealSchedules)
                .set({
                    closeTime: newCloseTime,
                    adminExtendedUntil: newCloseTime,
                    updatedAt: new Date(),
                })
                .where(eq(mealSchedules.id, mealScheduleId))
                .returning();

            await audit.update(user.userId, 'meal_extension', mealScheduleId, {
                action: 'extended_meal',
                extensionMinutes,
                newCloseTime: newCloseTime.toISOString(),
            });

            return successResponse({
                message: `Meal service extended by ${extensionMinutes} minutes`,
                meal: updated[0],
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// DELETE close meal
export async function DELETE(request: NextRequest) {
    return withRole(request, ['meal_admin'], async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const mealScheduleId = searchParams.get('id');

            if (!mealScheduleId) {
                return errorResponse('Meal Schedule ID is required', 400);
            }

            // Get meal schedule
            const meal = await db
                .select()
                .from(mealSchedules)
                .where(eq(mealSchedules.id, mealScheduleId))
                .limit(1);

            if (meal.length === 0) {
                return notFoundResponse('Meal Schedule');
            }

            const mealData = meal[0];

            // Close the meal
            const updated = await db
                .update(mealSchedules)
                .set({
                    isOpen: false,
                    adminExtendedUntil: null,
                    updatedAt: new Date(),
                })
                .where(eq(mealSchedules.id, mealScheduleId))
                .returning();

            await audit.update(user.userId, 'meal_close', mealScheduleId, {
                action: 'closed_meal',
                wasExtended: !!mealData.adminExtendedUntil,
            });

            return successResponse({
                message: 'Meal service closed',
                meal: updated[0],
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
