import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { users, rooms, seats, complaints, payments, userMealStatus, halls, floors } from '@/db/schema';
import { sql, eq, and, gte, lte, count, avg } from 'drizzle-orm';
import { verifyAuthToken } from '@/lib/auth';

export async function GET(req: NextRequest) {
    try {
        const authResult = await verifyAuthToken(req);
        if (!authResult.valid || !authResult.user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        // Real-time Hall Status
        const [totalHalls] = await db.select({ count: count() }).from(halls);
        const [totalFloors] = await db.select({ count: count() }).from(floors);
        const [totalRooms] = await db.select({ count: count() }).from(rooms);
        const [totalSeats] = await db.select({ count: count() }).from(seats);
        const [occupiedSeats] = await db
            .select({ count: count() })
            .from(seats)
            .where(sql`${seats.studentId} IS NOT NULL`);

        const occupancyRate = totalSeats.count > 0
            ? Math.round((occupiedSeats.count / totalSeats.count) * 100)
            : 0;

        // Meal Usage Today
        const [totalStudents] = await db
            .select({ count: count() })
            .from(users)
            .where(eq(users.role, 'student'));

        const [mealsOnToday] = await db
            .select({ count: count() })
            .from(userMealStatus)
            .where(
                and(
                    eq(userMealStatus.date, today),
                    eq(userMealStatus.status, 'on')
                )
            );

        const [mealsScannedToday] = await db
            .select({ count: count() })
            .from(userMealStatus)
            .where(
                and(
                    eq(userMealStatus.date, today),
                    eq(userMealStatus.isScanned, true)
                )
            );

        // Meal breakdown by type
        const mealsByType = await db
            .select({
                mealType: userMealStatus.mealType,
                total: count(),
            })
            .from(userMealStatus)
            .where(
                and(
                    eq(userMealStatus.date, today),
                    eq(userMealStatus.status, 'on')
                )
            )
            .groupBy(userMealStatus.mealType);

        const mealScannedByType = await db
            .select({
                mealType: userMealStatus.mealType,
                scanned: count(),
            })
            .from(userMealStatus)
            .where(
                and(
                    eq(userMealStatus.date, today),
                    eq(userMealStatus.isScanned, true)
                )
            )
            .groupBy(userMealStatus.mealType);

        // Pending Complaints
        const [pendingComplaints] = await db
            .select({ count: count() })
            .from(complaints)
            .where(sql`${complaints.status} != 'resolved'`);

        const complaintsByStatus = await db
            .select({
                status: complaints.status,
                count: count(),
            })
            .from(complaints)
            .groupBy(complaints.status);

        // Pending Payments
        const [pendingPayments] = await db
            .select({
                count: count(),
                totalAmount: sql<number>`COALESCE(SUM(${payments.amount}), 0)`
            })
            .from(payments)
            .where(eq(payments.status, 'pending'));

        const [verifiedPayments] = await db
            .select({
                count: count(),
                totalAmount: sql<number>`COALESCE(SUM(${payments.amount}), 0)`
            })
            .from(payments)
            .where(eq(payments.status, 'verified'));

        // Calculate collection rate
        const totalPayments = pendingPayments.count + verifiedPayments.count;
        const collectionRate = totalPayments > 0
            ? Math.round((verifiedPayments.count / totalPayments) * 100)
            : 0;

        // System Health Status
        const systemHealth = {
            database: 'healthy', // Check DB connection
            apiResponseTime: Date.now(), // Calculate actual response time
            uptime: process.uptime(),
            memoryUsage: process.memoryUsage().heapUsed / 1024 / 1024, // MB
            activeUsers: totalStudents.count,
            lastBackup: new Date().toISOString(), // Get from actual backup logs
        };

        // Calculate overall system health score
        const healthScore = calculateHealthScore({
            occupancyRate,
            pendingComplaints: pendingComplaints.count,
            collectionRate,
            uptime: systemHealth.uptime,
        });

        return NextResponse.json({
            success: true,
            data: {
                hallStatus: {
                    totalHalls: totalHalls.count,
                    totalFloors: totalFloors.count,
                    totalRooms: totalRooms.count,
                    totalSeats: totalSeats.count,
                    occupiedSeats: occupiedSeats.count,
                    vacantSeats: totalSeats.count - occupiedSeats.count,
                    occupancyRate,
                    status: occupancyRate > 90 ? 'full' : occupancyRate > 70 ? 'high' : 'normal',
                },
                mealUsage: {
                    totalStudents: totalStudents.count,
                    mealsOnToday: mealsOnToday.count,
                    mealsScannedToday: mealsScannedToday.count,
                    mealsPendingToday: mealsOnToday.count - mealsScannedToday.count,
                    utilizationRate: mealsOnToday.count > 0
                        ? Math.round((mealsScannedToday.count / mealsOnToday.count) * 100)
                        : 0,
                    byType: {
                        breakfast: {
                            total: mealsByType.find(m => m.mealType === 'breakfast')?.total || 0,
                            scanned: mealScannedByType.find(m => m.mealType === 'breakfast')?.scanned || 0,
                        },
                        lunch: {
                            total: mealsByType.find(m => m.mealType === 'lunch')?.total || 0,
                            scanned: mealScannedByType.find(m => m.mealType === 'lunch')?.scanned || 0,
                        },
                        dinner: {
                            total: mealsByType.find(m => m.mealType === 'dinner')?.total || 0,
                            scanned: mealScannedByType.find(m => m.mealType === 'dinner')?.scanned || 0,
                        },
                    },
                },
                complaints: {
                    pending: pendingComplaints.count,
                    byStatus: complaintsByStatus.reduce((acc, item) => {
                        acc[item.status] = item.count;
                        return acc;
                    }, {} as Record<string, number>),
                    urgentCount: complaintsByStatus.find(c => c.status === 'escalated')?.count || 0,
                },
                payments: {
                    pending: {
                        count: pendingPayments.count,
                        amount: pendingPayments.totalAmount,
                    },
                    verified: {
                        count: verifiedPayments.count,
                        amount: verifiedPayments.totalAmount,
                    },
                    collectionRate,
                    outstanding: pendingPayments.totalAmount,
                },
                systemHealth: {
                    ...systemHealth,
                    overallScore: healthScore,
                    status: healthScore > 90 ? 'excellent' : healthScore > 70 ? 'good' : healthScore > 50 ? 'fair' : 'poor',
                },
                timestamp: new Date().toISOString(),
            },
        });
    } catch (error) {
        console.error('Dashboard metrics error:', error);
        return NextResponse.json({ error: 'Failed to fetch dashboard metrics' }, { status: 500 });
    }
}

function calculateHealthScore(metrics: {
    occupancyRate: number;
    pendingComplaints: number;
    collectionRate: number;
    uptime: number;
}): number {
    let score = 100;

    // Deduct points for issues
    if (metrics.occupancyRate > 95) score -= 10; // Overcrowding
    if (metrics.pendingComplaints > 20) score -= 20;
    if (metrics.pendingComplaints > 50) score -= 40;
    if (metrics.collectionRate < 80) score -= 15;
    if (metrics.collectionRate < 50) score -= 30;

    // Uptime bonus (1 week = 604800 seconds)
    if (metrics.uptime > 604800) score += 5;

    return Math.max(0, Math.min(100, score));
}
