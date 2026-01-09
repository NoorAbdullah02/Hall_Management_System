import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { userMealStatus, complaints, payments, users, seats } from '@/db/schema';
import { sql, eq, and, gte, lte, count, desc } from 'drizzle-orm';
import { verifyAuthToken } from '@/lib/auth';

// Simple ML prediction functions (can be replaced with actual ML models)

// Predict next day meal count using historical average and trends
export async function POST(req: NextRequest) {
    try {
        const authResult = await verifyAuthToken(req);
        if (!authResult.valid || !authResult.user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { predictionType } = await req.json();

        let predictions: any = {};

        switch (predictionType) {
            case 'meal_count':
                predictions = await predictNextDayMealCount();
                break;
            case 'unusual_behavior':
                predictions = await detectUnusualMealBehavior();
                break;
            case 'complaint_floors':
                predictions = await predictComplaintProneFloors();
                break;
            case 'financial_defaulters':
                predictions = await predictFinancialDefaulters();
                break;
            case 'all':
                predictions = {
                    mealCount: await predictNextDayMealCount(),
                    unusualBehavior: await detectUnusualMealBehavior(),
                    complaintFloors: await predictComplaintProneFloors(),
                    financialDefaulters: await predictFinancialDefaulters(),
                };
                break;
            default:
                return NextResponse.json({ error: 'Invalid prediction type' }, { status: 400 });
        }

        return NextResponse.json({
            success: true,
            data: predictions,
            modelVersion: '1.0.0',
            generatedAt: new Date().toISOString(),
        });
    } catch (error) {
        console.error('AI Prediction error:', error);
        return NextResponse.json({ error: 'Failed to generate predictions' }, { status: 500 });
    }
}

// Prediction 1: Next Day Meal Count
async function predictNextDayMealCount() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get last 30 days of meal data
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const historicalData = await db
        .select({
            date: userMealStatus.date,
            mealType: userMealStatus.mealType,
            count: count(),
        })
        .from(userMealStatus)
        .where(
            and(
                gte(userMealStatus.date, thirtyDaysAgo),
                lte(userMealStatus.date, today),
                eq(userMealStatus.status, 'on')
            )
        )
        .groupBy(userMealStatus.date, userMealStatus.mealType);

    // Calculate averages by meal type and day of week
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowDay = tomorrow.getDay();

    const mealTypes = ['breakfast', 'lunch', 'dinner'];
    const predictions: any = {};

    for (const mealType of mealTypes) {
        // Filter data for this meal type and same day of week
        const relevantData = historicalData.filter(
            (d) => d.mealType === mealType && new Date(d.date).getDay() === tomorrowDay
        );

        // Calculate weighted average (recent data weighted more)
        let totalCount = 0;
        let totalWeight = 0;

        relevantData.forEach((d, index) => {
            const weight = index + 1; // More recent = higher weight
            totalCount += d.count * weight;
            totalWeight += weight;
        });

        const predictedCount = totalWeight > 0 ? Math.round(totalCount / totalWeight) : 0;

        // Calculate standard deviation for confidence
        const avg = totalCount / (totalWeight || 1);
        const variance =
            relevantData.reduce((sum, d) => sum + Math.pow(d.count - avg, 2), 0) /
            (relevantData.length || 1);
        const stdDev = Math.sqrt(variance);

        // Confidence based on consistency (lower std dev = higher confidence)
        const confidence = Math.max(0, Math.min(100, 100 - stdDev * 2));

        predictions[mealType] = {
            predictedCount,
            confidence: Math.round(confidence),
            range: {
                min: Math.max(0, Math.round(predictedCount - stdDev)),
                max: Math.round(predictedCount + stdDev),
            },
            historicalAverage: relevantData.length > 0
                ? Math.round(relevantData.reduce((sum, d) => sum + d.count, 0) / relevantData.length)
                : 0,
        };
    }

    return {
        date: tomorrow.toISOString().split('T')[0],
        dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][tomorrowDay],
        predictions,
        totalPredicted: Object.values(predictions).reduce((sum: number, p: any) => sum + p.predictedCount, 0),
    };
}

