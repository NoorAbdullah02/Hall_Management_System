import { NextRequest } from 'next/server';
import { withAuth } from '@/middleware/rbac';
import { successResponse } from '@/lib/responses';
import { getUserById } from '@/lib/auth';

export async function GET(request: NextRequest) {
    return withAuth(request, async (req, user) => {
        const fullUser = await getUserById(user.userId);
        return successResponse({ user: fullUser });
    });
}
