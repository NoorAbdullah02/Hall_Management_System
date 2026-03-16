import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, extractToken, getUserById, JWTPayload } from '@/lib/auth';

export type Role = 'super_admin' | 'hall_admin' | 'floor_admin' | 'meal_admin' | 'student';

export interface AuthenticatedRequest extends NextRequest {
    user?: {
        id: string;
        email: string;
        role: Role;
        name?: string;
    };
}

// Role hierarchy - higher index = more permissions
const ROLE_HIERARCHY: Role[] = ['student', 'meal_admin', 'floor_admin', 'hall_admin', 'super_admin'];

export function hasRole(userRole: Role, requiredRole: Role): boolean {
    const userIndex = ROLE_HIERARCHY.indexOf(userRole);
    const requiredIndex = ROLE_HIERARCHY.indexOf(requiredRole);
    return userIndex >= requiredIndex;
}

export function isAdmin(role: Role): boolean {
    return ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin'].includes(role);
}

export function isSuperAdmin(role: Role): boolean {
    return role === 'super_admin';
}

// Middleware to verify authentication
export async function withAuth(
    request: NextRequest,
    handler: (req: AuthenticatedRequest, user: JWTPayload) => Promise<NextResponse>
): Promise<NextResponse> {
    try {
        const authHeader = request.headers.get('authorization');
        const token = extractToken(authHeader);

        if (!token) {
            return NextResponse.json(
                { success: false, error: 'Authentication required' },
                { status: 401 }
            );
        }

        const payload = verifyToken(token);
        if (!payload) {
            return NextResponse.json(
                { success: false, error: 'Invalid or expired token' },
                { status: 401 }
            );
        }

        // Verify user still exists and is active
        const user = await getUserById(payload.userId);
        if (!user || !user.isActive) {
            return NextResponse.json(
                { success: false, error: 'User not found or inactive' },
                { status: 401 }
            );
        }

        // Update payload with current role from database to handle role changes
        payload.role = user.role;

        return handler(request as AuthenticatedRequest, payload);
    } catch (error) {
        console.error('withAuth error:', error);
        return NextResponse.json(
            { success: false, error: 'Authentication server error' },
            { status: 500 }
        );
    }
}

// Middleware to require specific roles
export async function withRole(
    request: NextRequest,
    allowedRoles: Role[],
    handler: (req: AuthenticatedRequest, user: JWTPayload) => Promise<NextResponse>
): Promise<NextResponse> {
    return withAuth(request, async (req, user) => {
        if (!allowedRoles.includes(user.role as Role)) {
            return NextResponse.json(
                { error: 'Insufficient permissions' },
                { status: 403 }
            );
        }
        return handler(req, user);
    });
}

// Middleware for admin-only routes
export async function withAdmin(
    request: NextRequest,
    handler: (req: AuthenticatedRequest, user: JWTPayload) => Promise<NextResponse>
): Promise<NextResponse> {
    return withRole(
        request,
        ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin'],
        handler
    );
}

// Middleware for super admin only
export async function withSuperAdmin(
    request: NextRequest,
    handler: (req: AuthenticatedRequest, user: JWTPayload) => Promise<NextResponse>
): Promise<NextResponse> {
    return withRole(request, ['super_admin'], handler);
}
