import { NextRequest } from 'next/server';
import { db } from '@/db';
import { notifications } from '@/db/schema';
import { eq, desc } from 'drizzle-orm';
import { withAuth } from '@/middleware/rbac';
import { successResponse, serverErrorResponse } from '@/lib/responses';

// GET user notifications
export async function GET(request: NextRequest) {
    return withAuth(request, async (req, user) => {
        try {
            const userNotifications = await db
                .select()
                .from(notifications)
                .where(eq(notifications.userId, user.userId))
                .orderBy(desc(notifications.createdAt))
                .limit(50);

            const unreadCount = userNotifications.filter(n => !n.isRead).length;

            return successResponse({
                notifications: userNotifications,
                unreadCount,
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// PUT mark notifications as read
export async function PUT(request: NextRequest) {
    return withAuth(request, async (req, user) => {
        try {
            const body = await request.json();
            const { ids } = body; // Array of notification IDs to mark as read

            if (ids && Array.isArray(ids)) {
                for (const id of ids) {
                    await db
                        .update(notifications)
                        .set({ isRead: true })
                        .where(eq(notifications.id, id));
                }
            } else {
                // Mark all as read
                await db
                    .update(notifications)
                    .set({ isRead: true })
                    .where(eq(notifications.userId, user.userId));
            }

            return successResponse({ message: 'Notifications marked as read' });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
