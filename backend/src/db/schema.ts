import { pgTable, text, timestamp, uuid, integer, boolean, pgEnum, jsonb } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// ============ ENUMS ============
export const roleEnum = pgEnum('role', [
    'super_admin',
    'hall_admin',
    'floor_admin',
    'meal_admin',
    'student'
]);

export const complaintStatusEnum = pgEnum('complaint_status', [
    'pending',
    'in_progress',
    'resolved',
    'escalated'
]);

export const paymentStatusEnum = pgEnum('payment_status', [
    'pending',
    'verified',
    'rejected'
]);

export const mealTypeEnum = pgEnum('meal_type', [
    'breakfast',
    'lunch',
    'dinner'
]);

export const mealStatusEnum = pgEnum('meal_status', [
    'on',
    'off'
]);

export const roomChangeStatusEnum = pgEnum('room_change_status', [
    'pending',
    'approved',
    'rejected',
    'completed'
]);

export const users = pgTable('users', {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').unique().notNull(),
    password: text('password').notNull(),
    name: text('name').notNull(),
    phone: text('phone'),
    role: roleEnum('role').notNull().default('student'),
    profileImage: text('profile_image'),
    studentId: text('student_id').unique(),
    mealDefaultStatus: mealStatusEnum('meal_default_status').default('on').notNull(),
    isActive: boolean('is_active').default(true),
    isApproved: boolean('is_approved').default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const halls = pgTable('halls', {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    address: text('address'),
    description: text('description'),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============ FLOORS ============
export const floors = pgTable('floors', {
    id: uuid('id').defaultRandom().primaryKey(),
    hallId: uuid('hall_id').references(() => halls.id, { onDelete: 'cascade' }).notNull(),
    floorNumber: integer('floor_number').notNull(),
    name: text('name'),
    adminId: uuid('admin_id').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============ ROOMS ============
export const rooms = pgTable('rooms', {
    id: uuid('id').defaultRandom().primaryKey(),
    floorId: uuid('floor_id').references(() => floors.id, { onDelete: 'cascade' }).notNull(),
    roomNumber: text('room_number').notNull(),
    capacity: integer('capacity').default(6).notNull(),
    isLocked: boolean('is_locked').default(false),
    qrCode: text('qr_code'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============ SEATS ============
export const seats = pgTable('seats', {
    id: uuid('id').defaultRandom().primaryKey(),
    roomId: uuid('room_id').references(() => rooms.id, { onDelete: 'cascade' }).notNull(),
    seatNumber: integer('seat_number').notNull(),
    studentId: uuid('student_id').references(() => users.id),
    assignedAt: timestamp('assigned_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});


// ============ MEAL CONFIGURATIONS ============
export const mealConfigs = pgTable('meal_configs', {
    id: uuid('id').defaultRandom().primaryKey(),
    hallId: uuid('hall_id').references(() => halls.id, { onDelete: 'cascade' }).unique().notNull(),
    breakfastCost: integer('breakfast_cost').default(0).notNull(),
    lunchCost: integer('lunch_cost').default(0).notNull(),
    dinnerCost: integer('dinner_cost').default(0).notNull(),
    breakfastStartTime: text('breakfast_start_time').default('07:30').notNull(),
    breakfastEndTime: text('breakfast_end_time').default('09:30').notNull(),
    lunchStartTime: text('lunch_start_time').default('13:00').notNull(),
    lunchEndTime: text('lunch_end_time').default('14:30').notNull(),
    dinnerStartTime: text('dinner_start_time').default('20:00').notNull(),
    dinnerEndTime: text('dinner_end_time').default('21:30').notNull(),
    toggleDeadlineTime: text('toggle_deadline_time').default('20:30').notNull(), // Previous night's deadline
    hallCharge: integer('hall_charge').default(0).notNull(), // Monthly base hall cost
    otherCharges: jsonb('other_charges').default({}).notNull(), // { "internet": 500, "laundry": 200 }
    updatedBy: uuid('updated_by').references(() => users.id),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============ DAILY MEAL COSTS ============
export const dailyMealCosts = pgTable('daily_meal_costs', {
    id: uuid('id').defaultRandom().primaryKey(),
    hallId: uuid('hall_id').references(() => halls.id, { onDelete: 'cascade' }).notNull(),
    date: timestamp('date').notNull(),
    breakfastCost: integer('breakfast_cost').notNull(),
    lunchCost: integer('lunch_cost').notNull(),
    dinnerCost: integer('dinner_cost').notNull(),
    updatedBy: uuid('updated_by').references(() => users.id),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============ USER MEAL STATUS ============
export const userMealStatus = pgTable('user_meal_status', {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('student_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    date: timestamp('date').notNull(),
    mealType: mealTypeEnum('meal_type').notNull(),
    status: mealStatusEnum('status').default('off').notNull(),
    qrToken: text('qr_token').unique(), // Unique token generated for this specific meal
    isScanned: boolean('is_scanned').default(false),
    scannedAt: timestamp('scanned_at'),
    scannedBy: uuid('scanned_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============ MEAL QR CODES ============
export const mealQr = pgTable('meal_qr', {
    id: uuid('id').defaultRandom().primaryKey(),
    hallId: uuid('hall_id').references(() => halls.id, { onDelete: 'cascade' }).notNull(),
    date: timestamp('date').notNull(),
    mealType: mealTypeEnum('meal_type').notNull(),
    qrCode: text('qr_code').notNull(),
    qrData: text('qr_data').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============ MEAL SCANS ============
export const mealScans = pgTable('meal_scans', {
    id: uuid('id').defaultRandom().primaryKey(),
    mealQrId: uuid('meal_qr_id').references(() => mealQr.id, { onDelete: 'cascade' }).notNull(),
    studentId: uuid('student_id').references(() => users.id).notNull(),
    scannedBy: uuid('scanned_by').references(() => users.id).notNull(),
    scannedAt: timestamp('scanned_at').defaultNow().notNull(),
});

// ============ STUDENT MEAL QR CODES ============
export const studentMealQr = pgTable('student_meal_qr', {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('student_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    mealStatusId: uuid('meal_status_id').references(() => userMealStatus.id, { onDelete: 'cascade' }).notNull(),
    qrCode: text('qr_code').notNull(), // Base64 QR image or data URL
    qrToken: text('qr_token').unique().notNull(), // Encrypted payload for validation
    expiresAt: timestamp('expires_at').notNull(),
    isUsed: boolean('is_used').default(false).notNull(),
    usedAt: timestamp('used_at'),
    scannedBy: uuid('scanned_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============ PAYMENTS ============
export const payments = pgTable('payments', {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('student_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    billId: uuid('bill_id'), // Link to specific monthly bill
    amount: integer('amount').notNull(),
    month: text('month').notNull(),
    year: integer('year').notNull(),
    status: paymentStatusEnum('status').default('pending').notNull(),
    transactionId: text('transaction_id'),
    verifiedBy: uuid('verified_by').references(() => users.id),
    verifiedAt: timestamp('verified_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============ MONTHLY BILLS ============
export const monthlyBills = pgTable('monthly_bills', {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('student_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    month: text('month').notNull(),
    year: integer('year').notNull(),
    hallCost: integer('hall_cost').notNull(),
    mealCost: integer('meal_cost').notNull(),
    otherCosts: integer('other_costs').default(0).notNull(),
    totalAmount: integer('total_amount').notNull(),
    isPaid: boolean('is_paid').default(false),
    generatedAt: timestamp('generated_at').defaultNow().notNull(),
});

// ============ RECEIPTS ============
export const receipts = pgTable('receipts', {
    id: uuid('id').defaultRandom().primaryKey(),
    paymentId: uuid('payment_id').references(() => payments.id, { onDelete: 'cascade' }).notNull(),
    imageUrl: text('image_url').notNull(),
    uploadedAt: timestamp('uploaded_at').defaultNow().notNull(),
});

// ============ COMPLAINTS ============
export const complaints = pgTable('complaints', {
    id: uuid('id').defaultRandom().primaryKey(),
    roomId: uuid('room_id').references(() => rooms.id),
    studentId: uuid('student_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    category: text('category'),
    status: complaintStatusEnum('status').default('pending').notNull(),
    priority: text('priority').default('medium'),
    assignedTo: uuid('assigned_to').references(() => users.id),
    escalatedTo: uuid('escalated_to').references(() => users.id),
    resolvedAt: timestamp('resolved_at'),
    adminNotes: text('admin_notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============ MEAL SCHEDULES ============
export const mealSchedules = pgTable('meal_schedules', {
    id: uuid('id').defaultRandom().primaryKey(),
    hallId: uuid('hall_id').references(() => halls.id, { onDelete: 'cascade' }).notNull(),
    date: timestamp('date').notNull(),
    mealType: mealTypeEnum('meal_type').notNull(),
    menuItems: jsonb('menu_items').$type<string[]>(), // Array of dishes
    description: text('description'),
    calories: integer('calories'),
    isVegetarian: boolean('is_vegetarian').default(false),
    isSpecial: boolean('is_special').default(false),
    mealCost: integer('meal_cost').default(0), // Added based on earlier discovery
    openTime: timestamp('open_time'), // When meal service opens
    closeTime: timestamp('close_time'), // When meal service normally closes
    isOpen: boolean('is_open').default(false), // Is meal currently open
    adminExtendedUntil: timestamp('admin_extended_until'), // When admin extended the meal until
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at').defaultNow(),
});

export const mealRatings = pgTable('meal_ratings', {
    id: uuid('id').defaultRandom().primaryKey(),
    scheduleId: uuid('schedule_id').references(() => mealSchedules.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id').references(() => users.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(), // 1-5
    comment: text('comment'),
    createdAt: timestamp('created_at').defaultNow(),
});

// Relations
export const mealSchedulesRelations = relations(mealSchedules, ({ one, many }) => ({
    hall: one(halls, {
        fields: [mealSchedules.hallId],
        references: [halls.id],
    }),
    creator: one(users, {
        fields: [mealSchedules.createdBy],
        references: [users.id],
    }),
    ratings: many(mealRatings),
}));

export const mealRatingsRelations = relations(mealRatings, ({ one }) => ({
    schedule: one(mealSchedules, {
        fields: [mealRatings.scheduleId],
        references: [mealSchedules.id],
    }),
    student: one(users, {
        fields: [mealRatings.studentId],
        references: [users.id],
    }),
}));

// ============ NOTICES ============
export const notices = pgTable('notices', {
    id: uuid('id').defaultRandom().primaryKey(),
    hallId: uuid('hall_id').references(() => halls.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    content: text('content').notNull(),
    isGlobal: boolean('is_global').default(false),
    expiresAt: timestamp('expires_at'),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============ NOTIFICATIONS ============
export const notifications = pgTable('notifications', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    type: text('type').default('info'),
    isRead: boolean('is_read').default(false),
    link: text('link'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============ EXPENSES ============
export const expenses = pgTable('expenses', {
    id: uuid('id').defaultRandom().primaryKey(),
    hallId: uuid('hall_id').references(() => halls.id, { onDelete: 'cascade' }).notNull(),
    title: text('title').notNull(),
    description: text('description'),
    amount: integer('amount').notNull(),
    category: text('category').notNull(), // 'repair', 'utility', 'salary', 'other'
    date: timestamp('date').notNull(),
    createdBy: uuid('created_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============ AUDIT LOGS ============
export const auditLogs = pgTable('audit_logs', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: uuid('entity_id'),
    details: jsonb('details'),
    ipAddress: text('ip_address'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============ SEARCH LOGS ============
export const searchLogs = pgTable('search_logs', {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id),
    query: text('query').notNull(),
    filters: jsonb('filters'),
    resultsCount: integer('results_count'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============ RELATIONS ============
export const usersRelations = relations(users, ({ many, one }) => ({
    seats: many(seats),
    payments: many(payments),
    complaints: many(complaints),
    notifications: many(notifications),
    managedFloors: many(floors),
    mealStatus: many(userMealStatus),
    bills: many(monthlyBills),
}));

export const hallsRelations = relations(halls, ({ many, one }) => ({
    floors: many(floors),
    mealQr: many(mealQr),
    notices: many(notices),
    createdByUser: one(users, { fields: [halls.createdBy], references: [users.id] }),
}));

export const floorsRelations = relations(floors, ({ one, many }) => ({
    hall: one(halls, { fields: [floors.hallId], references: [halls.id] }),
    admin: one(users, { fields: [floors.adminId], references: [users.id] }),
    rooms: many(rooms),
}));

export const roomsRelations = relations(rooms, ({ one, many }) => ({
    floor: one(floors, { fields: [rooms.floorId], references: [floors.id] }),
    seats: many(seats),
    complaints: many(complaints),
}));

export const seatsRelations = relations(seats, ({ one }) => ({
    room: one(rooms, { fields: [seats.roomId], references: [rooms.id] }),
    student: one(users, { fields: [seats.studentId], references: [users.id] }),
}));

export const paymentsRelations = relations(payments, ({ one, many }) => ({
    student: one(users, { fields: [payments.studentId], references: [users.id] }),
    verifier: one(users, { fields: [payments.verifiedBy], references: [users.id] }),
    receipts: many(receipts),
}));

export const receiptsRelations = relations(receipts, ({ one }) => ({
    payment: one(payments, { fields: [receipts.paymentId], references: [payments.id] }),
}));

export const complaintsRelations = relations(complaints, ({ one }) => ({
    room: one(rooms, { fields: [complaints.roomId], references: [rooms.id] }),
    student: one(users, { fields: [complaints.studentId], references: [users.id] }),
    assignedAdmin: one(users, { fields: [complaints.assignedTo], references: [users.id] }),
    escalatedAdmin: one(users, { fields: [complaints.escalatedTo], references: [users.id] }),
}));

export const mealScansRelations = relations(mealScans, ({ one }) => ({
    mealQr: one(mealQr, { fields: [mealScans.mealQrId], references: [mealQr.id] }),
    student: one(users, { fields: [mealScans.studentId], references: [users.id] }),
    scanner: one(users, { fields: [mealScans.scannedBy], references: [users.id] }),
}));

export const userMealStatusRelations = relations(userMealStatus, ({ one }) => ({
    student: one(users, { fields: [userMealStatus.studentId], references: [users.id] }),
    scanner: one(users, { fields: [userMealStatus.scannedBy], references: [users.id] }),
}));

export const studentMealQrRelations = relations(studentMealQr, ({ one }) => ({
    student: one(users, { fields: [studentMealQr.studentId], references: [users.id] }),
    mealStatus: one(userMealStatus, { fields: [studentMealQr.mealStatusId], references: [userMealStatus.id] }),
    scanner: one(users, { fields: [studentMealQr.scannedBy], references: [users.id] }),
}));

export const monthlyBillsRelations = relations(monthlyBills, ({ one, many }) => ({
    student: one(users, { fields: [monthlyBills.studentId], references: [users.id] }),
    payment: many(payments),
}));

// ============ ROOM CHANGE REQUESTS ============
export const roomChangeRequests = pgTable('room_change_requests', {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('student_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
    currentSeatId: uuid('current_seat_id').references(() => seats.id),
    requestedSeatId: uuid('requested_seat_id').references(() => seats.id),
    currentRoomId: uuid('current_room_id').references(() => rooms.id),
    requestedRoomId: uuid('requested_room_id').references(() => rooms.id),
    reason: text('reason'),
    status: roomChangeStatusEnum('status').default('pending').notNull(),
    reviewedBy: uuid('reviewed_by').references(() => users.id),
    adminNotes: text('admin_notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const roomChangeRequestsRelations = relations(roomChangeRequests, ({ one }) => ({
    student: one(users, { fields: [roomChangeRequests.studentId], references: [users.id] }),
    currentSeat: one(seats, { fields: [roomChangeRequests.currentSeatId], references: [seats.id] }),
    requestedSeat: one(seats, { fields: [roomChangeRequests.requestedSeatId], references: [seats.id] }),
    currentRoom: one(rooms, { fields: [roomChangeRequests.currentRoomId], references: [rooms.id] }),
    requestedRoom: one(rooms, { fields: [roomChangeRequests.requestedRoomId], references: [rooms.id] }),
    reviewer: one(users, { fields: [roomChangeRequests.reviewedBy], references: [users.id] }),
}));
