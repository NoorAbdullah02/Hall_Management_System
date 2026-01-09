import { NextRequest } from 'next/server';
import { db } from '@/db';
import { users } from '@/db/schema';
import { eq, or } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { z } from 'zod';
import { successResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { hashPassword } from '@/lib/auth'; // Ensure this utility is exported or duplicate hash logic
import { audit } from '@/lib/audit';

const bulkImportSchema = z.object({
    users: z.array(z.object({
        name: z.string().min(1),
        email: z.string().email(),
        role: z.enum(['student', 'hall_admin', 'floor_admin', 'meal_admin']),
        password: z.string().min(6).optional(), // Optional, default to '123456'
        phone: z.string().optional(),
    })).min(1),
});

export async function POST(request: NextRequest) {
    return withRole(request, ['super_admin'], async (req, user) => {
        try {
            const body = await request.json();
            const parsed = bulkImportSchema.safeParse(body);

            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const importUsers = parsed.data.users;
            const results = {
                success: 0,
                failed: 0,
                errors: [] as string[],
            };

            const createdUserIds: string[] = [];
            const defaultHash = await hashPassword('123456'); // Default password for bulk import

            // Process sequentially to handle errors individually (or use Promise.allSettled with transaction for speed if needed)
            // For robustness, we check duplicates first

            for (const userData of importUsers) {
                try {
                    // Check if email exists
                    const existingCalls = await db.select().from(users).where(eq(users.email, userData.email));
                    if (existingCalls.length > 0) {
                        results.failed++;
                        results.errors.push(`Email ${userData.email} already exists`);
                        continue;
                    }

                    const newUser = await db.insert(users).values({
                        name: userData.name,
                        email: userData.email,
                        password: userData.password ? await hashPassword(userData.password) : defaultHash,
                        role: userData.role,
                        phone: userData.phone || null,
                        isActive: true, // Default to active
                    }).returning();

                    if (newUser) {
                        results.success++;
                        createdUserIds.push(newUser[0].id);
                    }
                } catch (err: any) {
                    results.failed++;
                    results.errors.push(`Failed to import ${userData.email}: ${err.message}`);
                }
            }

            if (createdUserIds.length > 0) {
                await audit.create(user.userId, 'users', 'bulk_import', {
                    count: createdUserIds.length,
                    failed: results.failed
                });
            }

            return successResponse({
                results,
                message: `Import complete. Success: ${results.success}, Failed: ${results.failed}`
            });

        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
