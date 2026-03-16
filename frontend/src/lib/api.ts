import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/store/authStore';

// Use environment variable or fall back to localhost
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

export const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor to add auth token
api.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        const token = useAuthStore.getState().token;
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
    (response) => response,
    (error: AxiosError<{ error?: string }>) => {
        if (error.response?.status === 401) {
            // Token expired or invalid
            useAuthStore.getState().logout();
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

// API functions
export const authAPI = {
    login: (email: string, password: string) =>
        api.post('/auth/login', { email, password }),

    register: (data: {
        email: string;
        password: string;
        name: string;
        phone?: string;
        role: string;
        floorId?: string;
    }) => api.post('/auth/register', data),

    me: () => api.get('/auth/me'),
};

export const hallsAPI = {
    getAll: () => api.get('/halls'),
    getById: (id: string) => api.get(`/halls/${id}`),
    create: (data: { name: string; address?: string; description?: string }) =>
        api.post('/halls', data),
    update: (id: string, data: Partial<{ name: string; address: string; description: string }>) =>
        api.put(`/halls/${id}`, data),
    delete: (id: string) => api.delete(`/halls/${id}`),
    getStats: (id: string) => api.get(`/halls/${id}/stats`),
};

export const floorsAPI = {
    getAll: () => api.get('/floors'),
    getById: (id: string) => api.get(`/floors/${id}`),
    create: (data: { hallId: string; floorNumber: number; name?: string; adminId?: string }) =>
        api.post('/floors', data),
    update: (id: string, data: Partial<{ floorNumber: number; name: string; adminId: string }>) =>
        api.put(`/floors/${id}`, data),
    delete: (id: string) => api.delete(`/floors/${id}`),
};

export const roomsAPI = {
    getAll: (floorId?: string) => api.get('/rooms', { params: { floorId } }),
    getById: (id: string) => api.get(`/rooms/${id}`),
    create: (data: { floorId: string; roomNumber: string; capacity?: number }) =>
        api.post('/rooms', data),
    update: (id: string, data: Partial<{ roomNumber: string; capacity: number; isLocked: boolean }>) =>
        api.put(`/rooms/${id}`, data),
    delete: (id: string) => api.delete(`/rooms/${id}`),
};

export const mealsAPI = {
    getQRCodes: (hallId?: string) => api.get('/meals', { params: { hallId } }),
    generateQR: (data: { hallId: string; date: string; mealType: string; expiryMinutes?: number }) =>
        api.post('/meals', data),
    scanQR: (data: { qrData: string; studentId: string }) =>
        api.post('/meals/scan', data),

    // Meal Schedules
    getSchedules: (params: any) => api.get('/meals/schedule', { params }),
    createSchedule: (data: any) => api.post('/meals/schedule', data),
    bulkUpdateSchedules: (data: { hallId: string; schedules: any[] }) => api.post('/meals/schedule/bulk', data),

    // Meal Configuration (Costs)
    getMealConfig: (hallId: string) => api.get(`/halls/${hallId}/meal-config`),
    updateMealConfig: (hallId: string, data: any) => api.post(`/halls/${hallId}/meal-config`, data),
    getDailyMealCosts: (hallId: string, params: { date?: string; startDate?: string; endDate?: string }) =>
        api.get(`/halls/${hallId}/daily-meal-costs`, { params }),
    updateDailyMealCosts: (hallId: string, data: any) => api.post(`/halls/${hallId}/daily-meal-costs`, data),
    bulkUpdateDailyMealCosts: (hallId: string, data: { costs: any[] }) => api.post(`/halls/${hallId}/daily-meal-costs/bulk`, data),

    // Student QR
    generateStudentQR: (data: { date: string; mealType: string }) => api.post('/student/generate-meal-qr', data),
    getQR: (date: string, mealType: string) => api.get('/student/generate-meal-qr', { params: { date, mealType } }),

    toggleStudentMeal: (data: { date: string; status: 'on' | 'off'; mealType?: string }) =>
        api.post('/student/meal', data),
    bulkToggleMeals: (data: { dates: string[]; status: 'on' | 'off' }) =>
        api.post('/student/meal/bulk', data),
    getStudentMealStatus: (params: { date?: string; startDate?: string; endDate?: string }) =>
        api.get('/student/meal', { params }),
    getStudentStats: () => api.get('/student/stats'),
    verifyStudentQR: (qrToken: string) => api.post('/meals/verify-student', { qrToken }),

    // Admin Student Scanner
    scanStudentQR: (qrData: string) => api.post('/meals/scan-student-qr', { qrData }),
    getScanStats: () => api.get('/meals/scan-student-qr'),
    getDailyParticipationStats: (params: { date: string; hallId?: string }) =>
        api.get('/meals/daily-stats', { params }),

    // Meal Schedules with times
    getMealSchedules: (params: { date?: string; hallId?: string }) =>
        api.get('/meals/schedules', { params }),

    // Meal Time Management (Meal Admin)
    openMeal: (mealScheduleId: string, extensionMinutes?: number) =>
        api.post('/meals/time-management', { mealScheduleId, extensionMinutes }),
    extendMealTime: (mealScheduleId: string, extensionMinutes: number) =>
        api.put('/meals/time-management', { mealScheduleId, extensionMinutes }),
    closeMeal: (mealScheduleId: string) =>
        api.delete('/meals/time-management', { params: { id: mealScheduleId } }),
};

export const complaintsAPI = {
    getAll: (status?: string) => api.get('/complaints', { params: { status } }),
    getById: (id: string) => api.get(`/complaints/${id}`),
    create: (data: { roomId?: string; title: string; description: string; category?: string; priority?: string }) =>
        api.post('/complaints', data),
    update: (id: string, data: { status?: string; assignedTo?: string; adminNotes?: string }) =>
        api.put(`/complaints/${id}`, data),
};

export const paymentsAPI = {
    getAll: () => api.get('/payments'),
    create: (data: { amount: number; month: string; year: number; transactionId?: string }) =>
        api.post('/payments', data),
    verify: (id: string, status: 'verified' | 'rejected') =>
        api.put(`/payments/${id}/verify`, { status }),
    bulkVerify: (paymentIds: string[], status: 'verified' | 'rejected') =>
        api.post('/payments/bulk-verify', { paymentIds, status }),
    uploadReceipt: (paymentId: string, file: File) => {
        const formData = new FormData();
        formData.append('paymentId', paymentId);
        formData.append('file', file);
        return api.post('/receipts', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
    getAllBills: (studentId?: string) => api.get('/billing', { params: { studentId } }),
};

export const billingAPI = {
    generateBills: (month: string, year: number) => api.post('/billing', { month, year }),
    getStudentBills: (studentId?: string) => api.get('/billing', { params: { studentId } }),
};

export const usersAPI = {
    getAll: (role?: string, search?: string, unassigned?: boolean, date?: string) =>
        api.get('/users', { params: { role, search, unassigned, date } }),
    getById: (id: string) => api.get(`/users/${id}`),
    update: (id: string, data: Partial<{ name: string; phone: string; isActive: boolean; isApproved: boolean; role: string }>) =>
        api.put(`/users/${id}`, data),
    delete: (id: string) => api.delete(`/users/${id}`),
    uploadProfileImage: (file: File) => {
        const formData = new FormData();
        formData.append('file', file);
        return api.post('/users/profile/image', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
    bulkImport: (users: any[]) => api.post('/users/bulk-import', { users }),
};

export const searchAPI = {
    global: (query: string, type?: string) =>
        api.get('/search', { params: { query, type } }),
};

export const seatsAPI = {
    assign: (data: { roomId: string; studentId: string; seatNumber?: number }) =>
        api.post('/seats', data),
    remove: (seatId: string) => api.delete(`/seats?seatId=${seatId}`),
};

export const notificationsAPI = {
    getAll: () => api.get('/notifications'),
    markRead: (ids?: string[]) => api.put('/notifications', { ids }),
};

export const noticesAPI = {
    getAll: (hallId?: string) => api.get('/notices', { params: { hallId } }),
    create: (data: { title: string; content: string; isGlobal: boolean; hallId?: string; expiresAt?: string }) =>
        api.post('/notices', data),
    delete: (id: string) => api.delete(`/notices?id=${id}`),
};

export const expensesAPI = {
    getAll: (hallId?: string) => api.get('/expenses', { params: { hallId } }),
    create: (data: { title: string; description?: string; amount: number; category: string; hallId: string; date?: string }) =>
        api.post('/expenses', data),
    delete: (id: string) => api.delete(`/expenses?id=${id}`),
};

export const dashboardAPI = {
    getMetrics: () => api.get('/dashboard/metrics'),
};

export const roomChangesAPI = {
    getAll: (status?: string, studentId?: string) =>
        api.get('/room-changes', { params: { status, studentId } }),
    createRequest: (data: { requestedSeatId?: string; requestedRoomId?: string; reason: string }) =>
        api.post('/room-changes', data),
    reviewRequest: (requestId: string, status: 'approved' | 'rejected', adminNotes?: string) =>
        api.put(`/room-changes?id=${requestId}`, { status, adminNotes }),
};

export const aiAPI = {
    chat: (message: string, chatHistory: any[]) =>
        api.post('/ai/chat', { message, chatHistory }),
};

