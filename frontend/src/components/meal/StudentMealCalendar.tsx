import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    ChevronLeft,
    ChevronRight,
    Check,
    Loader2,
    Zap,
    ToggleRight,
    ToggleLeft,
    Moon,
    Sun,
    Coffee,
    Clock,
    ShieldCheck,
    ListChecks,
    CalendarDays,
    CircleSlash
} from 'lucide-react';
import { motion, AnimatePresence, useMotionValue, useMotionTemplate } from 'framer-motion';
import { mealsAPI } from '@/lib/api';
import { formatLocalDate } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function StudentMealCalendar() {
    const queryClient = useQueryClient();
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [bulkMode, setBulkMode] = useState(false);
    const [selectedDates, setSelectedDates] = useState<string[]>([]);

    // View Persistence
    const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
        if (typeof window !== 'undefined') {
            return (localStorage.getItem('mealViewPreference') as 'grid' | 'list') || 'grid';
        }
        return 'grid';
    });

    useEffect(() => {
        localStorage.setItem('mealViewPreference', viewMode);
    }, [viewMode]);

    // Mouse glow logic
    const mouseX = useMotionValue(0);
    const mouseY = useMotionValue(0);

    function handleMouseMove({ currentTarget, clientX, clientY }: React.MouseEvent) {
        const { left, top } = currentTarget.getBoundingClientRect();
        mouseX.set(clientX - left);
        mouseY.set(clientY - top);
    }

    const monthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const monthEnd = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);

    const { data: monthStatusData, isLoading } = useQuery({
        queryKey: ['student-meals-month', currentMonth.getMonth(), currentMonth.getFullYear()],
        queryFn: () => mealsAPI.getStudentMealStatus({
            startDate: formatLocalDate(monthStart),
            endDate: formatLocalDate(monthEnd)
        }),
    });

    const toggleMutation = useMutation({
        mutationFn: (data: { date: string; status: 'on' | 'off'; mealType?: string }) =>
            mealsAPI.toggleStudentMeal(data),
        onMutate: async (variables) => {
            const queryKey = ['student-meals-month', currentMonth.getMonth(), currentMonth.getFullYear()];
            await queryClient.cancelQueries({ queryKey });
            const previousValue = queryClient.getQueryData(queryKey);

            queryClient.setQueryData(queryKey, (old: any) => {
                if (!old?.data?.data?.mealStatus) return old;

                const newMealStatus = [...old.data.data.mealStatus];
                const mealTypes = variables.mealType ? [variables.mealType] : ['breakfast', 'lunch', 'dinner'];

                mealTypes.forEach(mType => {
                    const idx = newMealStatus.findIndex(m => m.date.startsWith(variables.date) && m.mealType === mType);
                    if (idx > -1) {
                        newMealStatus[idx] = { ...newMealStatus[idx], status: variables.status };
                    } else {
                        // If it doesn't exist in cache yet (mocked default), we should ideally find a way to add it or ignore
                        // Let's at least try to update if it exists
                    }
                });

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

            return { previousValue };
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ['student-meals-month'] });
            queryClient.invalidateQueries({ queryKey: ['student-meals'] });
        },
        onError: (error: any, _variables, context) => {
            const queryKey = ['student-meals-month', currentMonth.getMonth(), currentMonth.getFullYear()];
            if (context?.previousValue) {
                queryClient.setQueryData(queryKey, context.previousValue);
            }
            toast.error(error.response?.data?.error || 'Failed to update');
        }
    });

    const bulkMutation = useMutation({
        mutationFn: (data: { dates: string[]; status: 'on' | 'off' }) =>
            mealsAPI.bulkToggleMeals(data),
        onMutate: async (variables) => {
            const queryKey = ['student-meals-month', currentMonth.getMonth(), currentMonth.getFullYear()];
            await queryClient.cancelQueries({ queryKey });
            const previousValue = queryClient.getQueryData(queryKey);

            queryClient.setQueryData(queryKey, (old: any) => {
                if (!old?.data?.data?.mealStatus) return old;

                let newMealStatus = [...old.data.data.mealStatus];
                const mealTypes = ['breakfast', 'lunch', 'dinner'];

                variables.dates.forEach(dateStr => {
                    mealTypes.forEach(mType => {
                        const idx = newMealStatus.findIndex(m => m.date.startsWith(dateStr) && m.mealType === mType);
                        if (idx > -1) {
                            newMealStatus[idx] = { ...newMealStatus[idx], status: variables.status };
                        }
                    });
                });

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

            return { previousValue };
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ['student-meals-month'] });
            queryClient.invalidateQueries({ queryKey: ['student-meals'] });
            setBulkMode(false);
            setSelectedDates([]);
        },
        onSuccess: () => {
            toast.success('Bulk planning synchronized');
        },
        onError: (error: any, _variables, context) => {
            const queryKey = ['student-meals-month', currentMonth.getMonth(), currentMonth.getFullYear()];
            if (context?.previousValue) {
                queryClient.setQueryData(queryKey, context.previousValue);
            }
            toast.error(error.response?.data?.error || 'Bulk update failed');
        }
    });

    const mealStatuses = monthStatusData?.data?.data?.mealStatus || [];


    const getDayStatus = (date: Date) => {
        const dateStr = formatLocalDate(date);
        return mealStatuses.filter((s: any) => s.date.startsWith(dateStr));
    };

    const days = useMemo(() => {
        const result = [];
        // Use UTC values for deterministic day generation
        const firstDayOfWeek = new Date(Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth(), 1)).getUTCDay();
        const lastDayOfMonth = new Date(Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth() + 1, 0)).getUTCDate();

        for (let i = 0; i < firstDayOfWeek; i++) result.push(null);
        for (let i = 1; i <= lastDayOfMonth; i++) {
            result.push(new Date(Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth(), i)));
        }
        return result;
    }, [currentMonth]);

    const handlePrevMonth = () => {
        const d = new Date(Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth() - 1, 1));
        setCurrentMonth(d);
    };
    const handleNextMonth = () => {
        const d = new Date(Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth() + 1, 1));
        setCurrentMonth(d);
    };

    const isPast = (date: Date) => {
        const todayStr = formatLocalDate(new Date());
        const dateStr = formatLocalDate(date);
        return dateStr < todayStr;
    };

    const isToday = (date: Date) => formatLocalDate(date) === formatLocalDate(new Date());
    const isTomorrow = (date: Date) => {
        const tomorrow = new Date();
        tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
        return formatLocalDate(date) === formatLocalDate(tomorrow);
    };

    const isDeadlinePassed = () => {
        const now = new Date();
        const hour = now.getUTCHours();
        const minute = now.getUTCMinutes();
        // 8:30 PM UTC+6 is 14:30 UTC
        return hour > 14 || (hour === 14 && minute >= 30);
    };

    const toggleDateSelection = (dateStr: string) => {
        setSelectedDates(prev => prev.includes(dateStr) ? prev.filter(d => d !== dateStr) : [...prev, dateStr]);
    };

    const stats = useMemo(() => {
        const total = mealStatuses.length;
        const enabled = mealStatuses.filter((s: any) => s.status === 'on').length;
        const consumed = mealStatuses.filter((s: any) => s.isScanned).length;
        return { total, enabled, consumed };
    }, [mealStatuses]);

    // Grouping for Daily Breakdown
    const weeksGrouped = useMemo(() => {
        const groups: { [key: number]: Date[] } = {};
        days.forEach(date => {
            if (date) {
                const firstDay = new Date(Date.UTC(currentMonth.getUTCFullYear(), currentMonth.getUTCMonth(), 1)).getUTCDay();
                const adjustedDate = date.getUTCDate() + firstDay - 1;
                const weekNum = Math.floor(adjustedDate / 7) + 1;
                if (!groups[weekNum]) groups[weekNum] = [];
                groups[weekNum].push(date);
            }
        });
        return groups;
    }, [days, currentMonth]);

    const MealToggleButton = ({ type, isOn, isConsumed, canToggle, dateStr, bulkMode }: any) => {
        return (
            <motion.button
                whileHover={canToggle ? { scale: 1.02, y: -2, rotateX: 2, rotateY: 2 } : {}}
                whileTap={canToggle ? { scale: 0.98 } : {}}
                disabled={!canToggle || bulkMode}
                onClick={() => toggleMutation.mutate({ date: dateStr, status: isOn ? 'off' : 'on', mealType: type })}
                className={`relative w-full group/btn flex items-center justify-between px-3 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-500 border overflow-hidden ${isConsumed
                    ? 'bg-purple-500/10 text-purple-400 border-purple-500/20'
                    : isOn
                        ? 'bg-emerald-500/80 text-white border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.5)]'
                        : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                    } disabled:cursor-not-allowed flex items-center justify-center`}
            >
                {toggleMutation.isPending && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20 backdrop-blur-[1px] z-20">
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                    </div>
                )}
                {/* Background Glow for ON state */}
                {isOn && !isConsumed && (
                    <motion.div
                        layoutId={`glow-${dateStr}-${type}`}
                        className="absolute inset-0 bg-gradient-to-r from-emerald-500/5 via-emerald-500/10 to-transparent"
                        animate={{ x: ['100%', '-100%'] }}
                        transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
                    />
                )}

                <div className="flex items-center gap-2 relative z-10">
                    {isConsumed ? (
                        <ShieldCheck className="w-3.5 h-3.5" />
                    ) : isOn ? (
                        <div className="relative">
                            <div className="absolute inset-0 bg-white blur-sm rounded-full animate-pulse opacity-50" />
                            <div className="w-1.5 h-1.5 rounded-full bg-white relative" />
                        </div>
                    ) : (
                        <CircleSlash className="w-3.5 h-3.5" />
                    )}
                    <span>{type.slice(0, 3)}</span>
                    <span className="ml-auto text-[8px] opacity-70">
                        {isOn ? 'Active' : 'Off'}
                    </span>
                </div>

                <div className="relative z-10">
                    {isOn ? (
                        <motion.div initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} transition={{ type: 'spring', stiffness: 300 }}>
                            <ToggleRight className="w-4 h-4 text-white" />
                        </motion.div>
                    ) : (
                        <ToggleLeft className="w-4 h-4 text-rose-500" />
                    )}
                </div>

                {/* Lit / Dimmed Overlays */}
                {!isOn && !isConsumed && (
                    <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.2)_100%)] opacity-50" />
                )}

                {isOn && !isConsumed && (
                    <motion.div
                        initial={false}
                        animate={{ opacity: [0.3, 0.6, 0.3] }}
                        transition={{ duration: 2, repeat: Infinity }}
                        className="absolute inset-x-0 bottom-0 h-[1px] bg-emerald-400 shadow-[0_0_10px_#10b981]"
                    />
                )}
            </motion.button>
        );
    };

    return (
        <div className="space-y-8 relative">
            {/* Mesh Background Decoration */}
            <div className="absolute -top-24 -left-24 w-96 h-96 bg-cyan-500/10 blur-[120px] rounded-full -z-10" />
            <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-purple-500/10 blur-[120px] rounded-full -z-10" />

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 px-2">
                <div className="flex flex-col md:flex-row md:items-center gap-8">
                    <div className="flex items-center bg-slate-950/50 backdrop-blur-xl rounded-2xl border border-white/10 p-1.5 shadow-2xl">
                        <button onClick={handlePrevMonth} className="p-2.5 hover:bg-white/5 rounded-xl transition-all hover:scale-110 active:scale-90">
                            <ChevronLeft className="w-5 h-5 text-gray-400" />
                        </button>
                        <div className="px-6 min-w-[180px] text-center">
                            <h2 className="text-xl font-black text-white uppercase tracking-[0.15em]">
                                {currentMonth.toLocaleString('default', { month: 'long' })}
                            </h2>
                            <p className="text-[10px] font-black text-cyan-500 tracking-[0.3em] uppercase">{currentMonth.getFullYear()}</p>
                        </div>
                        <button onClick={handleNextMonth} className="p-2.5 hover:bg-white/5 rounded-xl transition-all hover:scale-110 active:scale-90">
                            <ChevronRight className="w-5 h-5 text-gray-400" />
                        </button>
                    </div>

                    <div className="flex bg-slate-950/50 backdrop-blur-xl rounded-2xl border border-white/10 p-1">
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`flex items-center gap-2 px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${viewMode === 'grid' ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-gray-300'}`}
                        >
                            <CalendarDays className="w-4 h-4" />
                            Grid View
                        </button>
                        <button
                            onClick={() => setViewMode('list')}
                            className={`flex items-center gap-2 px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${viewMode === 'list' ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-gray-300'}`}
                        >
                            <ListChecks className="w-4 h-4" />
                            Analysis
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    <button
                        onClick={() => {
                            if (bulkMode) setSelectedDates([]);
                            else {
                                const futureDates = days.filter(d => d && !isPast(d) && !isToday(d)).map(d => formatLocalDate(d as Date));
                                setSelectedDates(futureDates);
                            }
                            setBulkMode(!bulkMode);
                        }}
                        className={`group relative flex items-center gap-3 px-6 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest transition-all duration-500 ${bulkMode
                            ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-[0_0_20px_rgba(8,145,178,0.4)]'
                            : 'bg-white/5 text-gray-400 border border-white/10 hover:border-cyan-500/50 hover:bg-white/10'
                            }`}
                    >
                        <Zap className={`w-4 h-4 ${bulkMode ? 'animate-pulse' : 'group-hover:text-cyan-400'}`} />
                        {bulkMode ? 'Deactivate Mapper' : 'Bulk Mapper'}
                    </button>

                    <AnimatePresence>
                        {bulkMode && selectedDates.length > 0 && (
                            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="flex gap-2 p-1 bg-slate-950/50 rounded-2xl border border-white/10 backdrop-blur-xl">
                                <button
                                    onClick={() => bulkMutation.mutate({ dates: selectedDates, status: 'on' })}
                                    disabled={bulkMutation.isPending}
                                    className="px-5 py-2.5 bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20 active:scale-95 transition-all flex items-center gap-2"
                                >
                                    {bulkMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                                    Power On ({selectedDates.length})
                                </button>
                                <button
                                    onClick={() => bulkMutation.mutate({ dates: selectedDates, status: 'off' })}
                                    disabled={bulkMutation.isPending}
                                    className="px-5 py-2.5 bg-rose-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-rose-500/20 active:scale-95 transition-all flex items-center gap-2"
                                >
                                    {bulkMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                                    Disable ({selectedDates.length})
                                </button>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Main Interactive View */}
            <div className="relative group/calendar rounded-[2.5rem] bg-slate-950/20 border border-white/10 overflow-hidden shadow-2xl" onMouseMove={handleMouseMove}>
                <motion.div
                    className="pointer-events-none absolute -inset-px rounded-[2.5rem] transition duration-300 group-hover/calendar:opacity-100 opacity-0"
                    style={{
                        background: useMotionTemplate`radial-gradient(1000px circle at ${mouseX}px ${mouseY}px, rgba(34, 211, 238, 0.08), transparent 80%)`,
                    }}
                />

                <AnimatePresence mode="wait">
                    {isLoading ? (
                        <div className="h-[600px] flex items-center justify-center backdrop-blur-sm">
                            <Loader2 className="w-12 h-12 text-cyan-500 animate-spin" />
                        </div>
                    ) : viewMode === 'grid' ? (
                        <motion.div key="grid" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.3 }} className="contents">
                            <div className="grid grid-cols-7 gap-px">
                                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                                    <div key={day} className="bg-slate-900/30 p-5 text-center text-[11px] font-black uppercase tracking-[0.3em] text-gray-500 border-b border-white/5">
                                        {day}
                                    </div>
                                ))}
                                {days.map((date, idx) => {
                                    if (!date) return <div key={`empty-${idx}`} className="bg-slate-900/10 min-h-[160px]" />;

                                    const dateStr = formatLocalDate(date);
                                    const statuses = getDayStatus(date);
                                    const past = isPast(date);
                                    const today = isToday(date);
                                    const canToggle = !past && !(isTomorrow(date) && isDeadlinePassed()) && !today;
                                    const isSelected = selectedDates.includes(dateStr);

                                    return (
                                        <div key={dateStr} className={`relative min-h-[170px] p-5 border-r border-b border-white/5 transition-all duration-500 ${isSelected ? 'bg-cyan-500/[0.03]' : 'bg-transparent hover:bg-white/[0.02]'}`}>
                                            <div className="flex items-center justify-between mb-5">
                                                <div className="relative">
                                                    <span className={`text-lg font-black tracking-tighter ${today ? 'text-cyan-400' : past ? 'text-gray-800' : 'text-gray-500'}`}>
                                                        {date.getUTCDate()}
                                                    </span>
                                                    {today && <div className="absolute -top-1 -right-2 w-1.5 h-1.5 bg-cyan-500 rounded-full shadow-[0_0_10px_#22d3ee]" />}
                                                </div>

                                                {bulkMode && canToggle && (
                                                    <button onClick={() => toggleDateSelection(dateStr)} className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${isSelected ? 'bg-cyan-500 text-white scale-110 shadow-lg shadow-cyan-500/30' : 'bg-white/5 border border-white/10 text-transparent hover:border-cyan-500/50'}`}>
                                                        <Check className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </div>

                                            <div className="space-y-2.5">
                                                {['breakfast', 'lunch', 'dinner'].map((type) => {
                                                    const status = statuses.find((s: any) => s.mealType === type);
                                                    const isOn = status?.status === 'on';
                                                    const isConsumed = status?.isScanned;

                                                    return (
                                                        <MealToggleButton
                                                            key={type}
                                                            type={type}
                                                            isOn={isOn}
                                                            isConsumed={isConsumed}
                                                            canToggle={canToggle}
                                                            dateStr={dateStr}
                                                            bulkMode={bulkMode}
                                                        />
                                                    );
                                                })}
                                            </div>

                                            {isTomorrow(date) && isDeadlinePassed() && (
                                                <div className="absolute inset-x-2 top-2 bottom-2 bg-slate-950/80 backdrop-blur-[4px] flex flex-col items-center justify-center p-4 text-center z-10 rounded-2xl border border-rose-500/20 shadow-2xl">
                                                    <div className="relative mb-2">
                                                        <div className="absolute inset-0 bg-rose-500 blur-md rounded-full animate-pulse opacity-40" />
                                                        <LockIcon className="w-5 h-5 text-rose-500 relative" />
                                                    </div>
                                                    <span className="text-[9px] font-black text-rose-500 uppercase tracking-[0.2em] leading-tight">Sync Locked</span>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </motion.div>
                    ) : (
                        <motion.div key="list" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} transition={{ duration: 0.3 }} className="p-8 space-y-12">
                            {Object.entries(weeksGrouped).map(([week, weekDays]) => (
                                <div key={week} className="space-y-6">
                                    <div className="flex items-center gap-4">
                                        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                                        <span className="text-[10px] font-black text-cyan-500 uppercase tracking-[0.4em] bg-white/5 px-4 py-1.5 rounded-full border border-white/10">
                                            Quadrant {week}
                                        </span>
                                        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                                    </div>

                                    <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
                                        {weekDays.filter(d => !isPast(d)).map(date => {
                                            const dateStr = formatLocalDate(date);
                                            const statuses = getDayStatus(date);
                                            const today = isToday(date);
                                            const past = isPast(date);
                                            const canToggle = !past && !(isTomorrow(date) && isDeadlinePassed()) && !today;

                                            return (
                                                <div key={dateStr} className={`glass-card p-6 border border-white/5 relative overflow-hidden group/item ${today ? 'border-cyan-500/40 bg-cyan-500/5 shadow-[0_0_30px_-10px_rgba(34,211,238,0.2)]' : ''}`}>
                                                    <div className="flex items-start justify-between mb-6">
                                                        <div className="flex items-center gap-4">
                                                            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center border ${today ? 'bg-cyan-500 text-white border-cyan-400 shadow-lg' : 'bg-white/5 text-gray-400 border-white/10'}`}>
                                                                <span className="text-2xl font-black tracking-tighter">{date.getUTCDate()}</span>
                                                            </div>
                                                            <div>
                                                                <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest leading-none mb-1">
                                                                    {date.toLocaleDateString('default', { weekday: 'long' })}
                                                                </p>
                                                                <p className="text-sm font-bold text-white tracking-tight capitalize">
                                                                    {date.toLocaleDateString('default', { month: 'long', year: 'numeric' })}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <div className="flex flex-col items-end gap-2">
                                                            {today && <div className="px-3 py-1 bg-cyan-500 text-white rounded-full text-[8px] font-black uppercase tracking-widest shadow-lg shadow-cyan-500/20">Active Today</div>}
                                                            {past && <div className="px-3 py-1 bg-white/5 text-gray-600 rounded-full text-[8px] font-black uppercase tracking-widest border border-white/5">Archived</div>}
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-3 gap-3">
                                                        {['breakfast', 'lunch', 'dinner'].map(type => {
                                                            const status = statuses.find((s: any) => s.mealType === type);
                                                            const isOn = status?.status === 'on';
                                                            const isConsumed = status?.isScanned;

                                                            return (
                                                                <div key={type} className="space-y-2">
                                                                    <div className="flex items-center gap-1.5 px-1">
                                                                        {type === 'breakfast' && <Coffee className="w-3 h-3 text-orange-400/50" />}
                                                                        {type === 'lunch' && <Sun className="w-3 h-3 text-yellow-400/50" />}
                                                                        {type === 'dinner' && <Moon className="w-3 h-3 text-purple-400/50" />}
                                                                        <span className="text-[8px] font-black text-gray-500 uppercase tracking-widest">{type}</span>
                                                                    </div>
                                                                    <MealToggleButton
                                                                        type={type}
                                                                        isOn={isOn}
                                                                        isConsumed={isConsumed}
                                                                        canToggle={canToggle}
                                                                        dateStr={dateStr}
                                                                        bulkMode={bulkMode}
                                                                    />
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Statistics & Legend */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 glass-card p-10 flex flex-wrap items-center justify-between gap-10 border border-white/10 shadow-3xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/5 blur-[100px] rounded-full -z-10" />

                    <div className="space-y-4">
                        <div className="flex items-center gap-2">
                            <div className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-[0.4em]">System Pulse</p>
                        </div>
                        <div className="flex items-baseline gap-4">
                            <span className="text-7xl font-black text-white tracking-tighter">{stats.enabled}</span>
                            <div className="flex flex-col">
                                <span className="text-cyan-500 font-black text-sm uppercase tracking-widest">Active Plans</span>
                                <span className="text-gray-600 text-[10px] font-bold uppercase tracking-tight">Total Reservations</span>
                            </div>
                        </div>
                    </div>

                    <div className="h-24 w-px bg-gradient-to-b from-transparent via-white/10 to-transparent hidden xl:block" />

                    <div className="space-y-4">
                        <div className="flex items-center gap-2">
                            <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-[0.4em]">Verified Scans</p>
                        </div>
                        <div className="flex items-baseline gap-4">
                            <span className="text-7xl font-black text-purple-400 tracking-tighter">{stats.consumed}</span>
                            <div className="flex flex-col">
                                <span className="text-purple-500 font-black text-sm uppercase tracking-widest">Completed</span>
                                <span className="text-gray-600 text-[10px] font-bold uppercase tracking-tight">Sync'd Verified</span>
                            </div>
                        </div>
                    </div>

                    <div className="relative flex items-center justify-center p-2 bg-slate-950/40 rounded-full border border-white/5">
                        <svg className="w-28 h-28 transform -rotate-90">
                            <circle cx="56" cy="56" r="50" stroke="currentColor" strokeWidth="6" fill="transparent" className="text-white/5" />
                            <motion.circle
                                cx="56" cy="56" r="50" stroke="currentColor" strokeWidth="8" fill="transparent"
                                strokeDasharray={314}
                                initial={{ strokeDashoffset: 314 }}
                                animate={{ strokeDashoffset: 314 - (314 * (stats.enabled > 0 ? stats.consumed / (stats.enabled || 1) : 0)) }}
                                transition={{ duration: 1.5, ease: 'easeOut' }}
                                strokeLinecap="round"
                                className="text-cyan-500 drop-shadow-[0_0_8px_rgba(34,211,238,0.5)]"
                            />
                        </svg>
                        <div className="absolute flex flex-col items-center">
                            <span className="text-lg font-black text-white">
                                {stats.enabled > 0 ? Math.round((stats.consumed / stats.enabled) * 100) : 0}%
                            </span>
                        </div>
                    </div>
                </div>

                <div className="glass-card p-10 border border-white/5 bg-slate-950/40 space-y-8 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500/5 blur-[50px] rounded-full -z-10" />

                    <div className="flex items-center gap-4">
                        <div className="p-4 bg-rose-500/10 rounded-2xl border border-rose-500/20 shadow-inner group-hover:scale-110 transition-transform">
                            <Clock className="w-8 h-8 text-rose-500" />
                        </div>
                        <div>
                            <h4 className="text-xs font-black text-white uppercase tracking-[0.2em] mb-1">Lockdown Policy</h4>
                            <p className="text-[8px] font-black text-rose-500/60 uppercase tracking-widest">Protocol 20:30-Active</p>
                        </div>
                    </div>

                    <p className="text-[11px] text-gray-500 font-medium leading-relaxed tracking-wide">
                        Dynamic scheduling requires precise logistics. All adjustments for <span className="text-white font-black underline decoration-rose-500/40 underline-offset-4">T+1 sequence</span> (tomorrow) must be final by <span className="text-white font-black px-2 py-0.5 bg-rose-500/10 rounded-md border border-rose-500/20">20:30 UTC+6</span>.
                    </p>

                    <div className="flex items-center gap-6 pt-4 border-t border-white/5">
                        <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_12px_#10b981]" />
                            <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Ready</span>
                        </div>
                        <div className="flex items-center gap-2 opacity-30">
                            <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                            <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Staged</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function LockIcon(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
    )
}
