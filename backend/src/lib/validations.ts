import { z } from 'zod';

// ============ AUTH SCHEMAS ============
export const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    name: z.string().min(2, 'Name must be at least 2 characters'),
    phone: z.string().optional(),
    role: z.enum(['hall_admin', 'floor_admin', 'meal_admin', 'student']),
    floorId: z.string().uuid().optional(), // Required for floor_admin
});

// ============ HALL SCHEMAS ============
export const createHallSchema = z.object({
    name: z.string().min(2, 'Hall name must be at least 2 characters'),
    address: z.string().optional(),
    description: z.string().optional(),
});

export const updateHallSchema = createHallSchema.partial();

// ============ FLOOR SCHEMAS ============
export const createFloorSchema = z.object({
    hallId: z.string().uuid('Invalid hall ID'),
    floorNumber: z.number().int().positive(),
    name: z.string().optional(),
    adminId: z.string().uuid().optional(),
});

export const updateFloorSchema = createFloorSchema.partial();

// ============ ROOM SCHEMAS ============
export const createRoomSchema = z.object({
    floorId: z.string().uuid('Invalid floor ID'),
    roomNumber: z.string().min(1, 'Room number is required'),
    capacity: z.number().int().min(1).max(6).default(6),
});

export const updateRoomSchema = z.object({
    roomNumber: z.string().min(1).optional(),
    capacity: z.number().int().min(1).max(6).optional(),
    isLocked: z.boolean().optional(),
});

// ============ SEAT SCHEMAS ============
export const assignSeatSchema = z.object({
    roomId: z.string().uuid('Invalid room ID'),
    seatNumber: z.number().int().positive().optional(),
    studentId: z.string().uuid('Invalid student ID'),
});

// ============ MEAL SCHEMAS ============

export const createMealScheduleSchema = z.object({
    hallId: z.string().uuid('Invalid hall ID'),
    date: z.coerce.date(),
    mealType: z.enum(['breakfast', 'lunch', 'dinner']),
    menuItems: z.array(z.string()), // Removed min(1) to allow clearing menus
    description: z.string().optional(),
    calories: z.number().int().optional(),
    isVegetarian: z.boolean().default(false),
    isSpecial: z.boolean().default(false),
    mealCost: z.number().int().min(0).optional(),
});

export const bulkMealScheduleSchema = z.object({
    hallId: z.string().uuid('Invalid hall ID'),
    schedules: z.array(z.object({
        date: z.coerce.date(),
        mealType: z.enum(['breakfast', 'lunch', 'dinner']),
        menuItems: z.array(z.string()),
        description: z.string().optional(),
        calories: z.number().int().optional(),
        isVegetarian: z.boolean().default(false),
        isSpecial: z.boolean().default(false),
        mealCost: z.number().int().min(0).optional(),
    })).min(1),
});

export const generateMealQrSchema = z.object({
    hallId: z.string().uuid('Invalid hall ID'),
    date: z.coerce.date(),
    mealType: z.enum(['breakfast', 'lunch', 'dinner']),
    expiryMinutes: z.number().int().min(5).max(120).default(30),
});

export const scanMealQrSchema = z.object({
    qrData: z.string(),
    studentId: z.string().uuid('Invalid student ID'),
});

export const mealConfigSchema = z.object({
    hallId: z.string().uuid('Invalid hall ID'),
    breakfastCost: z.number().int().nonnegative(),
    lunchCost: z.number().int().nonnegative(),
    dinnerCost: z.number().int().nonnegative(),
    breakfastStartTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:mm)'),
    breakfastEndTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:mm)'),
    lunchStartTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:mm)'),
    lunchEndTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:mm)'),
    dinnerStartTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:mm)'),
    dinnerEndTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:mm)'),
    toggleDeadlineTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:mm)'),
    hallCharge: z.number().int().nonnegative(),
    otherCharges: z.record(z.number().int().nonnegative()).default({}),
});

export const dailyMealCostSchema = z.object({
    hallId: z.string().uuid('Invalid hall ID'),
    date: z.coerce.date(),
    breakfastCost: z.number().int().nonnegative(),
    lunchCost: z.number().int().nonnegative(),
    dinnerCost: z.number().int().nonnegative(),
});

export const toggleMealSchema = z.object({
    date: z.coerce.date(),
    status: z.enum(['on', 'off']),
    mealType: z.enum(['breakfast', 'lunch', 'dinner']).optional(),
});

export const verifyStudentQRSchema = z.object({
    qrToken: z.string().min(1, 'QR Token is required'),
});

// ============ COMPLAINT SCHEMAS ============
export const createComplaintSchema = z.object({
    roomId: z.string().uuid().optional(),
    title: z.string().min(5, 'Title must be at least 5 characters'),
    description: z.string().min(10, 'Description must be at least 10 characters'),
    category: z.string().optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
});

export const updateComplaintSchema = z.object({
    status: z.enum(['pending', 'in_progress', 'resolved', 'escalated']).optional(),
    assignedTo: z.string().uuid().optional(),
    adminNotes: z.string().optional(),
});

// ============ PAYMENT SCHEMAS ============
export const createPaymentSchema = z.object({
    amount: z.number().int().positive(),
    month: z.string(),
    year: z.number().int().min(2020),
    transactionId: z.string().optional(),
});

export const verifyPaymentSchema = z.object({
    status: z.enum(['verified', 'rejected']),
});

// ============ NOTICE SCHEMAS ============
export const createNoticeSchema = z.object({
    hallId: z.string().uuid().optional(),
    title: z.string().min(3, 'Title must be at least 3 characters'),
    content: z.string().min(10, 'Content must be at least 10 characters'),
    isGlobal: z.boolean().default(false),
    expiresAt: z.string().datetime().optional(),
});

// ============ SEARCH SCHEMA ============
export const searchSchema = z.object({
    query: z.string().min(1, 'Search query is required'),
    type: z.enum(['all', 'users', 'students', 'admins', 'halls', 'floors', 'rooms', 'meals', 'payments', 'complaints']).default('all'),
    filters: z.object({
        date: z.string().optional(),
        status: z.string().optional(),
        floor: z.string().optional(),
        role: z.string().optional(),
    }).optional(),
});

// Type exports
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type CreateHallInput = z.infer<typeof createHallSchema>;
export type CreateFloorInput = z.infer<typeof createFloorSchema>;
export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type CreateComplaintInput = z.infer<typeof createComplaintSchema>;
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type SearchInput = z.infer<typeof searchSchema>;
export type CreateMealScheduleInput = z.infer<typeof createMealScheduleSchema>;
