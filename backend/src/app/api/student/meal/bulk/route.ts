import { NextRequest } from 'next/server';
import { db } from '@/db';
import { userMealStatus } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { successResponse, validationErrorResponse, serverErrorResponse, errorResponse } from '@/lib/responses';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';

const bulkToggleSchema = z.object({
    dates: z.array(z.string()),
    status: z.enum(['on', 'off']),
});

export async function POST(request: NextRequest) {
    return withRole(request, ['student', 'super_admin'], async (req, user) => {
        try {
            const body = await request.json();
            const parsed = bulkToggleSchema.safeParse(body);

            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { dates, status } = parsed.data;
            const now = new Date();
            const today = new Date(now);
            today.setUTCHours(0, 0, 0, 0);

            const filteredDates = dates.map(d => {
                const date = new Date(d);
                date.setUTCHours(0, 0, 0, 0);
                return date;
            }).filter(date => {
                // Cannot toggle past or today
                return date.getTime() > today.getTime();
            });

            if (filteredDates.length === 0) {
                return errorResponse('No valid future dates provided', 400);
            }

            const results = await db.transaction(async (tx) => {
                const txResults = [];
                for (const targetDate of filteredDates) {
                    // Deadline check for tomorrow
                    const tomorrow = new Date(today);
                    tomorrow.setDate(today.getUTCDate() + 1);
                    if (targetDate.getTime() === tomorrow.getTime()) {
                        const deadline = new Date(now);
                        deadline.setUTCHours(14, 30, 0, 0); // 8:30 PM UTC+6
                        if (now > deadline) continue;
                    }

                    const mealTypes = ['breakfast', 'lunch', 'dinner'] as const;
                    for (const mType of mealTypes) {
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
                            if (existing[0].isScanned) continue;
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
                }
                return txResults;
            });

            return successResponse({ count: results.length, status });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
