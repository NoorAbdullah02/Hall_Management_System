import { NextRequest } from 'next/server';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { registerSchema } from '@/lib/validations';
import { hashPassword, generateToken, generateStudentId, getUserById } from '@/lib/auth';
import { successResponse, errorResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';
import { sendEmail, registrationConfirmationEmail } from '@/lib/brevo';

const SUPER_ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL || 'superadmin@hall.com';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();

        // Validate input
        const parsed = registerSchema.safeParse(body);
        if (!parsed.success) {
            return validationErrorResponse(parsed.error);
        }

        const { email, password, name, phone, role, floorId } = parsed.data;

        // Prevent super admin registration
        if (email === SUPER_ADMIN_EMAIL) {
            return errorResponse('This email is reserved', 400);
        }

        // Check if email exists
        const existingUser = await db
            .select()
            .from(users)
            .where(eq(users.email, email))
            .limit(1);

        if (existingUser.length > 0) {
            return errorResponse('Email already registered', 400);
        }

        // Special rule: Only 1 meal_admin allowed
        if (role === 'meal_admin') {
            const existingMealAdmin = await db
                .select()
                .from(users)
                .where(and(eq(users.role, 'meal_admin'), eq(users.isActive, true)))
                .limit(1);

            if (existingMealAdmin.length > 0) {
                return errorResponse('A Meal Admin already exists. Only one Meal Admin is allowed.', 400);
            }
        }

        // Floor admin requires floorId
        if (role === 'floor_admin' && !floorId) {
            return errorResponse('Floor ID is required for Floor Admin registration', 400);
        }

        // Hash password
        const hashedPassword = await hashPassword(password);

        // Generate student ID if student
        const studentId = role === 'student' ? await generateStudentId() : null;

        // Create user
        const newUser = await db
            .insert(users)
            .values({
                email,
                password: hashedPassword,
                name,
                phone,
                role,
                studentId,
                isActive: true,
                isApproved: role === 'student' ? true : false,
            })
            .returning();

        const createdUser = newUser[0];

        // Generate token
        const token = generateToken({
            userId: createdUser.id,
            email: createdUser.email,
            role: createdUser.role,
        });

        // Log audit
        await audit.register(createdUser.id, createdUser.role);

        // Send welcome email
        const emailContent = registrationConfirmationEmail(createdUser.name, createdUser.email, createdUser.role);
        await sendEmail({ to: createdUser.email, ...emailContent });

        const fullUser = await getUserById(createdUser.id);

        return successResponse({
            token,
            user: fullUser,
        }, 201);
    } catch (error) {
        return serverErrorResponse(error);
    }
}
