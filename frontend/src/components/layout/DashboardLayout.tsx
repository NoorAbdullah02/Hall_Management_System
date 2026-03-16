import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    LayoutDashboard,
    Building2,
    Layers,
    DoorOpen,
    UtensilsCrossed,
    MessageSquareWarning,
    CreditCard,
    Users,
    Settings,
    LogOut,
    Menu,
    X,
    Search,
    Bell,
    Sparkles,
    Megaphone,
    DollarSign,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { getRoleDisplayName, getRoleBadgeColor, getInitials } from '@/lib/utils';
import { authAPI } from '@/lib/api';
import CommandSearch from '@/components/CommandSearch';
import { useEffect } from 'react';

const navItems = [
    { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', roles: 'all' },
    { path: '/halls', icon: Building2, label: 'Halls', roles: ['super_admin', 'hall_admin'] },
    { path: '/floors', icon: Layers, label: 'Floors', roles: ['super_admin', 'hall_admin', 'floor_admin'] },
    { path: '/rooms', icon: DoorOpen, label: 'Rooms', roles: ['super_admin', 'hall_admin', 'floor_admin', 'student'] },
    { path: '/meals', icon: UtensilsCrossed, label: 'Meals', roles: 'all' },
    { path: '/complaints', icon: MessageSquareWarning, label: 'Complaints', roles: 'all' },
    { path: '/payments', icon: CreditCard, label: 'Payments', roles: 'all' },
    { path: '/notices', icon: Megaphone, label: 'Notices', roles: ['super_admin', 'hall_admin'] },
    { path: '/expenses', icon: DollarSign, label: 'Expenses', roles: ['super_admin', 'hall_admin'] },
    { path: '/users', icon: Users, label: 'Users', roles: ['super_admin', 'hall_admin', 'floor_admin'] },
];

export default function DashboardLayout() {
    const { user, logout, updateUser } = useAuthStore();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const response = await authAPI.me();
                if (response.data.success) {
                    updateUser(response.data.data.user);
                }
            } catch (error) {
                console.error('Failed to sync profile:', error);
            }
        };

        if (user) {
            fetchProfile();
        }
    }, []);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const filteredNavItems = navItems.filter((item) => {
        if (item.roles === 'all') return true;
        if (!user) return false;
        return (item.roles as string[]).includes(user.role);
    });

    return (
        <div className="min-h-screen flex">
            {/* Sidebar - Desktop */}
            <aside className="hidden lg:flex lg:flex-col w-64 bg-card border-r border-white/10">
                {/* Logo */}
                <div className="h-16 flex items-center gap-3 px-6 border-b border-white/10">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-glow">
                        <Sparkles className="w-5 h-5 text-white" />
                    </div>
                    <span className="font-bold text-lg gradient-text">SmartHall</span>
                </div>

                {/* Nav Items */}
                <nav className="flex-1 py-6 px-3 space-y-1 overflow-y-auto">
                    {filteredNavItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            className={({ isActive }) =>
                                `sidebar-item ${isActive ? 'active' : ''}`
                            }
                        >
                            <item.icon className="w-5 h-5" />
                            <span>{item.label}</span>
                        </NavLink>
                    ))}
                </nav>

                {/* User info */}
                <div className="p-4 border-t border-white/10">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center text-white font-semibold">
                            {user ? getInitials(user.name) : '??'}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">{user?.name}</p>
                            <span className={`badge ${user ? getRoleBadgeColor(user.role) : ''} text-xs`}>
                                {user ? getRoleDisplayName(user.role) : ''}
                            </span>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <NavLink
                            to="/profile"
                            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                        >
                            <Settings className="w-4 h-4" />
                            <span className="text-sm">Settings</span>
                        </NavLink>
                        <button
                            onClick={handleLogout}
                            className="flex items-center justify-center px-3 py-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                        >
                            <LogOut className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </aside>

            {/* Mobile sidebar overlay */}
            <AnimatePresence>
                {sidebarOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                        onClick={() => setSidebarOpen(false)}
                    />
                )}
            </AnimatePresence>

            {/* Mobile sidebar */}
            <AnimatePresence>
                {sidebarOpen && (
                    <motion.aside
                        initial={{ x: -280 }}
                        animate={{ x: 0 }}
                        exit={{ x: -280 }}
                        transition={{ type: 'spring', damping: 25 }}
                        className="fixed inset-y-0 left-0 w-64 bg-card border-r border-white/10 z-50 lg:hidden"
                    >
                        <div className="h-16 flex items-center justify-between px-6 border-b border-white/10">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
                                    <Sparkles className="w-5 h-5 text-white" />
                                </div>
                                <span className="font-bold text-lg gradient-text">SmartHall</span>
                            </div>
                            <button onClick={() => setSidebarOpen(false)} className="text-gray-400 hover:text-white">
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <nav className="flex-1 py-6 px-3 space-y-1 overflow-y-auto">
                            {filteredNavItems.map((item) => (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    onClick={() => setSidebarOpen(false)}
                                    className={({ isActive }) =>
                                        `sidebar-item ${isActive ? 'active' : ''}`
                                    }
                                >
                                    <item.icon className="w-5 h-5" />
                                    <span>{item.label}</span>
                                </NavLink>
                            ))}
                        </nav>

                        {/* Mobile User info */}
                        <div className="p-4 border-t border-white/10">
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center text-white font-semibold">
                                    {user ? getInitials(user.name) : '??'}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-white truncate">{user?.name}</p>
                                    <span className={`badge ${user ? getRoleBadgeColor(user.role) : ''} text-xs`}>
                                        {user ? getRoleDisplayName(user.role) : ''}
                                    </span>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <NavLink
                                    to="/profile"
                                    onClick={() => setSidebarOpen(false)}
                                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                                >
                                    <Settings className="w-4 h-4" />
                                    <span className="text-sm">Settings</span>
                                </NavLink>
                                <button
                                    onClick={handleLogout}
                                    className="flex items-center justify-center px-3 py-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                                >
                                    <LogOut className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </motion.aside>
                )}
            </AnimatePresence>

            {/* Main content */}
            <div className="flex-1 flex flex-col min-h-screen">
                {/* Top bar */}
                <header className="h-16 flex items-center justify-between px-4 lg:px-8 border-b border-white/10 bg-card/50 backdrop-blur-sm">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setSidebarOpen(true)}
                            className="lg:hidden text-gray-400 hover:text-white"
                        >
                            <Menu className="w-6 h-6" />
                        </button>

                        {/* Search button */}
                        <button
                            onClick={() => setSearchOpen(true)}
                            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:border-cyan-400/30 transition-all"
                        >
                            <Search className="w-4 h-4" />
                            <span className="hidden sm:inline text-sm">Search...</span>
                            <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-xs">
                                ⌘K
                            </kbd>
                        </button>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-4">
                        {/* Notifications */}
                        <button className="relative text-gray-400 hover:text-white p-2 hover:bg-white/5 rounded-lg transition-colors">
                            <Bell className="w-5 h-5" />
                            <span className="absolute top-1 right-1 w-2 h-2 bg-cyan-500 rounded-full" />
                        </button>

                        {/* Top Logout Button */}
                        <button
                            onClick={handleLogout}
                            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all group"
                            title="Sign out"
                        >
                            <LogOut className="w-5 h-5 group-hover:scale-110 transition-transform" />
                            <span className="hidden md:inline text-sm font-medium">Logout</span>
                        </button>

                        {/* Profile (mobile) */}
                        <NavLink
                            to="/profile"
                            className="lg:hidden w-9 h-9 rounded-full bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center text-white font-semibold text-sm"
                        >
                            {user ? getInitials(user.name) : '??'}
                        </NavLink>
                    </div>
                </header>

                {/* Page content */}
                <main className="flex-1 p-4 lg:p-8 overflow-auto">
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3 }}
                    >
                        <Outlet />
                    </motion.div>
                </main>
            </div>

            {/* Command search modal */}
            <CommandSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
        </div>
    );
}
