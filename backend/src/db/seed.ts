import { db } from './index';
import { users, halls, floors, rooms, seats, auditLogs } from './schema';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import * as dotenv from 'dotenv';

// Load .env from backend directory
dotenv.config();

const SUPER_ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL || 'superadmin@hall.com';
const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || 'Super@123';

async function seed() {
    console.log('🌱 Starting database seed...');

    // Check if super admin exists
    const existingAdmin = await db
        .select()
        .from(users)
        .where(eq(users.email, SUPER_ADMIN_EMAIL))
        .limit(1);

    if (existingAdmin.length === 0) {
        // Create super admin
        const hashedPassword = await bcrypt.hash(SUPER_ADMIN_PASSWORD, 12);

        await db.insert(users).values({
            email: SUPER_ADMIN_EMAIL,
            password: hashedPassword,
            name: 'Super Administrator',
            role: 'super_admin',
            isActive: true,
        });

        console.log('✅ Super Admin created successfully');
        console.log(`   Email: ${SUPER_ADMIN_EMAIL}`);
        console.log(`   Password: ${SUPER_ADMIN_PASSWORD}`);
    } else {
        console.log('✅ Super Admin already exists');
    }

    // Check if demo data already exists - allow reset with env variable
    const FORCE_RESET = process.env.FORCE_RESET === 'true';
    const existingStudents = await db
        .select()
        .from(users)
        .where(eq(users.role, 'student'))
        .limit(1);

    if (existingStudents.length > 0 && !FORCE_RESET) {
        console.log('✅ Demo data already exists (use FORCE_RESET=true to recreate)');
        process.exit(0);
    }

    // Delete existing data if forcing reset
    if (FORCE_RESET && existingStudents.length > 0) {
        console.log('🗑️  Clearing existing demo data...');
        // Delete in order of dependencies (reverse order of foreign keys)
        await db.delete(auditLogs).execute();
        await db.delete(seats).execute();
        await db.delete(rooms).execute();
        await db.delete(floors).execute();
        await db.delete(halls).execute();
        // Then delete students
        await db.delete(users).where(eq(users.role, 'student')).execute();
        console.log('✅ Demo data cleared');
    }

    // Create demo halls
    console.log('\n📍 Creating demo halls...');
    const hall1Result = await db.insert(halls).values({
        name: 'Bahar Hall',
        address: '123 University Ave, Demo City',
        description: 'Main residential hall for demonstration',
    }).returning();
    const hall1Id = hall1Result[0].id;
    console.log(`✅ Hall created: ${hall1Result[0].name}`);

    const hall2Result = await db.insert(halls).values({
        name: 'Azim Hall',
        address: '456 Campus Road, Demo City',
        description: 'Secondary residential hall for testing',
    }).returning();
    const hall2Id = hall2Result[0].id;
    console.log(`✅ Hall created: ${hall2Result[0].name}`);

    // Create demo floors for hall 1
    console.log('\n📊 Creating demo floors for Bahar Hall...');
    const floorIds: string[] = [];
    for (let i = 1; i <= 3; i++) {
        const floorResult = await db.insert(floors).values({
            hallId: hall1Id,
            floorNumber: i,
            name: i === 1 ? 'Ground Floor' : `Floor ${i}`,
        }).returning();
        floorIds.push(floorResult[0].id);
        console.log(`✅ Floor ${i} created`);
    }

    // Create demo floors for hall 2
    console.log('\n📊 Creating demo floors for Azim Hall...');
    const floor2Ids: string[] = [];
    for (let i = 1; i <= 2; i++) {
        const floorResult = await db.insert(floors).values({
            hallId: hall2Id,
            floorNumber: i,
            name: i === 1 ? 'Ground Floor' : `Floor ${i}`,
        }).returning();
        floor2Ids.push(floorResult[0].id);
        console.log(`✅ Floor ${i} created`);
    }

    // Create demo rooms
    console.log('\n🚪 Creating demo rooms...');
    const roomMap: { [key: string]: string } = {};
    let roomCounter = 0;

    // Rooms for Bahar Hall
    for (let f = 0; f < floorIds.length; f++) {
        for (let r = 1; r <= 4; r++) {
            const roomNumber = `${(f + 1) * 100 + r}`;
            const roomResult = await db.insert(rooms).values({
                floorId: floorIds[f],
                roomNumber,
                capacity: 4,
            }).returning();
            roomMap[`bahar-f${f + 1}-r${r}`] = roomResult[0].id;
            roomCounter++;
        }
    }

    // Rooms for Azim Hall
    for (let f = 0; f < floor2Ids.length; f++) {
        for (let r = 1; r <= 3; r++) {
            const roomNumber = `${(f + 1) * 100 + r}`;
            const roomResult = await db.insert(rooms).values({
                floorId: floor2Ids[f],
                roomNumber,
                capacity: 4,
            }).returning();
            roomMap[`azim-f${f + 1}-r${r}`] = roomResult[0].id;
            roomCounter++;
        }
    }
    console.log(`✅ ${roomCounter} rooms created`);

    // Create seats for all rooms
    console.log('\n🛏️  Creating seats...');
    const seatIds: { [key: string]: string } = {};
    let seatCounter = 0;
    for (const [roomKey, roomId] of Object.entries(roomMap)) {
        for (let s = 1; s <= 4; s++) {
            const seatResult = await db.insert(seats).values({
                roomId,
                seatNumber: s,
            }).returning();
            seatIds[`${roomKey}-seat${s}`] = seatResult[0].id;
            seatCounter++;
        }
    }
    console.log(`✅ ${seatCounter} seats created`);

    // Create demo students with various assignments
    console.log('\n👥 Creating demo students...');
    const demoStudents = [
        // Bahar Hall students (assigned)
        {
            email: 'student1@demo.com',
            password: 'Student@123',
            name: 'Ahmed Hassan',
            phone: '+880-1700-000001',
            studentId: 'STU-001',
            roomSeat: `bahar-f1-r1-seat1`,
        },
        {
            email: 'student2@demo.com',
            password: 'Student@123',
            name: 'Fatima Khan',
            phone: '+880-1700-000002',
            studentId: 'STU-002',
            roomSeat: `bahar-f1-r1-seat2`,
        },
        {
            email: 'student3@demo.com',
            password: 'Student@123',
            name: 'Md Karim',
            phone: '+880-1700-000003',
            studentId: 'STU-003',
            roomSeat: `bahar-f1-r2-seat1`,
        },
        {
            email: 'student4@demo.com',
            password: 'Student@123',
            name: 'Noor Zaman',
            phone: '+880-1700-000004',
            studentId: 'STU-004',
            roomSeat: `bahar-f2-r1-seat1`,
        },
        {
            email: 'student5@demo.com',
            password: 'Student@123',
            name: 'Raina Das',
            phone: '+880-1700-000005',
            studentId: 'STU-005',
            roomSeat: `bahar-f2-r2-seat1`,
        },
        // Azim Hall students (assigned)
        {
            email: 'student6@demo.com',
            password: 'Student@123',
            name: 'Zain Malik',
            phone: '+880-1700-000006',
            studentId: 'STU-006',
            roomSeat: `azim-f1-r1-seat1`,
        },
        {
            email: 'student7@demo.com',
            password: 'Student@123',
            name: 'Aisha Patel',
            phone: '+880-1700-000007',
            studentId: 'STU-007',
            roomSeat: `azim-f1-r2-seat1`,
        },
        {
            email: 'student8@demo.com',
            password: 'Student@123',
            name: 'Arjun Singh',
            phone: '+880-1700-000008',
            studentId: 'STU-008',
            roomSeat: `azim-f2-r1-seat1`,
        },
        // Unassigned students 
        {
            email: 'student9@demo.com',
            password: 'Student@123',
            name: 'Maria Santos',
            phone: '+880-1700-000009',
            studentId: 'STU-009',
            roomSeat: null,
        },
        {
            email: 'student10@demo.com',
            password: 'Student@123',
            name: 'James Wilson',
            phone: '+880-1700-000010',
            studentId: 'STU-010',
            roomSeat: null,
        },
    ];

    for (const student of demoStudents) {
        const hashedPassword = await bcrypt.hash(student.password, 12);

        const userResult = await db.insert(users).values({
            email: student.email,
            password: hashedPassword,
            name: student.name,
            phone: student.phone,
            studentId: student.studentId,
            role: 'student',
            isActive: true,
        }).returning();
        const userId = userResult[0].id;

        // Assign to seat if specified
        if (student.roomSeat && seatIds[student.roomSeat]) {
            const seatId = seatIds[student.roomSeat];
            // Update the seat to assign this student
            await db.update(seats)
                .set({
                    studentId: userId,
                    assignedAt: new Date(),
                })
                .where(eq(seats.id, seatId))
                .execute();

            const parts = student.roomSeat.split('-');
            const hallName = parts[0] === 'bahar' ? 'Bahar Hall' : 'Azim Hall';
            const floor = parts[1];
            const room = parts[2];
            const seat = parts[3];
            console.log(`✅ ${student.name} (${student.studentId}) → ${hallName} / ${floor} / ${room} / ${seat}`);
        } else {
            console.log(`⚠️  ${student.name} (${student.studentId}) - not assigned (waiting for admin)`);
        }
    }

    console.log('\n✨ Demo data seeding completed successfully!');
    console.log('\n📋 Summary:');
    console.log(`   • Halls: 2 (Bahar Hall, Azim Hall)`);
    console.log(`   • Floors: 5 total`);
    console.log(`   • Rooms: ${roomCounter} total`);
    console.log(`   • Seats: ${seatCounter} total`);
    console.log(`   • Students: ${demoStudents.length} total`);
    console.log(`   • Assigned: ${demoStudents.filter(s => s.roomSeat).length}`);
    console.log(`   • Unassigned: ${demoStudents.filter(s => !s.roomSeat).length}`);

    console.log('\n📋 Demo Student Accounts:');
    demoStudents.forEach((student, idx) => {
        const status = student.roomSeat ? '✓ Assigned' : '✗ Unassigned';
        console.log(`   ${idx + 1}. ${student.email} / ${student.password} [${status}]`);
    });

    console.log('\n💡 To reset demo data on next seed run, use:');
    console.log('   FORCE_RESET=true npm run db:seed');

    process.exit(0);
}

seed().catch((error) => {
    console.error('❌ Seed failed:', error);
    process.exit(1);
});
