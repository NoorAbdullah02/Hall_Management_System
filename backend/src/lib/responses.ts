import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export function successResponse<T>(data: T, message?: string | number, status?: number) {
    // Handle overloaded signatures
    let finalStatus = 200;
    let finalMessage: string | undefined;

    if (typeof message === 'number') {
        finalStatus = message;
    } else if (typeof message === 'string') {
        finalMessage = message;
        finalStatus = typeof status === 'number' ? status : 200;
    }

    const response: any = { success: true, data };
    if (finalMessage) {
        response.message = finalMessage;
    }
    return NextResponse.json(response, { status: finalStatus });
}

export function errorResponse(message: string, status?: number, details?: Record<string, any>) {
    const response: any = { success: false, error: message };
    if (details) {
        response.details = details;
    }
    return NextResponse.json(response, { status: status || 400 });
}

export function validationErrorResponse(error: ZodError) {
    const errors = error.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
    }));
    return NextResponse.json(
        { success: false, error: 'Validation failed', details: errors },
        { status: 400 }
    );
}

export function notFoundResponse(entity = 'Resource') {
    return NextResponse.json(
        { success: false, error: `${entity} not found` },
        { status: 404 }
    );
}

export function unauthorizedResponse(message = 'Unauthorized') {
    return NextResponse.json(
        { success: false, error: message },
        { status: 401 }
    );
}

export function forbiddenResponse(message = 'Access denied') {
    return NextResponse.json(
        { success: false, error: message },
        { status: 403 }
    );
}

export function serverErrorResponse(error: any) {
    console.error('Server error:', error);
    return NextResponse.json(
        {
            success: false,
            error: error.message || 'Internal server error',
            details: process.env.NODE_ENV === 'development' ? error.stack : undefined
        },
        { status: 500 }
    );
}
