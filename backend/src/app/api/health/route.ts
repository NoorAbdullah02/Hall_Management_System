import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { sql } from 'drizzle-orm';

export async function GET(request: NextRequest) {
    try {
        // Test database connection with a simple query
        const result = await db.execute(sql`SELECT 1 as health`);

        return NextResponse.json({
            status: 'ok',
            database: 'connected',
            timestamp: new Date().toISOString()
        });
    } catch (error: any) {
        console.error('Health check failed:', error);
        return NextResponse.json(
            {
                status: 'error',
                message: error.message,
                timestamp: new Date().toISOString()
            },
            { status: 500 }
        );
    }
}
