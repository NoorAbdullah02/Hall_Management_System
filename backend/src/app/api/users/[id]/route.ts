import { NextRequest } from 'next/server';
import { db } from '@/db';
import { users, seats, rooms, floors, halls } from '@/db/schema';
import { eq, or } from 'drizzle-orm';
import { withSuperAdmin, withRole, withAuth } from '@/middleware/rbac';
import { successResponse, notFoundResponse, errorResponse, serverErrorResponse, forbiddenResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

const SUPER_ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL || 'superadmin@hall.com';

interface RouteParams {
    params: Promise<{ id: string }>;
}

// GET single user
export async function GET(request: NextRequest, { params }: RouteParams) {
    const { id } = await params;

    return withAuth(request, async (req, authUser) => {
        // Allow if:
        // 1. User is accessing their own profile
        // 2. User has administrative role
        const canAccess =
            authUser.userId === id ||
            ['super_admin', 'hall_admin', 'floor_admin'].includes(authUser.role);

        if (!canAccess) {
            return forbiddenResponse('Insufficient permissions to view this profile');
        }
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
                    isApproved: users.isApproved,
                    studentId: users.studentId,
                    createdAt: users.createdAt,
                    seatNumber: seats.seatNumber,
                    roomNumber: rooms.roomNumber,
                    floorId: floors.id,
                    floorName: floors.name,
                    floorNumber: floors.floorNumber,
                    hallId: halls.id,
                    hallName: halls.name,
                })
                .from(users)
                .leftJoin(seats, eq(users.id, seats.studentId))
                .leftJoin(rooms, eq(seats.roomId, rooms.id))
                .leftJoin(floors, eq(rooms.floorId, floors.id))
                .leftJoin(halls, eq(floors.hallId, halls.id))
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
            const allowedFields = ['name', 'phone', 'isActive', 'isApproved', 'profileImage', 'role'];
            const updateData: Record<string, any> = { updatedAt: new Date() };

            for (const field of allowedFields) {
                if (body[field] !== undefined) {
                    // Only super admin can change roles and approval status
                    if ((field === 'role' || field === 'isApproved') && authUser.role !== 'super_admin') continue;
                    console.log(`[USER_UPDATE] Updating field ${field} for user ${id} to:`, body[field]);
                    updateData[field] = body[field];
                }
            }

            console.log(`[USER_UPDATE] Final update data for user ${id}:`, updateData);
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
