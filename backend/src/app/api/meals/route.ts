import { NextRequest } from 'next/server';
import { db } from '@/db';
import { mealQr, mealScans, users, halls } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { generateMealQrSchema, scanMealQrSchema } from '@/lib/validations';
import { successResponse, errorResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { generateMealQR, parseQRData, isQRExpired, verifyQRSignature } from '@/lib/qr';
import { sendEmail, mealScanConfirmationEmail } from '@/lib/brevo';
import { audit } from '@/lib/audit';

// GET meal QR codes
export async function GET(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin', 'student'], async () => {
        try {
            const { searchParams } = new URL(request.url);
            const hallId = searchParams.get('hallId');
            const date = searchParams.get('date');

            let conditions = [];
            if (hallId) conditions.push(eq(mealQr.hallId, hallId));

            const qrCodes = await db
                .select({
                    id: mealQr.id,
                    hallId: mealQr.hallId,
                    date: mealQr.date,
                    mealType: mealQr.mealType,
                    qrCode: mealQr.qrCode,
                    expiresAt: mealQr.expiresAt,
                    createdAt: mealQr.createdAt,
                })
                .from(mealQr)
                .orderBy(mealQr.createdAt);

            return successResponse({ qrCodes });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// POST generate meal QR
export async function POST(request: NextRequest) {
    return withRole(request, ['meal_admin', 'super_admin'], async (req, user) => {
        try {
            const body = await request.json();

            const parsed = generateMealQrSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { hallId, date, mealType, expiryMinutes } = parsed.data;

            // Verify hall exists
            const hall = await db.select().from(halls).where(eq(halls.id, hallId)).limit(1);
            if (hall.length === 0) {
                return errorResponse('Hall not found', 404);
            }

            // Generate QR
            const qr = await generateMealQR(hallId, mealType, new Date(date).toISOString(), expiryMinutes);

            // Save to database
            const newQr = await db
                .insert(mealQr)
                .values({
                    hallId,
                    date: new Date(date),
                    mealType,
                    qrCode: qr.qrCode,
                    qrData: qr.qrData,
                    expiresAt: qr.expiresAt,
                    createdBy: user.userId,
                })
                .returning();

            await audit.generateQR(user.userId, 'meal', { hallId, mealType, date });

            return successResponse({ qr: newQr[0] }, 201);
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
