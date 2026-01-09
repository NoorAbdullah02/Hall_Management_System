import QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';

export interface QRData {
    type: 'meal' | 'room' | 'complaint';
    id: string;
    payload: Record<string, string | number>;
    expiresAt: number; // Unix timestamp
    signature: string;
}

// Simple signature for QR validation (in production, use proper HMAC)
function generateSignature(data: Omit<QRData, 'signature'>): string {
    const secret = process.env.JWT_SECRET || 'qr_secret';
    const str = JSON.stringify({ ...data, secret });
    // Simple hash - in production use crypto.createHmac
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
}

export function verifyQRSignature(data: QRData): boolean {
    const { signature, ...rest } = data;
    return generateSignature(rest) === signature;
}

export function isQRExpired(data: QRData): boolean {
    return Date.now() > data.expiresAt;
}

export interface GenerateQROptions {
    type: 'meal' | 'room' | 'complaint';
    payload: Record<string, string | number>;
    expiryMinutes?: number;
}

export async function generateQR(options: GenerateQROptions): Promise<{
    qrCode: string; // Base64 data URL
    qrData: string; // JSON string to encode
    expiresAt: Date;
}> {
    const { type, payload, expiryMinutes = 30 } = options;

    const expiresAt = Date.now() + expiryMinutes * 60 * 1000;

    const dataWithoutSignature: Omit<QRData, 'signature'> = {
        type,
        id: uuidv4(),
        payload,
        expiresAt,
    };

    const qrData: QRData = {
        ...dataWithoutSignature,
        signature: generateSignature(dataWithoutSignature),
    };

    const qrDataString = JSON.stringify(qrData);

    // Generate QR code as data URL
    const qrCode = await QRCode.toDataURL(qrDataString, {
        width: 400,
        margin: 2,
        color: {
            dark: '#22d3ee', // Cyan color for dark mode
            light: '#0f172a', // Dark background
        },
        errorCorrectionLevel: 'M',
    });

    return {
        qrCode,
        qrData: qrDataString,
        expiresAt: new Date(expiresAt),
    };
}

export function parseQRData(qrDataString: string): QRData | null {
    try {
        return JSON.parse(qrDataString) as QRData;
    } catch {
        return null;
    }
}

export async function generateMealQR(
    hallId: string,
    mealType: 'breakfast' | 'lunch' | 'dinner',
    date: string,
    expiryMinutes: number = 30
) {
    return generateQR({
        type: 'meal',
        payload: {
            hallId,
            mealType,
            date,
        },
        expiryMinutes,
    });
}

export async function generateRoomQR(
    roomId: string,
    roomNumber: string,
    floorId: string
) {
    // Room QR codes don't expire
    return generateQR({
        type: 'room',
        payload: {
            roomId,
            roomNumber,
            floorId,
        },
        expiryMinutes: 525600, // 1 year
    });
}

export async function generateComplaintQR(roomId: string) {
    return generateQR({
        type: 'complaint',
        payload: { roomId },
        expiryMinutes: 525600, // 1 year
    });
}

export async function generateStudentMealQR(
    studentId: string,
    studentName: string,
    mealType: string,
    date: string,
    qrToken: string
) {
    return generateQR({
        type: 'meal',
        payload: {
            studentId,
            studentName,
            mealType,
            date,
            qrToken
        },
        expiryMinutes: 1440, // 24 hours for student tokens
    });
}
