import { NextRequest } from 'next/server';
import { db } from '@/db';
import { mealQr, mealScans, users } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { scanMealQrSchema } from '@/lib/validations';
import { successResponse, errorResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { parseQRData, isQRExpired, verifyQRSignature } from '@/lib/qr';
import { sendEmail, mealScanConfirmationEmail } from '@/lib/brevo';
import { audit } from '@/lib/audit';

// POST scan meal QR
export async function POST(request: NextRequest) {
    return withRole(request, ['floor_admin', 'hall_admin', 'super_admin'], async (req, user) => {
        try {
            const body = await request.json();

            const parsed = scanMealQrSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { qrData, studentId } = parsed.data;

            // Parse and validate QR
            const parsedQr = parseQRData(qrData);
            if (!parsedQr) {
                return errorResponse('Invalid QR code', 400);
            }

            if (!verifyQRSignature(parsedQr)) {
                return errorResponse('QR code signature invalid', 400);
            }

            if (isQRExpired(parsedQr)) {
                return errorResponse('QR code has expired', 400);
            }

            if (parsedQr.type !== 'meal') {
                return errorResponse('Invalid QR type', 400);
            }

            // Find the meal QR in database
            const mealQrRecord = await db
                .select()
                .from(mealQr)
                .where(eq(mealQr.qrData, qrData))
                .limit(1);

            if (mealQrRecord.length === 0) {
                return errorResponse('Meal QR not found', 404);
            }

            // Check if student exists
            const student = await db
                .select({ id: users.id, name: users.name, email: users.email })
                .from(users)
                .where(and(eq(users.id, studentId), eq(users.role, 'student')))
                .limit(1);

            if (student.length === 0) {
                return errorResponse('Student not found', 404);
            }

            // Check for duplicate scan
            const existingScan = await db
                .select()
                .from(mealScans)
                .where(and(
                    eq(mealScans.mealQrId, mealQrRecord[0].id),
                    eq(mealScans.studentId, studentId)
                ))
                .limit(1);

            if (existingScan.length > 0) {
                return errorResponse('Student has already scanned this meal', 400);
            }

            // Record scan
            const newScan = await db
                .insert(mealScans)
                .values({
                    mealQrId: mealQrRecord[0].id,
                    studentId,
                    scannedBy: user.userId,
                })
                .returning();

            // Send email notification
            const dateStr = mealQrRecord[0].date.toLocaleDateString();
            const emailContent = mealScanConfirmationEmail(
                student[0].name,
                mealQrRecord[0].mealType,
                dateStr
            );

            await sendEmail({
                to: student[0].email,
                ...emailContent,
            });

            await audit.scanMeal(user.userId, studentId, mealQrRecord[0].mealType);

            return successResponse({
                message: 'Meal scan recorded successfully',
                scan: newScan[0],
                student: student[0],
                mealType: mealQrRecord[0].mealType,
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
