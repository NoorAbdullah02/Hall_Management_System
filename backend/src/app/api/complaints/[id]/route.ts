import { NextRequest } from 'next/server';
import { db } from '@/db';
import { complaints, users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { updateComplaintSchema } from '@/lib/validations';
import { successResponse, notFoundResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { sendEmail, complaintStatusEmail } from '@/lib/brevo';
import { audit } from '@/lib/audit';

interface RouteParams {
    params: Promise<{ id: string }>;
}

// GET single complaint
export async function GET(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin', 'student'], async (req, user) => {
        try {
            const complaint = await db
                .select()
                .from(complaints)
                .where(eq(complaints.id, id))
                .limit(1);

            if (complaint.length === 0) {
                return notFoundResponse('Complaint');
            }

            // Students can only view their own
            if (user.role === 'student' && complaint[0].studentId !== user.userId) {
                return notFoundResponse('Complaint');
            }

            return successResponse({ complaint: complaint[0] });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// PUT update complaint
export async function PUT(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin'], async (req, user) => {
        try {
            const body = await request.json();

            const parsed = updateComplaintSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const existing = await db.select().from(complaints).where(eq(complaints.id, id)).limit(1);
            if (existing.length === 0) {
                return notFoundResponse('Complaint');
            }

            const updateData: Record<string, unknown> = { ...parsed.data, updatedAt: new Date() };
            if (parsed.data.status === 'resolved') {
                updateData.resolvedAt = new Date();
            }

            const updated = await db
                .update(complaints)
                .set(updateData)
                .where(eq(complaints.id, id))
                .returning();

            // Send email notification to student
            const student = await db
                .select({ name: users.name, email: users.email })
                .from(users)
                .where(eq(users.id, existing[0].studentId))
                .limit(1);

            if (student.length > 0 && parsed.data.status) {
                const emailContent = complaintStatusEmail(
                    student[0].name,
                    existing[0].title,
                    parsed.data.status,
                    parsed.data.adminNotes
                );
                await sendEmail({ to: student[0].email, ...emailContent });
            }

            await audit.update(user.userId, 'complaints', id, parsed.data);

            return successResponse({ complaint: updated[0] });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
