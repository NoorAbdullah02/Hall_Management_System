import { NextRequest } from 'next/server';
import { db } from '@/db';
import { expenses, halls, users } from '@/db/schema';
import { eq, and, desc } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { z } from 'zod';
import { successResponse, validationErrorResponse, serverErrorResponse, errorResponse } from '@/lib/responses';
import { audit } from '@/lib/audit';

// Validation schema for creating an expense
const createExpenseSchema = z.object({
    title: z.string().min(3, 'Title is required'),
    description: z.string().optional(),
    amount: z.number().positive('Amount must be positive'),
    category: z.enum(['repair', 'utility', 'salary', 'other', 'food']),
    hallId: z.string().uuid('Invalid Hall ID'),
    date: z.string().datetime().optional(),
});

// GET all expenses
export async function GET(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin'], async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const hallId = searchParams.get('hallId');

            let whereClause;

            if (user.role === 'super_admin') {
                if (hallId) {
                    whereClause = eq(expenses.hallId, hallId);
                }
            } else if (user.role === 'hall_admin') {
                // If hall_admin, ideally restricting to their hall.
                // For now, if hallId is provided, we use it. 
                // In a stricter system, we would verifying ownership.
                if (hallId) {
                    whereClause = eq(expenses.hallId, hallId);
                } else {
                    // If no hallId provided, returning empty or error? 
                    // Or maybe fetching all expenses from all halls they might manage?
                    // Let's require hallId for clarity or allow filtering by it.
                }
            }

            const results = await db
                .select({
                    id: expenses.id,
                    title: expenses.title,
                    description: expenses.description,
                    amount: expenses.amount,
                    category: expenses.category,
                    date: expenses.date,
                    hallId: expenses.hallId,
                    createdAt: expenses.createdAt,
                    createdBy: {
                        id: users.id,
                        name: users.name
                    }
                })
                .from(expenses)
                .leftJoin(users, eq(expenses.createdBy, users.id))
                .where(whereClause)
                .orderBy(desc(expenses.date));

            return successResponse({ expenses: results });

        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// POST create expense
export async function POST(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin'], async (req, user) => {
        try {
            const body = await request.json();
            const parsed = createExpenseSchema.safeParse(body);

            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { title, description, amount, category, hallId, date } = parsed.data;

            // Optional: Check if hall_admin owns this hallId
            // const isOwner = await checkHallOwnership(user.userId, hallId);
            // if (user.role === 'hall_admin' && !isOwner) return errorResponse('Forbidden', 403);

            const [newExpense] = await db
                .insert(expenses)
                .values({
                    title,
                    description,
                    amount: Math.round(amount),
                    category,
                    hallId,
                    date: date ? new Date(date) : new Date(),
                    createdBy: user.userId,
                })
                .returning();

            await audit.create(user.userId, 'expenses', newExpense.id, { title, amount, hallId });

            return successResponse({ expense: newExpense }, 201);

        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

// DELETE expense
export async function DELETE(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin'], async (req, user) => {
        try {
            const { searchParams } = new URL(request.url);
            const id = searchParams.get('id');

            if (!id) return errorResponse('Expense ID required', 400);

            const expense = await db.query.expenses.findFirst({
                where: eq(expenses.id, id),
            });

            if (!expense) return errorResponse('Expense not found', 404);

            // Permission check: only creator or super_admin can delete
            if (user.role !== 'super_admin' && expense.createdBy !== user.userId) {
                return errorResponse('Forbidden', 403);
            }

            await db.delete(expenses).where(eq(expenses.id, id));
            await audit.delete(user.userId, 'expenses', id);

            return successResponse({ message: 'Expense deleted' });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
