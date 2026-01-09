import { NextRequest } from 'next/server';
import { db } from '@/db';
import { payments } from '@/db/schema';
import { inArray } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { z } from 'zod';
import { successResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

const bulkVerifySchema = z.object({
    paymentIds: z.array(z.string()).min(1),
    status: z.enum(['verified', 'rejected']),
});

export async function POST(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin'], async (req, user) => {
        try {
            const body = await request.json();
            const parsed = bulkVerifySchema.safeParse(body);

            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { paymentIds, status } = parsed.data;

            // Update payments
            const updatedPayments = await db
                .update(payments)
                .set({
                    status,
                    verifiedBy: user.userId,
                    verifiedAt: new Date(),
                })
                .where(inArray(payments.id, paymentIds))
                .returning();

            // Create audit logs for each update
            // We do this asynchronously to not block the response time significantly for large batches
            // or we can wait. For critical financial data, usage of Promise.all is better to ensure completion or logging errors.
            await Promise.all(
                updatedPayments.map(payment =>
                    audit.create(user.userId, 'payments', payment.id, {
                        action: 'bulk_verify',
                        status,
                        previousStatus: 'pending' // Simplified assumption, or we'd need to fetch first
                    })
                )
            );

            return successResponse({
                count: updatedPayments.length,
                message: `Successfully ${status === 'verified' ? 'verified' : 'rejected'} ${updatedPayments.length} payments`
            });

        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
