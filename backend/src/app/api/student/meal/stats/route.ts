import { NextRequest } from 'next/server';
import { db } from '@/db';
import { userMealStatus } from '@/db/schema';
import { eq, and, count } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { successResponse, serverErrorResponse } from '@/lib/responses';

export async function GET(request: NextRequest) {
    return withRole(request, ['student', 'super_admin'], async (req, user) => {
        try {
            const studentId = user.userId;

            // Get total active plans (status = 'on')
            const activePlansRes = await db
                .select({ value: count() })
                .from(userMealStatus)
                .where(and(
                    eq(userMealStatus.studentId, studentId),
                    eq(userMealStatus.status, 'on')
                ));

            // Get total verified scans (isScanned = true)
            const verifiedScansRes = await db
                .select({ value: count() })
                .from(userMealStatus)
                .where(and(
                    eq(userMealStatus.studentId, studentId),
                    eq(userMealStatus.isScanned, true)
                ));

            return successResponse({
                stats: {
                    activePlans: activePlansRes[0].value,
                    verifiedScans: verifiedScansRes[0].value
                }
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
