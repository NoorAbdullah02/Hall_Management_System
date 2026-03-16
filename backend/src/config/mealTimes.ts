// Meal time windows configuration
export const MEAL_TIMES = {
    breakfast: {
        start: { hour: 7, minute: 0 },
        end: { hour: 10, minute: 0 },
        displayName: 'Breakfast',
    },
    lunch: {
        start: { hour: 13, minute: 0 },
        end: { hour: 15, minute: 0 },
        displayName: 'Lunch',
    },
    dinner: {
        start: { hour: 19, minute: 0 },
        end: { hour: 21, minute: 30 },
        displayName: 'Dinner',
    },
} as const;

export type MealType = keyof typeof MEAL_TIMES;

export interface MealWindow {
    mealType: MealType;
    displayName: string;
    start: { hour: number; minute: number };
    end: { hour: number; minute: number };
    minutesRemaining: number;
    isActive: boolean;
}


export function getCurrentMealWindow(): MealWindow | null {
    const now = new Date();
    // Normalize to UTC+6 (Bangladesh Standard Time)
    // now.getTime() is in UTC ms. 
    // We want the hour/minute as it would be in UTC+6.
    const bstOffset = 6 * 60; // 6 hours in minutes
    const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
    const currentMinutes = (utcMinutes + bstOffset) % (24 * 60);

    for (const [mealType, times] of Object.entries(MEAL_TIMES)) {
        const startMinutes = times.start.hour * 60 + times.start.minute;
        const endMinutes = times.end.hour * 60 + times.end.minute;

        if (currentMinutes >= startMinutes && currentMinutes < endMinutes) {
            return {
                mealType: mealType as MealType,
                displayName: times.displayName,
                start: times.start,
                end: times.end,
                minutesRemaining: endMinutes - currentMinutes,
                isActive: true,
            };
        }
    }

    return null; // Outside all meal windows
}

/**
 * Get the next upcoming meal window
 */
export function getNextMealWindow(): MealWindow | null {
    const now = new Date();
    const bstOffset = 6 * 60;
    const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
    const currentMinutes = (utcMinutes + bstOffset) % (24 * 60);

    const mealEntries = Object.entries(MEAL_TIMES) as [MealType, typeof MEAL_TIMES[MealType]][];

    // Find next meal today
    for (const [mealType, times] of mealEntries) {
        const startMinutes = times.start.hour * 60 + times.start.minute;

        if (currentMinutes < startMinutes) {
            return {
                mealType,
                displayName: times.displayName,
                start: times.start,
                end: times.end,
                minutesRemaining: startMinutes - currentMinutes,
                isActive: false,
            };
        }
    }

    // If no meal today, return tomorrow's breakfast
    const breakfast = MEAL_TIMES.breakfast;
    const minutesToTomorrow = (24 * 60 - currentMinutes) + (breakfast.start.hour * 60 + breakfast.start.minute);

    return {
        mealType: 'breakfast',
        displayName: breakfast.displayName,
        start: breakfast.start,
        end: breakfast.end,
        minutesRemaining: minutesToTomorrow,
        isActive: false,
    };
}

/**
 * Check if a specific meal type is currently active
 */
export function isMealWindowActive(mealType: MealType): boolean {
    const current = getCurrentMealWindow();
    return current?.mealType === mealType;
}

/**
 * Get expiration time for current meal QR code
 */
export function getMealExpirationTime(mealType: MealType): Date {
    const expiresAt = new Date();
    const mealEnd = MEAL_TIMES[mealType].end;
    expiresAt.setHours(mealEnd.hour, mealEnd.minute, 0, 0);
    return expiresAt;
}

/**
 * Format minutes to human-readable time
 */
export function formatMinutesToTime(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;

    if (hours > 0) {
        return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
}

/**
 * Get meal time display string (e.g., "7:00 AM - 9:30 AM")
 */
export function getMealTimeDisplay(mealType: MealType): string {
    const meal = MEAL_TIMES[mealType];
    const startHour = meal.start.hour > 12 ? meal.start.hour - 12 : meal.start.hour;
    const startPeriod = meal.start.hour >= 12 ? 'PM' : 'AM';
    const endHour = meal.end.hour > 12 ? meal.end.hour - 12 : meal.end.hour;
    const endPeriod = meal.end.hour >= 12 ? 'PM' : 'AM';

    return `${startHour}:${meal.start.minute.toString().padStart(2, '0')} ${startPeriod} - ${endHour}:${meal.end.minute.toString().padStart(2, '0')} ${endPeriod}`;
}
