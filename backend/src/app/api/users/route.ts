import { NextRequest } from 'next/server';
import { db } from '@/db';
import { users, seats, floors, rooms, userMealStatus } from '@/db/schema';
import { eq, and, ne, desc, ilike, or, isNull } from 'drizzle-orm';
import { withRole, withSuperAdmin } from '@/middleware/rbac';
import { successResponse, errorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

const SUPER_ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL || 'superadmin@hall.com';

// GET all users (admin only)
export async function GET(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin'], async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const role = searchParams.get('role');
            const search = searchParams.get('search');
            const unassigned = searchParams.get('unassigned') === 'true';
            const dateStr = searchParams.get('date');
            const targetDate = dateStr ? new Date(dateStr) : null;
            if (targetDate) targetDate.setHours(0, 0, 0, 0);

            let query = db
                .select({
                    id: users.id,
                    email: users.email,
                    name: users.name,
                    phone: users.phone,
                    role: users.role,
                    profileImage: users.profileImage,
                    isActive: users.isActive,
                    isApproved: users.isApproved,
                    mealDefaultStatus: users.mealDefaultStatus,
                    createdAt: users.createdAt,
                    seatNumber: seats.seatNumber,
                    roomNumber: rooms.roomNumber,
                    floorName: floors.name,
                    floorNumber: floors.floorNumber,
                })
                .from(users)
                .leftJoin(seats, eq(users.id, seats.studentId))
                .leftJoin(rooms, eq(seats.roomId, rooms.id))
                .leftJoin(floors, or(eq(rooms.floorId, floors.id), eq(users.id, floors.adminId)))
                .where(and(
                    ne(users.email, SUPER_ADMIN_EMAIL),
                    role ? eq(users.role, role as any) : undefined,
                    unassigned ? and(eq(users.role, 'student'), isNull(seats.id)) : undefined
                ))
                .orderBy(desc(users.createdAt));

            let allUsers = await query;

            // If date is provided, fetch meal statuses
            let statusesMap: Record<string, string> = {};
            if (targetDate) {
                const explicitStatuses = await db
                    .select()
                    .from(userMealStatus)
                    .where(eq(userMealStatus.date, targetDate));

                // Group by studentId. If any meal is 'on', we'll consider it 'on' for simplicity in the list
                explicitStatuses.forEach(s => {
                    if (s.status === 'on') {
                        statusesMap[s.studentId] = 'on';
                    } else if (!statusesMap[s.studentId]) {
                        statusesMap[s.studentId] = 'off';
                    }
                });
            }

            // Search filtering
            if (search) {
                const s = search.toLowerCase();
                allUsers = allUsers.filter(u =>
                    u.name.toLowerCase().includes(s) ||
                    u.email.toLowerCase().includes(s)
                );
            }

            // Format the response to match expected structure
            const formattedUsers = allUsers.map(u => ({
                id: u.id,
                email: u.email,
                name: u.name,
                phone: u.phone,
                role: u.role,
                profileImage: u.profileImage,
                isActive: u.isActive,
                isApproved: u.isApproved,
                createdAt: u.createdAt,
                seat: u.seatNumber,
                room: u.roomNumber,
                mealStatus: targetDate ? (statusesMap[u.id] || u.mealDefaultStatus) : undefined,
                assignedFloor: u.role === 'floor_admin' ? {
                    name: u.floorName,
                    floorNumber: u.floorNumber
                } : null
            }));

            return successResponse({ users: formattedUsers });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