// Prediction 2: Detect Unusual Meal Behavior
async function detectUnusualMealBehavior() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const last7Days = new Date(today);
    last7Days.setDate(last7Days.getDate() - 7);

    // Find students with irregular patterns
    const studentMealPatterns = await db
        .select({
            studentId: userMealStatus.studentId,
            totalMeals: count(),
            onMeals: sql<number>`SUM(CASE WHEN ${userMealStatus.status} = 'on' THEN 1 ELSE 0 END)`,
        })
        .from(userMealStatus)
        .where(gte(userMealStatus.date, last7Days))
        .groupBy(userMealStatus.studentId);

    const anomalies = [];

    for (const pattern of studentMealPatterns) {
        const mealRate = (pattern.onMeals / pattern.totalMeals) * 100;

        // Detect anomalies
        if (mealRate < 30) {
            // Very low meal participation
            const [student] = await db.select().from(users).where(eq(users.id, pattern.studentId));
            anomalies.push({
                studentId: pattern.studentId,
                studentName: student?.name || 'Unknown',
                anomalyType: 'low_participation',
                mealRate: Math.round(mealRate),
                severity: mealRate < 10 ? 'high' : mealRate < 20 ? 'medium' : 'low',
                details: `Only ${Math.round(mealRate)}% meal participation in last 7 days`,
                recommendation: 'Check if student is facing financial or health issues',
            });
        } else if (mealRate > 95) {
            // Extremely high participation (possible issue or exemplary)
            const [student] = await db.select().from(users).where(eq(users.id, pattern.studentId));
            anomalies.push({
                studentId: pattern.studentId,
                studentName: student?.name || 'Unknown',
                anomalyType: 'perfect_attendance',
                mealRate: Math.round(mealRate),
                severity: 'info',
                details: `100% meal participation - exemplary`,
                recommendation: 'Positive reinforcement',
            });
        }
    }

    return {
        totalStudentsAnalyzed: studentMealPatterns.length,
        anomaliesDetected: anomalies.length,
        anomalies: anomalies.slice(0, 20), // Limit to top 20
        period: 'last_7_days',
    };
}

// Prediction 3: Complaint-Prone Floors
async function predictComplaintProneFloors() {
    const last30Days = new Date();
    last30Days.setDate(last30Days.getDate() - 30);

    // Get complaints grouped by floor (via room)
    const complaintsByFloor = await db
        .select({
            floorId: sql<string>`${complaints.roomId}`,
            count: count(),
        })
        .from(complaints)
        .where(gte(complaints.createdAt, last30Days))
        .groupBy(sql`${complaints.roomId}`);

    // Calculate average and identify high-complaint floors
    const avgComplaints = complaintsByFloor.length > 0
        ? complaintsByFloor.reduce((sum, f) => sum + f.count, 0) / complaintsByFloor.length
        : 0;

    const predictions = complaintsByFloor
        .filter((f) => f.count > avgComplaints * 1.5) // 50% above average
        .map((f) => ({
            floorId: f.floorId,
            complaintCount: f.count,
            riskLevel: f.count > avgComplaints * 2 ? 'high' : 'medium',
            percentageAboveAvg: Math.round(((f.count - avgComplaints) / avgComplaints) * 100),
            recommendation:
                f.count > avgComplaints * 2
                    ? 'Immediate inspection and floor admin meeting required'
                    : 'Monitor closely and investigate common issues',
        }))
        .sort((a, b) => b.complaintCount - a.complaintCount);

    return {
        totalFloorsAnalyzed: complaintsByFloor.length,
        averageComplaintsPerFloor: Math.round(avgComplaints),
        highRiskFloors: predictions.filter((p) => p.riskLevel === 'high').length,
        predictions: predictions.slice(0, 10), // Top 10 problematic floors
        period: 'last_30_days',
    };
}

// Prediction 4: Financial Defaulter Prediction
async function predictFinancialDefaulters() {
    const lastMonth = new Date();
    lastMonth.setMonth(lastMonth.getMonth() - 1);

    // Get students with payment history
    const studentPayments = await db
        .select({
            studentId: payments.studentId,
            totalPayments: count(),
            pendingPayments: sql<number>`SUM(CASE WHEN ${payments.status} = 'pending' THEN 1 ELSE 0 END)`,
            totalAmount: sql<number>`SUM(${payments.amount})`,
            pendingAmount: sql<number>`SUM(CASE WHEN ${payments.status} = 'pending' THEN ${payments.amount} ELSE 0 END)`,
        })
        .from(payments)
        .where(gte(payments.createdAt, lastMonth))
        .groupBy(payments.studentId);

    const predictions = [];

    for (const payment of studentPayments) {
        const defaultRate = (payment.pendingPayments / payment.totalPayments) * 100;

        if (defaultRate > 50 || payment.pendingAmount > 5000) {
            const [student] = await db.select().from(users).where(eq(users.id, payment.studentId));

            predictions.push({
                studentId: payment.studentId,
                studentName: student?.name || 'Unknown',
                defaultRate: Math.round(defaultRate),
                pendingPayments: payment.pendingPayments,
                pendingAmount: payment.pendingAmount,
                riskScore: Math.min(
                    100,
                    Math.round(defaultRate * 0.6 + (payment.pendingAmount / 100) * 0.4)
                ),
                riskLevel:
                    defaultRate > 80 || payment.pendingAmount > 10000
                        ? 'critical'
                        : defaultRate > 60 || payment.pendingAmount > 7000
                            ? 'high'
                            : 'medium',
                recommendation:
                    defaultRate > 80
                        ? 'Immediate contact and payment plan required'
                        : 'Send reminder and offer payment assistance',
            });
        }
    }

    return {
        totalStudentsAnalyzed: studentPayments.length,
        atRiskStudents: predictions.length,
        predictions: predictions
            .sort((a, b) => b.riskScore - a.riskScore)
            .slice(0, 20), // Top 20 at-risk
        period: 'last_30_days',
    };
}
