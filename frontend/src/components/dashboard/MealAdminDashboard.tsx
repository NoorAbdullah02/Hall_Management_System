import { useState } from 'react';
import { motion } from 'framer-motion';
import { QrCode, DollarSign, Utensils, ListOrdered, Loader2, CreditCard } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { mealsAPI } from '@/lib/api';
import MealAdminScanner from '@/components/meal/MealAdminScanner';
import MealScheduleManager from '@/components/meal/MealScheduleManager';
import DailyCostManager from '@/components/meal/DailyCostManager';
import DailyBreakdownManager from '@/components/meal/DailyBreakdownManager';
import MonthlyBillingManager from '@/components/billing/MonthlyBillingManager';

export default function MealAdminDashboard() {
    const [activeTab, setActiveTab] = useState<'scan' | 'manage-menu' | 'breakdown' | 'costs' | 'billing'>('scan');

    return (
        <div className="space-y-6">
            <header className="flex flex-col md:flex-row justify-between items-center gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-red-500">
                        Meal Administration
                    </h1>
                    <p className="text-gray-400 mt-1">Manage weekly menus, track costs, and scan student QR codes</p>
                </div>

                <div className="flex bg-slate-800/50 p-1 rounded-xl border border-white/10 overflow-x-auto max-w-full">
                    <button
                        onClick={() => setActiveTab('scan')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'scan'
                            ? 'bg-orange-500/20 text-orange-400 shadow-lg shadow-orange-500/10'
                            : 'text-gray-400 hover:text-white'
                            }`}
                    >
                        <span className="flex items-center gap-2">
                            <QrCode size={16} />
                            Scanner
                        </span>
                    </button>
                    <button
                        onClick={() => setActiveTab('manage-menu')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'manage-menu'
                            ? 'bg-orange-500/20 text-orange-400 shadow-lg shadow-orange-500/10'
                            : 'text-gray-400 hover:text-white'
                            }`}
                    >
                        <span className="flex items-center gap-2">
                            <Utensils size={16} />
                            Weekly Planner
                        </span>
                    </button>
                    <button
                        onClick={() => setActiveTab('breakdown')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'breakdown'
                            ? 'bg-orange-500/20 text-orange-400 shadow-lg shadow-orange-500/10'
                            : 'text-gray-400 hover:text-white'
                            }`}
                    >
                        <span className="flex items-center gap-2">
                            <ListOrdered size={16} />
                            Daily Breakdown
                        </span>
                    </button>
                    <button
                        onClick={() => setActiveTab('costs')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'costs'
                            ? 'bg-orange-500/20 text-orange-400 shadow-lg shadow-orange-500/10'
                            : 'text-gray-400 hover:text-white'
                            }`}
                    >
                        <span className="flex items-center gap-2">
                            <DollarSign size={16} />
                            Daily Costs
                        </span>
                    </button>
                    <button
                        onClick={() => setActiveTab('billing')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${activeTab === 'billing'
                            ? 'bg-orange-500/20 text-orange-400 shadow-lg shadow-orange-500/10'
                            : 'text-gray-400 hover:text-white'
                            }`}
                    >
                        <span className="flex items-center gap-2">
                            <CreditCard size={16} />
                            Billing
                        </span>
                    </button>
                </div>
            </header>

            {/* Participation Stats Overview */}
            <AdminParticipationStats />

            <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
            >
                {activeTab === 'scan' && <MealAdminScanner />}

                {activeTab === 'manage-menu' && (
                    <MealScheduleManager />
                )}

                {activeTab === 'breakdown' && (
                    <DailyBreakdownManager />
                )}

                {activeTab === 'costs' && (
                    <DailyCostManager />
                )}

                {activeTab === 'billing' && (
                    <MonthlyBillingManager />
                )}
            </motion.div>
        </div>
    );
}

function AdminParticipationStats() {
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const { data: statsData, isLoading } = useQuery({
        queryKey: ['meal-participation-stats', selectedDate],
        queryFn: () => mealsAPI.getDailyParticipationStats({ date: selectedDate }),
    });

    const participation = statsData?.data?.data?.participation || {
        breakfast: { on: 0, off: 0 },
        lunch: { on: 0, off: 0 },
        dinner: { on: 0, off: 0 }
    };

    const mealTypes = [
        { id: 'breakfast', name: 'Breakfast', color: 'from-orange-400 to-orange-600' },
        { id: 'lunch', name: 'Lunch', color: 'from-emerald-400 to-emerald-600' },
        { id: 'dinner', name: 'Dinner', color: 'from-blue-400 to-blue-600' },
    ];

    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
            <div className="glass-card p-4 flex flex-col justify-center border-white/5 bg-slate-800/20">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Participation Date</p>
                <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500/50"
                />
            </div>

            {mealTypes.map(meal => (
                <div key={meal.id} className="glass-card p-4 relative overflow-hidden group">
                    <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${meal.color} opacity-5 blur-2xl rounded-full -mr-8 -mt-8`} />

                    <div className="flex justify-between items-start mb-3">
                        <h3 className="text-sm font-bold text-white">{meal.name}</h3>
                        {isLoading && <Loader2 className="w-3 h-3 animate-spin text-gray-500" />}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-tighter">MEALS ON</p>
                            <p className="text-2xl font-black text-white">{participation[meal.id].on}</p>
                        </div>
                        <div className="space-y-1">
                            <p className="text-[10px] font-bold text-rose-400 uppercase tracking-tighter">MEALS OFF</p>
                            <p className="text-2xl font-black text-white">{participation[meal.id].off}</p>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
