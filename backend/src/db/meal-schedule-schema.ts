// Add to existing schema.ts file - append these new tables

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
