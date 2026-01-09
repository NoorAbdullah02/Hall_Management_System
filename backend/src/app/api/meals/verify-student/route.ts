import { NextRequest } from 'next/server';
import { db } from '@/db';
import { userMealStatus, users } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { verifyStudentQRSchema } from '@/lib/validations';
import { successResponse, errorResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

// POST verify student unique meal QR
export async function POST(request: NextRequest) {
    return withRole(request, ['meal_admin', 'super_admin', 'hall_admin'], async (req, user) => {
        try {
            const body = await request.json();
            const parsed = verifyStudentQRSchema.safeParse(body);

            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { qrToken } = parsed.data;

            // Find meal status record by token
            const mealStatus = await db
                .select({
                    id: userMealStatus.id,
                    studentId: userMealStatus.studentId,
                    mealType: userMealStatus.mealType,
                    date: userMealStatus.date,
                    isScanned: userMealStatus.isScanned,
                    status: userMealStatus.status,
                })
                .from(userMealStatus)
                .where(eq(userMealStatus.qrToken, qrToken))
                .limit(1);

            if (mealStatus.length === 0) {
                return errorResponse('Invalid or non-existent QR token', 404);
            }

            if (mealStatus[0].status !== 'on') {
                return errorResponse('This meal is marked as OFF', 400);
            }

            if (mealStatus[0].isScanned) {
                return errorResponse('This QR code has already been used', 400);
            }

            // Verify if it's for today (optional but good for security)
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const mealDate = new Date(mealStatus[0].date);
            mealDate.setHours(0, 0, 0, 0);

            if (mealDate.getTime() !== today.getTime()) {
                return errorResponse('This QR code is for a different date', 400);
            }

            // Mark as scanned
            const updated = await db
                .update(userMealStatus)
                .set({
                    isScanned: true,
                    scannedAt: new Date(),
                    scannedBy: user.userId,
                })
                .where(eq(userMealStatus.id, mealStatus[0].id))
                .returning();

            // Fetch student info for response
            const student = await db
                .select({ name: users.name })
                .from(users)
                .where(eq(users.id, mealStatus[0].studentId))
                .limit(1);

            await audit.scanMeal(user.userId, mealStatus[0].studentId, mealStatus[0].mealType);

            return successResponse({
                message: 'Meal verified successfully',
                studentName: student[0]?.name || 'Unknown student',
                mealType: mealStatus[0].mealType,
                scannedAt: updated[0].scannedAt,
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
