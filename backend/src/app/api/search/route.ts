import { NextRequest } from 'next/server';
import { db } from '@/db';
import { users, halls, floors, rooms, complaints, payments, mealScans, searchLogs } from '@/db/schema';
import { ilike, or, eq, desc } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { searchSchema } from '@/lib/validations';
import { successResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

// GET global search
export async function GET(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin'], async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const query = searchParams.get('query') || '';
            const type = searchParams.get('type') || 'all';

            if (!query || query.length < 1) {
                return successResponse({ results: [], total: 0 });
            }

            const searchPattern = `%${query}%`;
            const results: Record<string, unknown[]> = {};
            let total = 0;

            // Search users
            if (type === 'all' || type === 'users' || type === 'students' || type === 'admins') {
                const userResults = await db
                    .select({
                        id: users.id,
                        name: users.name,
                        email: users.email,
                        role: users.role,
                        isActive: users.isActive,
                    })
                    .from(users)
                    .where(
                        or(
                            ilike(users.name, searchPattern),
                            ilike(users.email, searchPattern)
                        )
                    )
                    .limit(20);

                let filteredUsers = userResults;
                if (type === 'students') {
                    filteredUsers = userResults.filter(u => u.role === 'student');
                } else if (type === 'admins') {
                    filteredUsers = userResults.filter(u => u.role !== 'student');
                }

                results.users = filteredUsers;
                total += filteredUsers.length;
            }

            // Search halls
            if (type === 'all' || type === 'halls') {
                const hallResults = await db
                    .select({ id: halls.id, name: halls.name, address: halls.address })
                    .from(halls)
                    .where(
                        or(
                            ilike(halls.name, searchPattern),
                            ilike(halls.address, searchPattern)
                        )
                    )
                    .limit(10);

                results.halls = hallResults;
                total += hallResults.length;
            }

            // Search floors
            if (type === 'all' || type === 'floors') {
                const floorResults = await db
                    .select({ id: floors.id, floorNumber: floors.floorNumber, name: floors.name, hallId: floors.hallId })
                    .from(floors)
                    .where(ilike(floors.name, searchPattern))
                    .limit(10);

                results.floors = floorResults;
                total += floorResults.length;
            }

            // Search rooms
            if (type === 'all' || type === 'rooms') {
                const roomResults = await db
                    .select({ id: rooms.id, roomNumber: rooms.roomNumber, floorId: rooms.floorId, capacity: rooms.capacity })
                    .from(rooms)
                    .where(ilike(rooms.roomNumber, searchPattern))
                    .limit(10);

                results.rooms = roomResults;
                total += roomResults.length;
            }

            // Search complaints
            if (type === 'all' || type === 'complaints') {
                const complaintResults = await db
                    .select({ id: complaints.id, title: complaints.title, status: complaints.status, createdAt: complaints.createdAt })
                    .from(complaints)
                    .where(
                        or(
                            ilike(complaints.title, searchPattern),
                            ilike(complaints.description, searchPattern)
                        )
                    )
                    .limit(10);

                results.complaints = complaintResults;
                total += complaintResults.length;
            }

            // Log search
            await db.insert(searchLogs).values({
                userId: user.userId,
                query,
                filters: { type },
                resultsCount: total,
            });

            await audit.search(user.userId, query, total);

            return successResponse({ results, total, query, type });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
