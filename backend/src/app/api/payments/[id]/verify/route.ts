import { NextRequest } from 'next/server';
import { db } from '@/db';
import { payments, users, monthlyBills } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { verifyPaymentSchema } from '@/lib/validations';
import { successResponse, notFoundResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { sendEmail, paymentApprovalEmail } from '@/lib/brevo';
import { audit } from '@/lib/audit';

interface RouteParams {
    params: Promise<{ id: string }>;
}

// PUT verify payment
export async function PUT(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin'], async (req, user) => {
        try {
            const body = await request.json();

            const parsed = verifyPaymentSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { status } = parsed.data;

            const existing = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
            if (existing.length === 0) {
                return notFoundResponse('Payment');
            }

            const updated = await db
                .update(payments)
                .set({
                    status,
                    verifiedBy: user.userId,
                    verifiedAt: new Date(),
                    updatedAt: new Date(),
                })
                .where(eq(payments.id, id))
                .returning();

            // If payment is verified, update the associated bill
            if (status === 'verified' && existing[0].billId) {
                await db
                    .update(monthlyBills)
                    .set({ isPaid: true })
                    .where(eq(monthlyBills.id, existing[0].billId));
            }

            // Send email to student
            const student = await db
                .select({ name: users.name, email: users.email })
                .from(users)
                .where(eq(users.id, existing[0].studentId))
                .limit(1);

            if (student.length > 0) {
                const emailContent = paymentApprovalEmail(
                    student[0].name,
                    existing[0].amount,
                    existing[0].month,
                    status
                );
                await sendEmail({ to: student[0].email, ...emailContent });
            }

            await audit.verifyPayment(user.userId, id, status);

            return successResponse({ payment: updated[0] });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
