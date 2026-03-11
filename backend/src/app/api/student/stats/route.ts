import { NextRequest } from 'next/server';
import { db } from '@/db';
import { userMealStatus, mealConfigs, seats, rooms, floors, users, dailyMealCosts } from '@/db/schema';
import { eq, and, gte, lte, sql, count } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { successResponse, serverErrorResponse } from '@/lib/responses';

export async function GET(request: NextRequest) {
    return withRole(request, ['student'], async (req, user) => {
        try {
            // 1. Get student's hall
            const studentInfo = await db
                .select({ hallId: floors.hallId, mealDefaultStatus: users.mealDefaultStatus })
                .from(users)
                .leftJoin(seats, eq(users.id, seats.studentId))
                .leftJoin(rooms, eq(seats.roomId, rooms.id))
                .leftJoin(floors, eq(rooms.floorId, floors.id))
                .where(eq(users.id, user.userId))
                .limit(1);

            if (studentInfo.length === 0 || !studentInfo[0].hallId) {
                return successResponse({ todayCost: 0, monthlyTotal: 0, activePlans: 0, verifiedScans: 0 });
            }

            const hallId = studentInfo[0].hallId;
            const defaultStatus = studentInfo[0].mealDefaultStatus || 'on';

            // 2. Get global hall meal configuration
            const config = await db
                .select()
                .from(mealConfigs)
                .where(eq(mealConfigs.hallId, hallId))
                .limit(1);

            const globalCosts = config[0] || { breakfastCost: 0, lunchCost: 0, dinnerCost: 0 };

            const today = new Date();
            today.setHours(0, 0, 0, 0);

            // 3. Fetch Daily Costs for this month
            const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
            const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

            const fetchedDailyCosts = await db
                .select()
                .from(dailyMealCosts)
                .where(and(
                    eq(dailyMealCosts.hallId, hallId),
                    gte(dailyMealCosts.date, startOfMonth),
                    lte(dailyMealCosts.date, endOfMonth)
                ));

            const getDateKey = (d: Date) => {
                const year = d.getUTCFullYear();
                const month = String(d.getUTCMonth() + 1).padStart(2, '0');
                const day = String(d.getUTCDate()).padStart(2, '0');
                return `${year}-${month}-${day}`;
            };

            const dailyCostsMap: Record<string, typeof dailyMealCosts.$inferSelect> = {};
            fetchedDailyCosts.forEach(dc => {
                const key = getDateKey(new Date(dc.date));
                dailyCostsMap[key] = dc;
            });

            const getCostsForDate = (date: Date) => {
                const key = getDateKey(date);
                return dailyCostsMap[key] || globalCosts;
            };

            // 4. Calculate Costs and Participation from the same data
            const monthlyStatsRows = await db
                .select()
                .from(userMealStatus)
                .where(and(
                    eq(userMealStatus.studentId, user.userId),
                    gte(userMealStatus.date, startOfMonth),
                    lte(userMealStatus.date, endOfMonth)
                ));

            const statsByDate: Record<string, Map<string, string>> = {};
            let activePlansCount = 0;
            let verifiedScansCount = 0;

            monthlyStatsRows.forEach(stat => {
                const d = getDateKey(new Date(stat.date));
                if (!statsByDate[d]) statsByDate[d] = new Map();
                statsByDate[d].set(stat.mealType, stat.status);

                if (stat.status === 'on') activePlansCount++;
                if (stat.isScanned) verifiedScansCount++;
            });

            let monthlyTotal = 0;
            let todayCost = 0;
            const oneDay = 24 * 60 * 60 * 1000;
            const todayKey = getDateKey(today);

            for (let d = new Date(startOfMonth); d <= endOfMonth; d.setTime(d.getTime() + oneDay)) {
                const dateKey = getDateKey(d);
                const dayStatsMap = statsByDate[dateKey] || new Map();
                const dayCosts = getCostsForDate(d);

                const allMealTypes: ('breakfast' | 'lunch' | 'dinner')[] = ['breakfast', 'lunch', 'dinner'];
                allMealTypes.forEach(type => {
                    const status = dayStatsMap.get(type) || defaultStatus;
                    if (status === 'on') {
                        let cost = 0;
                        if (type === 'breakfast') cost = dayCosts.breakfastCost;
                        else if (type === 'lunch') cost = dayCosts.lunchCost;
                        else if (type === 'dinner') cost = dayCosts.dinnerCost;

                        monthlyTotal += cost;
                        if (dateKey === todayKey) todayCost += cost;
                    }
                });
            }

            return successResponse({
                todayCost,
                monthlyTotal,
                stats: {
                    activePlans: activePlansCount,
                    verifiedScans: verifiedScansCount
                },
                config: config[0] || null,
                currency: 'BDT'
            });

        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
