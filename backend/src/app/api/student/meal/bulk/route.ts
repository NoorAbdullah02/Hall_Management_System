import { NextRequest } from 'next/server';
import { db } from '@/db';
import { userMealStatus } from '@/db/schema';
import { eq, and, inArray } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { successResponse, errorResponse, serverErrorResponse } from '@/lib/responses';
import { v4 as uuidv4 } from 'uuid';

// POST /api/student/meal/bulk - Bulk toggle meals for multiple dates
export async function POST(request: NextRequest) {
    return withRole(request, ['student', 'super_admin'], async (req, user) => {
        try {
            const body = await request.json();
            const { dates, status } = body;

            if (!dates || !Array.isArray(dates) || dates.length === 0) {
                return errorResponse('dates array is required', 400);
            }

            if (!['on', 'off'].includes(status)) {
                return errorResponse('status must be "on" or "off"', 400);
            }

            const now = new Date();
            const deadline = new Date(now);
            deadline.setHours(20, 30, 0, 0); // 8:30 PM deadline

            const tomorrow = new Date(now);
            tomorrow.setDate(now.getDate() + 1);
            tomorrow.setHours(0, 0, 0, 0);

            const results = [];
            const errors = [];

            for (const dateStr of dates) {
                const targetDate = new Date(dateStr);
                targetDate.setHours(0, 0, 0, 0);

                // Validate date is in the future
                if (targetDate.getTime() < tomorrow.getTime()) {
                    errors.push({ date: dateStr, error: 'Cannot toggle meals for today or past dates' });
                    continue;
                }

                // Check deadline for tomorrow
                if (targetDate.getTime() === tomorrow.getTime() && now > deadline) {
                    errors.push({ date: dateStr, error: 'Deadline passed for tomorrow (8:30 PM)' });
                    continue;
                }

                const mealTypes: ('breakfast' | 'lunch' | 'dinner')[] = ['breakfast', 'lunch', 'dinner'];

                for (const mType of mealTypes) {
                    // Check if record exists
                    const existing = await db
                        .select()
                        .from(userMealStatus)
                        .where(and(
                            eq(userMealStatus.studentId, user.userId),
                            eq(userMealStatus.date, targetDate),
                            eq(userMealStatus.mealType, mType)
                        ))
                        .limit(1);

                    if (existing.length > 0) {
                        // Skip if already scanned
                        if (existing[0].isScanned) continue;

                        await db
                            .update(userMealStatus)
                            .set({
                                status,
                                qrToken: status === 'on' ? (existing[0].qrToken || uuidv4()) : null,
                                updatedAt: new Date(),
                            })
                            .where(eq(userMealStatus.id, existing[0].id));
                    } else {
                        await db
                            .insert(userMealStatus)
                            .values({
                                studentId: user.userId,
                                date: targetDate,
                                mealType: mType,
                                status,
                                qrToken: status === 'on' ? uuidv4() : null,
                            });
                    }
                }

                results.push({ date: dateStr, status, success: true });
            }

            return successResponse({
                message: `${results.length} dates updated to ${status}`,
                results,
                errors: errors.length > 0 ? errors : undefined,
            });
        } catch (error) {
            console.error('Bulk meal toggle error:', error);
            return serverErrorResponse(error);
        }
    });
}
