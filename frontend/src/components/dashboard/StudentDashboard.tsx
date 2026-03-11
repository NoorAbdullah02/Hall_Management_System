import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Utensils,
    QrCode,
    CreditCard,
    CheckCircle2,
    Loader2,
    ArrowRight,
    Megaphone,
    Globe,
    Building2,
    DoorOpen,
    Layers,
    ToggleRight,
    ToggleLeft,
    ShieldCheck,
    Zap,
    Check,
    MessageSquare,
    Clock,
    Activity,
    PowerOff,
    Lock,
    Unlock,
    Calendar,
    Upload,
    CheckCircle2 as CheckCircle,
    AlertCircle,
    Settings,
} from 'lucide-react';
import { mealsAPI, billingAPI, noticesAPI } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import toast from 'react-hot-toast';
import { formatCurrency, formatLocalDate } from '@/lib/utils';
import ComplaintModal from './ComplaintModal';
import PaymentModal from './PaymentModal';
import ProfileModal from './ProfileModal';
import { complaintsAPI } from '@/lib/api';


export default function StudentDashboard() {
    const { user } = useAuthStore();
    const queryClient = useQueryClient();
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [isComplaintModalOpen, setIsComplaintModalOpen] = useState(false);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
    const [mealTab, setMealTab] = useState<'planner' | 'history'>('planner');

    const { data: mealStatusData } = useQuery({
        queryKey: ['student-meals', formatLocalDate(selectedDate)],
        queryFn: () => mealsAPI.getStudentMealStatus({ date: formatLocalDate(selectedDate) }),
    });

    const { data: billsData, isLoading: isLoadingBills } = useQuery({
        queryKey: ['student-bills'],
        queryFn: () => billingAPI.getStudentBills(),
        retry: 1,
        onError: (error: any) => {
            console.error('Bills fetch error:', error);
        }
    });

    const { data: noticesData, isLoading: isLoadingNotices } = useQuery({
        queryKey: ['notices'],
        queryFn: () => noticesAPI.getAll(),
        retry: 1,
        onError: (error: any) => {
            console.error('Notices fetch error:', error);
        }
    });

    const { data: complaintsData, isLoading: isLoadingComplaints } = useQuery({
        queryKey: ['complaints'],
        queryFn: () => complaintsAPI.getAll(),
        retry: 1,
        onError: (error: any) => {
            console.error('Complaints fetch error:', error);
        }
    });

    const { data: statsData } = useQuery({
        queryKey: ['student-meal-stats'],
        queryFn: () => mealsAPI.getStudentStats(),
        retry: 1,
        onError: (error: any) => {
            console.error('Stats fetch error:', error);
        }
    });

    const { data: historyData, isLoading: isLoadingHistory } = useQuery({
        queryKey: ['meal-history'],
        queryFn: () => {
            const end = new Date();
            const start = new Date();
            start.setDate(end.getDate() - 30);
            return mealsAPI.getStudentMealStatus({
                startDate: start.toISOString(),
                endDate: end.toISOString()
            });
        },
        enabled: mealTab === 'history'
    });

    const stats = statsData?.data?.data?.stats || { activePlans: 0, verifiedScans: 0 };
    const realTimeMonthlyTotal = statsData?.data?.data?.monthlyTotal || 0;
    const config = statsData?.data?.data?.config;

    /**
     * Convert HH:mm to minutes since midnight
     */
    const timeToMinutes = (timeStr?: string) => {
        if (!timeStr) return 0;
        const [h, m] = timeStr.split(':').map(Number);
        return h * 60 + m;
    };

    const [bulkMode, setBulkMode] = useState(false);
    const [selectedBulkDates, setSelectedBulkDates] = useState<string[]>([]);

    const bulkToggleMutation = useMutation({
        mutationFn: (data: { dates: string[]; status: 'on' | 'off' }) =>
            mealsAPI.bulkToggleMeals(data),
        onSuccess: () => {
            toast.success('Bulk update successful');
            queryClient.invalidateQueries({ queryKey: ['student-meals'] });
            queryClient.invalidateQueries({ queryKey: ['student-meal-stats'] });
            setSelectedBulkDates([]);
            setBulkMode(false);
        },
        onError: (err: any) => {
            toast.error(err.response?.data?.error || 'Bulk update failed');
        }
    });

    const toggleMutation = useMutation({
        mutationFn: (data: { mealType: string; status: 'on' | 'off'; date?: string }) => {
            return mealsAPI.toggleStudentMeal({
                date: data.date || formatLocalDate(selectedDate),
                status: data.status,
                mealType: data.mealType === 'all' ? undefined : data.mealType
            });
        },
        onMutate: async (variables) => {
            const queryKey = ['student-meals', formatLocalDate(selectedDate)];
            // Cancel any outgoing refetches (so they don't overwrite our optimistic update)
            await queryClient.cancelQueries({ queryKey });

            // Snapshot the previous value
            const previousMeals = queryClient.getQueryData(queryKey);

            // Optimistically update to the new value
            queryClient.setQueryData(queryKey, (old: any) => {
                if (!old?.data?.data?.mealStatus) return old;

                const newMealStatus = [...old.data.data.mealStatus];
                if (variables.mealType === 'all') {
                    newMealStatus.forEach(m => m.status = variables.status);
                } else {
                    const idx = newMealStatus.findIndex(m => m.mealType === variables.mealType);
                    if (idx > -1) newMealStatus[idx].status = variables.status;
                }

                return {
                    ...old,
                    data: {
                        ...old.data,
                        data: {
                            ...old.data.data,
                            mealStatus: newMealStatus
                        }
                    }
                };
            });

            return { previousMeals };
        },
        onError: (err: any, _variables, context) => {
            const queryKey = ['student-meals', formatLocalDate(selectedDate)];
            if (context?.previousMeals) {
                queryClient.setQueryData(queryKey, context.previousMeals);
            }
            const errorMsg = err.response?.data?.error || err.response?.data?.message || 'Failed to update meal status';
            toast.error(errorMsg);
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ['student-meals'] });
        },
    });

    const mealStatuses = Array.isArray(mealStatusData?.data?.data?.mealStatus) ? mealStatusData.data.data.mealStatus : [];
    const bills = Array.isArray(billsData?.data?.data?.bills) ? billsData.data.data.bills : [];
    const notices = Array.isArray(noticesData?.data?.data?.notices) ? noticesData.data.data.notices : [];
    const complaints = Array.isArray(complaintsData?.data?.data?.complaints) ? complaintsData.data.data.complaints : [];
    const mealHistory = Array.isArray(historyData?.data?.data?.mealStatus) ? historyData.data.data.mealStatus : [];

    const getStatusForType = (type: string) => {
        return mealStatuses.find((m: any) => m.mealType === type);
    };

    const mealTypes = [
        { id: 'breakfast', name: 'Breakfast', icon: Utensils, time: '7:30 AM - 9:30 AM' },
        { id: 'lunch', name: 'Lunch', icon: Utensils, time: '1:00 PM - 2:30 PM' },
        { id: 'dinner', name: 'Dinner', icon: Utensils, time: '8:00 PM - 9:30 PM' },
    ];

    const getLocalToday = () => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        return d;
    };

    const isPast = (date: Date) => {
        const today = getLocalToday();
        return date.getTime() < today.getTime();
    };

    const isToday = (date: Date) => {
        const today = getLocalToday();
        return date.getTime() === today.getTime();
    };

    const isTomorrow = (date: Date) => {
        const tomorrow = getLocalToday();
        tomorrow.setDate(tomorrow.getDate() + 1);
        return date.getTime() === tomorrow.getTime();
    };

    const isDeadlinePassed = () => {
        if (!config?.toggleDeadlineTime) {
            // Fallback to 8:30 PM UTC+6 (14:30 UTC)
            const now = new Date();
            const hour = now.getUTCHours();
            const minute = now.getUTCMinutes();
            return hour > 14 || (hour === 14 && minute >= 30);
        }

        const now = new Date();
        const currentTime = now.getHours() * 60 + now.getMinutes();
        const deadlineTime = timeToMinutes(config.toggleDeadlineTime);
        return currentTime >= deadlineTime;
    };

    const isMealPassed = (mealId: string) => {
        if (!isToday(selectedDate)) return false;

        const now = new Date();
        const currentTime = now.getHours() * 60 + now.getMinutes();

        // Meal windows from config or fallback
        const times: Record<string, number> = {
            breakfast: timeToMinutes(config?.breakfastEndTime) || 570, // 9:30 AM
            lunch: timeToMinutes(config?.lunchEndTime) || 870, // 2:30 PM
            dinner: timeToMinutes(config?.dinnerEndTime) || 1290 // 9:30 PM
        };

        return currentTime > (times[mealId] || 0);
    };

    const visibleMealTypes = mealTypes.filter(m => !isMealPassed(m.id)).map(mt => ({
        ...mt,
        time: mt.id === 'breakfast' ? `${config?.breakfastStartTime || '7:30'} - ${config?.breakfastEndTime || '9:30'}` :
            mt.id === 'lunch' ? `${config?.lunchStartTime || '1:00'} - ${config?.lunchEndTime || '2:30'}` :
                `${config?.dinnerStartTime || '8:00'} - ${config?.dinnerEndTime || '9:30'}`
    }));
    const isAllTodayMealsDone = isToday(new Date()) && visibleMealTypes.length === 0;

    const nextDays = Array.from({ length: 14 }, (_, i) => {
        const d = getLocalToday();
        d.setDate(d.getDate() + i);
        return d;
    });

    const stripDays = nextDays.filter(date => {
        if (isPast(date)) return false;
        if (isToday(date) && isAllTodayMealsDone) return false;
        return true;
    }).slice(0, 7);

    // Shift to tomorrow if today's meals are all over
    useEffect(() => {
        if (isToday(selectedDate) && visibleMealTypes.length === 0) {
            const tomorrow = getLocalToday();
            tomorrow.setDate(tomorrow.getDate() + 1);
            setSelectedDate(tomorrow);
        }
    }, [selectedDate, visibleMealTypes.length]);

    const canToggle = !isPast(selectedDate) && !(isTomorrow(selectedDate) && isDeadlinePassed()) && !isToday(selectedDate);

    // Check if student has room assignment
    const hasRoomAssignment = user?.seat?.room?.roomNumber;

    if (!hasRoomAssignment) {
        return (
            <div className="min-h-screen flex items-center justify-center p-8">
                <div className="max-w-2xl w-full glass-card p-12 text-center space-y-6 bg-slate-900/60 backdrop-blur-xl border border-white/10 rounded-3xl">
                    <div className="w-24 h-24 mx-auto bg-gradient-to-br from-amber-500/20 to-orange-500/20 rounded-full flex items-center justify-center border-4 border-amber-500/30">
                        <Building2 className="w-12 h-12 text-amber-400" />
                    </div>
                    <div className="space-y-3">
                        <h1 className="text-3xl font-black text-white tracking-tight">Welcome, {user?.name}!</h1>
                        <p className="text-lg text-gray-400 font-medium">Your account is being processed</p>
                    </div>
                    <div className="p-6 bg-white/5 rounded-2xl border border-white/5 space-y-4">
                        <p className="text-sm text-gray-300 leading-relaxed">
                            Your student account has been successfully created. However, you haven't been assigned to a room yet.
                        </p>
                        <div className="flex items-start gap-3 text-left p-4 bg-amber-500/10 rounded-xl border border-amber-500/20">
                            <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                            <div className="space-y-1">
                                <p className="text-xs font-bold text-amber-400 uppercase tracking-widest">Action Required</p>
                                <p className="text-sm text-gray-300">
                                    Please contact your Hall Admin to get assigned to a room. Once assigned, you'll have full access to all features including meal planning, billing, and more.
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-4 justify-center">
                        <button
                            onClick={() => setIsProfileModalOpen(true)}
                            className="px-6 py-3 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 rounded-xl font-bold text-sm uppercase tracking-widest border border-cyan-500/20 transition-all"
                        >
                            Update Profile
                        </button>
                        <button
                            onClick={() => window.location.reload()}
                            className="px-6 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold text-sm uppercase tracking-widest border border-white/5 transition-all"
                        >
                            Refresh Status
                        </button>
                    </div>
                </div>
                <ProfileModal
                    isOpen={isProfileModalOpen}
                    onClose={() => setIsProfileModalOpen(false)}
                />
            </div>
        );
    }

    return (
        <div className="space-y-8">
            {/* Student Info Card */}
            <section className="relative group">
                {/* Background Glow */}
                <div className="absolute -inset-1 bg-gradient-to-r from-cyan-500/20 to-blue-500/20 rounded-3xl blur opacity-25 group-hover:opacity-40 transition duration-1000"></div>

                <div className="glass-card p-6 relative overflow-hidden bg-slate-900/40 backdrop-blur-xl border border-white/10 rounded-3xl">
                    <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none group-hover:rotate-12 transition-transform duration-500">
                        <Building2 className="w-40 h-40 text-white" />
                    </div>

                    <div className="flex flex-col md:flex-row gap-8 relative z-10">
                        {/* Avatar Section */}
                        <div className="relative">
                            <div className="w-28 h-28 rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-500 to-purple-600 p-1 shadow-2xl shadow-cyan-500/20 rotate-3 group-hover:rotate-0 transition-transform duration-500">
                                <div className="w-full h-full bg-slate-950 rounded-xl flex items-center justify-center overflow-hidden">
                                    {user?.profileImage ? (
                                        <img src={user.profileImage} alt={user.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="text-4xl font-bold bg-gradient-to-br from-white to-gray-400 bg-clip-text text-transparent">
                                            {user?.name?.charAt(0)}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <div className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-green-500 border-4 border-slate-950 flex items-center justify-center shadow-lg shadow-green-500/40">
                                <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
                            </div>
                        </div>

                        <div className="flex-1 space-y-6">
                            <div className="space-y-1">
                                <div className="flex items-center gap-4">
                                    <h1 className="text-3xl font-extrabold text-white tracking-tight">{user?.name}</h1>
                                    <button
                                        onClick={() => setIsProfileModalOpen(true)}
                                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-cyan-400 transition-all border border-white/5"
                                        title="Edit Profile"
                                    >
                                        <Settings size={16} />
                                    </button>
                                    <div className="px-3 py-1 rounded-full text-[10px] bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 uppercase font-black tracking-widest flex items-center gap-1.5">
                                        <div className="w-1 h-1 rounded-full bg-cyan-400" />
                                        Verified Student
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 text-gray-400">
                                    <span className="text-xs font-mono py-0.5 px-2 bg-white/5 rounded border border-white/5">
                                        {user?.studentId || 'STU-PENDING'}
                                    </span>
                                    <span className="text-gray-600">•</span>
                                    <span className="text-xs font-medium text-gray-500">{user?.email}</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                {[
                                    { label: 'Room', value: user?.seat?.room?.roomNumber, icon: DoorOpen },
                                    { label: 'Seat', value: user?.seat?.seatNumber ? `S${user.seat.seatNumber}` : null, icon: Layers },
                                    { label: 'Floor', value: user?.seat?.floor?.floorNumber, icon: Layers },
                                    { label: 'Hall', value: user?.seat?.hall?.name, icon: Building2 },
                                ].map((item, idx) => (
                                    <div key={idx} className="group/item relative p-4 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-white/10 transition-all duration-300">
                                        <p className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-1 flex items-center gap-1.5">
                                            {item.label}
                                        </p>
                                        <p className="text-lg font-bold text-white truncate group-hover/item:text-cyan-400 transition-colors">
                                            {item.value || '-'}
                                        </p>
                                    </div>
                                ))}
                            </div>

                            {/* Stats Summary Section */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-6">
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.1 }}
                                    className="glass-card p-6 bg-gradient-to-br from-cyan-500/10 to-blue-600/10 border-cyan-500/20"
                                >
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="p-3 bg-cyan-500/20 rounded-xl">
                                            <Utensils className="w-6 h-6 text-cyan-400" />
                                        </div>
                                        <span className="text-[10px] font-black text-cyan-500/60 uppercase tracking-widest">REAL-TIME DATA</span>
                                    </div>
                                    <div className="space-y-1">
                                        <h3 className="text-4xl font-black text-white tracking-tighter">{stats.activePlans}</h3>
                                        <p className="text-sm font-bold text-cyan-400 uppercase tracking-widest">Active Plans</p>
                                        <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tight">Total Reservations</p>
                                    </div>
                                </motion.div>

                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.2 }}
                                    className="glass-card p-6 bg-gradient-to-br from-purple-500/10 to-pink-600/10 border-purple-500/20"
                                >
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="p-3 bg-purple-500/20 rounded-xl">
                                            <ShieldCheck className="w-6 h-6 text-purple-400" />
                                        </div>
                                        <span className="text-[10px] font-black text-purple-500/60 uppercase tracking-widest">VERIFIED ONLY</span>
                                    </div>
                                    <div className="space-y-1">
                                        <h3 className="text-4xl font-black text-white tracking-tighter">{stats.verifiedScans}</h3>
                                        <p className="text-sm font-bold text-purple-400 uppercase tracking-widest">Verified Scans</p>
                                        <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tight">Sync'd Verified</p>
                                    </div>
                                </motion.div>

                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.3 }}
                                    className="glass-card p-6 bg-gradient-to-br from-amber-500/10 to-orange-600/10 border-amber-500/20"
                                >
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="p-3 bg-amber-500/20 rounded-xl">
                                            <CreditCard className="w-6 h-6 text-amber-400" />
                                        </div>
                                        <span className="text-[10px] font-black text-amber-500/60 uppercase tracking-widest">MONTHLY TOTAL</span>
                                    </div>
                                    <div className="space-y-1">
                                        <h3 className="text-4xl font-black text-white tracking-tighter">
                                            {formatCurrency(realTimeMonthlyTotal)}
                                        </h3>
                                        <p className="text-sm font-bold text-amber-400 uppercase tracking-widest">Est. Meal Sum</p>
                                        <p className="text-[10px] text-gray-500 font-bold uppercase tracking-tight">
                                            {bills[0] ? (bills[0].status === 'paid' ? 'Paid' : 'Current Month Bill') : 'Real-time Estimate'}
                                        </p>
                                    </div>
                                </motion.div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Meal Management Section */}
            <section className="space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-4 mb-2">
                            <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                <Utensils className="w-6 h-6 text-cyan-400" />
                                Meal Management
                            </h2>
                        </div>
                        <div className="flex bg-slate-800/50 p-1 rounded-xl border border-white/5 w-fit">
                            <button
                                onClick={() => setMealTab('planner')}
                                className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${mealTab === 'planner' ? 'bg-cyan-500 text-white shadow-lg' : 'text-gray-500 hover:text-white'
                                    }`}
                            >
                                Planner
                            </button>
                            <button
                                onClick={() => setMealTab('history')}
                                className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${mealTab === 'history' ? 'bg-purple-500 text-white shadow-lg' : 'text-gray-500 hover:text-white'
                                    }`}
                            >
                                History
                            </button>
                        </div>
                    </div>

                    {/* Date Selector & Bulk Toggle */}
                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            onClick={() => {
                                setBulkMode(!bulkMode);
                                setSelectedBulkDates([]);
                            }}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${bulkMode
                                ? 'bg-cyan-500 text-white shadow-lg shadow-cyan-500/20'
                                : 'bg-white/5 text-gray-400 hover:bg-white/10'
                                }`}
                        >
                            <Zap size={14} className={bulkMode ? 'animate-pulse' : ''} />
                            {bulkMode ? 'Cancel Selection' : 'Bulk Select'}
                        </button>

                        <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 hide-scrollbar">
                            {stripDays.map(date => {
                                const dateStr = formatLocalDate(date);
                                const isSelected = selectedDate.toDateString() === date.toDateString();
                                const isBulkSelected = selectedBulkDates.includes(dateStr);
                                const isTodayDate = date.toDateString() === new Date().toDateString();
                                const disabled = isPast(date) || (isTomorrow(date) && isDeadlinePassed());

                                return (
                                    <button
                                        key={date.toISOString()}
                                        onClick={() => {
                                            if (bulkMode) {
                                                if (disabled) return;
                                                setSelectedBulkDates(prev => prev.includes(dateStr)
                                                    ? prev.filter(d => d !== dateStr)
                                                    : [...prev, dateStr]
                                                );
                                            } else {
                                                setSelectedDate(date);
                                            }
                                        }}
                                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap relative group ${bulkMode
                                            ? isBulkSelected
                                                ? 'bg-cyan-500 text-white shadow-lg'
                                                : 'bg-white/5 text-gray-400 border border-white/10'
                                            : isSelected
                                                ? 'bg-cyan-500 text-white shadow-lg shadow-cyan-500/20'
                                                : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
                                            } ${disabled && bulkMode ? 'opacity-30 cursor-not-allowed' : ''}`}
                                    >
                                        <span className="flex items-center gap-2">
                                            {bulkMode && !disabled && (
                                                <div className={`w-3 h-3 rounded border border-white/20 flex items-center justify-center transition-colors ${isBulkSelected ? 'bg-white' : ''}`}>
                                                    {isBulkSelected && <Check size={8} className="text-cyan-500" />}
                                                </div>
                                            )}
                                            {isTodayDate ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <AnimatePresence>
                            {bulkMode && selectedBulkDates.length > 0 && (
                                <motion.div
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: 20 }}
                                    className="flex gap-2"
                                >
                                    <button
                                        onClick={() => bulkToggleMutation.mutate({ dates: selectedBulkDates, status: 'on' })}
                                        disabled={bulkToggleMutation.isPending}
                                        className="px-4 py-2 bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all flex items-center gap-2"
                                    >
                                        {bulkToggleMutation.isPending ? <Loader2 size={12} className="animate-spin" /> : <ToggleRight size={14} />}
                                        ON ({selectedBulkDates.length})
                                    </button>
                                    <button
                                        onClick={() => bulkToggleMutation.mutate({ dates: selectedBulkDates, status: 'off' })}
                                        disabled={bulkToggleMutation.isPending}
                                        className="px-4 py-2 bg-rose-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all flex items-center gap-2"
                                    >
                                        {bulkToggleMutation.isPending ? <Loader2 size={12} className="animate-spin" /> : <ToggleLeft size={14} />}
                                        OFF ({selectedBulkDates.length})
                                    </button>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>

                {mealTab === 'planner' ? (
                    <>
                        {/* Existing Planner Content */}
                        <div className="relative mb-8">
                            <div className="absolute -inset-2 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 rounded-[32px] blur-xl opacity-50"></div>
                            <div className="glass-card p-8 border border-white/10 bg-slate-900/60 backdrop-blur-3xl rounded-[28px] relative overflow-hidden group/main">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/5 rounded-full blur-3xl -mr-16 -mt-16 group-hover/main:bg-cyan-500/10 transition-colors"></div>

                                <div className="flex flex-col md:flex-row items-center justify-between gap-8 relative z-10">
                                    <div className="flex-1 space-y-4">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2.5 bg-cyan-500/20 rounded-xl border border-cyan-500/30">
                                                <Calendar className="w-5 h-5 text-cyan-400" />
                                            </div>
                                            <div>
                                                <h3 className="text-2xl font-black text-white tracking-tighter uppercase italic">
                                                    Universal Controller
                                                </h3>
                                                <p className="text-xs text-gray-500 font-bold tracking-widest uppercase">
                                                    {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-2">
                                            {['breakfast', 'lunch', 'dinner'].map(type => {
                                                const mStatus = mealStatuses.find((m: any) => m.mealType === type)?.status === 'on';
                                                return (
                                                    <div key={type} className={`px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-2 border transition-all duration-500 ${mStatus
                                                        ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40 shadow-[0_0_15px_rgba(34,211,238,0.2)]'
                                                        : 'bg-white/5 text-gray-600 border-white/5'
                                                        }`}>
                                                        <div className={`w-1.5 h-1.5 rounded-full ${mStatus ? 'bg-cyan-400 animate-pulse shadow-[0_0_8px_rgba(34,211,238,0.8)]' : 'bg-gray-700'}`} />
                                                        {type}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="flex flex-col items-center gap-4">
                                        <div className="relative group/toggle">
                                            <div className={`absolute -inset-4 rounded-full blur-2xl transition-all duration-700 opacity-0 group-hover/toggle:opacity-40 ${mealStatuses.every((m: any) => m.status === 'on') ? 'bg-emerald-500' : 'bg-cyan-500'
                                                }`}></div>
                                            <button
                                                onClick={() => {
                                                    const allOn = mealStatuses.every((m: any) => m.status === 'on');
                                                    toggleMutation.mutate({
                                                        mealType: 'all',
                                                        status: allOn ? 'off' : 'on'
                                                    });
                                                }}
                                                disabled={toggleMutation.isPending || !canToggle}
                                                className={`relative w-40 h-16 rounded-full p-2 transition-all duration-500 flex items-center ${mealStatuses.every((m: any) => m.status === 'on')
                                                    ? 'bg-emerald-500/20 border-emerald-500/50'
                                                    : 'bg-white/5 border-white/10'
                                                    } border-2 ${!canToggle ? 'opacity-30 grayscale cursor-not-allowed' : 'cursor-pointer hover:border-cyan-500/50'}`}
                                            >
                                                <div className={`absolute inset-0 rounded-full transition-opacity duration-500 ${mealStatuses.every((m: any) => m.status === 'on') ? 'bg-emerald-500/10 opacity-100' : 'opacity-0'
                                                    }`}></div>

                                                <motion.div
                                                    animate={{ x: mealStatuses.every((m: any) => m.status === 'on') ? 96 : 0 }}
                                                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                                                    className={`w-12 h-12 rounded-full shadow-2xl flex items-center justify-center relative z-10 ${mealStatuses.every((m: any) => m.status === 'on')
                                                        ? 'bg-emerald-500 text-white shadow-emerald-500/40'
                                                        : 'bg-slate-800 text-gray-500'
                                                        }`}
                                                >
                                                    {toggleMutation.isPending ? (
                                                        <Loader2 className="w-6 h-6 animate-spin" />
                                                    ) : (
                                                        <Zap size={20} className={mealStatuses.every((m: any) => m.status === 'on') ? 'fill-current' : ''} />
                                                    )}
                                                </motion.div>

                                                <div className="flex-1 text-center pr-4">
                                                    <span className={`text-[10px] font-black uppercase tracking-[0.3em] ${mealStatuses.every((m: any) => m.status === 'on') ? 'text-emerald-400' : 'text-gray-500'
                                                        }`}>
                                                        {mealStatuses.every((m: any) => m.status === 'on') ? 'Fully Engaged' : 'Disconnected'}
                                                    </span>
                                                </div>
                                            </button>
                                        </div>

                                        <div className="flex gap-4">
                                            {(isTomorrow(selectedDate) && isDeadlinePassed()) ? (
                                                <div className="flex items-center gap-2 px-3 py-1 bg-red-500/10 border border-red-500/20 rounded-lg">
                                                    <Lock size={12} className="text-red-400" />
                                                    <span className="text-[10px] font-black text-red-400 uppercase tracking-widest">Locked</span>
                                                </div>
                                            ) : isToday(selectedDate) ? (
                                                <div className="flex items-center gap-2 px-3 py-1 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                                                    <Activity size={12} className="text-blue-400" />
                                                    <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Active</span>
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                                                    <Unlock size={12} className="text-emerald-400" />
                                                    <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Available</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <AnimatePresence>
                                {visibleMealTypes.map((meal, idx) => {
                                    const status = getStatusForType(meal.id);
                                    const isOn = status?.status === 'on';
                                    const isScanned = status?.isScanned;

                                    return (
                                        <motion.div
                                            key={meal.id}
                                            layout
                                            initial={{ opacity: 0, y: 30 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: idx * 0.1 }}
                                            className="group/card relative"
                                        >
                                            <div className={`absolute -inset-0.5 rounded-3xl blur opacity-20 transition-all duration-500 ${isScanned ? 'bg-purple-500' : isOn ? 'bg-cyan-500' : 'bg-rose-500'
                                                } group-hover/card:opacity-40`}></div>

                                            <div className="relative glass-card p-6 bg-slate-900/80 backdrop-blur-3xl rounded-[24px] border border-white/5 overflow-hidden h-full flex flex-col">
                                                <div className="flex justify-between items-start mb-6">
                                                    <div className={`p-4 rounded-2xl transition-all duration-500 ${isOn ? 'bg-cyan-500/10 border border-cyan-500/20 shadow-[0_0_20px_rgba(34,211,238,0.1)]' : 'bg-white/5 border border-white/5'
                                                        }`}>
                                                        <meal.icon className={`w-6 h-6 ${isOn ? 'text-cyan-400 drop-shadow-[0_0_8px_rgba(34,211,238,0.5)]' : 'text-gray-500'}`} />
                                                    </div>

                                                    <div className="flex flex-col items-end gap-2">
                                                        <div className={`px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest ${isScanned
                                                            ? 'bg-purple-500 text-white border border-purple-500/30'
                                                            : isOn
                                                                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                                                                : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                                            }`}>
                                                            {isScanned ? 'Consumed' : isOn ? 'Active' : 'Off'}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="space-y-1 mb-6">
                                                    <h3 className="text-xl font-black text-white italic tracking-tighter uppercase">{meal.name}</h3>
                                                    <div className="flex items-center gap-2 text-gray-500 font-bold uppercase text-[9px] tracking-widest">
                                                        <Clock size={10} />
                                                        {meal.time}
                                                    </div>
                                                </div>

                                                <div className="mt-auto space-y-4">
                                                    {isOn && !isScanned && (
                                                        <div className="p-4 bg-gradient-to-br from-cyan-500/5 to-blue-500/5 rounded-2xl border border-cyan-500/10 text-center group/qr relative overflow-hidden">
                                                            <div className="absolute inset-0 bg-cyan-500/5 opacity-0 group-hover/qr:opacity-100 transition-opacity" />
                                                            <div className="mx-auto mb-3 bg-white p-2 rounded-xl w-24 h-24 flex items-center justify-center shadow-lg relative z-10">
                                                                <QrCode className="w-16 h-16 text-slate-900" />
                                                            </div>
                                                            <div className="space-y-2 relative z-10">
                                                                <p className="text-[10px] text-cyan-400 font-black tracking-[0.2em] uppercase">Auth Token</p>
                                                                <p className="text-xs text-white font-mono font-bold bg-white/5 py-1 rounded-lg border border-white/5">
                                                                    {status.qrToken?.slice(0, 12).toUpperCase()}
                                                                </p>
                                                                <a href="/meal-management" className="block w-full py-2.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 text-[10px] font-black uppercase tracking-[0.2em] rounded-xl border border-cyan-500/20 transition-all">
                                                                    Scan Interface
                                                                </a>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {isScanned && (
                                                        <div className="py-8 flex flex-col items-center justify-center gap-3 bg-purple-500/5 rounded-2xl border border-purple-500/10">
                                                            <div className="p-3 bg-purple-500/20 rounded-full border border-purple-500/30">
                                                                <CheckCircle className="w-8 h-8 text-purple-400" />
                                                            </div>
                                                            <div className="text-center">
                                                                <p className="text-sm font-black text-white uppercase tracking-widest">Attendance Verified</p>
                                                                <p className="text-[10px] text-purple-400/60 font-medium uppercase tracking-tighter">Enjoy your meal!</p>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {!isOn && !isScanned && (
                                                        <div className="py-8 flex flex-col items-center justify-center gap-3 bg-white/5 rounded-2xl border border-white/5 border-dashed">
                                                            <div className="p-3 bg-white/5 rounded-full border border-white/10 opacity-40">
                                                                <PowerOff className="w-8 h-8 text-gray-500" />
                                                            </div>
                                                            <div className="text-center">
                                                                <p className="text-sm font-black text-gray-500 uppercase tracking-widest">Power Down</p>
                                                                <p className="text-[10px] text-gray-600 font-medium uppercase tracking-tighter">Meal opt-out detected</p>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {!isScanned && canToggle && (
                                                        <button
                                                            onClick={() => toggleMutation.mutate({
                                                                date: formatLocalDate(selectedDate),
                                                                mealType: meal.id,
                                                                status: isOn ? 'off' : 'on'
                                                            })}
                                                            disabled={toggleMutation.isPending}
                                                            className={`w-full py-3.5 rounded-xl font-black text-[10px] uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 border shadow-lg ${isOn
                                                                ? 'bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/20 shadow-rose-500/5'
                                                                : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20 shadow-emerald-500/5'
                                                                } disabled:opacity-50`}
                                                        >
                                                            {toggleMutation.isPending ? (
                                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                            ) : isOn ? (
                                                                <>
                                                                    <PowerOff size={14} /> Deactivate
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Zap size={14} className="fill-current" /> Activate
                                                                </>
                                                            )}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </motion.div>
                                    );
                                })}
                            </AnimatePresence>
                        </div>
                    </>
                ) : (
                    <div className="glass-card overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-white/5">
                                    <tr>
                                        <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Date</th>
                                        <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Meal</th>
                                        <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
                                        <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Recorded At</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {isLoadingHistory ? (
                                        <tr>
                                            <td colSpan={4} className="px-6 py-12 text-center">
                                                <Loader2 className="w-8 h-8 animate-spin mx-auto text-purple-400" />
                                            </td>
                                        </tr>
                                    ) : mealHistory.filter((m: any) => m.isScanned || m.status === 'on').length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="px-6 py-12 text-center text-gray-500 text-sm">
                                                No past meal records found.
                                            </td>
                                        </tr>
                                    ) : (
                                        mealHistory
                                            .filter((m: any) => m.isScanned || m.status === 'on')
                                            .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())
                                            .map((record: any, idx: number) => (
                                                <tr key={idx} className="hover:bg-white/5 transition-colors">
                                                    <td className="px-6 py-4 font-mono text-xs text-white">
                                                        {new Date(record.date).toLocaleDateString()}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">{record.mealType}</span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className={`px-2 py-1 rounded-[4px] text-[10px] font-black uppercase tracking-tighter ${record.isScanned ? 'bg-purple-500/20 text-purple-400' : 'bg-emerald-500/20 text-emerald-400'
                                                            }`}>
                                                            {record.isScanned ? 'Consumed' : 'Missed (Active)'}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 text-[10px] text-gray-500 font-medium">
                                                        {record.scannedAt ? new Date(record.scannedAt).toLocaleTimeString() : '-'}
                                                    </td>
                                                </tr>
                                            ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </section>

            {/* Complaints & Notices Section */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Billing Part */}
                <div className="glass-card p-6">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-xl font-bold text-white flex items-center gap-2">
                            <CreditCard className="w-6 h-6 text-purple-400" />
                            Recent Bills
                        </h2>
                        <button className="text-[10px] font-black text-cyan-400 hover:text-white transition-colors flex items-center gap-1 uppercase tracking-widest">
                            PAY ALL <ArrowRight size={10} />
                        </button>
                    </div>
                    <div className="space-y-4">
                        {isLoadingBills ? (
                            <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin text-purple-400" /></div>
                        ) : bills.length === 0 ? (
                            <div className="flex flex-col items-center justify-center p-8 text-center bg-white/5 rounded-xl border border-dashed border-white/10">
                                <CreditCard className="w-8 h-8 text-gray-600 mb-2 opacity-20" />
                                <p className="text-gray-500 text-sm">No bills generated yet.</p>
                            </div>
                        ) : (
                            bills.map((bill: any) => (
                                <div key={bill.id} className="flex items-center justify-between p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-colors">
                                    <div>
                                        <p className="text-white font-medium">{bill.month} {bill.year}</p>
                                        <p className="text-xs text-gray-400">Total: {formatCurrency(bill.totalAmount)}</p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className={`px-2 py-1 rounded text-[10px] uppercase font-bold ${bill.isPaid ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'
                                            }`}>
                                            {bill.isPaid ? 'Paid' : 'Unpaid'}
                                        </span>
                                        {!bill.isPaid && (
                                            <button
                                                onClick={() => setIsPaymentModalOpen(true)}
                                                className="px-3 py-1.5 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 text-[10px] font-black uppercase tracking-widest border border-purple-500/20 transition-all flex items-center gap-1"
                                            >
                                                <Upload size={10} /> Submit Proof
                                            </button>
                                        )}
                                        <button className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white transition-colors">
                                            <ArrowRight className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Complaints Part */}
                <div className="glass-card p-6 flex flex-col">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-xl font-bold text-white flex items-center gap-2">
                            <MessageSquare className="w-6 h-6 text-orange-400" />
                            My Complaints
                        </h2>
                        <button
                            onClick={() => setIsComplaintModalOpen(true)}
                            className="px-4 py-2 bg-orange-500/20 text-orange-400 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-orange-500/30 transition-all border border-orange-500/20"
                        >
                            + New Issue
                        </button>
                    </div>

                    {isLoadingComplaints ? (
                        <div className="flex justify-center p-8 flex-1 items-center">
                            <Loader2 className="w-8 h-8 animate-spin text-orange-400" />
                        </div>
                    ) : complaints.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-8 text-center bg-white/5 rounded-2xl border border-dashed border-white/10 flex-1">
                            <MessageSquare className="w-10 h-10 text-gray-600 mb-4 opacity-20" />
                            <p className="text-gray-500 text-sm">No complaints filed yet.</p>
                            <button
                                onClick={() => setIsComplaintModalOpen(true)}
                                className="mt-4 text-cyan-400 hover:underline text-xs font-bold uppercase tracking-widest"
                            >
                                File your first complaint
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-4 overflow-y-auto max-h-[400px] pr-2 custom-scrollbar flex-1">
                            {complaints.map((complaint: any) => (
                                <motion.div
                                    key={complaint.id}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    className="p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors group"
                                >
                                    <div className="flex justify-between items-start mb-2">
                                        <h3 className="text-white font-bold text-sm line-clamp-1 group-hover:text-cyan-400 transition-colors">
                                            {complaint.title}
                                        </h3>
                                        <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-tighter ${complaint.status === 'resolved' ? 'bg-green-500 text-white' :
                                            complaint.status === 'in_progress' ? 'bg-blue-500 text-white' :
                                                'bg-amber-500 text-white'
                                            }`}>
                                            {complaint.status.replace('_', ' ')}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-400 line-clamp-2 mb-3 leading-relaxed">
                                        {complaint.description}
                                    </p>
                                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest">
                                        <div className="flex items-center gap-3 text-gray-500">
                                            <span className="flex items-center gap-1">
                                                <Layers size={10} /> {complaint.category}
                                            </span>
                                            <span className="flex items-center gap-1">
                                                <Clock size={10} /> {new Date(complaint.createdAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                        {complaint.priority === 'high' || complaint.priority === 'urgent' ? (
                                            <span className="text-red-400 flex items-center gap-1">
                                                <Zap size={10} /> {complaint.priority}
                                            </span>
                                        ) : null}
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* Notices Section */}
            <section className="glass-card p-6 bg-gradient-to-br from-cyan-500/5 to-purple-500/5">
                <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                    <Megaphone className="w-6 h-6 text-cyan-400" />
                    Hall Notices
                </h2>

                {isLoadingNotices ? (
                    <div className="flex justify-center p-8"><Loader2 className="w-6 h-6 animate-spin text-cyan-400" /></div>
                ) : notices.length === 0 ? (
                    <div className="flex flex-col items-center justify-center p-8 text-center bg-white/5 rounded-xl border border-dashed border-white/10">
                        <Megaphone className="w-8 h-8 text-gray-600 mb-2 opacity-20" />
                        <p className="text-gray-500 text-sm italic">No active notices</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {notices.map((notice: any) => (
                            <div key={notice.id} className="p-5 rounded-2xl bg-white/5 border border-white/10 hover:border-cyan-500/30 transition-all group">
                                <div className="flex justify-between items-start mb-3">
                                    <div className="flex items-center gap-2">
                                        <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400">
                                            {notice.isGlobal ? <Globe size={14} /> : <Building2 size={14} />}
                                        </div>
                                        <h3 className="text-white font-bold text-sm line-clamp-1 group-hover:text-cyan-400 transition-colors">{notice.title}</h3>
                                    </div>
                                </div>
                                <p className="text-xs text-gray-400 line-clamp-3 mb-4 leading-relaxed">{notice.content}</p>
                                <div className="pt-4 border-t border-white/5 flex items-center justify-between text-[10px] text-gray-500 font-bold uppercase tracking-widest">
                                    <span>{new Date(notice.createdAt).toLocaleDateString()}</span>
                                    {notice.expiresAt && (
                                        <span className="text-orange-400/80">Exp: {new Date(notice.expiresAt).toLocaleDateString()}</span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            <ComplaintModal
                isOpen={isComplaintModalOpen}
                onClose={() => setIsComplaintModalOpen(false)}
            />
            <PaymentModal
                isOpen={isPaymentModalOpen}
                onClose={() => setIsPaymentModalOpen(false)}
            />
            <ProfileModal
                isOpen={isProfileModalOpen}
                onClose={() => setIsProfileModalOpen(false)}
            />
        </div>
    );
}
