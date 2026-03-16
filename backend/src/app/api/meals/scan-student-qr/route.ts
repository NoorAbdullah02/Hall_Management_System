import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { studentMealQr, userMealStatus, users } from '@/db/schema';
import { eq, and, gte, lte } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { sendEmail, mealScanConfirmationEmail } from '@/lib/brevo';


// POST /api/meals/scan-student-qr
export async function POST(req: NextRequest) {
    return withRole(req, ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin'], async (req, user) => {
        try {
            const { qrData } = await req.json();

            if (!qrData) {
                return NextResponse.json({ error: 'QR data is required' }, { status: 400 });
            }

            let parsedData;
            let tokenToVerify = '';

            try {
                // Try parsing as JSON (standard QR format)
                parsedData = JSON.parse(qrData);
                tokenToVerify = parsedData.token;
            } catch (error) {
                // Fallback: If not JSON, treat the whole string as a manual token
                tokenToVerify = qrData.trim().toUpperCase();
            }

            if (!tokenToVerify) {
                return NextResponse.json({ error: 'Invalid token or QR data' }, { status: 400 });
            }

            // Find QR record by token (case-insensitive for manual entry)
            let [qrRecord] = await db
                .select()
                .from(studentMealQr)
                .where(eq(studentMealQr.qrToken, tokenToVerify))
                .limit(1);

            // If not found, try uppercase variation for manual entry tolerance
            if (!qrRecord) {
                [qrRecord] = await db
                    .select()
                    .from(studentMealQr)
                    .where(eq(studentMealQr.qrToken, tokenToVerify.toUpperCase()))
                    .limit(1);
            }

            if (!qrRecord) {
                return NextResponse.json({ error: 'Meal token not found or invalid' }, { status: 404 });
            }

            const { studentId, mealStatusId } = qrRecord;

            // Check if QR is already used
            if (qrRecord.isUsed) {
                return NextResponse.json({
                    error: 'QR code already used',
                    usedAt: qrRecord.usedAt,
                    scannedBy: qrRecord.scannedBy,
                }, { status: 400 });
            }

            // Check if QR is expired
            if (new Date(qrRecord.expiresAt) < new Date()) {
                return NextResponse.json({
                    error: 'QR code has expired',
                    expiresAt: qrRecord.expiresAt,
                }, { status: 400 });
            }

            // Verify QR belongs to the claimed student
            if (qrRecord.studentId !== studentId || qrRecord.mealStatusId !== mealStatusId) {
                return NextResponse.json({ error: 'QR code data mismatch' }, { status: 400 });
            }

            // Get meal status
            const [mealStatus] = await db
                .select()
                .from(userMealStatus)
                .where(eq(userMealStatus.id, mealStatusId))
                .limit(1);

            if (!mealStatus) {
                return NextResponse.json({ error: 'Meal status not found' }, { status: 404 });
            }

            const mealTypeToUse = mealStatus.mealType;
            const mealDateToUse = mealStatus.date;

            // Check if meal is already scanned
            if (mealStatus.isScanned) {
                return NextResponse.json({
                    error: 'Meal already collected',
                    scannedAt: mealStatus.scannedAt,
                }, { status: 400 });
            }

            // Get student details
            const [student] = await db
                .select({
                    id: users.id,
                    name: users.name,
                    email: users.email,
                })
                .from(users)
                .where(eq(users.id, studentId))
                .limit(1);

            if (!student) {
                return NextResponse.json({ error: 'Student not found' }, { status: 404 });
            }

            const scannerId = user.userId;
            const now = new Date();

            // Update QR record as used
            await db
                .update(studentMealQr)
                .set({
                    isUsed: true,
                    usedAt: now,
                    scannedBy: scannerId,
                })
                .where(eq(studentMealQr.id, qrRecord.id));

            // Update meal status as scanned
            await db
                .update(userMealStatus)
                .set({
                    isScanned: true,
                    scannedAt: now,
                    scannedBy: scannerId,
                })
                .where(eq(userMealStatus.id, mealStatusId));

            // Send confirmation email to student
            try {
                const emailData = mealScanConfirmationEmail(student.name, mealTypeToUse, new Date(mealDateToUse).toLocaleDateString());
                await sendEmail({
                    to: student.email,
                    ...emailData
                });
            } catch (emailError) {
                console.error('Failed to send confirmation email:', emailError);
                // Don't fail the request if email fails
            }

            return NextResponse.json({
                success: true,
                message: 'Meal scanned successfully',
                student: {
                    id: student.id,
                    name: student.name,
                },
                meal: {
                    type: mealTypeToUse,
                    date: mealDateToUse,
                },
                scannedAt: now,
            });
        } catch (error: any) {
            console.error('Error scanning student QR:', error);
            return NextResponse.json({ error: error.message || 'Failed to scan QR code' }, { status: 500 });
        }
    });
}

// GET /api/meals/scan-student-qr/stats
// Get today's scan statistics for meal admin
export async function GET(req: NextRequest) {
    return withRole(req, ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin'], async (req, user) => {
        try {
            const todayStart = new Date();
            todayStart.setUTCHours(0, 0, 0, 0);
            const todayEnd = new Date();
            todayEnd.setUTCHours(23, 59, 59, 999);

            // Get scan counts by meal type for today
            const scannedMeals = await db
                .select({
                    mealType: userMealStatus.mealType,
                    studentName: users.name,
                    scannedAt: userMealStatus.scannedAt,
                })
                .from(userMealStatus)
                .leftJoin(users, eq(userMealStatus.studentId, users.id))
                .where(
                    and(
                        gte(userMealStatus.date, todayStart),
                        lte(userMealStatus.date, todayEnd),
                        eq(userMealStatus.isScanned, true)
                    )
                );

            const stats = {
                breakfast: scannedMeals.filter(m => m.mealType === 'breakfast').length,
                lunch: scannedMeals.filter(m => m.mealType === 'lunch').length,
                dinner: scannedMeals.filter(m => m.mealType === 'dinner').length,
                total: scannedMeals.length,
                recentScans: scannedMeals.slice(-10).reverse(),
            };

            return NextResponse.json(stats);
        } catch (error: any) {
            console.error('Error fetching scan stats:', error);
            return NextResponse.json({ success: false, error: error.message || 'Failed to fetch statistics' }, { status: 500 });
        }
    });
}
