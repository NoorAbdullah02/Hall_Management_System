import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '@/db';
import { users, seats, rooms, floors, halls } from '@/db/schema';
import { eq } from 'drizzle-orm';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_change_in_production';
const JWT_EXPIRES_IN = '7d';

export interface JWTPayload {
    userId: string;
    email: string;
    role: string;
}

export async function hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
    return bcrypt.compare(password, hashedPassword);
}

export function generateToken(payload: JWTPayload): string {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export function verifyToken(token: string): JWTPayload | null {
    try {
        return jwt.verify(token, JWT_SECRET) as JWTPayload;
    } catch {
        return null;
    }
}

export async function getUserById(userId: string) {
    const result = await db
        .select({
            id: users.id,
            email: users.email,
            name: users.name,
            role: users.role,
            phone: users.phone,
            profileImage: users.profileImage,
            isActive: users.isActive,
            isApproved: users.isApproved,
            mealDefaultStatus: users.mealDefaultStatus,
            studentId: users.studentId, // Read from column
            createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

    if (!result[0]) return null;

    // Get seat assignment with room and floor info
    const seatInfo = await db
        .select({
            seatId: seats.id,
            seatNumber: seats.seatNumber,
            roomId: rooms.id,
            roomNumber: rooms.roomNumber,
            floorId: floors.id,
            floorNumber: floors.floorNumber,
            floorName: floors.name,
            hallId: halls.id,
            hallName: halls.name,
        })
        .from(seats)
        .innerJoin(rooms, eq(seats.roomId, rooms.id))
        .innerJoin(floors, eq(rooms.floorId, floors.id))
        .innerJoin(halls, eq(floors.hallId, halls.id))
        .where(eq(seats.studentId, userId))
        .limit(1);

    const user = result[0];
    const seat = seatInfo[0];

    // Get hall correlation for admins
    let hallId = seat?.hallId;
    let hallName = seat?.hallName;

    if (!hallId) {
        if (user.role === 'hall_admin') {
            const hall = await db.select().from(halls).where(eq(halls.createdBy, userId)).limit(1);
            if (hall[0]) {
                hallId = hall[0].id;
                hallName = hall[0].name;
            }
        } else if (user.role === 'floor_admin') {
            const floor = await db
                .select({ hallId: halls.id, hallName: halls.name })
                .from(floors)
                .innerJoin(halls, eq(floors.hallId, halls.id))
                .where(eq(floors.adminId, userId))
                .limit(1);
            if (floor[0]) {
                hallId = floor[0].hallId;
                hallName = floor[0].hallName;
            }
        }
    }

    return {
        ...user,
        hallId,
        hallName,
        seat: seat ? {
            id: seat.seatId,
            seatNumber: seat.seatNumber,
            room: {
                id: seat.roomId,
                roomNumber: seat.roomNumber,
            },
            floor: {
                id: seat.floorId,
                floorNumber: seat.floorNumber,
                name: seat.floorName,
            },
            hall: {
                id: seat.hallId,
                name: seat.hallName,
            },
        } : null,
    };
}

export async function getUserByEmail(email: string) {
    const result = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

    return result[0] || null;
}

export function extractToken(authHeader: string | null): string | null {
    if (!authHeader?.startsWith('Bearer ')) {
        return null;
    }
    return authHeader.split(' ')[1];
}

export async function verifyAuthToken(req: Request) {
    try {
        const authHeader = req.headers.get('Authorization');
        const token = extractToken(authHeader);
        if (!token) return { valid: false };

        const payload = verifyToken(token);
        if (!payload) return { valid: false };

        const user = await getUserById(payload.userId);
        if (!user || !user.isActive) return { valid: false };

        return { valid: true, user, payload };
    } catch (error) {
        console.error('Auth verification error:', error);
        return { valid: false };
    }
}

export async function generateStudentId(): Promise<string> {
    const year = new Date().getFullYear();
    const [result] = await db
        .select({ count: users.id })
        .from(users)
        .where(eq(users.role, 'student'));

    const sequence = (Array.isArray(result) ? result.length : 1).toString().padStart(4, '0');
    return `STU-${year}-${sequence}`;
}
