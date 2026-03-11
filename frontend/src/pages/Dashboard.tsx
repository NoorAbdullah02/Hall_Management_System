import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import {
    Building2,
    Layers,
    DoorOpen,
    Users as UsersIcon,
    MessageSquareWarning,
    CreditCard,
    Zap,
    ZapOff
} from 'lucide-react';
import { useAuthStore, isAdmin } from '@/store/authStore';
import { getRoleDisplayName } from '@/lib/utils';

// Dashboard role-specific components
import StudentDashboard from '@/components/dashboard/StudentDashboard';
import MealAdminDashboard from '@/components/dashboard/MealAdminDashboard';
import HallAdminDashboard from '@/components/dashboard/HallAdminDashboard';
import SuperAdminDashboard from '@/components/dashboard/SuperAdminDashboard';
import FinancialOverview from '@/components/admin/FinancialOverview';
import { dashboardAPI } from '@/lib/api';

export default function Dashboard() {
    const { user } = useAuthStore();
    const isUserAdmin = user && isAdmin(user.role);

    const { data: metricsResult } = useQuery({
        queryKey: ['dashboard-metrics'],
        queryFn: () => dashboardAPI.getMetrics(),
    });
    const metrics = metricsResult?.data?.data;

    const stats = [
        {
            label: 'Total Halls',
            value: metrics?.hallStatus?.totalHalls || 0,
            icon: Building2,
            color: 'from-cyan-500 to-blue-600',
            visible: !!isUserAdmin,
        },
        {
            label: 'Total Floors',
            value: metrics?.hallStatus?.totalFloors || 0,
            icon: Layers,
            color: 'from-purple-500 to-pink-600',
            visible: !!isUserAdmin,
        },
        {
            label: 'Total Rooms',
            value: metrics?.hallStatus?.totalRooms || 0,
            icon: DoorOpen,
            color: 'from-green-500 to-emerald-600',
            visible: !!isUserAdmin,
        },
        {
            label: 'Total Users',
            value: metrics?.totalUsers || 0,
            icon: UsersIcon,
            color: 'from-orange-500 to-red-600',
            visible: !!isUserAdmin,
        },
        {
            label: 'Active Complaints',
            value: metrics?.activeComplaints || 0,
            icon: MessageSquareWarning,
            color: 'from-yellow-500 to-orange-600',
            visible: true,
        },
        {
            label: 'Pending Payments',
            value: metrics?.pendingPayments || 0,
            icon: CreditCard,
            color: 'from-pink-500 to-rose-600',
            visible: true,
        },
        {
            label: 'Meals ON (Today)',
            value: metrics?.mealUsage?.mealsOnToday || 0,
            icon: Zap,
            color: 'from-emerald-400 to-teal-500',
            visible: !!isUserAdmin,
        },
        {
            label: 'Meals OFF (Today)',
            value: metrics?.mealUsage?.mealsOffToday || 0,
            icon: ZapOff,
            color: 'from-rose-400 to-orange-500',
            visible: !!isUserAdmin,
        },
    ].filter(s => s.visible);

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: { staggerChildren: 0.1 },
        },
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0 },
    };

    return (
        <div className="space-y-8">
            {/* Welcome header */}
            <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
            >
                <div>
                    <h1 className="text-3xl font-bold text-white">
                        Welcome back, <span className="gradient-text">{user?.name}</span>
                    </h1>
                    <p className="text-gray-400 mt-1 uppercase tracking-widest text-xs font-bold">
                        {getRoleDisplayName(user?.role || 'student')} CORE
                    </p>
                </div>
            </motion.div>

            {/* Stats grid */}
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
            >
                {stats.map((stat) => (
                    <motion.div
                        key={stat.label}
                        variants={itemVariants}
                        className={`stat-card transition-all duration-300`}
                    >
                        <div className={`stat-icon bg-gradient-to-br ${stat.color}`}>
                            <stat.icon className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <p className="text-3xl font-bold text-white">{stat.value}</p>
                            <p className="text-sm text-gray-400">{stat.label}</p>
                        </div>
                    </motion.div>
                ))}
            </motion.div>

            {/* Role-Specific Content */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="pt-6"
            >
                {isUserAdmin && metrics?.payments && (
                    <div className="mb-8">
                        <FinancialOverview data={metrics.payments} />
                    </div>
                )}

                {user?.role === 'student' && <StudentDashboard />}
                {user?.role === 'meal_admin' && <MealAdminDashboard />}
                {user?.role === 'hall_admin' && <HallAdminDashboard />}
                {user?.role === 'super_admin' && <SuperAdminDashboard />}
                {user?.role === 'floor_admin' && (
                    <div className="p-12 glass-card text-center text-gray-400">
                        Floor Admin specialized view is under optimization. Please use general management tools.
                    </div>
                )}
            </motion.div>

            {/* Quick actions for all */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
            >
                <h2 className="text-xl font-semibold text-white mb-4">Core Actions</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {isUserAdmin && (
                        <>
                            <QuickAction
                                icon={Building2}
                                label="Halls"
                                href="/halls"
                                color="cyan"
                            />
                            <QuickAction
                                icon={UsersIcon}
                                label="Users"
                                href="/users"
                                color="purple"
                            />
                        </>
                    )}
                    <QuickAction
                        icon={MessageSquareWarning}
                        label="Complaints"
                        href="/complaints"
                        color="yellow"
                    />
                    <QuickAction
                        icon={CreditCard}
                        label="Payments"
                        href="/payments"
                        color="green"
                    />
                </div>
            </motion.div>
        </div>
    );
}

function QuickAction({
    icon: Icon,
    label,
    href,
    color,
}: {
    icon: React.ElementType;
    label: string;
    href: string;
    color: string;
}) {
    const colorClasses: Record<string, string> = {
        cyan: 'hover:border-cyan-400/50 hover:shadow-glow',
        purple: 'hover:border-purple-400/50 hover:shadow-glow-purple',
        yellow: 'hover:border-yellow-400/50 hover:shadow-[0_0_20px_rgba(234,179,8,0.3)]',
        green: 'hover:border-green-400/50 hover:shadow-glow-green',
    };

    return (
        <a
            href={href}
            className={`dashboard-card flex flex-col items-center justify-center gap-3 py-6 ${colorClasses[color]}`}
        >
            <Icon className="w-8 h-8 text-gray-400" />
            <span className="text-sm text-gray-300">{label}</span>
        </a>
    );
}
