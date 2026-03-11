import { NextRequest } from 'next/server';
import { db } from '@/db';
import { userMealStatus, users } from '@/db/schema';
import { eq, and, sql, gte, lte } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { toggleMealSchema } from '@/lib/validations';
import { successResponse, errorResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';
import { v4 as uuidv4 } from 'uuid';

// POST toggle meal ON/OFF (Whole Day)
export async function POST(request: NextRequest) {
    return withRole(request, ['student', 'super_admin'], async (req, user) => {
        try {
            const body = await request.json();
            const parsed = toggleMealSchema.safeParse(body);

            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { date, status, mealType: specificMealType } = parsed.data;
            const targetDate = new Date(date);
            targetDate.setUTCHours(0, 0, 0, 0);

            const now = new Date();
            const tomorrow = new Date(now);
            tomorrow.setDate(now.getUTCDate() + 1);
            tomorrow.setUTCHours(0, 0, 0, 0);

            // Deadline check: Everyday at night 8:30 PM mill on off is closed for tomorrow
            if (targetDate.getTime() === tomorrow.getTime()) {
                const deadline = new Date(now);
                deadline.setUTCHours(14, 30, 0, 0); // 8:30 PM UTC+6 is 2:30 PM UTC
                if (now > deadline) {
                    return errorResponse('Meal toggle closed for tomorrow after 8:30 PM (UTC+6)', 400);
                }
            } else if (targetDate.getTime() <= new Date(now).setUTCHours(0, 0, 0, 0)) {
                return errorResponse('Cannot toggle meals for today or past dates', 400);
            }

            const mealTypes: ('breakfast' | 'lunch' | 'dinner')[] = specificMealType ? [specificMealType] : ['breakfast', 'lunch', 'dinner'];
            const results = await db.transaction(async (tx) => {
                const txResults = [];
                for (const mType of mealTypes) {
                    // Check if record already exists
                    const existing = await tx
                        .select()
                        .from(userMealStatus)
                        .where(and(
                            eq(userMealStatus.studentId, user.userId),
                            eq(userMealStatus.date, targetDate),
                            eq(userMealStatus.mealType, mType)
                        ))
                        .limit(1);

                    if (existing.length > 0) {
                        // Cannot toggle if already scanned
                        if (existing[0].isScanned) {
                            txResults.push(existing[0]);
                            continue;
                        }

                        const res = await tx
                            .update(userMealStatus)
                            .set({
                                status,
                                qrToken: status === 'on' ? (existing[0].qrToken || uuidv4()) : null,
                                updatedAt: new Date(),
                            })
                            .where(eq(userMealStatus.id, existing[0].id))
                            .returning();
                        txResults.push(res[0]);
                    } else {
                        const res = await tx
                            .insert(userMealStatus)
                            .values({
                                studentId: user.userId,
                                date: targetDate,
                                mealType: mType,
                                status,
                                qrToken: status === 'on' ? uuidv4() : null,
                            })
                            .returning();
                        txResults.push(res[0]);
                    }
                }
                return txResults;
            });

            await audit.toggleMeal(user.userId, specificMealType || 'whole_day', date.toISOString(), status);

            return successResponse({ mealStatus: results, targetDate });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// GET meal status/tokens
export async function GET(request: NextRequest) {
    return withRole(request, ['student', 'super_admin', 'hall_admin', 'floor_admin', 'meal_admin'], async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const dateStr = searchParams.get('date');
            const startDateStr = searchParams.get('startDate');
            const endDateStr = searchParams.get('endDate');
            const studentId = searchParams.get('studentId') || user.userId;

            // Students can only see their own status
            const finalStudentId = user.role === 'student' ? user.userId : studentId;

            if (startDateStr && endDateStr) {
                const startDate = new Date(startDateStr);
                const endDate = new Date(endDateStr);
                startDate.setHours(0, 0, 0, 0);
                endDate.setHours(23, 59, 59, 999);

                const statusList = await db
                    .select()
                    .from(userMealStatus)
                    .where(and(
                        eq(userMealStatus.studentId, finalStudentId),
                        gte(userMealStatus.date, startDate),
                        lte(userMealStatus.date, endDate)
                    ))
                    .orderBy(userMealStatus.date);

                return successResponse({ mealStatus: statusList, startDate, endDate });
            }

            const targetDate = dateStr ? new Date(dateStr) : new Date();
            targetDate.setUTCHours(0, 0, 0, 0);

            const statusList = await db
                .select()
                .from(userMealStatus)
                .where(and(
                    eq(userMealStatus.studentId, finalStudentId),
                    eq(userMealStatus.date, targetDate)
                ));

            // If no record exists and it's a student, return the default preference
            if (statusList.length === 0) {
                const student = await db
                    .select({ mealDefaultStatus: users.mealDefaultStatus })
                    .from(users)
                    .where(eq(users.id, finalStudentId))
                    .limit(1);

                if (student.length > 0) {
                    const defaultStatus = student[0].mealDefaultStatus;
                    const mockedStatus = ['breakfast', 'lunch', 'dinner'].map(type => ({
                        studentId: finalStudentId,
                        date: targetDate,
                        mealType: type,
                        status: defaultStatus,
                        isScanned: false
                    }));
                    return successResponse({ mealStatus: mockedStatus, date: targetDate, isDefault: true });
                }
            }

            return successResponse({ mealStatus: statusList, date: targetDate, isDefault: false });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
