import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { loginSchema } from '@/lib/validations';
import { verifyPassword, generateToken } from '@/lib/auth';
import { successResponse, errorResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();

        // Validate input
        const parsed = loginSchema.safeParse(body);
        if (!parsed.success) {
            return validationErrorResponse(parsed.error);
        }

        const { email, password } = parsed.data;

        // Find user
        const user = await db
            .select()
            .from(users)
            .where(eq(users.email, email))
            .limit(1);

        if (user.length === 0) {
            return errorResponse('Invalid email or password', 401);
        }

        const foundUser = user[0];

        // Check if active
        if (!foundUser.isActive) {
            return errorResponse('Account is deactivated', 401);
        }

        // Verify password
        const isValid = await verifyPassword(password, foundUser.password);
        if (!isValid) {
            return errorResponse('Invalid email or password', 401);
        }

        // Generate token
        const token = generateToken({
            userId: foundUser.id,
            email: foundUser.email,
            role: foundUser.role,
        });

        // Log audit
        const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
        await audit.login(foundUser.id, ip);

        return successResponse({
            token,
            user: {
                id: foundUser.id,
                email: foundUser.email,
                name: foundUser.name,
                role: foundUser.role,
                profileImage: foundUser.profileImage,
            },
        });
    } catch (error) {
        return serverErrorResponse(error);
    }
}
