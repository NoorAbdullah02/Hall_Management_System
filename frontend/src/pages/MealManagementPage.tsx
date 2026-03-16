import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { QrCode, Calendar, TrendingUp, MessageSquare, Bell, Loader2, Clock, DoorOpen } from 'lucide-react';
import StudentMealQR from '@/components/meal/StudentMealQR';
import MealTimesDisplay from '@/components/meal/MealTimesDisplay';
import MealHistory from '@/components/meal/MealHistory';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { mealsAPI } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { formatLocalDate } from '@/lib/utils';
import toast from 'react-hot-toast';

// Meal Schedule Component
function MealSchedule() {
    const { user } = useAuthStore();
    const hallId = user?.seat?.hall?.id;

    // Get start/end of current week in local time YYYY-MM-DD
    const today = new Date();
    const start = new Date(today);
    start.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1)); // Monday
    const end = new Date(start);
    end.setDate(start.getDate() + 6); // Sunday

    const startDate = formatLocalDate(start);
    const endDate = formatLocalDate(end);

    const { data: schedulesData, isLoading } = useQuery({
        queryKey: ['meals', 'student', 'schedules', hallId, startDate, endDate],
        queryFn: () => mealsAPI.getSchedules({
            hallId,
            startDate,
            endDate
        }),
        enabled: !!hallId
    });

    const schedules = schedulesData?.data?.data?.schedules || [];

    if (!hallId) return <div className="p-4 text-center text-gray-400">No hall assigned. Contact admin.</div>;

    return (
        <div className="glass-card p-6">
            <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
                <Calendar className="w-6 h-6 text-cyan-400" />
                Weekly Meal Schedule
            </h2>
            {isLoading ? (
                <div className="text-center p-8 text-cyan-400">Loading schedule...</div>
            ) : schedules.length === 0 ? (
                <div className="text-center p-8 text-gray-500">No schedule published for this week.</div>
            ) : (
                <div className="space-y-4">
                    {/* Group by Date */}
                    {Object.entries(
                        schedules.reduce((acc: any, schedule: any) => {
                            const date = new Date(schedule.date).toDateString();
                            if (!acc[date]) acc[date] = [];
                            acc[date].push(schedule);
                            return acc;
                        }, {})
                    ).map(([date, dateSchedules]: [string, any]) => (
                        <div key={date} className="bg-white/5 rounded-xl p-4 border border-white/10">
                            <h3 className="font-semibold text-white mb-3">
                                {new Date(date).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                {['breakfast', 'lunch', 'dinner'].map((type) => {
                                    const meal = dateSchedules.find((s: any) => s.mealType === type);
                                    return (
                                        <div key={type} className={`rounded-lg p-3 ${meal ? 'bg-white/5' : 'bg-white/5 opacity-50'}`}>
                                            <p className="text-xs text-gray-400 mb-1 capitalized">{type}</p>
                                            {meal ? (
                                                <>
                                                    <p className="text-sm text-white line-clamp-2">
                                                        {meal.menuItems?.join(', ') || meal.description}
                                                    </p>
                                                    {meal.mealCost > 0 && (
                                                        <p className="text-xs text-cyan-400 mt-1">৳{meal.mealCost}</p>
                                                    )}
                                                </>
                                            ) : (
                                                <p className="text-sm text-gray-600 italic">Not scheduled</p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// Meal Booking Component (Reusing Dashboard Logic or similar)
function MealBooking() {
    const [selectedDate, setSelectedDate] = useState(formatLocalDate(new Date()));
    const queryClient = useQueryClient();

    const { data: mealStatusData, isLoading } = useQuery({
        queryKey: ['meals', 'student', 'status', selectedDate],
        queryFn: () => mealsAPI.getStudentMealStatus({ date: selectedDate }),
    });

    const toggleMutation = useMutation({
        mutationFn: (data: { mealType: string; status: 'on' | 'off' }) => {
            return mealsAPI.toggleStudentMeal({
                date: selectedDate,
                status: data.status,
                mealType: data.mealType === 'all' ? undefined : data.mealType
            });
        },
        onSuccess: () => {
            toast.success('Meal preference updated');
            queryClient.invalidateQueries({ queryKey: ['meals', 'student'] });
        },
        onError: (err: any) => {
            const errorMsg = err.response?.data?.error || 'Failed to update meal';
            toast.error(errorMsg);
        }
    });

    const mealStatuses = Array.isArray(mealStatusData?.data?.data?.mealStatus)
        ? mealStatusData.data.data.mealStatus
        : [];

    const mealTypes = [
        { value: 'breakfast', label: 'Breakfast', icon: '🌅' },
        { value: 'lunch', label: 'Lunch', icon: '🍱' },
        { value: 'dinner', label: 'Dinner', icon: '🍽️' },
    ];

    const getStatusForType = (type: string) => {
        return mealStatuses.find((m: any) => m.mealType === type)?.status || 'off';
    };

    if (isLoading) {
        return (
            <div className="glass-card p-12 text-center flex flex-col items-center justify-center">
                <Loader2 className="w-12 h-12 text-cyan-500 animate-spin mb-4" />
                <p className="text-gray-400">Loading meal preferences...</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Date Selector */}
            <div className="glass-card p-6">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-cyan-400" />
                    Select Date
                </h3>
                <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="px-4 py-2 bg-white/10 border border-white/20 rounded-lg text-white"
                />
            </div>

            {/* Meal Toggles */}
            <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">Toggle Meals</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {mealTypes.map((meal) => {
                        const currentStatus = getStatusForType(meal.value);
                        const isOn = currentStatus === 'on';

                        return (
                            <motion.div
                                key={meal.value}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={`glass-card p-6 cursor-pointer transition-all border-2 ${isOn
                                    ? 'border-cyan-500/50 bg-cyan-500/10'
                                    : 'border-white/10 hover:border-white/20'
                                    }`}
                                onClick={() =>
                                    toggleMutation.mutate({
                                        mealType: meal.value,
                                        status: isOn ? 'off' : 'on',
                                    })
                                }
                            >
                                <div className="text-center">
                                    <div className="text-4xl mb-3">{meal.icon}</div>
                                    <h4 className="font-semibold text-white mb-2">{meal.label}</h4>
                                    <div
                                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-semibold ${isOn
                                            ? 'bg-green-500/20 text-green-400'
                                            : 'bg-gray-500/20 text-gray-400'
                                            }`}
                                    >
                                        <span className={`w-2 h-2 rounded-full ${isOn ? 'bg-green-400' : 'bg-gray-400'}`} />
                                        {isOn ? 'ON' : 'OFF'}
                                    </div>
                                </div>

                                {toggleMutation.isPending && (
                                    <div className="mt-3 flex justify-center">
                                        <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                                    </div>
                                )}
                            </motion.div>
                        );
                    })}
                </div>
            </div>

            {/* Quick Actions */}
            <div className="glass-card p-6 bg-white/5">
                <h3 className="text-lg font-semibold text-white mb-4">Quick Actions</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                        onClick={() =>
                            toggleMutation.mutate({
                                mealType: 'all',
                                status: 'on',
                            })
                        }
                        disabled={toggleMutation.isPending}
                        className="px-4 py-3 bg-green-500/20 hover:bg-green-500/30 border border-green-500/50 text-green-400 rounded-lg font-semibold transition-all disabled:opacity-50"
                    >
                        Turn All ON
                    </button>
                    <button
                        onClick={() =>
                            toggleMutation.mutate({
                                mealType: 'all',
                                status: 'off',
                            })
                        }
                        disabled={toggleMutation.isPending}
                        className="px-4 py-3 bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-red-400 rounded-lg font-semibold transition-all disabled:opacity-50"
                    >
                        Turn All OFF
                    </button>
                </div>
            </div>

            {/* Info */}
            <div className="glass-card p-6 bg-cyan-500/10 border border-cyan-500/30">
                <p className="text-sm text-gray-300">
                    <strong>💡 Tip:</strong> Toggle meals ON to be included in the billing for this date. Toggle OFF to skip meals and save cost.
                </p>
            </div>
        </div>
    );
}


// Feedback System Component
function FeedbackSystem() {
    const [rating, setRating] = useState(0);
    const [feedback, setFeedback] = useState('');

    return (
        <div className="max-w-3xl mx-auto space-y-6">
            <div className="glass-card p-6">
                <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
                    <MessageSquare className="w-6 h-6 text-cyan-400" />
                    Share Your Feedback
                </h2>

                <div className="space-y-6">
                    {/* Rating */}
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-3">Rate Today's Lunch</label>
                        <div className="flex gap-2">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                    key={star}
                                    onClick={() => setRating(star)}
                                    className={`text-4xl transition-all ${star <= rating ? 'text-yellow-400' : 'text-gray-600'
                                        } hover:scale-110`}
                                >
                                    ★
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Comment */}
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Comments (Optional)</label>
                        <textarea
                            value={feedback}
                            onChange={(e) => setFeedback(e.target.value)}
                            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 resize-none"
                            rows={4}
                            placeholder="Share your experience or suggestions..."
                        />
                    </div>

                    <button className="w-full py-3 bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-600 hover:to-purple-600 rounded-xl font-semibold transition-all">
                        Submit Feedback
                    </button>
                </div>
            </div>

            {/* Recent Feedback */}
            <div className="glass-card p-6">
                <h3 className="text-xl font-bold text-white mb-4">Recent Feedback</h3>
                <div className="space-y-3">
                    {[
                        { date: '2026-01-08', meal: 'Dinner', rating: 4, comment: 'Great food quality!' },
                        { date: '2026-01-07', meal: 'Lunch', rating: 5, comment: 'Loved the variety' },
                        { date: '2026-01-06', meal: 'Breakfast', rating: 3, comment: 'Could be better' },
                    ].map((item, idx) => (
                        <div key={idx} className="bg-white/5 rounded-lg p-4 border border-white/10">
                            <div className="flex items-center justify-between mb-2">
                                <div>
                                    <p className="text-sm text-white font-medium">{item.meal} - {item.date}</p>
                                    <div className="text-yellow-400 text-sm">{'★'.repeat(item.rating)}{'☆'.repeat(5 - item.rating)}</div>
                                </div>
                            </div>
                            <p className="text-sm text-gray-400">{item.comment}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

// Notifications Component
function NotificationsPanel() {
    const notifications = [
        { id: 1, type: 'menu', title: 'Menu Update', message: 'Special dinner menu for Friday', time: '2 hours ago', read: false },
        { id: 2, type: 'event', title: 'Special Event', message: 'Cultural night dinner at 8 PM', time: '5 hours ago', read: false },
        { id: 3, type: 'feedback', title: 'Feedback Response', message: 'Your suggestion has been noted', time: '1 day ago', read: true },
    ];

    return (
        <div className="max-w-3xl mx-auto">
            <div className="glass-card p-6">
                <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
                    <Bell className="w-6 h-6 text-cyan-400" />
                    Notifications
                </h2>

                <div className="space-y-3">
                    {notifications.map((notification) => (
                        <motion.div
                            key={notification.id}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className={`p-4 rounded-xl border transition-all ${notification.read
                                ? 'bg-white/5 border-white/10'
                                : 'bg-cyan-500/10 border-cyan-500/30'
                                }`}
                        >
                            <div className="flex items-start justify-between">
                                <div className="flex-1">
                                    <h3 className="font-semibold text-white mb-1">{notification.title}</h3>
                                    <p className="text-sm text-gray-400">{notification.message}</p>
                                    <p className="text-xs text-gray-500 mt-2">{notification.time}</p>
                                </div>
                                {!notification.read && (
                                    <div className="w-2 h-2 rounded-full bg-cyan-400 flex-shrink-0 mt-2" />
                                )}
                            </div>
                        </motion.div>
                    ))}
                </div>
            </div>
        </div>
    );
}

// Usage Analytics Component
function UsageAnalytics() {
    const { data: statsData, isLoading } = useQuery({
        queryKey: ['meals', 'student', 'stats'],
        queryFn: () => mealsAPI.getStudentStats(),
    });

    const stats = statsData?.data?.data || { todayCost: 0, monthlyTotal: 0 };

    if (isLoading) {
        return (
            <div className="glass-card p-12 text-center flex flex-col items-center justify-center">
                <Loader2 className="w-12 h-12 text-cyan-500 animate-spin mb-4" />
                <p className="text-gray-400">Loading your consumption data...</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="glass-card p-6 bg-gradient-to-br from-cyan-500/10 to-transparent border-cyan-500/20">
                    <p className="text-sm font-medium text-cyan-400 mb-2 uppercase tracking-wider">Today's Estimated Cost</p>
                    <h3 className="text-4xl font-extrabold text-white">৳{stats.todayCost}</h3>
                    <p className="text-xs text-gray-500 mt-4 flex items-center gap-1">
                        <Bell className="w-3 h-3" />
                        Based on your current ON/OFF settings
                    </p>
                </div>

                <div className="glass-card p-6 bg-gradient-to-br from-purple-500/10 to-transparent border-purple-500/20">
                    <p className="text-sm font-medium text-purple-400 mb-2 uppercase tracking-wider">Total Month Exposure</p>
                    <h3 className="text-4xl font-extrabold text-white">৳{stats.monthlyTotal}</h3>
                    <p className="text-xs text-gray-500 mt-4 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        Accurate projection including hall-wide settings
                    </p>
                </div>
            </div>

            <div className="glass-card p-8 text-center bg-white/5">
                <TrendingUp className="w-12 h-12 text-cyan-400 mx-auto mb-4 opacity-50" />
                <h2 className="text-2xl font-bold text-white mb-2">Detailed Trends Coming Soon</h2>
                <p className="text-gray-400 max-w-sm mx-auto">
                    Advanced visualizations of your consumption patterns and nutritional insights are being developed for the next update.
                </p>
            </div>
        </div>
    );
}

// Room Information Component
function RoomInfo() {
    const { user } = useAuthStore();
    const seat = user?.seat;
    const room = seat?.room;
    const floor = seat?.floor;
    const hall = seat?.hall;

    if (!seat || !room) {
        return (
            <div className="glass-card p-8 text-center">
                <DoorOpen className="w-12 h-12 text-gray-500 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-semibold text-white mb-2">Room Not Assigned</h3>
                <p className="text-gray-400">You haven't been assigned a room yet. Contact your hall administrator.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card p-6 bg-gradient-to-br from-cyan-500/10 to-transparent border-cyan-500/20"
            >
                <div className="flex items-start justify-between mb-6">
                    <div>
                        <h2 className="text-2xl font-bold text-white mb-1">Your Room Assignment</h2>
                        <p className="text-gray-400">Current residential location</p>
                    </div>
                    <DoorOpen className="w-8 h-8 text-cyan-400" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                        <p className="text-xs text-gray-400 mb-1 uppercase tracking-wider">Room Number</p>
                        <p className="text-2xl font-bold text-white">{room.roomNumber}</p>
                    </div>

                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                        <p className="text-xs text-gray-400 mb-1 uppercase tracking-wider">Seat Number</p>
                        <p className="text-2xl font-bold text-white">#{seat.seatNumber}</p>
                    </div>

                    {floor && (
                        <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                            <p className="text-xs text-gray-400 mb-1 uppercase tracking-wider">Floor</p>
                            <p className="text-lg font-semibold text-white">Floor {floor.floorNumber}</p>
                        </div>
                    )}

                    {hall && (
                        <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                            <p className="text-xs text-gray-400 mb-1 uppercase tracking-wider">Hall</p>
                            <p className="text-lg font-semibold text-white">{hall.name}</p>
                        </div>
                    )}
                </div>

                <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <p className="text-xs text-gray-400 mb-2 uppercase tracking-wider">Your Seat</p>
                    <div className="flex items-center gap-3">
                        <div className="relative w-12 h-12 bg-white/10 rounded-lg flex items-center justify-center border border-white/20">
                            <span className="text-lg font-bold text-cyan-400">{seat.seatNumber}</span>
                        </div>
                        <div className="flex-1">
                            <p className="text-white font-semibold">
                                {room.roomNumber} - Floor {floor?.floorNumber || 'Unknown'}
                            </p>
                            <p className="text-sm text-gray-400">{hall?.name || 'Unknown Hall'}</p>
                        </div>
                    </div>
                </div>
            </motion.div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="glass-card p-6 bg-white/5 border border-white/10"
            >
                <h3 className="text-lg font-semibold text-white mb-4">Room Details</h3>
                <div className="space-y-3">
                    <div className="flex justify-between items-center p-3 bg-white/5 rounded-lg border border-white/10">
                        <span className="text-gray-400">Room Number</span>
                        <span className="font-semibold text-white">{room.roomNumber}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-white/5 rounded-lg border border-white/10">
                        <span className="text-gray-400">Floor</span>
                        <span className="font-semibold text-white">Floor {floor?.floorNumber || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-white/5 rounded-lg border border-white/10">
                        <span className="text-gray-400">Status</span>
                        <span className="inline-flex items-center gap-2 px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-sm font-semibold">
                            <span className="w-2 h-2 rounded-full bg-green-400" />
                            Active
                        </span>
                    </div>
                </div>
            </motion.div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="glass-card p-6 bg-white/5 border border-white/10"
            >
                <h3 className="text-lg font-semibold text-white mb-4">Room Change</h3>
                <p className="text-gray-400 mb-4">Want to change your room? Visit your profile to submit a room change request.</p>
                <a
                    href="/profile"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 text-cyan-400 rounded-lg transition-all"
                >
                    <DoorOpen className="w-4 h-4" />
                    Request Room Change
                </a>
            </motion.div>
        </div>
    );
}

export default function MealManagementPage() {
    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
                        Meal Management
                    </h1>
                    <p className="text-gray-400 mt-2">Manage your meals, view analytics, and share feedback</p>
                </div>
            </div>

            <Tabs defaultValue="qr" className="w-full">
                <TabsList className="grid w-full grid-cols-4 sm:grid-cols-5 md:grid-cols-8 gap-1 bg-white/5 p-1 rounded-xl overflow-x-auto">
                    <TabsTrigger value="qr" className="data-[state=active]:bg-cyan-500 rounded-lg text-xs sm:text-sm">
                        <QrCode className="w-4 h-4 mr-1" />
                        <span className="hidden sm:inline">QR Code</span>
                        <span className="sm:hidden">QR</span>
                    </TabsTrigger>
                    <TabsTrigger value="times" className="data-[state=active]:bg-cyan-500 rounded-lg text-xs sm:text-sm">
                        <Clock className="w-4 h-4 mr-1" />
                        <span className="hidden sm:inline">Times</span>
                    </TabsTrigger>
                    <TabsTrigger value="schedule" className="data-[state=active]:bg-cyan-500 rounded-lg text-xs sm:text-sm">
                        <Calendar className="w-4 h-4 mr-1" />
                        <span className="hidden sm:inline">Schedule</span>
                    </TabsTrigger>
                    <TabsTrigger value="booking" className="data-[state=active]:bg-cyan-500 rounded-lg text-xs sm:text-sm">
                        Booking
                    </TabsTrigger>
                    <TabsTrigger value="rooms" className="data-[state=active]:bg-cyan-500 rounded-lg text-xs sm:text-sm">
                        <DoorOpen className="w-4 h-4 mr-1" />
                        <span className="hidden sm:inline">Rooms</span>
                    </TabsTrigger>
                    <TabsTrigger value="history" className="data-[state=active]:bg-cyan-500 rounded-lg text-xs sm:text-sm">
                        <Clock className="w-4 h-4 mr-1" />
                        <span className="hidden sm:inline">History</span>
                    </TabsTrigger>
                    <TabsTrigger value="analytics" className="data-[state=active]:bg-cyan-500 rounded-lg text-xs sm:text-sm">
                        <TrendingUp className="w-4 h-4 mr-1" />
                        <span className="hidden sm:inline">Analytics</span>
                    </TabsTrigger>
                    <TabsTrigger value="feedback" className="data-[state=active]:bg-cyan-500 rounded-lg text-xs sm:text-sm">
                        <MessageSquare className="w-4 h-4 mr-1" />
                        <span className="hidden md:inline">Feedback</span>
                    </TabsTrigger>
                    <TabsTrigger value="notifications" className="data-[state=active]:bg-cyan-500 rounded-lg text-xs sm:text-sm">
                        <Bell className="w-4 h-4 mr-1" />
                        <span className="hidden md:inline">Notifications</span>
                    </TabsTrigger>
                </TabsList>

                <AnimatePresence mode="wait">
                    <motion.div
                        key="content"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.2 }}
                        className="mt-6"
                    >
                        <TabsContent value="qr">
                            <StudentMealQR />
                        </TabsContent>

                        <TabsContent value="times">
                            <MealTimesDisplay date={new Date().toLocaleDateString('en-CA')} />
                        </TabsContent>

                        <TabsContent value="schedule">
                            <MealSchedule />
                        </TabsContent>

                        <TabsContent value="booking">
                            <MealBooking />
                        </TabsContent>

                        <TabsContent value="rooms">
                            <RoomInfo />
                        </TabsContent>

                        <TabsContent value="history">
                            <MealHistory />
                        </TabsContent>

                        <TabsContent value="analytics">
                            <UsageAnalytics />
                        </TabsContent>

                        <TabsContent value="feedback">
                            <FeedbackSystem />
                        </TabsContent>

                        <TabsContent value="notifications">
                            <NotificationsPanel />
                        </TabsContent>
                    </motion.div>
                </AnimatePresence>
            </Tabs>
        </div>
    );
}
