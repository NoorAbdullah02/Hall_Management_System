import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { QrCode, Calendar, TrendingUp, MessageSquare, Bell, Loader2 } from 'lucide-react';
import StudentMealQR from '@/components/meal/StudentMealQR';

import { useQuery } from '@tanstack/react-query';
import { mealsAPI } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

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

    const startDate = start.toLocaleDateString('en-CA');
    const endDate = end.toLocaleDateString('en-CA');

    const { data: schedulesData, isLoading } = useQuery({
        queryKey: ['meal-schedules', hallId, startDate, endDate],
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
    // For now, keep it simple or remove if Dashboard handles it. 
    // To avoid duplication, we can just show a link to Dashboard or implement the list.
    // Given constraints, I will redirect user to check "Meal Planner" on Dashboard for toggling.
    return (
        <div className="glass-card p-6 text-center">
            <h2 className="text-2xl font-bold text-white mb-6">Meal Booking</h2>
            <p className="text-gray-400 mb-4">You can toggle your meals ON/OFF from the main Dashboard.</p>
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
        queryKey: ['student-stats'],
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
                <TabsList className="grid w-full grid-cols-6 bg-white/5 p-1 rounded-xl">
                    <TabsTrigger value="qr" className="data-[state=active]:bg-cyan-500 rounded-lg">
                        <QrCode className="w-4 h-4 mr-2" />
                        QR Code
                    </TabsTrigger>
                    <TabsTrigger value="schedule" className="data-[state=active]:bg-cyan-500 rounded-lg">
                        <Calendar className="w-4 h-4 mr-2" />
                        Schedule
                    </TabsTrigger>
                    <TabsTrigger value="booking" className="data-[state=active]:bg-cyan-500 rounded-lg">
                        Booking
                    </TabsTrigger>
                    <TabsTrigger value="analytics" className="data-[state=active]:bg-cyan-500 rounded-lg">
                        <TrendingUp className="w-4 h-4 mr-2" />
                        Analytics
                    </TabsTrigger>
                    <TabsTrigger value="feedback" className="data-[state=active]:bg-cyan-500 rounded-lg">
                        <MessageSquare className="w-4 h-4 mr-2" />
                        Feedback
                    </TabsTrigger>
                    <TabsTrigger value="notifications" className="data-[state=active]:bg-cyan-500 rounded-lg">
                        <Bell className="w-4 h-4 mr-2" />
                        Notifications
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

                        <TabsContent value="schedule">
                            <MealSchedule />
                        </TabsContent>

                        <TabsContent value="booking">
                            <MealBooking />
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
