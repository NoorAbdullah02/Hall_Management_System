import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { mealMenus } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { verifyToken } from '@/lib/auth';

// POST /api/meals/cost - Set/Update meal cost for a specific date
export async function POST(req: NextRequest) {
    try {
        const token = req.headers.get('authorization')?.replace('Bearer ', '');
        if (!token) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const authResult = await verifyToken(token);
        if (!authResult || !authResult.userId || !authResult.role) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Only hall_admin and super_admin can update meal costs
        if (!['hall_admin', 'super_admin'].includes(authResult.role)) {
            return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
        }

        const { hallId, date, mealType, mealCost } = await req.json();

        if (!hallId || !date || !mealType || mealCost === undefined) {
            return NextResponse.json({
                error: 'Missing required fields: hallId, date, mealType, mealCost'
            }, { status: 400 });
        }

        if (mealCost < 0) {
            return NextResponse.json({ error: 'Meal cost cannot be negative' }, { status: 400 });
        }

        const targetDate = new Date(date);
        targetDate.setHours(0, 0, 0, 0);

        // Check if menu entry exists
        const [existing] = await db
            .select()
            .from(mealMenus)
            .where(
                and(
                    eq(mealMenus.hallId, hallId),
                    eq(mealMenus.date, targetDate),
                    eq(mealMenus.mealType, mealType as any)
                )
            );

        if (existing) {
            // Update existing cost
            const [updated] = await db
                .update(mealMenus)
                .set({
                    mealCost,
                    updatedAt: new Date(),
                })
                .where(eq(mealMenus.id, existing.id))
                .returning();

            return NextResponse.json({
                success: true,
                message: 'Meal cost updated successfully',
                data: {
                    id: updated.id,
                    hallId: updated.hallId,
                    date: updated.date,
                    mealType: updated.mealType,
                    mealCost: updated.mealCost,
                    previousCost: existing.mealCost,
                },
            });
        } else {
            // Create new entry
            const [created] = await db
                .insert(mealMenus)
                .values({
                    hallId,
                    date: targetDate,
                    mealType: mealType as any,
                    mealCost,
                    items: [],
                })
                .returning();

            return NextResponse.json({
                success: true,
                message: 'Meal cost set successfully',
                data: {
                    id: created.id,
                    hallId: created.hallId,
                    date: created.date,
                    mealType: created.mealType,
                    mealCost: created.mealCost,
                },
            }, { status: 201 });
        }
    } catch (error) {
        console.error('Set/Update meal cost error:', error);
        return NextResponse.json({ error: 'Failed to set meal cost' }, { status: 500 });
    }
}

// GET /api/meals/cost?hallId=uuid&date=2026-01-10&mealType=lunch
export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const hallId = searchParams.get('hallId');
        const date = searchParams.get('date');
        const mealType = searchParams.get('mealType');

        if (!hallId) {
            return NextResponse.json({ error: 'hallId is required' }, { status: 400 });
        }

        let query = db.select().from(mealMenus).where(eq(mealMenus.hallId, hallId));

        if (date) {
            const targetDate = new Date(date);
            targetDate.setHours(0, 0, 0, 0);
            query = query.where(and(
                eq(mealMenus.hallId, hallId),
                eq(mealMenus.date, targetDate)
            )) as any;
        }

        if (mealType) {
            query = query.where(and(
                eq(mealMenus.hallId, hallId),
                eq(mealMenus.mealType, mealType as any)
            )) as any;
        }

        const costs = await query;

        return NextResponse.json({
            success: true,
            data: costs.map(c => ({
                id: c.id,
                date: c.date,
                mealType: c.mealType,
                mealCost: c.mealCost,
                items: c.items,
            })),
        });
    } catch (error) {
        console.error('Get meal costs error:', error);
        return NextResponse.json({ error: 'Failed to get meal costs' }, { status: 500 });
    }
}

// PUT /api/meals/cost/bulk - Bulk update costs
export async function PUT(req: NextRequest) {
    try {
        const token = req.headers.get('authorization')?.replace('Bearer ', '');
        if (!token) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const authResult = await verifyToken(token);
        if (!authResult || !['hall_admin', 'super_admin'].includes(authResult.role || '')) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const { updates } = await req.json();

        if (!Array.isArray(updates) || updates.length === 0) {
            return NextResponse.json({ error: 'updates array is required' }, { status: 400 });
        }

        const results = [];

        for (const update of updates) {
            const { hallId, date, mealType, mealCost } = update;
            const targetDate = new Date(date);
            targetDate.setHours(0, 0, 0, 0);

            const [existing] = await db
                .select()
                .from(mealMenus)
                .where(
                    and(
                        eq(mealMenus.hallId, hallId),
                        eq(mealMenus.date, targetDate),
                        eq(mealMenus.mealType, mealType)
                    )
                );

            if (existing) {
                const [updated] = await db
                    .update(mealMenus)
                    .set({ mealCost, updatedAt: new Date() })
                    .where(eq(mealMenus.id, existing.id))
                    .returning();
                results.push(updated);
            } else {
                const [created] = await db
                    .insert(mealMenus)
                    .values({ hallId, date: targetDate, mealType, mealCost, items: [] })
                    .returning();
                results.push(created);
            }
        }

        return NextResponse.json({
            success: true,
            message: `${results.length} meal costs updated`,
            data: results,
        });
    } catch (error) {
        console.error('Bulk update meal costs error:', error);
        return NextResponse.json({ error: 'Failed to bulk update costs' }, { status: 500 });
    }
}
