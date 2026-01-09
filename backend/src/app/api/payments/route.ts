import { NextRequest } from 'next/server';
import { db } from '@/db';
import { payments, receipts, users } from '@/db/schema';
import { eq, desc } from 'drizzle-orm';
import { withAuth, withRole } from '@/middleware/rbac';
import { createPaymentSchema, verifyPaymentSchema } from '@/lib/validations';
import { successResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

// GET all payments
export async function GET(request: NextRequest) {
    return withAuth(request, async (req, user) => {
        try {
            const allPayments = await db
                .select({
                    id: payments.id,
                    studentId: payments.studentId,
                    amount: payments.amount,
                    month: payments.month,
                    year: payments.year,
                    status: payments.status,
                    transactionId: payments.transactionId,
                    verifiedBy: payments.verifiedBy,
                    verifiedAt: payments.verifiedAt,
                    createdAt: payments.createdAt,
                    studentName: users.name,
                    studentEmail: users.email,
                })
                .from(payments)
                .leftJoin(users, eq(payments.studentId, users.id))
                .where(user.role === 'student' ? eq(payments.studentId, user.userId) : undefined)
                .orderBy(desc(payments.createdAt));

            // Get receipts for each payment (many-to-one, so join would duplicate payment rows or require json_agg)
            // Keeping this part for now but optimized for students
            const paymentsWithDetails = await Promise.all(
                allPayments.map(async (payment) => {
                    const receiptList = await db
                        .select({ id: receipts.id, imageUrl: receipts.imageUrl })
                        .from(receipts)
                        .where(eq(receipts.paymentId, payment.id));

                    return {
                        ...payment,
                        student: { id: payment.studentId, name: payment.studentName, email: payment.studentEmail },
                        receipts: receiptList,
                    };
                })
            );

            return successResponse({ payments: paymentsWithDetails });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// POST create payment
export async function POST(request: NextRequest) {
    return withRole(request, ['student'], async (req, user) => {
        try {
            const body = await request.json();

            const parsed = createPaymentSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { amount, month, year, transactionId } = parsed.data;

            const newPayment = await db
                .insert(payments)
                .values({
                    studentId: user.userId,
                    amount,
                    month,
                    year,
                    transactionId,
                    status: 'pending',
                })
                .returning();

            await audit.create(user.userId, 'payments', newPayment[0].id, { amount, month, year });

            return successResponse({ payment: newPayment[0] }, 201);
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
