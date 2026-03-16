import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { studentMealQr, userMealStatus, users } from '@/db/schema';
import { eq, and, gte } from 'drizzle-orm';
import { verifyToken } from '@/lib/auth';
import { withRole } from '@/middleware/rbac';
import QRCode from 'qrcode';
import crypto from 'crypto';
import { getCurrentMealWindow, getNextMealWindow, getMealExpirationTime, formatMinutesToTime, getMealTimeDisplay } from '@/config/mealTimes';
import { successResponse, errorResponse } from '@/lib/responses';



// POST /api/student/generate-meal-qr
export async function POST(req: NextRequest) {
    return withRole(req, ['student'], async (request, user) => {
        try {
            const studentId = user.userId;
            const body = await req.json().catch(() => ({}));
            const requestedType = body.mealType;

            const currentMeal = getCurrentMealWindow();

            if (!currentMeal) {
                const nextMeal = getNextMealWindow();
                return errorResponse(
                    `QR codes can only be generated during meal times. Next meal: ${nextMeal?.displayName} starts in ${formatMinutesToTime(nextMeal?.minutesRemaining || 0)}`,
                    400,
                    {
                        nextMeal: nextMeal ? {
                            type: nextMeal.mealType,
                            startsIn: nextMeal.minutesRemaining,
                            timeWindow: getMealTimeDisplay(nextMeal.mealType),
                        } : null,
                    }
                );
            }

            const mealType = currentMeal.mealType;

            // If a specific meal type was requested, it MUST match the current window
            if (requestedType && requestedType !== mealType) {
                return errorResponse(
                    `You can currently only generate QR codes for ${currentMeal.displayName}.`,
                    400
                );
            }
            const today = new Date();
            today.setUTCHours(0, 0, 0, 0);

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

            let effectiveMealStatus = mealStatus;

            if (!effectiveMealStatus) {
                // Fallback to user's default meal status
                const [userProfile] = await db
                    .select({ mealDefaultStatus: users.mealDefaultStatus })
                    .from(users)
                    .where(eq(users.id, studentId))
                    .limit(1);

                if (userProfile?.mealDefaultStatus === 'on') {
                    // Create the record automatically if default is "on"
                    const [newStatus] = await db
                        .insert(userMealStatus)
                        .values({
                            studentId,
                            date: today,
                            mealType,
                            status: 'on',
                            qrToken: crypto.randomBytes(16).toString('hex'), // Initial token
                        })
                        .returning();
                    effectiveMealStatus = newStatus;
                } else {
                    return errorResponse(
                        `You haven't opted in for ${currentMeal.displayName} today. Please enable your meal first.`,
                        400
                    );
                }
            }

            if (effectiveMealStatus.status !== 'on') {
                return errorResponse(
                    `Your ${currentMeal.displayName} is currently OFF. Please turn it ON to generate QR code.`,
                    400
                );
            }

            // Check if already scanned
            if (effectiveMealStatus.isScanned) {
                return errorResponse(
                    `You have already collected your ${currentMeal.displayName} today.`,
                    400,
                    { scannedAt: effectiveMealStatus.scannedAt }
                );
            }

            // Check for existing valid QR
            const [existingQR] = await db
                .select()
                .from(studentMealQr)
                .where(
                    and(
                        eq(studentMealQr.studentId, studentId),
                        eq(studentMealQr.mealStatusId, effectiveMealStatus.id),
                        eq(studentMealQr.isUsed, false),
                        gte(studentMealQr.expiresAt, new Date())
                    )
                );

            if (existingQR) {
                return successResponse({
                    qrCode: existingQR.qrCode,
                    qrToken: existingQR.qrToken,
                    expiresAt: existingQR.expiresAt,
                    mealDetails: {
                        type: mealType,
                        displayName: currentMeal.displayName,
                        date: today.toISOString().split('T')[0],
                        status: effectiveMealStatus.status,
                        timeWindow: getMealTimeDisplay(mealType),
                        minutesRemaining: currentMeal.minutesRemaining,
                    },
                }, 'Existing QR code retrieved');
            }

            // Generate new QR code and a readable manual token
            const generateReadableToken = () => {
                const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Avoid ambiguous chars
                let token = '';
                for (let i = 0; i < 10; i++) {
                    if (i === 5) token += '-';
                    token += chars.charAt(Math.floor(Math.random() * chars.length));
                }
                return token;
            };

            const qrToken = generateReadableToken();
            const qrData = JSON.stringify({
                token: qrToken,
                studentId,
                mealStatusId: effectiveMealStatus.id,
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
                mealStatusId: effectiveMealStatus.id,
                qrCode: qrCodeImage,
                qrToken,
                expiresAt,
            });

            return successResponse({
                qrCode: qrCodeImage,
                qrToken,
                expiresAt,
                mealDetails: {
                    type: mealType,
                    displayName: currentMeal.displayName,
                    date: today.toISOString().split('T')[0],
                    status: effectiveMealStatus.status,
                    timeWindow: getMealTimeDisplay(mealType),
                    minutesRemaining: currentMeal.minutesRemaining,
                },
            }, 'QR code generated successfully');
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

            const currentMeal = getCurrentMealWindow();
            const nextMeal = getNextMealWindow();

            if (!date || !mealType) {
                return NextResponse.json({ error: 'Date and meal type are required' }, { status: 400 });
            }

            const studentId = user.userId;
            const mealDate = new Date(date);
            mealDate.setUTCHours(0, 0, 0, 0);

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
                // Fallback to user's default meal status
                const [userProfile] = await db
                    .select({ mealDefaultStatus: users.mealDefaultStatus })
                    .from(users)
                    .where(eq(users.id, studentId))
                    .limit(1);

                return successResponse({
                    hasMeal: false,
                    status: userProfile?.mealDefaultStatus || 'off',
                    isScanned: false,
                    scannedAt: null,
                    qr: null,
                    activeMeal: currentMeal ? {
                        type: currentMeal.mealType,
                        displayName: currentMeal.displayName,
                        minutesRemaining: currentMeal.minutesRemaining,
                        timeWindow: getMealTimeDisplay(currentMeal.mealType),
                    } : null,
                    nextMeal: nextMeal ? {
                        type: nextMeal.mealType,
                        displayName: nextMeal.displayName,
                        startsIn: nextMeal.minutesRemaining,
                        timeWindow: getMealTimeDisplay(nextMeal.mealType),
                    } : null,
                }, 'Using default meal status');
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

            return successResponse({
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
                activeMeal: currentMeal ? {
                    type: currentMeal.mealType,
                    displayName: currentMeal.displayName,
                    minutesRemaining: currentMeal.minutesRemaining,
                    timeWindow: getMealTimeDisplay(currentMeal.mealType),
                } : null,
                nextMeal: nextMeal ? {
                    type: nextMeal.mealType,
                    displayName: nextMeal.displayName,
                    startsIn: nextMeal.minutesRemaining,
                    timeWindow: getMealTimeDisplay(nextMeal.mealType),
                } : null,
            });
        } catch (error) {
            console.error('Error fetching meal QR:', error);
            return NextResponse.json({ error: 'Failed to fetch QR code' }, { status: 500 });
        }
    });
}
