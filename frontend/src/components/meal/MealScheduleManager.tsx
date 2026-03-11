import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { mealsAPI, hallsAPI } from '@/lib/api';
import { Loader2, Plus, Calendar as CalendarIcon, Save, Trash2 } from 'lucide-react';
import { formatLocalDate } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function MealScheduleManager() {
    const queryClient = useQueryClient();
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [selectedHall, setSelectedHall] = useState<string>('');

    // Fetch user's managed hall (assuming 1 for now, or fetch list)
    const { data: halls } = useQuery({
        queryKey: ['halls'],
        queryFn: hallsAPI.getAll,
    });

    // Default to first hall if available
    React.useEffect(() => {
        if (halls?.data?.data?.halls?.length && !selectedHall) {
            setSelectedHall(halls.data.data.halls[0].id);
        }
    }, [halls, selectedHall]);

    const { data: schedules } = useQuery({
        queryKey: ['meal-schedules', formatLocalDate(selectedDate), selectedHall],
        queryFn: () => mealsAPI.getSchedules({
            startDate: formatLocalDate(selectedDate),
            endDate: formatLocalDate(selectedDate),
            hallId: selectedHall
        }),
        enabled: !!selectedHall
    });

    const createMutation = useMutation({
        mutationFn: mealsAPI.createSchedule,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['meal-schedules'] });
            toast.success('Menu updated successfully');
        },
        onError: (error: any) => {
            console.error('Menu save error:', error);
            const errorData = error.response?.data;
            const errorMsg = errorData?.error || errorData?.message || error.message || 'Failed to update menu';
            const details = errorData?.details ? ` - ${typeof errorData.details === 'string' ? errorData.details : JSON.stringify(errorData.details)}` : '';
            toast.error(`${errorMsg}${details}`);
        }
    });

    const handleSave = (type: 'breakfast' | 'lunch' | 'dinner', items: string[], description: string) => {
        if (!selectedHall) return toast.error('Please select a hall');

        createMutation.mutate({
            hallId: selectedHall,
            date: formatLocalDate(selectedDate),
            mealType: type,
            menuItems: items,
            description
        });
    };

    return (
        <div className="space-y-6">
            <div className="glass-card p-6">
                <div className="flex flex-col sm:flex-row gap-4 items-center justify-between mb-6">
                    <div className="flex items-center gap-4">
                        <div className="relative">
                            <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <input
                                type="date"
                                value={formatLocalDate(selectedDate)}
                                onChange={(e) => {
                                    const [y, m, d] = e.target.value.split('-').map(Number);
                                    setSelectedDate(new Date(Date.UTC(y, m - 1, d)));
                                }}
                                className="pl-10 input-field bg-slate-900/50"
                            />
                        </div>
                        <select
                            value={selectedHall}
                            onChange={(e) => setSelectedHall(e.target.value)}
                            className="input-field bg-slate-900/50"
                        >
                            {halls?.data?.data?.halls?.map((hall: any) => (
                                <option key={hall.id} value={hall.id}>{hall.name}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {['breakfast', 'lunch', 'dinner'].map((type) => {
                        const currentDateStr = formatLocalDate(selectedDate);
                        const schedule = schedules?.data?.data?.schedules?.find((s: any) => {
                            // Compare using YYYY-MM-DD strings to avoid timezone mismatch
                            const scheduleDateStr = formatLocalDate(s.date);
                            return scheduleDateStr === currentDateStr && s.mealType === type;
                        });
                        return (
                            <MealEditor
                                key={type}
                                type={type as any}
                                initialItems={schedule?.menuItems || []}
                                initialDesc={schedule?.description || ''}
                                onSave={handleSave}
                                isLoading={createMutation.isPending}
                            />
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

function MealEditor({ type, initialItems, initialDesc, onSave, isLoading }: any) {
    const [items, setItems] = useState<string[]>(initialItems.length ? initialItems : ['']);
    const [desc, setDesc] = useState(initialDesc);

    // Sync state when props change (fetching new date)
    React.useEffect(() => {
        setItems(initialItems.length ? initialItems : ['']);
        setDesc(initialDesc || '');
    }, [initialItems, initialDesc]);

    const handleChange = (idx: number, val: string) => {
        const newItems = [...items];
        newItems[idx] = val;
        setItems(newItems);
    };

    const addLine = () => setItems([...items, '']);
    const removeLine = (idx: number) => setItems(items.filter((_, i) => i !== idx));

    return (
        <div className="bg-white/5 rounded-xl p-4 border border-white/10 flex flex-col h-full">
            <h3 className="text-lg font-bold text-white capitalize mb-4 flex items-center gap-2">
                {type === 'breakfast' && '🍳'}
                {type === 'lunch' && '🍛'}
                {type === 'dinner' && '🌙'}
                {type}
            </h3>

            <div className="space-y-3 flex-1">
                {items.map((item, idx) => (
                    <div key={idx} className="flex gap-2">
                        <input
                            value={item}
                            onChange={(e) => handleChange(idx, e.target.value)}
                            placeholder="Menu item (e.g. Rice)"
                            className="flex-1 bg-slate-900/50 border border-white/10 rounded px-2 py-1 text-sm text-white"
                        />
                        <button
                            onClick={() => removeLine(idx)}
                            className="text-red-400 hover:text-red-300"
                        >
                            <Trash2 size={14} />
                        </button>
                    </div>
                ))}
                <button onClick={addLine} className="text-xs text-cyan-400 flex items-center gap-1 hover:underline">
                    <Plus size={12} /> Add Item
                </button>

                <textarea
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    placeholder="Optional description/notes..."
                    className="w-full bg-slate-900/50 border border-white/10 rounded px-2 py-1 text-sm text-white h-20 resize-none mt-2"
                />
            </div>

            <button
                onClick={() => onSave(type, items.filter(i => i.trim()), desc)}
                disabled={isLoading}
                className="mt-4 w-full py-2 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-lg font-medium text-white shadow-lg shadow-cyan-500/20 hover:shadow-cyan-500/40 transition-all flex items-center justify-center gap-2"
            >
                {isLoading ? <Loader2 className="animate-spin w-4 h-4" /> : <Save size={16} />}
                Save Menu
            </button>
        </div>
    );
}
