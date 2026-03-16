import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore, isAdmin } from '@/store/authStore';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import StudentRegisterPage from '@/pages/auth/StudentRegisterPage';
import AdminRegisterPage from '@/pages/auth/AdminRegisterPage';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Dashboard from '@/pages/Dashboard';
import HallsPage from '@/pages/HallsPage';
import FloorsPage from '@/pages/FloorsPage';
import RoomsPage from '@/pages/RoomsPage';
import MealsPage from '@/pages/MealsPage';
import MealManagementPage from '@/pages/MealManagementPage';
import RealTimeDashboard from '@/pages/RealTimeDashboard';
import ComplaintsPage from '@/pages/ComplaintsPage';
import PaymentsPage from '@/pages/PaymentsPage';
import UsersPage from '@/pages/UsersPage';
import NoticesPage from '@/pages/NoticesPage';
import ExpensesPage from '@/pages/ExpensesPage';
import ProfilePage from '@/pages/ProfilePage';
import VapiAssistant from '@/components/VapiAssistant';

// Protected route component
function ProtectedRoute({ children }: { children: React.ReactNode }) {
    const { isAuthenticated } = useAuthStore();

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    return <>{children}</>;
}

// Admin only route
function AdminRoute({ children }: { children: React.ReactNode }) {
    const { isAuthenticated, user } = useAuthStore();

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (!user || !isAdmin(user.role)) {
        return <Navigate to="/dashboard" replace />;
    }

    return <>{children}</>;
}

export default function App() {
    const { isAuthenticated } = useAuthStore();

    return (
        <>
            <Routes>
                {/* Public routes */}
                <Route
                    path="/login"
                    element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginPage />}
                />
                <Route
                    path="/register"
                    element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <RegisterPage />}
                />
                <Route
                    path="/register/student"
                    element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <StudentRegisterPage />}
                />
                <Route
                    path="/register/admin"
                    element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <AdminRegisterPage />}
                />

                {/* Protected routes with dashboard layout */}
                <Route
                    path="/"
                    element={
                        <ProtectedRoute>
                            <DashboardLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route index element={<Navigate to="/dashboard" replace />} />
                    <Route path="dashboard" element={<Dashboard />} />
                    <Route path="analytics" element={<AdminRoute><RealTimeDashboard /></AdminRoute>} />
                    <Route path="halls" element={<AdminRoute><HallsPage /></AdminRoute>} />
                    <Route path="floors" element={<AdminRoute><FloorsPage /></AdminRoute>} />
                    <Route path="rooms" element={<ProtectedRoute><RoomsPage /></ProtectedRoute>} />
                    <Route path="meals" element={<MealsPage />} />
                    <Route path="meal-management" element={<MealManagementPage />} />
                    <Route path="complaints" element={<ComplaintsPage />} />
                    <Route path="payments" element={<PaymentsPage />} />
                    <Route path="expenses" element={<AdminRoute><ExpensesPage /></AdminRoute>} />
                    <Route path="notices" element={<AdminRoute><NoticesPage /></AdminRoute>} />
                    <Route path="users" element={<AdminRoute><UsersPage /></AdminRoute>} />
                    <Route path="profile" element={<ProfilePage />} />
                </Route>

                {/* Catch all */}
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
            <VapiAssistant />
        </>
    );
}
