import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
    return NextResponse.json({
        message: 'Hall Management System API',
        version: '1.0.0',
        status: 'running',
        endpoints: {
            health: '/api/health',
            api_docs: 'See /api/* routes'
        }
    });
}
