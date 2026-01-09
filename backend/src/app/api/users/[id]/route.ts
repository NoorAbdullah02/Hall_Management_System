import { NextRequest } from 'next/server';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { withSuperAdmin, withRole } from '@/middleware/rbac';
import { successResponse, notFoundResponse, errorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

const SUPER_ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL || 'superadmin@hall.com';

interface RouteParams {
    params: Promise<{ id: string }>;
}

// GET single user
export async function GET(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin'], async () => {
        try {
            const user = await db
                .select({
                    id: users.id,
                    email: users.email,
                    name: users.name,
                    phone: users.phone,
                    role: users.role,
                    profileImage: users.profileImage,
                    isActive: users.isActive,
                    createdAt: users.createdAt,
                })
                .from(users)
                .where(eq(users.id, id))
                .limit(1);

            if (user.length === 0) {
                return notFoundResponse('User');
            }

            return successResponse({ user: user[0] });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// PUT update user (deactivate/reactivate)
export async function PUT(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withRole(request, ['super_admin', 'hall_admin'], async (req, authUser) => {
        try {
            const body = await request.json();

            const existing = await db.select().from(users).where(eq(users.id, id)).limit(1);
            if (existing.length === 0) {
                return notFoundResponse('User');
            }

            // Prevent other admins from modifying super admin
            if (existing[0].email === SUPER_ADMIN_EMAIL && authUser.userId !== id) {
                return errorResponse('Only the Super Admin can self-modify their account', 403);
            }

            // If super admin is modifying self, prevent deactivation
            if (existing[0].email === SUPER_ADMIN_EMAIL && body.isActive === false) {
                return errorResponse('Super Admin account cannot be deactivated', 400);
            }

            // Only allow specific fields to be updated
            const allowedFields = ['name', 'phone', 'isActive', 'profileImage'];
            if (authUser.role === 'super_admin') {
                allowedFields.push('role');
            }
            const updateData: Record<string, unknown> = { updatedAt: new Date() };

            for (const field of allowedFields) {
                if (body[field] !== undefined) {
                    updateData[field] = body[field];
                }
            }

            const updated = await db
                .update(users)
                .set(updateData)
                .where(eq(users.id, id))
                .returning({
                    id: users.id,
                    email: users.email,
                    name: users.name,
                    role: users.role,
                    isActive: users.isActive,
                });

            await audit.update(authUser.userId, 'users', id, updateData);

            return successResponse({ user: updated[0] });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// DELETE user (super admin only, special handling for meal_admin)
export async function DELETE(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withSuperAdmin(request, async (req, authUser) => {
        try {
            const existing = await db.select().from(users).where(eq(users.id, id)).limit(1);
            if (existing.length === 0) {
                return notFoundResponse('User');
            }

            // Prevent deleting super admin
            if (existing[0].email === SUPER_ADMIN_EMAIL) {
                return errorResponse('Cannot delete super admin', 403);
            }

            // Special rule: If deleting meal_admin, clear the role for future registration
            const wasMealAdmin = existing[0].role === 'meal_admin';

            await db.delete(users).where(eq(users.id, id));

            await audit.delete(authUser.userId, 'users', id);

            return successResponse({
                message: wasMealAdmin
                    ? 'Meal Admin deleted. A new Meal Admin can now register.'
                    : 'User deleted successfully'
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
