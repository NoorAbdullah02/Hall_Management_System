import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
    Utensils,
    QrCode,
    CreditCard,
    CheckCircle2,
    Loader2,
    Calendar,
    ArrowRight,
    Megaphone,
    Globe,
    Building2
} from 'lucide-react';
import { mealsAPI, billingAPI, noticesAPI } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import toast from 'react-hot-toast';
import { formatCurrency } from '@/lib/utils';

export default function StudentDashboard() {
    const { user } = useAuthStore();
    const queryClient = useQueryClient();
    const [selectedDate, setSelectedDate] = useState(new Date());

    const { data: mealStatusData } = useQuery({
        queryKey: ['student-meals', selectedDate.toISOString().split('T')[0]],
        queryFn: () => mealsAPI.getStudentMealStatus(selectedDate.toISOString()),
    });

    const { data: billsData, isLoading: isLoadingBills } = useQuery({
        queryKey: ['student-bills'],
        queryFn: () => billingAPI.getStudentBills(),
    });

    const { data: noticesData, isLoading: isLoadingNotices } = useQuery({
        queryKey: ['notices'],
        queryFn: () => noticesAPI.getAll(),
    });

    const toggleMutation = useMutation({
        mutationFn: (data: { mealType: string; status: 'on' | 'off' }) => {
            // Get tomorrow's date
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);

            return mealsAPI.toggleStudentMeal({
                date: tomorrow.toISOString().split('T')[0],
                status: data.status,
                mealType: data.mealType === 'all' ? undefined : data.mealType
            });
        },
        onSuccess: (response) => {
            queryClient.invalidateQueries({ queryKey: ['student-meals'] });
            const message = response?.data?.message || 'Meal status updated successfully';
            toast.success(message);
        },
        onError: (error: any) => {
            const errorMsg = error.response?.data?.error || error.response?.data?.message || 'Failed to update meal status';
            toast.error(errorMsg);
            console.error('Meal toggle error:', error.response?.data);
        }
    });

    const mealStatuses = mealStatusData?.data?.data?.mealStatus || [];
    const bills = billsData?.data?.data?.bills || [];
    const notices = noticesData?.data?.data?.notices || [];

    const getStatusForType = (type: string) => {
        return mealStatuses.find((m: any) => m.mealType === type);
    };

    const mealTypes = [
        { id: 'breakfast', name: 'Breakfast', icon: Utensils, time: '7:30 AM - 9:30 AM' },
        { id: 'lunch', name: 'Lunch', icon: Utensils, time: '1:00 PM - 2:30 PM' },
        { id: 'dinner', name: 'Dinner', icon: Utensils, time: '8:00 PM - 9:30 PM' },
    ];

    // Generate next 7 days
    const nextDays = Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() + i);
        return d;
    });

    return (
        <div className="space-y-8">
            {/* Student Info Card */}
            <section className="glass-card p-6 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                    <Building2 className="w-32 h-32 text-white" />
                </div>
                <div className="flex flex-col md:flex-row gap-6 relative z-10">
                    <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-500 p-1 shadow-lg shadow-cyan-500/20">
                        {/* Avatar / Profile Image */}
                        <div className="w-full h-full bg-slate-900 rounded-xl flex items-center justify-center overflow-hidden">
                            {user?.profileImage ? (
                                <img src={user.profileImage} alt={user.name} className="w-full h-full object-cover" />
                            ) : (
                                <span className="text-3xl font-bold text-white">
                                    {user?.name?.charAt(0)}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex-1 space-y-4">
                        <div>
                            <div className="flex items-center gap-3 mb-1">
                                <h1 className="text-2xl font-bold text-white">{user?.name}</h1>
                                <span className="px-2 py-0.5 rounded text-[10px] bg-cyan-500/20 text-cyan-400 border border-cyan-500/20 uppercase font-bold tracking-wider">
                                    Student
                                </span>
                            </div>
                            <p className="text-sm text-gray-400 font-mono flex items-center gap-2">
                                <span className="text-gray-500">ID:</span>
                                {user?.studentId || 'STU-PENDING'}
                            </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            <div className="p-3 bg-white/5 rounded-lg border border-white/5 hover:border-white/10 transition-colors">
                                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Room</p>
                                <p className="text-lg font-bold text-white">{user?.seat?.room?.roomNumber || '-'}</p>
                            </div>
                            <div className="p-3 bg-white/5 rounded-lg border border-white/5 hover:border-white/10 transition-colors">
                                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Seat</p>
                                <p className="text-lg font-bold text-white">{user?.seat?.seatNumber ? `S${user.seat.seatNumber}` : '-'}</p>
                            </div>
                            <div className="p-3 bg-white/5 rounded-lg border border-white/5 hover:border-white/10 transition-colors">
                                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Floor</p>
                                <p className="text-lg font-bold text-white">{user?.seat?.floor?.floorNumber || '-'}</p>
                            </div>
                            <div className="p-3 bg-white/5 rounded-lg border border-white/5 hover:border-white/10 transition-colors">
                                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Hall</p>
                                <p className="text-lg font-bold text-white truncate" title={user?.seat?.hall?.name}>{user?.seat?.hall?.name || '-'}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Meal Management Section */}
            <section className="space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-xl font-bold text-white flex items-center gap-2">
                            <Utensils className="w-6 h-6 text-cyan-400" />
                            Meal Planner
                        </h2>
                        <p className="text-gray-400 text-sm">Manage your meals for the week</p>
                    </div>

                    {/* Date Selector */}
                    <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 hide-scrollbar">
                        {nextDays.map(date => {
                            const isSelected = date.toDateString() === selectedDate.toDateString();
                            const isToday = date.toDateString() === new Date().toDateString();
                            return (
                                <button
                                    key={date.toISOString()}
                                    onClick={() => setSelectedDate(date)}
                                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${isSelected
                                        ? 'bg-cyan-500 text-white shadow-lg shadow-cyan-500/20'
                                        : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
                                        }`}
                                >
                                    {isToday ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="glass-card p-6 mb-6">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h3 className="text-xl font-semibold text-white">
                                Whole Day Meal Status
                            </h3>
                            <p className="text-sm text-gray-400 mt-1">
                                {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                            </p>
                        </div>
                        <button
                            onClick={() => {
                                const isOn = mealStatuses.some((m: any) => m.status === 'on');
                                toggleMutation.mutate({
                                    mealType: 'all',
                                    status: isOn ? 'off' : 'on'
                                });
                            }}
                            disabled={toggleMutation.isPending}
                            className={`group relative inline-flex h-14 w-28 items-center rounded-full transition-all duration-300 focus:outline-none shadow-lg ${mealStatuses.some((m: any) => m.status === 'on')
                                ? 'bg-gradient-to-r from-green-500 to-emerald-600 shadow-green-500/30'
                                : 'bg-slate-700'
                                } hover:scale-105 active:scale-95`}
                        >
                            <span
                                className={`inline-block h-12 w-12 transform rounded-full bg-white shadow-md transition-all duration-300 ${mealStatuses.some((m: any) => m.status === 'on') ? 'translate-x-[60px]' : 'translate-x-1'
                                    }`}
                            />
                        </button>
                    </div>
                    <div className="flex items-center justify-between bg-white/5 rounded-xl p-4">
                        <div>
                            <p className="text-sm font-medium text-gray-400 uppercase tracking-wider">Status</p>
                            <p className={`text-2xl font-bold ${mealStatuses.some((m: any) => m.status === 'on') ? 'text-green-400' : 'text-gray-500'}`}>
                                {mealStatuses.some((m: any) => m.status === 'on') ? 'MEALS ON' : 'MEALS OFF'}
                            </p>
                        </div>
                        <div className="flex gap-2">
                            {['Breakfast', 'Lunch', 'Dinner'].map(meal => (
                                <div key={meal} className={`px-3 py-1 rounded-lg text-xs font-semibold uppercase ${mealStatuses.some((m: any) => m.status === 'on')
                                    ? 'bg-green-500/20 text-green-400'
                                    : 'bg-white/5 text-gray-500'
                                    }`}>
                                    {meal}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {mealTypes.map((meal) => {
                        const status = getStatusForType(meal.id);
                        const isOn = status?.status === 'on';
                        const isScanned = status?.isScanned;

                        return (
                            <motion.div
                                key={meal.id}
                                whileHover={{ y: -5 }}
                                className={`glass-card p-6 border-l-4 ${isScanned
                                    ? 'border-l-purple-500'
                                    : isOn
                                        ? 'border-l-green-500'
                                        : 'border-l-gray-600'
                                    }`}
                            >
                                <div className="flex justify-between items-start mb-4">
                                    <div className="p-2 rounded-lg bg-white/5">
                                        <meal.icon className={`w-6 h-6 ${isOn ? 'text-green-400' : 'text-gray-400'}`} />
                                    </div>
                                    <div className={`px-3 py-1 rounded-full text-xs font-semibold uppercase ${isScanned
                                        ? 'bg-purple-500/20 text-purple-400'
                                        : isOn
                                            ? 'bg-green-500/20 text-green-400'
                                            : 'bg-gray-500/20 text-gray-400'
                                        }`}
                                    >
                                        {isScanned ? 'consumed' : isOn ? 'active' : 'inactive'}
                                    </div>
                                </div>

                                <h3 className="text-lg font-semibold text-white">{meal.name}</h3>
                                <p className="text-xs text-gray-400 mb-4">{meal.time}</p>

                                {isOn && !isScanned && (
                                    <div className="mt-4 p-4 bg-cyan-500/10 rounded-xl border border-cyan-500/20 text-center">
                                        <div className="qr-container-small mx-auto mb-2 bg-white p-1 rounded-lg w-24 h-24 flex items-center justify-center">
                                            <QrCode className="w-16 h-16 text-slate-900" />
                                        </div>
                                        <p className="text-[10px] text-cyan-400 font-mono">TOKEN: {status.qrToken?.slice(0, 8)}...</p>
                                        <a href="/meal-management" className="mt-2 text-xs text-cyan-300 underline hover:text-white inline-block">
                                            Generate QR
                                        </a>
                                    </div>
                                )}

                                {isScanned && (
                                    <div className="mt-4 flex items-center justify-center gap-2 text-purple-400 text-sm py-2">
                                        <CheckCircle2 className="w-4 h-4" />
                                        Meal Consumed
                                    </div>
                                )}
                            </motion.div>
                        );
                    })}
                </div>
            </section>

            {/* Billing Section */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="glass-card p-6">
                    <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                        <CreditCard className="w-6 h-6 text-purple-400" />
                        Recent Bills
                    </h2>
                    <div className="space-y-4">
                        {isLoadingBills ? (
                            <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin text-purple-400" /></div>
                        ) : bills.length === 0 ? (
                            <p className="text-gray-500 text-center py-8">No bills generated yet.</p>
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
                                            <button className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white">
                                                <ArrowRight className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Dashboard Stats / Info panel */}
                <div className="glass-card p-6 bg-gradient-to-br from-cyan-500/5 to-purple-500/5 h-full flex flex-col">
                    <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                        <Megaphone className="w-6 h-6 text-cyan-400" />
                        Hall Notices
                    </h2>

                    {isLoadingNotices ? (
                        <div className="flex justify-center p-8"><Loader2 className="w-6 h-6 animate-spin text-cyan-400" /></div>
                    ) : notices.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-8 text-center bg-white/5 rounded-xl border border-dashed border-white/10 flex-1">
                            <Megaphone className="w-8 h-8 text-gray-600 mb-2" />
                            <p className="text-gray-500 text-sm italic">No active notices</p>
                        </div>
                    ) : (
                        <div className="space-y-4 overflow-y-auto max-h-[400px] pr-2 custom-scrollbar">
                            {notices.map((notice: any) => (
                                <div key={notice.id} className="p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
                                    <div className="flex justify-between items-start mb-2">
                                        <h3 className="text-white font-semibold text-sm line-clamp-1">{notice.title}</h3>
                                        {notice.isGlobal ? (
                                            <Globe className="w-3 h-3 text-cyan-400 shrink-0" />
                                        ) : (
                                            <Building2 className="w-3 h-3 text-purple-400 shrink-0" />
                                        )}
                                    </div>
                                    <p className="text-xs text-gray-300 line-clamp-3 mb-2">{notice.content}</p>
                                    <div className="flex items-center justify-between text-[10px] text-gray-500">
                                        <span>{new Date(notice.createdAt).toLocaleDateString()}</span>
                                        {notice.expiresAt && (
                                            <span className="text-orange-400/80">Exp: {new Date(notice.expiresAt).toLocaleDateString()}</span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
}
