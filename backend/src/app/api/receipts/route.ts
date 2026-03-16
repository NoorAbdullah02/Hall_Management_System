import { NextRequest } from 'next/server';
import { db } from '@/db';
import { receipts, payments } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { withAuth } from '@/middleware/rbac';
import { successResponse, errorResponse, notFoundResponse, serverErrorResponse } from '@/lib/responses';
import { uploadImage } from '@/lib/cloudinary';

// POST upload receipt
export async function POST(request: NextRequest) {
    return withAuth(request, async (req, user) => {
        try {
            const formData = await request.formData();
            const paymentId = formData.get('paymentId') as string;
            const file = formData.get('file') as File;

            if (!paymentId) {
                return errorResponse('Payment ID is required', 400);
            }

            if (!file) {
                return errorResponse('Receipt file is required', 400);
            }

            // Verify payment exists and belongs to user (if student)
            const payment = await db
                .select()
                .from(payments)
                .where(eq(payments.id, paymentId))
                .limit(1);

            if (payment.length === 0) {
                return notFoundResponse('Payment');
            }

            if (user.role === 'student' && payment[0].studentId !== user.userId) {
                return errorResponse('You can only upload receipts for your own payments', 403);
            }

            // Upload to Cloudinary
            const buffer = Buffer.from(await file.arrayBuffer());
            const uploadResult = await uploadImage(
                buffer,
                `receipt_${paymentId}_${Date.now()}`,
                'receipts'
            );

            // Save receipt record
            const newReceipt = await db
                .insert(receipts)
                .values({
                    paymentId,
                    imageUrl: uploadResult.url,
                })
                .returning();

            return successResponse({ receipt: newReceipt[0] }, 201);
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
