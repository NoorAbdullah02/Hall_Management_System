import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { studentMealQr, userMealStatus, users } from '@/db/schema';
import { eq, and, gte } from 'drizzle-orm';
import { verifyToken } from '@/lib/auth';
import { withRole } from '@/middleware/rbac';
import QRCode from 'qrcode';
import crypto from 'crypto';
import { getCurrentMealWindow, getNextMealWindow, getMealExpirationTime, formatMinutesToTime, getMealTimeDisplay } from '@/config/mealTimes';



// POST /api/student/generate-meal-qr
export async function POST(req: NextRequest) {
    return withRole(req, ['student'], async (request, user) => {
        try {
            const studentId = user.userId;

            // Get current meal window
            const currentMeal = getCurrentMealWindow();

            if (!currentMeal) {
                const nextMeal = getNextMealWindow();
                return NextResponse.json({
                    error: 'Outside meal hours',
                    message: `QR codes can only be generated during meal times. Next meal: ${nextMeal?.displayName} starts in ${formatMinutesToTime(nextMeal?.minutesRemaining || 0)}`,
                    nextMeal: {
                        type: nextMeal?.mealType,
                        startsIn: nextMeal?.minutesRemaining,
                        timeWindow: nextMeal ? getMealTimeDisplay(nextMeal.mealType) : null,
                    },
                }, { status: 400 });
            }

            const mealType = currentMeal.mealType;
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            // Check if student has meal ON for today
            const [mealStatus] = await db
                .select()
                .from(userMealStatus)
                .where(
                    and(
                        eq(userMealStatus.studentId, studentId),
                        eq(userMealStatus.date, today),
                        eq(userMealStatus.mealType, mealType)
                    )
                );

            if (!mealStatus) {
                return NextResponse.json({
                    error: 'Meal not enabled',
                    message: `You haven't opted in for ${currentMeal.displayName} today. Please enable your meal first.`,
                }, { status: 400 });
            }

            if (mealStatus.status !== 'on') {
                return NextResponse.json({
                    error: 'Meal is OFF',
                    message: `Your ${currentMeal.displayName} is currently OFF. Please turn it ON to generate QR code.`,
                }, { status: 400 });
            }

            // Check if already scanned
            if (mealStatus.isScanned) {
                return NextResponse.json({
                    error: 'Meal already collected',
                    message: `You have already collected your ${currentMeal.displayName} today.`,
                    scannedAt: mealStatus.scannedAt,
                }, { status: 400 });
            }

            // Check for existing valid QR
            const [existingQR] = await db
                .select()
                .from(studentMealQr)
                .where(
                    and(
                        eq(studentMealQr.studentId, studentId),
                        eq(studentMealQr.mealStatusId, mealStatus.id),
                        eq(studentMealQr.isUsed, false),
                        gte(studentMealQr.expiresAt, new Date())
                    )
                );

            if (existingQR) {
                return NextResponse.json({
                    success: true,
                    message: 'Existing QR code retrieved',
                    data: {
                        qrCode: existingQR.qrCode,
                        qrToken: existingQR.qrToken,
                        expiresAt: existingQR.expiresAt,
                        mealDetails: {
                            type: mealType,
                            displayName: currentMeal.displayName,
                            date: today.toISOString().split('T')[0],
                            status: mealStatus.status,
                            timeWindow: getMealTimeDisplay(mealType),
                            minutesRemaining: currentMeal.minutesRemaining,
                        },
                    },
                });
            }

            // Generate new QR code
            const qrToken = crypto.randomBytes(32).toString('base64url');
            const qrData = JSON.stringify({
                token: qrToken,
                studentId,
                mealStatusId: mealStatus.id,
                mealType,
                date: today.toISOString().split('T')[0],
                timestamp: Date.now(),
            });

            const qrCodeImage = await QRCode.toDataURL(qrData, {
                width: 300,
                margin: 2,
                color: {
                    dark: '#000000',
                    light: '#FFFFFF',
                },
            });

            // Set expiration to end of current meal window
            const expiresAt = getMealExpirationTime(mealType);

            // Save to database
            await db.insert(studentMealQr).values({
                studentId,
                mealStatusId: mealStatus.id,
                qrCode: qrCodeImage,
                qrToken,
                expiresAt,
            });

            return NextResponse.json({
                success: true,
                message: 'QR code generated successfully',
                data: {
                    qrCode: qrCodeImage,
                    qrToken,
                    expiresAt,
                    mealDetails: {
                        type: mealType,
                        displayName: currentMeal.displayName,
                        date: today.toISOString().split('T')[0],
                        status: mealStatus.status,
                        timeWindow: getMealTimeDisplay(mealType),
                        minutesRemaining: currentMeal.minutesRemaining,
                    },
                },
            });
        } catch (error) {
            console.error('Generate QR error:', error);
            return NextResponse.json({ error: 'Failed to generate QR code' }, { status: 500 });
        }
    });
}

// GET /api/student/generate-meal-qr?date=2026-01-10&mealType=lunch
export async function GET(req: NextRequest) {
    return withRole(req, ['student'], async (request, user) => {
        try {
            const { searchParams } = new URL(req.url);
            const date = searchParams.get('date');
            const mealType = searchParams.get('mealType');

            if (!date || !mealType) {
                return NextResponse.json({ error: 'Date and meal type are required' }, { status: 400 });
            }

            const studentId = user.userId;
            const mealDate = new Date(date);
            mealDate.setHours(0, 0, 0, 0);

            // Get meal status
            const [mealStatus] = await db
                .select()
                .from(userMealStatus)
                .where(
                    and(
                        eq(userMealStatus.studentId, studentId),
                        eq(userMealStatus.date, mealDate),
                        eq(userMealStatus.mealType, mealType as any)
                    )
                )
                .limit(1);

            if (!mealStatus) {
                return NextResponse.json({
                    hasMeal: false,
                    status: 'off',
                    message: 'No meal configured for this date'
                });
            }

            // Get existing QR if available
            const [existingQr] = await db
                .select()
                .from(studentMealQr)
                .where(
                    and(
                        eq(studentMealQr.mealStatusId, mealStatus.id),
                        eq(studentMealQr.isUsed, false)
                    )
                )
                .limit(1);

            return NextResponse.json({
                hasMeal: true,
                status: mealStatus.status,
                isScanned: mealStatus.isScanned,
                scannedAt: mealStatus.scannedAt,
                qr: existingQr ? {
                    qrCode: existingQr.qrCode,
                    qrToken: existingQr.qrToken,
                    expiresAt: existingQr.expiresAt,
                    isExpired: new Date(existingQr.expiresAt) < new Date(),
                } : null,
            });
        } catch (error) {
            console.error('Error fetching meal QR:', error);
            return NextResponse.json({ error: 'Failed to fetch QR code' }, { status: 500 });
        }
    });
}
