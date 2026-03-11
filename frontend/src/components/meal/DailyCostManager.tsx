import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { hallsAPI, mealsAPI } from '@/lib/api';
import { Calendar, Save, Copy, Check, AlertCircle, Loader2 } from 'lucide-react';
import { formatLocalDate } from '@/lib/utils';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';

export default function DailyCostManager() {
    const queryClient = useQueryClient();
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [hallId, setHallId] = useState('');

    // Default costs to apply to all
    const [defaultCosts, setDefaultCosts] = useState({
        breakfast: 40,
        lunch: 60,
        dinner: 60
    });

    const { data: hallsData } = useQuery({
        queryKey: ['halls'],
        queryFn: () => hallsAPI.getAll(),
    });

    const halls = hallsData?.data?.data?.halls || [];

    // Fetch existing costs for the month
    const startDate = formatLocalDate(new Date(Date.UTC(selectedYear, selectedMonth, 1)));
    const endDate = formatLocalDate(new Date(Date.UTC(selectedYear, selectedMonth + 1, 0)));

    const { data: existingCostsData, isLoading: isLoadingCosts } = useQuery({
        queryKey: ['daily-costs', hallId, selectedMonth, selectedYear],
        queryFn: () => mealsAPI.getDailyMealCosts(hallId, { startDate, endDate }),
        enabled: !!hallId,
    });

    // Helper to get days in month
    const getDaysInMonth = (month: number, year: number) => {
        return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    };

    const daysCount = getDaysInMonth(selectedMonth, selectedYear);
    const [dailyCosts, setDailyCosts] = useState<Record<number, any>>({});

    // Populate dailyCosts when data is fetched
    useEffect(() => {
        if (existingCostsData?.data?.data?.costs) {
            const costsMap: Record<number, any> = {};
            existingCostsData.data.data.costs.forEach((c: any) => {
                const day = new Date(c.date).getUTCDate();
                costsMap[day] = {
                    breakfastCost: c.breakfastCost,
                    lunchCost: c.lunchCost,
                    dinnerCost: c.dinnerCost
                };
            });
            setDailyCosts(costsMap);
        } else {
            setDailyCosts({});
        }
    }, [existingCostsData]);

    const handleApplyToAll = () => {
        const newCosts: Record<number, any> = {};
        for (let i = 1; i <= daysCount; i++) {
            newCosts[i] = {
                breakfastCost: defaultCosts.breakfast,
                lunchCost: defaultCosts.lunch,
                dinnerCost: defaultCosts.dinner
            };
        }
        setDailyCosts(newCosts);
        toast.success(`Applied default costs to all ${daysCount} days`);
    };

    const handleSingleCostChange = (day: number, type: 'breakfastCost' | 'lunchCost' | 'dinnerCost', value: string) => {
        const numValue = parseInt(value) || 0;
        setDailyCosts((prev: any) => ({
            ...prev,
            [day]: {
                ...(prev[day] || { breakfastCost: 40, lunchCost: 60, dinnerCost: 60 }),
                [type]: numValue
            }
        }));
    };

    const bulkUpdateMutation = useMutation({
        mutationFn: (data: { costs: any[] }) => mealsAPI.bulkUpdateDailyMealCosts(hallId, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['daily-costs'] });
            toast.success('All meal costs updated successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to update costs');
        }
    });

    const handleSave = () => {
        if (!hallId) {
            toast.error('Please select a hall first');
            return;
        }

        const costsArray = Object.entries(dailyCosts).map(([day, costs]: [string, any]) => ({
            date: formatLocalDate(new Date(Date.UTC(selectedYear, selectedMonth, parseInt(day)))),
            ...costs
        }));

        if (costsArray.length === 0) {
            toast.error('No changes to save');
            return;
        }

        bulkUpdateMutation.mutate({ costs: costsArray });
    };

    if (isLoadingCosts && !Object.keys(dailyCosts).length) {
        return (
            <div className="flex flex-col items-center justify-center p-20 gap-4">
                <Loader2 className="w-10 h-10 text-cyan-500 animate-spin" />
                <p className="text-gray-400 animate-pulse font-medium">Synchronizing daily costs...</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="grid lg:grid-cols-3 gap-6">
                {/* Configuration Sidebar */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="glass-card p-6 border-l-4 border-cyan-500">
                        <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                            <Calendar className="text-cyan-400" />
                            Reporting Period
                        </h3>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Target Hall</label>
                                <select
                                    value={hallId}
                                    onChange={(e) => setHallId(e.target.value)}
                                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                                >
                                    <option value="" className="bg-slate-900">Select Hall</option>
                                    {halls.map((h: any) => (
                                        <option key={h.id} value={h.id} className="bg-slate-900">{h.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Month</label>
                                    <select
                                        value={selectedMonth}
                                        onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                                    >
                                        {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) => (
                                            <option key={i} value={i} className="bg-slate-900">{m}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Year</label>
                                    <select
                                        value={selectedYear}
                                        onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                                    >
                                        {[2025, 2026, 2027].map(y => (
                                            <option key={y} value={y} className="bg-slate-900">{y}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="glass-card p-6 border-l-4 border-purple-500">
                        <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                            <Copy className="text-purple-400" />
                            Bulk Apply
                        </h3>
                        <p className="text-sm text-gray-400 mb-6">Quickly set the same meal costs for every day in the selected month.</p>

                        <div className="space-y-4 mb-6">
                            <div className="grid grid-cols-3 gap-2">
                                <div>
                                    <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Breakfast</label>
                                    <input
                                        type="number"
                                        value={defaultCosts.breakfast}
                                        onChange={(e) => setDefaultCosts((prev: any) => ({ ...prev, breakfast: parseInt(e.target.value) || 0 }))}
                                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-center"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Lunch</label>
                                    <input
                                        type="number"
                                        value={defaultCosts.lunch}
                                        onChange={(e) => setDefaultCosts((prev: any) => ({ ...prev, lunch: parseInt(e.target.value) || 0 }))}
                                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-center"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Dinner</label>
                                    <input
                                        type="number"
                                        value={defaultCosts.dinner}
                                        onChange={(e) => setDefaultCosts((prev: any) => ({ ...prev, dinner: parseInt(e.target.value) || 0 }))}
                                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-center"
                                    />
                                </div>
                            </div>

                            <button
                                onClick={handleApplyToAll}
                                disabled={isLoadingCosts}
                                className="w-full py-3 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border border-purple-500/30 rounded-xl font-bold transition-all flex items-center justify-center gap-2"
                            >
                                {isLoadingCosts ? <Loader2 className="w-4 h-4 animate-spin" /> : <Copy size={18} />}
                                Apply to All Days
                            </button>
                        </div>

                        <button
                            onClick={handleSave}
                            disabled={bulkUpdateMutation.isPending}
                            className="w-full py-4 bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-600 hover:to-purple-600 text-white rounded-xl font-bold shadow-lg shadow-cyan-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            {bulkUpdateMutation.isPending ? (
                                <Save className="animate-pulse" />
                            ) : (
                                <Save size={20} />
                            )}
                            Save All Changes
                        </button>
                    </div>
                </div>

                {/* Days Grid */}
                <div className="lg:col-span-2">
                    <div className="glass-card p-6 h-full overflow-hidden flex flex-col">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-xl font-bold text-white">Daily Breakdown</h3>
                            <div className="flex items-center gap-4 text-xs">
                                <span className="flex items-center gap-1 text-gray-400">
                                    <div className="w-2 h-2 rounded-full bg-orange-400" /> Breakfast
                                </span>
                                <span className="flex items-center gap-1 text-gray-400">
                                    <div className="w-2 h-2 rounded-full bg-green-400" /> Lunch
                                </span>
                                <span className="flex items-center gap-1 text-gray-400">
                                    <div className="w-2 h-2 rounded-full bg-cyan-400" /> Dinner
                                </span>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar grid grid-cols-1 md:grid-cols-2 gap-4 pb-4">
                            {Array.from({ length: daysCount }).map((_, i) => {
                                const day = i + 1;
                                const costs = dailyCosts[day] || { breakfastCost: 0, lunchCost: 0, dinnerCost: 0 };
                                const isModified = dailyCosts[day] !== undefined;

                                return (
                                    <motion.div
                                        key={day}
                                        initial={{ opacity: 0, scale: 0.95 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        transition={{ delay: i * 0.01 }}
                                        className={`p-4 rounded-xl border transition-all ${isModified
                                            ? 'bg-cyan-500/5 border-cyan-500/30'
                                            : 'bg-white/5 border-white/10'
                                            }`}
                                    >
                                        <div className="flex items-center justify-between mb-3">
                                            <span className="text-lg font-black text-white/50">Day {day.toString().padStart(2, '0')}</span>
                                            {isModified && <Check className="text-cyan-400 w-4 h-4" />}
                                        </div>

                                        <div className="grid grid-cols-3 gap-2">
                                            <div className="space-y-1">
                                                <input
                                                    type="number"
                                                    placeholder="B"
                                                    value={costs.breakfastCost}
                                                    onChange={(e) => handleSingleCostChange(day, 'breakfastCost', e.target.value)}
                                                    className="w-full bg-orange-500/10 border border-orange-500/20 rounded-lg px-2 py-1.5 text-white text-center text-sm focus:border-orange-500 focus:outline-none"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <input
                                                    type="number"
                                                    placeholder="L"
                                                    value={costs.lunchCost}
                                                    onChange={(e) => handleSingleCostChange(day, 'lunchCost', e.target.value)}
                                                    className="w-full bg-green-500/10 border border-green-500/20 rounded-lg px-2 py-1.5 text-white text-center text-sm focus:border-green-500 focus:outline-none"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <input
                                                    type="number"
                                                    placeholder="D"
                                                    value={costs.dinnerCost}
                                                    onChange={(e) => handleSingleCostChange(day, 'dinnerCost', e.target.value)}
                                                    className="w-full bg-cyan-500/10 border border-cyan-500/20 rounded-lg px-2 py-1.5 text-white text-center text-sm focus:border-cyan-500 focus:outline-none"
                                                />
                                            </div>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/10 flex items-start gap-3 text-amber-200/70 text-sm">
                <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                <p>
                    <strong>Note:</strong> Applying daily costs will override the default meal prices for the selected hall during the billing period.
                    Changes will be reflected on students' bills and in the meal schedule view immediately after saving.
                </p>
            </div>
        </div>
    );
}
