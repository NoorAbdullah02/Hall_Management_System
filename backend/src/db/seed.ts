import { db } from './index';
import { users } from './schema';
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

    if (existingAdmin.length > 0) {
        console.log('✅ Super Admin already exists');
        return;
    }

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

    process.exit(0);
}

seed().catch((error) => {
    console.error('❌ Seed failed:', error);
    process.exit(1);
});
