import { NextRequest } from 'next/server';
import { db } from '@/db';
import { users, userMealStatus, seats, rooms, floors, halls, mealConfigs, dailyMealCosts } from '@/db/schema';
import { eq, and, sql, gte, lte, count } from 'drizzle-orm';
import { successResponse, serverErrorResponse } from '@/lib/responses';
import { withRole } from '@/middleware/rbac';

export async function GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    return withRole(request, ['hall_admin', 'super_admin'], async (req, user) => {
        try {
            const hallId = params.id;
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            // 1. Total Students in this hall
            const totalStudentsResult = await db
                .select({ value: count() })
                .from(users)
                .innerJoin(seats, eq(seats.studentId, users.id))
                .innerJoin(rooms, eq(rooms.id, seats.roomId))
                .innerJoin(floors, eq(floors.id, rooms.floorId))
                .where(and(
                    eq(floors.hallId, hallId),
                    eq(users.role, 'student')
                ));

            // 2. Active Meals Today
            // More complex: students with explicit 'on' OR (no record AND default 'on')
            const activeMealsResult = await db
                .select({ userId: users.id, mealDefaultStatus: users.mealDefaultStatus })
                .from(users)
                .innerJoin(seats, eq(seats.studentId, users.id))
                .innerJoin(rooms, eq(rooms.id, seats.roomId))
                .innerJoin(floors, eq(floors.id, rooms.floorId))
                .where(and(
                    eq(floors.hallId, hallId),
                    eq(users.role, 'student')
                ));

            const studentIds = activeMealsResult.map(s => s.userId);

            // Get explicit statuses for today
            const explicitStatuses = await db
                .select()
                .from(userMealStatus)
                .where(and(
                    sql`${userMealStatus.studentId} IN ${studentIds.length > 0 ? studentIds : ['00000000-0000-0000-0000-000000000000']}`,
                    eq(userMealStatus.date, today)
                ));

            // Set to track students who have at least one explicit meal status record for today
            const explicitlyHandled = new Set(explicitStatuses.map(s => s.studentId));

            // Count total ON meals
            let activeMealsToday = 0;

            // 1. Explicitly ON
            activeMealsToday += explicitStatuses.filter(s => s.status === 'on').length;

            // 2. Default ON (if not explicitly handled)
            activeMealsResult.forEach(s => {
                if (!explicitlyHandled.has(s.userId) && s.mealDefaultStatus === 'on') {
                    activeMealsToday += 3; // breakfast, lunch, dinner
                }
            });

            // 3. Target Revenue for Current Month (Estimated)
            // Month start and end
            const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
            const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

            // Get Hall Config
            const config = await db
                .select()
                .from(mealConfigs)
                .where(eq(mealConfigs.hallId, hallId))
                .limit(1);

            let estimatedRevenue = 0;
            if (config.length > 0) {
                const hallConfig = config[0];
                const studentCount = totalStudentsResult[0].value;
                const hallCharges = studentCount * hallConfig.hallCharge;
                const otherCharges = studentCount * Object.values(hallConfig.otherCharges as Record<string, number>).reduce((a, b) => a + b, 0);

                // Calculate meal revenue for current month so far + estimate remaining
                const currentMealsRevenueResult = await db
                    .select({
                        mealType: userMealStatus.mealType,
                        count: count(),
                        date: userMealStatus.date
                    })
                    .from(userMealStatus)
                    .innerJoin(users, eq(userMealStatus.studentId, users.id))
                    .innerJoin(seats, eq(seats.studentId, users.id))
                    .innerJoin(rooms, eq(rooms.id, seats.roomId))
                    .innerJoin(floors, eq(floors.id, rooms.floorId))
                    .where(and(
                        eq(floors.hallId, hallId),
                        eq(userMealStatus.status, 'on'),
                        gte(userMealStatus.date, startOfMonth),
                        lte(userMealStatus.date, endOfMonth)
                    ))
                    .groupBy(userMealStatus.mealType, userMealStatus.date);

                // We need to fetch daily costs for each day in currentMealsRevenueResult to be accurate
                // For simplicity in stats, we'll use a mix or just the default config if daily is missing
                let mealRevenue = 0;
                for (const m of currentMealsRevenueResult) {
                    const daily = await db
                        .select()
                        .from(dailyMealCosts)
                        .where(and(eq(dailyMealCosts.hallId, hallId), eq(dailyMealCosts.date, m.date)))
                        .limit(1);

                    const price = m.mealType === 'breakfast'
                        ? (daily[0]?.breakfastCost ?? hallConfig.breakfastCost)
                        : m.mealType === 'lunch'
                            ? (daily[0]?.lunchCost ?? hallConfig.lunchCost)
                            : (daily[0]?.dinnerCost ?? hallConfig.dinnerCost);

                    mealRevenue += m.count * price;
                }

                estimatedRevenue = hallCharges + otherCharges + mealRevenue;
            }

            return successResponse({
                totalStudents: totalStudentsResult[0].value,
                activeMealsToday: activeMealsToday,
                targetRevenue: estimatedRevenue,
                month: today.toLocaleString('default', { month: 'long' })
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
