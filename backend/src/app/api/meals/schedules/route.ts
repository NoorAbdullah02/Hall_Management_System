import { NextRequest } from 'next/server';
import { db } from '@/db';
import { mealSchedules, halls } from '@/db/schema';
import { eq, and, gte, lte, desc } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { successResponse, errorResponse, serverErrorResponse } from '@/lib/responses';

// GET meal schedules for a specific date (today by default)
export async function GET(request: NextRequest) {
    return withRole(request, ['student', 'super_admin', 'hall_admin', 'floor_admin', 'meal_admin'], async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const dateStr = searchParams.get('date');
            const hallId = searchParams.get('hallId');

            // Get user's hall if student and no hallId specified
            let finalHallId = hallId;

            // Parse date - use today if not specified
            const targetDate = dateStr ? new Date(dateStr) : new Date();
            const startOfDay = new Date(targetDate);
            startOfDay.setUTCHours(0, 0, 0, 0);
            const endOfDay = new Date(targetDate);
            endOfDay.setUTCHours(23, 59, 59, 999);

            let conditions = [
                gte(mealSchedules.date, startOfDay),
                lte(mealSchedules.date, endOfDay)
            ];

            if (finalHallId) {
                conditions.push(eq(mealSchedules.hallId, finalHallId));
            }

            const schedules = await db
                .select({
                    id: mealSchedules.id,
                    hallId: mealSchedules.hallId,
                    date: mealSchedules.date,
                    mealType: mealSchedules.mealType,
                    menuItems: mealSchedules.menuItems,
                    description: mealSchedules.description,
                    calories: mealSchedules.calories,
                    mealCost: mealSchedules.mealCost,
                    isVegetarian: mealSchedules.isVegetarian,
                    isSpecial: mealSchedules.isSpecial,
                    openTime: mealSchedules.openTime,
                    closeTime: mealSchedules.closeTime,
                    isOpen: mealSchedules.isOpen,
                    adminExtendedUntil: mealSchedules.adminExtendedUntil,
                })
                .from(mealSchedules)
                .where(and(...conditions))
                .orderBy(
                    mealSchedules.mealType, // breakfast, lunch, dinner order
                    desc(mealSchedules.date)
                );

            // Format the response to include human-readable times
            const formattedSchedules = schedules.map(schedule => ({
                ...schedule,
                openTimeFormatted: schedule.openTime ? new Date(schedule.openTime).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                }) : 'Not set',
                closeTimeFormatted: schedule.closeTime ? new Date(schedule.closeTime).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                }) : 'Not set',
                closedUntilFormatted: schedule.adminExtendedUntil ? new Date(schedule.adminExtendedUntil).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                }) : null,
                mealStatus: schedule.isOpen ? 'Open' : 'Closed',
            }));

            return successResponse({
                date: startOfDay,
                schedules: formattedSchedules,
                count: formattedSchedules.length
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
