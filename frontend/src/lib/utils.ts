import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date): string {
    return new Date(date).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

/**
 * Format a date to YYYY-MM-DD using UTC methods to prevent day-shifting
 */
export function formatLocalDate(date: Date | string): string {
    const d = new Date(date);
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function formatDateTime(date: string | Date): string {
    return new Date(date).toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function formatCurrency(amount: number): string {
    return `৳${amount.toLocaleString()}`;
}

export function getInitials(name: string): string {
    return name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
}

export function getRoleBadgeColor(role: string): string {
    const colors: Record<string, string> = {
        super_admin: 'badge-purple',
        hall_admin: 'badge-info',
        floor_admin: 'badge-success',
        meal_admin: 'badge-warning',
        student: 'badge-info',
    };
    return colors[role] || 'badge-info';
}

export function getRoleDisplayName(role: string): string {
    const names: Record<string, string> = {
        super_admin: 'Super Admin',
        hall_admin: 'Hall Admin',
        floor_admin: 'Floor Admin',
        meal_admin: 'Meal Admin',
        student: 'Student',
    };
    return names[role] || role;
}

export function getStatusBadgeColor(status: string): string {
    const colors: Record<string, string> = {
        pending: 'badge-warning',
        in_progress: 'badge-info',
        resolved: 'badge-success',
        escalated: 'badge-error',
        verified: 'badge-success',
        rejected: 'badge-error',
    };
    return colors[status] || 'badge-info';
}
