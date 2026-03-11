
import { create } from 'zustand';
import { persist } from 'zustand/middleware';


export type Role = 'super_admin' | 'hall_admin' | 'floor_admin' | 'meal_admin' | 'student';

export interface User {
    id: string;
    email: string;
    name: string;
    role: Role;
    profileImage?: string;
    phone?: string;
    studentId?: string;
    hallId?: string;
    seat?: {
        seatNumber: number;
        room: { roomNumber: string };
        floor: { floorNumber: number };
        hall: { id: string; name: string };
    };
}

interface AuthState {
    token: string | null;
    user: User | null;
    isAuthenticated: boolean;
    login: (token: string, user: User) => void;
    logout: () => void;
    updateUser: (user: Partial<User>) => void;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            token: null,
            user: null,
            isAuthenticated: false,
            login: (token, user) =>
                set({
                    token,
                    user,
                    isAuthenticated: true,
                }),
            logout: () =>
                set({
                    token: null,
                    user: null,
                    isAuthenticated: false,
                }),
            updateUser: (userData) =>
                set((state) => ({
                    user: state.user ? { ...state.user, ...userData } : null,
                })),
        }),
        {
            name: 'auth-storage',
        }
    )
);

// Role utilities
export const isAdmin = (role: Role): boolean => {
    return ['super_admin', 'hall_admin', 'floor_admin', 'meal_admin'].includes(role);
};

export const isSuperAdmin = (role: Role): boolean => {
    return role === 'super_admin';
};

export const canManageHalls = (role: Role): boolean => {
    return ['super_admin', 'hall_admin'].includes(role);
};

export const canManageFloors = (role: Role): boolean => {
    return ['super_admin', 'hall_admin', 'floor_admin'].includes(role);
};

export const canGenerateQR = (role: Role): boolean => {
    return ['super_admin', 'meal_admin'].includes(role);
};

export const canScanQR = (role: Role): boolean => {
    return ['super_admin', 'hall_admin', 'floor_admin'].includes(role);
};

export const canVerifyPayments = (role: Role): boolean => {
    return ['super_admin', 'hall_admin', 'floor_admin'].includes(role);
};
