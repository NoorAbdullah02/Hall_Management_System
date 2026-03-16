import { NextRequest } from 'next/server';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { withAuth } from '@/middleware/rbac';
import { successResponse, errorResponse, serverErrorResponse } from '@/lib/responses';
import { uploadImage } from '@/lib/cloudinary';

export async function POST(request: NextRequest) {
    return withAuth(request, async (req, user) => {
        try {
            const formData = await request.formData();
            const file = formData.get('file') as File;

            if (!file) {
                return errorResponse('No file provided', 400);
            }

            const buffer = Buffer.from(await file.arrayBuffer());
            const uploadResult = await uploadImage(
                buffer,
                `profile_${user.userId}_${Date.now()}`,
                'profiles'
            );

            // Update user record
            await db
                .update(users)
                .set({
                    profileImage: uploadResult.url,
                    updatedAt: new Date(),
                })
                .where(eq(users.id, user.userId));

            return successResponse({
                imageUrl: uploadResult.url,
                message: 'Profile image updated successfully'
            });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
