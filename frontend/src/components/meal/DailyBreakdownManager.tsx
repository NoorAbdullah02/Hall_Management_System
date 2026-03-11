import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { hallsAPI, mealsAPI } from '@/lib/api';
import {
    Calendar,
    Save,
    Loader2,
    Plus,
    Trash2,
    UtensilsCrossed,
    DollarSign,
    LayoutGrid,
    List
} from 'lucide-react';
import { formatLocalDate } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function DailyBreakdownManager() {
    const queryClient = useQueryClient();
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [hallId, setHallId] = useState<string>('');
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

    // State for both menu items and costs
    const [dailyData, setDailyData] = useState<Record<number, {
        breakfast: { items: string[], cost: number },
        lunch: { items: string[], cost: number },
        dinner: { items: string[], cost: number }
    }>>({});

    const months = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];

    // Fetch halls
    const { data: hallsData } = useQuery({
        queryKey: ['halls'],
        queryFn: hallsAPI.getAll,
    });
    const halls = hallsData?.data?.data?.halls || [];

    useEffect(() => {
        if (halls.length > 0 && !hallId) {
            setHallId(halls[0].id);
        }
    }, [halls, hallId]);

    const startDate = formatLocalDate(new Date(Date.UTC(selectedYear, selectedMonth, 1)));
    const endDate = formatLocalDate(new Date(Date.UTC(selectedYear, selectedMonth + 1, 0)));

    // Fetch schedules (items)
    const { data: schedulesData, isLoading: isLoadingSchedules } = useQuery({
        queryKey: ['meal-schedules-month-breakdown', hallId, selectedMonth, selectedYear],
        queryFn: () => mealsAPI.getSchedules({ hallId, startDate, endDate }),
        enabled: !!hallId,
    });

    // Fetch daily costs (prices)
    const { data: costsData, isLoading: isLoadingCosts } = useQuery({
        queryKey: ['daily-costs-month-breakdown', hallId, selectedMonth, selectedYear],
        queryFn: () => mealsAPI.getDailyMealCosts(hallId, { startDate, endDate }),
        enabled: !!hallId,
    });

    useEffect(() => {
        // Only run hydration when both queries have responded
        if (isLoadingSchedules || isLoadingCosts || !schedulesData || !costsData) return;

        const schedules = schedulesData?.data?.data?.schedules || [];
        const costs = costsData?.data?.data?.costs || [];
        const newDailyData: typeof dailyData = {};

        // Pre-fill days using UTC
        const daysInMonth = new Date(Date.UTC(selectedYear, selectedMonth + 1, 0)).getUTCDate();
        for (let i = 1; i <= daysInMonth; i++) {
            newDailyData[i] = {
                breakfast: { items: [''], cost: 0 },
                lunch: { items: [''], cost: 0 },
                dinner: { items: [''], cost: 0 }
            };
        }

        // Fill with schedules
        schedules.forEach((s: any) => {
            const day = new Date(s.date).getUTCDate();
            if (newDailyData[day] && (s.mealType === 'breakfast' || s.mealType === 'lunch' || s.mealType === 'dinner')) {
                newDailyData[day][s.mealType as 'breakfast' | 'lunch' | 'dinner'].items = s.menuItems && s.menuItems.length > 0 ? s.menuItems : [''];
                // Only override cost if it exists in schedule
                if (s.mealCost !== undefined && s.mealCost > 0) {
                    newDailyData[day][s.mealType as 'breakfast' | 'lunch' | 'dinner'].cost = s.mealCost;
                }
            }
        });

        // Fill with costs (overrides schedule costs if present)
        costs.forEach((c: any) => {
            const day = new Date(c.date).getUTCDate();
            if (newDailyData[day]) {
                newDailyData[day].breakfast.cost = c.breakfastCost;
                newDailyData[day].lunch.cost = c.lunchCost;
                newDailyData[day].dinner.cost = c.dinnerCost;
            }
        });

        setDailyData(newDailyData);
    }, [schedulesData, costsData, selectedMonth, selectedYear, isLoadingSchedules, isLoadingCosts]);

    const bulkUpdateSchedulesMutation = useMutation({
        mutationFn: (data: { hallId: string; schedules: any[] }) => mealsAPI.bulkUpdateSchedules(data),
    });

    const bulkUpdateCostsMutation = useMutation({
        mutationFn: (data: { hallId: string; costs: any[] }) => mealsAPI.bulkUpdateDailyMealCosts(hallId, data),
    });

    const handleSaveAll = async () => {
        if (!hallId) return;

        const schedulePayload: any[] = [];
        const costPayload: any[] = [];

        Object.entries(dailyData).forEach(([day, meals]) => {
            // Create date using UTC to avoid local timezone issues
            const date = new Date(Date.UTC(selectedYear, selectedMonth, parseInt(day)));
            const dateStr = formatLocalDate(date);

            // Prepare costs
            costPayload.push({
                date: dateStr,
                breakfastCost: meals.breakfast.cost,
                lunchCost: meals.lunch.cost,
                dinnerCost: meals.dinner.cost
            });

            // Prepare schedules
            (['breakfast', 'lunch', 'dinner'] as const).forEach(type => {
                const filteredItems = meals[type].items.filter(i => i.trim() !== '');
                if (filteredItems.length > 0) {
                    schedulePayload.push({
                        date: dateStr,
                        mealType: type,
                        menuItems: filteredItems,
                        mealCost: meals[type].cost // Sync cost to schedule too
                    });
                }
            });
        });

        try {
            await Promise.all([
                bulkUpdateSchedulesMutation.mutateAsync({ hallId, schedules: schedulePayload }),
                bulkUpdateCostsMutation.mutateAsync({ hallId, costs: costPayload })
            ]);

            queryClient.invalidateQueries({ queryKey: ['meal-schedules-month-breakdown'] });
            queryClient.invalidateQueries({ queryKey: ['daily-costs-month-breakdown'] });
            toast.success('Breakdown updated successfully');
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Failed to save changes');
        }
    };

    const handleItemChange = (day: number, mealType: 'breakfast' | 'lunch' | 'dinner', idx: number, value: string) => {
        setDailyData(prev => {
            const dayData = { ...prev[day] };
            const mealData = { ...dayData[mealType] };
            const newItems = [...mealData.items];
            newItems[idx] = value;
            mealData.items = newItems;
            dayData[mealType] = mealData;
            return { ...prev, [day]: dayData };
        });
    };

    const handleCostChange = (day: number, mealType: 'breakfast' | 'lunch' | 'dinner', value: number) => {
        setDailyData(prev => {
            const dayData = { ...prev[day] };
            const mealData = { ...dayData[mealType] };
            mealData.cost = value;
            dayData[mealType] = mealData;
            return { ...prev, [day]: dayData };
        });
    };

    const addItem = (day: number, mealType: 'breakfast' | 'lunch' | 'dinner') => {
        setDailyData(prev => {
            const dayData = { ...prev[day] };
            const mealData = { ...dayData[mealType] };
            mealData.items = [...mealData.items, ''];
            dayData[mealType] = mealData;
            return { ...prev, [day]: dayData };
        });
    };

    const removeItem = (day: number, mealType: 'breakfast' | 'lunch' | 'dinner', idx: number) => {
        setDailyData(prev => {
            const dayData = { ...prev[day] };
            const mealData = { ...dayData[mealType] };
            if (mealData.items.length > 1) {
                mealData.items = mealData.items.filter((_, i) => i !== idx);
            } else {
                mealData.items = [''];
            }
            dayData[mealType] = mealData;
            return { ...prev, [day]: dayData };
        });
    };

    const isPending = bulkUpdateSchedulesMutation.isPending || bulkUpdateCostsMutation.isPending;
    const isLoading = isLoadingSchedules || isLoadingCosts;

    return (
        <div className="space-y-6">
            {/* Header / Controls */}
            <div className="glass-card p-6 flex flex-col md:flex-row gap-6 items-end justify-between">
                <div className="flex flex-wrap gap-4 flex-1">
                    <div className="min-w-[200px] flex-1">
                        <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-widest text-[10px]">Select Hall</label>
                        <select
                            value={hallId}
                            onChange={(e) => setHallId(e.target.value)}
                            className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:border-orange-500/50 outline-none"
                        >
                            {halls.map((h: any) => (
                                <option key={h.id} value={h.id}>{h.name}</option>
                            ))}
                        </select>
                    </div>
                    <div className="w-36">
                        <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-widest text-[10px]">Month</label>
                        <select
                            value={selectedMonth}
                            onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                            className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:border-orange-500/50 outline-none"
                        >
                            {months.map((m, i) => (
                                <option key={m} value={i}>{m}</option>
                            ))}
                        </select>
                    </div>
                    <div className="w-28">
                        <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-widest text-[10px]">Year</label>
                        <input
                            type="number"
                            value={selectedYear}
                            onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                            className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:border-orange-500/50 outline-none"
                        />
                    </div>
                </div>

                <div className="flex gap-2">
                    <div className="bg-slate-800/50 p-1 rounded-lg border border-white/5 flex">
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`p-2 rounded-md transition-all ${viewMode === 'grid' ? 'bg-orange-500/20 text-orange-400' : 'text-gray-500 hover:text-white'}`}
                        >
                            <LayoutGrid size={18} />
                        </button>
                        <button
                            onClick={() => setViewMode('table')}
                            className={`p-2 rounded-md transition-all ${viewMode === 'table' ? 'bg-orange-500/20 text-orange-400' : 'text-gray-500 hover:text-white'}`}
                        >
                            <List size={18} />
                        </button>
                    </div>
                    <button
                        onClick={handleSaveAll}
                        disabled={isPending || !hallId}
                        className="btn-primary py-2 px-6 flex items-center gap-2"
                    >
                        {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save size={18} />}
                        Save Breakdown
                    </button>
                </div>
            </div>

            {/* Content Area */}
            <div className="relative min-h-[400px]">
                {isLoading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm z-20 rounded-2xl">
                        <Loader2 className="w-12 h-12 text-orange-500 animate-spin" />
                    </div>
                )}

                {viewMode === 'grid' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
                        {Object.entries(dailyData).sort(([a], [b]) => parseInt(a) - parseInt(b)).map(([day, meals]) => (
                            <div key={day} className="glass-card overflow-hidden flex flex-col group border-white/5 hover:border-orange-500/20 transition-all">
                                <div className="bg-white/5 px-4 py-3 border-b border-white/10 flex justify-between items-center group-hover:bg-orange-500/5 transition-all">
                                    <div className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-orange-500" />
                                        <span className="text-white font-bold">Day {day}</span>
                                    </div>
                                    <span className="text-[10px] text-gray-500 font-medium">{months[selectedMonth].substring(0, 3)} {day}</span>
                                </div>

                                <div className="p-4 space-y-5">
                                    {(['breakfast', 'lunch', 'dinner'] as const).map(type => (
                                        <div key={type} className="space-y-2">
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center gap-2">
                                                    <UtensilsCrossed className="w-3 h-3 text-gray-500" />
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">{type}</span>
                                                </div>
                                                <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded px-1.5 py-0.5">
                                                    <span className="text-[10px] text-gray-500 font-bold">৳</span>
                                                    <input
                                                        type="number"
                                                        value={meals[type].cost}
                                                        onChange={(e) => handleCostChange(parseInt(day), type, parseInt(e.target.value) || 0)}
                                                        className="w-10 bg-transparent text-[11px] text-orange-400 font-bold focus:outline-none"
                                                    />
                                                </div>
                                            </div>

                                            <div className="space-y-1.5 pl-5 border-l border-white/5">
                                                {meals[type].items.map((item, idx) => (
                                                    <div key={idx} className="group/item flex gap-1 relative">
                                                        <input
                                                            value={item}
                                                            onChange={(e) => handleItemChange(parseInt(day), type, idx, e.target.value)}
                                                            className="flex-1 bg-transparent border-b border-white/10 text-[11px] text-gray-300 py-0.5 focus:border-orange-500/50 outline-none transition-all"
                                                            placeholder="Add item..."
                                                        />
                                                        {meals[type].items.length > 1 && (
                                                            <button
                                                                onClick={() => removeItem(parseInt(day), type, idx)}
                                                                className="opacity-0 group-hover/item:opacity-100 text-red-500/50 hover:text-red-500 p-0.5"
                                                            >
                                                                <Trash2 size={10} />
                                                            </button>
                                                        )}
                                                    </div>
                                                ))}
                                                <button
                                                    onClick={() => addItem(parseInt(day), type)}
                                                    className="flex items-center gap-1 text-[9px] text-cyan-500/70 hover:text-cyan-400 font-bold uppercase tracking-tighter"
                                                >
                                                    <Plus size={10} /> Add Item
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="glass-card overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-white/5 border-b border-white/10">
                                        <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Date</th>
                                        <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-widest text-center">Meal Type</th>
                                        <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Menu Items</th>
                                        <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-widest w-32">Price (৳)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {Object.entries(dailyData).sort(([a], [b]) => parseInt(a) - parseInt(b)).map(([day, meals]) => (
                                        <React.Fragment key={day}>
                                            {(['breakfast', 'lunch', 'dinner'] as const).map((type, tIdx) => (
                                                <tr key={type} className={`border-b border-white/5 hover:bg-white/5 transition-all ${type === 'dinner' ? 'border-b-2 border-white/10' : ''}`}>
                                                    {tIdx === 0 && (
                                                        <td rowSpan={3} className="px-6 py-4 border-r border-white/5 align-top">
                                                            <div className="font-bold text-white">Day {day}</div>
                                                            <div className="text-[10px] text-gray-500">{months[selectedMonth]} {day}</div>
                                                        </td>
                                                    )}
                                                    <td className="px-6 py-4 text-center">
                                                        <span className="text-[10px] font-black uppercase text-gray-500 tracking-widest">{type}</span>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex flex-wrap gap-2">
                                                            {meals[type].items.map((item, idx) => (
                                                                <div key={idx} className="flex items-center gap-1 bg-slate-900/50 border border-white/5 rounded-md px-2 py-1">
                                                                    <input
                                                                        value={item}
                                                                        onChange={(e) => handleItemChange(parseInt(day), type, idx, e.target.value)}
                                                                        className="bg-transparent text-[11px] text-gray-300 outline-none w-24"
                                                                        placeholder="Item..."
                                                                    />
                                                                    <button
                                                                        onClick={() => removeItem(parseInt(day), type, idx)}
                                                                        className="text-red-500/50 hover:text-red-500"
                                                                    >
                                                                        <Trash2 size={10} />
                                                                    </button>
                                                                </div>
                                                            ))}
                                                            <button
                                                                onClick={() => addItem(parseInt(day), type)}
                                                                className="w-6 h-6 rounded-md bg-cyan-500/10 text-cyan-500 flex items-center justify-center hover:bg-cyan-500/20"
                                                            >
                                                                <Plus size={14} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-2 group">
                                                            <DollarSign className="w-4 h-4 text-orange-500/50 group-focus-within:text-orange-500 transition-all" />
                                                            <input
                                                                type="number"
                                                                value={meals[type].cost}
                                                                onChange={(e) => handleCostChange(parseInt(day), type, parseInt(e.target.value) || 0)}
                                                                className="w-full bg-slate-900/50 border border-white/10 rounded px-2 py-1.5 text-sm text-orange-400 font-bold focus:border-orange-500 outline-none"
                                                            />
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </React.Fragment>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

import React from 'react'; // For React.Fragment
