import { NextRequest } from 'next/server';
import { db } from '@/db';
import { userMealStatus, mealConfigs, seats, rooms, floors, users, mealScans, dailyMealCosts } from '@/db/schema';
import { eq, and, gte, lte, sql } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { successResponse, serverErrorResponse } from '@/lib/responses';

export async function GET(request: NextRequest) {
    return withRole(request, ['student'], async (req, user) => {
        try {
            // 1. Get student's hall
            const studentInfo = await db
                .select({ hallId: floors.hallId })
                .from(users)
                .leftJoin(seats, eq(users.id, seats.studentId))
                .leftJoin(rooms, eq(seats.roomId, rooms.id))
                .leftJoin(floors, eq(rooms.floorId, floors.id))
                .where(eq(users.id, user.userId))
                .limit(1);

            if (studentInfo.length === 0 || !studentInfo[0].hallId) {
                return successResponse({ todayCost: 0, monthlyTotal: 0 });
            }

            const hallId = studentInfo[0].hallId;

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

            // Helper: Generate local YYYY-MM-DD key from Date object
            const getDateKey = (d: Date) => {
                const offset = d.getTimezoneOffset() * 60000;
                const localDate = new Date(d.getTime() - offset);
                return localDate.toISOString().split('T')[0];
            };

            const dailyCostsMap: Record<string, typeof dailyMealCosts.$inferSelect> = {};
            fetchedDailyCosts.forEach(dc => {
                // Assuming date is stored as Local Midnight, we can trust the ISO string split if environment is consistent
                // Or better, we explicitly strip time.
                const key = getDateKey(new Date(dc.date));
                dailyCostsMap[key] = dc;
            });

            // Helper to get cost for a specific date
            const getCostsForDate = (date: Date) => {
                const key = getDateKey(date);
                return dailyCostsMap[key] || globalCosts;
            };

            // 4. Calculate Today's Cost
            let todayCost = 0;
            const todayCosts = getCostsForDate(today);

            const todayStats = await db
                .select()
                .from(userMealStatus)
                .where(and(
                    eq(userMealStatus.studentId, user.userId),
                    eq(userMealStatus.date, today),
                    eq(userMealStatus.status, 'on')
                ));

            // Default check for today - improved partial logic
            const student = await db.select({ def: users.mealDefaultStatus }).from(users).where(eq(users.id, user.userId)).limit(1);
            const defaultStatus = student[0]?.def || 'on';

            // Map present meals
            const todayMealsPresent = new Set(todayStats.map(m => m.mealType));
            const allMealTypes: ('breakfast' | 'lunch' | 'dinner')[] = ['breakfast', 'lunch', 'dinner'];

            // Calculate cost: Explicitly ON + Implicitly ON (if default is ON and not present)
            // Correction: todayStats only returns 'on'. We need 'off' too to distinguish explicit OFF vs Missing.
            // Let's refactor: fetch ALL stats for today
            const todayAllStats = await db
                .select()
                .from(userMealStatus)
                .where(and(
                    eq(userMealStatus.studentId, user.userId),
                    eq(userMealStatus.date, today)
                ));

            const todayStatsMap = new Map(todayAllStats.map(s => [s.mealType, s.status]));

            allMealTypes.forEach(type => {
                const status = todayStatsMap.get(type) || defaultStatus;
                if (status === 'on') {
                    if (type === 'breakfast') todayCost += todayCosts.breakfastCost;
                    if (type === 'lunch') todayCost += todayCosts.lunchCost;
                    if (type === 'dinner') todayCost += todayCosts.dinnerCost;
                }
            });

            // 5. Calculate Monthly Total Cost
            // Fetch all explicit "ON" or "OFF" statuses for this month
            const monthlyStats = await db
                .select()
                .from(userMealStatus)
                .where(and(
                    eq(userMealStatus.studentId, user.userId),
                    gte(userMealStatus.date, startOfMonth),
                    lte(userMealStatus.date, endOfMonth)
                ));

            // Map stats by date
            const statsByDate: Record<string, Map<string, string>> = {};
            monthlyStats.forEach(stat => {
                const d = getDateKey(new Date(stat.date));
                if (!statsByDate[d]) statsByDate[d] = new Map();
                statsByDate[d].set(stat.mealType, stat.status);
            });

            let monthlyTotal = 0;
            const oneDay = 24 * 60 * 60 * 1000;

            // Iterate each day of the month
            for (let d = new Date(startOfMonth); d <= endOfMonth; d.setTime(d.getTime() + oneDay)) {
                const dateKey = getDateKey(d);
                const dayStatsMap = statsByDate[dateKey] || new Map();
                const dayCosts = getCostsForDate(d);

                const allMealTypes: ('breakfast' | 'lunch' | 'dinner')[] = ['breakfast', 'lunch', 'dinner'];
                allMealTypes.forEach(type => {
                    // Status is Explicit (from Map) or Implicit (Default)
                    const status = dayStatsMap.get(type) || defaultStatus;

                    if (status === 'on') {
                        if (type === 'breakfast') monthlyTotal += dayCosts.breakfastCost;
                        if (type === 'lunch') monthlyTotal += dayCosts.lunchCost;
                        if (type === 'dinner') monthlyTotal += dayCosts.dinnerCost;
                    }
                });
            }

            return successResponse({
                todayCost,
                monthlyTotal,
                currency: 'BDT'
            });

        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
