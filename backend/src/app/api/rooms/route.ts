import { NextRequest } from 'next/server';
import { db } from '@/db';
import { rooms, seats, users, floors } from '@/db/schema';
import { eq, sql } from 'drizzle-orm';
import { withRole } from '@/middleware/rbac';
import { createRoomSchema } from '@/lib/validations';
import { successResponse, validationErrorResponse, serverErrorResponse } from '@/lib/responses';
import { generateRoomQR } from '@/lib/qr';
import { audit } from '@/lib/audit';

export async function GET(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin', 'student'], async () => {
        try {
            const { searchParams } = new URL(request.url);
            const floorId = searchParams.get('floorId');

            const allRooms = await db
                .select({
                    id: rooms.id,
                    floorId: rooms.floorId,
                    floorNumber: floors.floorNumber,
                    roomNumber: rooms.roomNumber,
                    capacity: rooms.capacity,
                    isLocked: rooms.isLocked,
                    qrCode: rooms.qrCode,
                    createdAt: rooms.createdAt,
                    occupancy: sql<number>`cast(count(${seats.studentId}) as integer)`,
                })
                .from(rooms)
                .leftJoin(seats, eq(seats.roomId, rooms.id))
                .leftJoin(floors, eq(rooms.floorId, floors.id))
                .where(floorId ? eq(rooms.floorId, floorId) : undefined)
                .groupBy(rooms.id, floors.id, floors.floorNumber, rooms.roomNumber, rooms.capacity, rooms.isLocked, rooms.qrCode, rooms.createdAt)
                .orderBy(rooms.roomNumber);

            const roomsWithAvailable = allRooms.map(room => ({
                ...room,
                available: room.capacity - (room.occupancy || 0),
            }));

            return successResponse({ rooms: roomsWithAvailable });
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}

export async function POST(request: NextRequest) {
    return withRole(request, ['super_admin', 'hall_admin', 'floor_admin'], async (req, user) => {
        try {
            const body = await request.json();

            const parsed = createRoomSchema.safeParse(body);
            if (!parsed.success) {
                return validationErrorResponse(parsed.error);
            }

            const { floorId, roomNumber, capacity } = parsed.data;

            const qr = await generateRoomQR('temp', roomNumber, floorId);

            const newRoom = await db
                .insert(rooms)
                .values({
                    floorId,
                    roomNumber,
                    capacity,
                    qrCode: qr.qrCode,
                })
                .returning();

            const seatNumbers = Array.from({ length: capacity }, (_, i) => i + 1);
            await db.insert(seats).values(
                seatNumbers.map(num => ({
                    roomId: newRoom[0].id,
                    seatNumber: num,
                }))
            );

            const updatedQr = await generateRoomQR(newRoom[0].id, roomNumber, floorId);
            await db
                .update(rooms)
                .set({ qrCode: updatedQr.qrCode })
                .where(eq(rooms.id, newRoom[0].id));

            await audit.create(user.userId, 'rooms', newRoom[0].id, { floorId, roomNumber, capacity });

            return successResponse({ room: { ...newRoom[0], qrCode: updatedQr.qrCode } }, 201);
        } catch (error) {
            return serverErrorResponse(error);
        }
    });
}
