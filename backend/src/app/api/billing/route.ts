import { NextRequest } from 'next/server';
import { db } from '@/db';
import { monthlyBills, userMealStatus, mealConfigs, users, seats, rooms, floors, halls, dailyMealCosts } from '@/db/schema';
import { eq, and, gte, lte, sql, inArray } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { successResponse, errorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

// POST generate bills for a month
export async function POST(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin'], async (req, user) => {
        try {
            const body = await request.json();
            const { month, year } = body; // month = "January", year = 2026

            if (!month || !year) {
                return errorResponse('Month and Year are required', 400);
            }

            // Get month start and end dates for counting meals
            const monthIndex = [
                'January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December'
            ].indexOf(month);

            if (monthIndex === -1) return errorResponse('Invalid month name', 400);

            const startDate = new Date(Date.UTC(year, monthIndex, 1));
            const endDate = new Date(Date.UTC(year, monthIndex + 1, 0));

            // 1. Get all students and their assigned halls
            const studentHalls = await db
                .select({
                    studentId: users.id,
                    mealDefaultStatus: users.mealDefaultStatus,
                    hallId: halls.id,
                    hallCharge: mealConfigs.hallCharge,
                    breakfastCost: mealConfigs.breakfastCost,
                    lunchCost: mealConfigs.lunchCost,
                    dinnerCost: mealConfigs.dinnerCost,
                    otherCharges: mealConfigs.otherCharges,
                })
                .from(users)
                .innerJoin(seats, eq(seats.studentId, users.id))
                .innerJoin(rooms, eq(rooms.id, seats.roomId))
                .innerJoin(floors, eq(floors.id, rooms.floorId))
                .innerJoin(halls, eq(halls.id, floors.hallId))
                .innerJoin(mealConfigs, eq(mealConfigs.hallId, halls.id))
                .where(eq(users.role, 'student'));

            if (studentHalls.length === 0) {
                return successResponse({ message: 'No students found to process' });
            }

            const studentIds = studentHalls.map(s => s.studentId);
            const hallIds = Array.from(new Set(studentHalls.map(s => s.hallId)));

            // 2. Fetch all daily costs for these halls in this month
            const monthDailyCosts = await db
                .select()
                .from(dailyMealCosts)
                .where(and(
                    inArray(dailyMealCosts.hallId, hallIds),
                    gte(dailyMealCosts.date, startDate),
                    lte(dailyMealCosts.date, endDate)
                ));

            // Map daily costs for quick lookup: hallId_dateStr -> costs
            const dailyCostsMap: Record<string, any> = {};
            monthDailyCosts.forEach(dc => {
                const dateKey = `${dc.hallId}_${dc.date.toISOString().split('T')[0]}`;
                dailyCostsMap[dateKey] = dc;
            });

            // 3. Fetch all explicit meal statuses for these students in this month
            const explicitStatuses = await db
                .select()
                .from(userMealStatus)
                .where(and(
                    inArray(userMealStatus.studentId, studentIds),
                    gte(userMealStatus.date, startDate),
                    lte(userMealStatus.date, endDate)
                ));

            // Group explicit statuses by studentId_date_mealType
            const statusMap: Record<string, string> = {};
            explicitStatuses.forEach(s => {
                const key = `${s.studentId}_${s.date.toISOString().split('T')[0]}_${s.mealType}`;
                statusMap[key] = s.status;
            });

            const billsToUpsert = [];

            for (const student of studentHalls) {
                let mealTotalCost = 0;

                // Iterate through each day of the month using UTC
                for (let d = new Date(startDate); d <= endDate; d.setUTCDate(d.getUTCDate() + 1)) {
                    const dateStr = d.toISOString().split('T')[0];
                    const dailyKey = `${student.hallId}_${dateStr}`;
                    const dailyCosts = dailyCostsMap[dailyKey];

                    const prices = {
                        breakfast: dailyCosts?.breakfastCost ?? student.breakfastCost,
                        lunch: dailyCosts?.lunchCost ?? student.lunchCost,
                        dinner: dailyCosts?.dinnerCost ?? student.dinnerCost,
                    };

                    (['breakfast', 'lunch', 'dinner'] as const).forEach(type => {
                        const statusKey = `${student.studentId}_${dateStr}_${type}`;
                        const status = statusMap[statusKey];

                        if (status === 'on' || (!status && student.mealDefaultStatus === 'on')) {
                            mealTotalCost += prices[type];
                        }
                    });
                }

                const otherCostsTotal = Object.values(student.otherCharges as Record<string, number>).reduce((acc, curr) => acc + curr, 0);
                const totalAmount = student.hallCharge + mealTotalCost + otherCostsTotal;

                // 5. Prepare data for upsert
                billsToUpsert.push({
                    studentId: student.studentId,
                    month,
                    year,
                    hallCost: student.hallCharge,
                    mealCost: mealTotalCost,
                    otherCosts: otherCostsTotal,
                    totalAmount,
                });
            }

            // 6. Perform Upserts (Drizzle doesn't have a clean multi-upsert with composite keys for Postgres easily without conflict targeting)
            // For simplicity and correctness with existing schema, we'll do them in a loop but with optimized queries
            const results = [];
            for (const bill of billsToUpsert) {
                const existing = await db
                    .select()
                    .from(monthlyBills)
                    .where(and(
                        eq(monthlyBills.studentId, bill.studentId),
                        eq(monthlyBills.month, bill.month),
                        eq(monthlyBills.year, bill.year)
                    ))
                    .limit(1);

                if (existing.length > 0) {
                    const res = await db.update(monthlyBills).set(bill).where(eq(monthlyBills.id, existing[0].id)).returning();
                    results.push(res[0]);
                } else {
                    const res = await db.insert(monthlyBills).values(bill).returning();
                    results.push(res[0]);
                }
            }

            await audit.create(user.userId, 'billing', 'batch', { count: results.length, month, year });

            return successResponse({
                message: `${results.length} bills processed for ${month} ${year}`,
                bills: results,
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// GET student's bills
export async function GET(request: NextRequest) {
    return withRole(request, ['student', 'super_admin'], async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const studentId = searchParams.get('studentId') || user.userId;

            // Only super_admin, hall_admin or the student themselves can view their bills
            if (user.role !== 'super_admin' && user.role !== 'hall_admin' && studentId !== user.userId) {
                return errorResponse('Forbidden', 403);
            }

            const bills = await db
                .select()
                .from(monthlyBills)
                .where(eq(monthlyBills.studentId, studentId))
                .orderBy(sql`${monthlyBills.year} DESC, ${monthlyBills.month} DESC`);

            return successResponse({ bills });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
