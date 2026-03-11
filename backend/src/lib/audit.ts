import { db } from '@/db';
import { auditLogs } from '@/db/schema';

export type AuditAction =
    | 'login'
    | 'logout'
    | 'register'
    | 'create'
    | 'update'
    | 'delete'
    | 'scan_meal'
    | 'generate_qr'
    | 'verify_payment'
    | 'escalate_complaint'
    | 'assign_seat'
    | 'search';

export interface AuditLogOptions {
    userId: string | null;
    action: AuditAction;
    entity: string;
    entityId?: string;
    details?: Record<string, unknown>;
    ipAddress?: string;
}

export async function createAuditLog(options: AuditLogOptions): Promise<void> {
    const { userId, action, entity, entityId, details, ipAddress } = options;

    try {
        await db.insert(auditLogs).values({
            userId,
            action,
            entity,
            entityId,
            details: details || null,
            ipAddress,
        });
    } catch (error) {
        // Don't throw - audit logging should not break main flow
        console.error('Audit log error:', error);
    }
}

// Convenience functions
export const audit = {
    login: (userId: string, ip?: string) =>
        createAuditLog({ userId, action: 'login', entity: 'auth', ipAddress: ip }),

    logout: (userId: string) =>
        createAuditLog({ userId, action: 'logout', entity: 'auth' }),

    register: (userId: string, role: string) =>
        createAuditLog({ userId, action: 'register', entity: 'users', entityId: userId, details: { role } }),

    create: (userId: string, entity: string, entityId: string, details?: Record<string, unknown>) =>
        createAuditLog({ userId, action: 'create', entity, entityId, details }),

    update: (userId: string, entity: string, entityId: string, details?: Record<string, unknown>) =>
        createAuditLog({ userId, action: 'update', entity, entityId, details }),

    delete: (userId: string, entity: string, entityId: string) =>
        createAuditLog({ userId, action: 'delete', entity, entityId }),

    scanMeal: (userId: string, studentId: string, mealType: string) =>
        createAuditLog({ userId, action: 'scan_meal', entity: 'meals', details: { studentId, mealType } }),

    generateQR: (userId: string, type: string, details?: Record<string, unknown>) =>
        createAuditLog({ userId, action: 'generate_qr', entity: 'qr', details: { type, ...details } }),

    updateMealConfig: (userId: string, hallId: string, details?: Record<string, unknown>) =>
        createAuditLog({ userId, action: 'update', entity: 'meal_configs', entityId: hallId, details }),

    toggleMeal: (userId: string, mealType: string, date: string, status: string) =>
        createAuditLog({ userId, action: 'update', entity: 'meal_status', details: { mealType, date, status } }),

    verifyPayment: (userId: string, paymentId: string, status: string) =>
        createAuditLog({ userId, action: 'verify_payment', entity: 'payments', entityId: paymentId, details: { status } }),

    search: (userId: string, query: string, resultsCount: number) =>
        createAuditLog({ userId, action: 'search', entity: 'search', details: { query, resultsCount } }),
};
