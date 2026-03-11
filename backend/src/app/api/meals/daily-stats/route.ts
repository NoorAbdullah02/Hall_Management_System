import { NextRequest } from 'next/server';
import { db } from '@/db';
import { userMealStatus, halls } from '@/db/schema';
import { eq, and, count, gte, lte } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { successResponse, errorResponse, serverErrorResponse } from '@/lib/responses';

export async function GET(request: NextRequest) {
    return withRole(request, ['hall_admin', 'meal_admin', 'super_admin'], async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const dateStr = searchParams.get('date');
            const hallId = searchParams.get('hallId');

            if (!dateStr) return errorResponse('Date is required', 400);

            const targetDate = new Date(dateStr);
            targetDate.setUTCHours(0, 0, 0, 0);

            // Participation counts by meal type and status
            const stats = await db
                .select({
                    mealType: userMealStatus.mealType,
                    status: userMealStatus.status,
                    count: count()
                })
                .from(userMealStatus)
                .where(and(
                    eq(userMealStatus.date, targetDate),
                    hallId ? sql`${userMealStatus.studentId} IN (
                        SELECT student_id FROM seats 
                        INNER JOIN rooms ON seats.room_id = rooms.id
                        INNER JOIN floors ON rooms.floor_id = floors.id
                        WHERE floors.hall_id = ${hallId}
                    )` : undefined
                ))
                .groupBy(userMealStatus.mealType, userMealStatus.status);

            // Format results into a readable object
            const participation: any = {
                breakfast: { on: 0, off: 0 },
                lunch: { on: 0, off: 0 },
                dinner: { on: 0, off: 0 }
            };

            stats.forEach(s => {
                if (participation[s.mealType]) {
                    participation[s.mealType][s.status] = s.count;
                }
            });

            return successResponse({
                date: targetDate,
                participation
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

import { sql } from 'drizzle-orm';
