import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { hallsAPI, mealsAPI } from '@/lib/api';
import {
    Calendar,
    Save,
    Copy,
    Loader2,
    Plus,
    Trash2,
    UtensilsCrossed
} from 'lucide-react';
import { formatLocalDate } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function DailyMenuManager() {
    const queryClient = useQueryClient();
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [hallId, setHallId] = useState<string>('');
    const [dailyMenus, setDailyMenus] = useState<Record<number, Record<string, string[]>>>({});
    const [defaultMenus, setDefaultMenus] = useState<Record<string, string[]>>({
        breakfast: [''],
        lunch: [''],
        dinner: ['']
    });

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

    // Fetch existing schedules for the month
    const startDate = formatLocalDate(new Date(selectedYear, selectedMonth, 1));
    const endDate = formatLocalDate(new Date(selectedYear, selectedMonth + 1, 0));

    const { data: existingSchedulesData, isLoading: isLoadingSchedules } = useQuery({
        queryKey: ['meal-schedules-month', hallId, selectedMonth, selectedYear],
        queryFn: () => mealsAPI.getSchedules({
            hallId,
            startDate,
            endDate
        }),
        enabled: !!hallId,
    });

    useEffect(() => {
        if (existingSchedulesData?.data?.data?.schedules) {
            const schedules = existingSchedulesData.data.data.schedules;
            const menuMap: Record<number, Record<string, string[]>> = {};

            schedules.forEach((s: any) => {
                const day = new Date(s.date).getDate();
                if (!menuMap[day]) menuMap[day] = {};
                menuMap[day][s.mealType] = s.menuItems || [];
            });

            setDailyMenus(menuMap);
        } else {
            setDailyMenus({});
        }
    }, [existingSchedulesData]);

    const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const updateMutation = useMutation({
        mutationFn: (data: { hallId: string; schedules: any[] }) => mealsAPI.bulkUpdateSchedules(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['meal-schedules-month'] });
            toast.success('Monthly menus updated successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to update menus');
        }
    });

    const handleMenuChange = (day: number, mealType: string, itemIndex: number, value: string) => {
        setDailyMenus(prev => {
            const dayMenu = prev[day] || {};
            const mealItems = dayMenu[mealType] ? [...dayMenu[mealType]] : [''];
            mealItems[itemIndex] = value;
            return {
                ...prev,
                [day]: {
                    ...dayMenu,
                    [mealType]: mealItems
                }
            };
        });
    };

    const addMenuItem = (day: number, mealType: string) => {
        setDailyMenus(prev => {
            const dayMenu = prev[day] || {};
            const mealItems = dayMenu[mealType] ? [...dayMenu[mealType]] : [''];
            return {
                ...prev,
                [day]: {
                    ...dayMenu,
                    [mealType]: [...mealItems, '']
                }
            };
        });
    };

    const removeMenuItem = (day: number, mealType: string, itemIndex: number) => {
        setDailyMenus(prev => {
            const dayMenu = prev[day] || {};
            const mealItems = dayMenu[mealType] ? [...dayMenu[mealType]] : [''];
            if (mealItems.length <= 1) {
                mealItems[0] = '';
            } else {
                mealItems.splice(itemIndex, 1);
            }
            return {
                ...prev,
                [day]: {
                    ...dayMenu,
                    [mealType]: mealItems
                }
            };
        });
    };

    const handleApplyDefault = () => {
        const newMenus: Record<number, Record<string, string[]>> = {};
        days.forEach(day => {
            newMenus[day] = {
                breakfast: [...defaultMenus.breakfast],
                lunch: [...defaultMenus.lunch],
                dinner: [...defaultMenus.dinner]
            };
        });
        setDailyMenus(newMenus);
        toast.success('Default menu applied to all days');
    };

    const handleSave = () => {
        if (!hallId) return toast.error('Please select a hall');

        const schedules: any[] = [];
        Object.entries(dailyMenus).forEach(([day, meals]) => {
            Object.entries(meals).forEach(([mealType, items]) => {
                const filteredItems = items.filter(i => i.trim() !== '');
                if (filteredItems.length > 0) {
                    schedules.push({
                        date: formatLocalDate(new Date(selectedYear, selectedMonth, parseInt(day))),
                        mealType,
                        menuItems: filteredItems
                    });
                }
            });
        });

        if (schedules.length === 0) {
            return toast.error('No menu items to save');
        }

        updateMutation.mutate({
            hallId,
            schedules
        });
    };

    const handleDefaultChange = (mealType: string, index: number, value: string) => {
        setDefaultMenus(prev => {
            const items = [...prev[mealType]];
            items[index] = value;
            return { ...prev, [mealType]: items };
        });
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 glass-card p-6">
                    <div className="flex flex-wrap gap-4 items-center">
                        <div className="flex-1 min-w-[200px]">
                            <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-widest">Select Hall</label>
                            <select
                                value={hallId}
                                onChange={(e) => setHallId(e.target.value)}
                                className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-orange-500/50"
                            >
                                {halls.map((h: any) => (
                                    <option key={h.id} value={h.id}>{h.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="w-40">
                            <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-widest">Month</label>
                            <select
                                value={selectedMonth}
                                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                                className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-orange-500/50"
                            >
                                {months.map((m, i) => (
                                    <option key={m} value={i}>{m}</option>
                                ))}
                            </select>
                        </div>
                        <div className="w-28">
                            <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-widest">Year</label>
                            <input
                                type="number"
                                value={selectedYear}
                                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                                className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-orange-500/50"
                            />
                        </div>
                    </div>
                </div>

                <div className="glass-card p-6 border-cyan-500/20 bg-cyan-500/5">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                            <UtensilsCrossed className="w-4 h-4 text-cyan-400" />
                            Default Monthly Menu
                        </h3>
                        <button
                            onClick={handleApplyDefault}
                            className="p-2 rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 transition-all"
                            title="Apply to all days"
                        >
                            <Copy className="w-4 h-4" />
                        </button>
                    </div>
                    <div className="space-y-3">
                        {['breakfast', 'lunch', 'dinner'].map(type => (
                            <div key={type}>
                                <div className="flex justify-between items-center mb-1">
                                    <span className="text-[10px] uppercase font-bold text-gray-400 tracking-tighter">{type}</span>
                                    <button
                                        onClick={() => setDefaultMenus(prev => ({ ...prev, [type]: [...prev[type], ''] }))}
                                        className="text-[10px] text-cyan-400 hover:underline"
                                    >
                                        + Add
                                    </button>
                                </div>
                                <div className="space-y-1">
                                    {defaultMenus[type].map((item, idx) => (
                                        <div key={idx} className="flex gap-1">
                                            <input
                                                value={item}
                                                onChange={(e) => handleDefaultChange(type, idx, e.target.value)}
                                                className="flex-1 bg-slate-900/50 border border-white/10 rounded px-2 py-1 text-xs text-white outline-none focus:border-cyan-500/50"
                                                placeholder="Item..."
                                            />
                                            {defaultMenus[type].length > 1 && (
                                                <button
                                                    onClick={() => setDefaultMenus(prev => {
                                                        const items = [...prev[type]];
                                                        items.splice(idx, 1);
                                                        return { ...prev, [type]: items };
                                                    })}
                                                    className="text-red-400 hover:text-red-300"
                                                >
                                                    <Trash2 size={12} />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="glass-card p-6 relative min-h-[400px]">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6">
                    <h2 className="text-xl font-bold text-white flex items-center gap-3">
                        <Calendar className="w-6 h-6 text-purple-400" />
                        Daily Menu Breakdown
                    </h2>
                    <button
                        onClick={handleSave}
                        disabled={updateMutation.isPending}
                        className="w-full sm:w-auto bg-gradient-to-r from-orange-500 to-red-600 text-white font-bold py-2 px-8 rounded-xl shadow-lg shadow-orange-500/20 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {updateMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                        Save All Changes
                    </button>
                </div>

                {isLoadingSchedules ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-900/20 backdrop-blur-sm z-10">
                        <Loader2 className="w-12 h-12 text-cyan-400 animate-spin" />
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
                        {days.map(day => (
                            <div key={day} className="bg-white/5 rounded-xl border border-white/10 overflow-hidden flex flex-col">
                                <div className="bg-white/5 px-4 py-2 border-b border-white/10 flex justify-between items-center">
                                    <span className="text-white font-bold">Day {day}</span>
                                    <span className="text-[10px] text-gray-500">{months[selectedMonth]} {day}, {selectedYear}</span>
                                </div>
                                <div className="p-3 space-y-4 flex-1">
                                    {['breakfast', 'lunch', 'dinner'].map(type => (
                                        <div key={type} className="space-y-1.5">
                                            <div className="flex justify-between items-center">
                                                <label className="text-[10px] font-black uppercase text-gray-500 tracking-widest">
                                                    {type}
                                                </label>
                                                <button
                                                    onClick={() => addMenuItem(day, type)}
                                                    className="w-5 h-5 rounded-full bg-white/5 flex items-center justify-center text-cyan-400 hover:bg-cyan-500/20 transition-all"
                                                >
                                                    <Plus size={10} />
                                                </button>
                                            </div>
                                            <div className="space-y-1">
                                                {(dailyMenus[day]?.[type] || ['']).map((item, idx) => (
                                                    <div key={idx} className="group flex gap-1">
                                                        <input
                                                            value={item}
                                                            onChange={(e) => handleMenuChange(day, type, idx, e.target.value)}
                                                            className="flex-1 bg-slate-900/30 border border-white/5 rounded px-2 py-1 text-[11px] text-white focus:border-cyan-500/50 outline-none transition-all"
                                                            placeholder="Enter dish..."
                                                        />
                                                        <button
                                                            onClick={() => removeMenuItem(day, type, idx)}
                                                            className="opacity-0 group-hover:opacity-100 p-1 text-red-500/50 hover:text-red-500 transition-all"
                                                        >
                                                            <Trash2 size={12} />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
