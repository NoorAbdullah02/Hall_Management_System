import { useQuery } from '@tanstack/react-query';
import { Clock, AlertCircle, CheckCircle2 } from 'lucide-react';
import { mealsAPI } from '@/lib/api';
import { formatLocalDate } from '@/lib/utils';

interface MealTimesDisplayProps {
    date?: string;
    hallId?: string;
}

export default function MealTimesDisplay({ date, hallId }: MealTimesDisplayProps) {
    const targetDate = date || formatLocalDate(new Date());

    const { data: schedulesData, isLoading, error } = useQuery({
        queryKey: ['meals', 'student', 'time-schedules', targetDate, hallId],
        queryFn: () => mealsAPI.getMealSchedules({
            date: targetDate,
            hallId
        }),
    });

    if (isLoading) {
        return (
            <div className="glass-card p-6 rounded-xl">
                <div className="flex items-center gap-3 mb-6">
                    <Clock className="w-6 h-6 text-blue-400" />
                    <h3 className="text-lg font-bold text-white">Meal Service Times</h3>
                </div>
                <div className="animate-pulse space-y-4">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="h-20 bg-white/10 rounded-lg" />
                    ))}
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="glass-card p-6 rounded-xl border border-red-500/20">
                <div className="flex items-center gap-2 text-red-400">
                    <AlertCircle className="w-5 h-5" />
                    <p>Failed to load meal times</p>
                </div>
            </div>
        );
    }

    const schedules = schedulesData?.data?.data?.schedules || [];

    if (schedules.length === 0) {
        return (
            <div className="glass-card p-6 rounded-xl">
                <div className="flex items-center gap-3 mb-6">
                    <Clock className="w-6 h-6 text-blue-400" />
                    <h3 className="text-lg font-bold text-white">Meal Service Times</h3>
                </div>
                <p className="text-gray-400 text-center py-8">No meal schedules available for this date</p>
            </div>
        );
    }

    const mealOrder = { breakfast: 0, lunch: 1, dinner: 2 };
    const sortedSchedules = [...schedules].sort((a, b) =>
        (mealOrder[a.mealType as keyof typeof mealOrder] ?? 999) -
        (mealOrder[b.mealType as keyof typeof mealOrder] ?? 999)
    );

    return (
        <div className="glass-card p-6 rounded-xl">
            <div className="flex items-center gap-3 mb-6">
                <Clock className="w-6 h-6 text-blue-400" />
                <h3 className="text-lg font-bold text-white">Meal Service Times</h3>
            </div>

            <div className="space-y-4">
                {sortedSchedules.map((schedule) => (
                    <div
                        key={schedule.id}
                        className={`p-4 rounded-lg border transition-all ${schedule.isOpen
                                ? 'bg-green-500/10 border-green-500/30'
                                : 'bg-white/5 border-white/10'
                            }`}
                    >
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                    <h4 className="text-white font-semibold capitalize">
                                        {schedule.mealType}
                                    </h4>
                                    {schedule.isOpen ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-green-500/20 text-green-400 text-xs font-medium">
                                            <CheckCircle2 className="w-3 h-3" />
                                            Open
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-red-500/20 text-red-400 text-xs font-medium">
                                            <AlertCircle className="w-3 h-3" />
                                            Closed
                                        </span>
                                    )}
                                </div>

                                <div className="space-y-1 text-sm">
                                    {schedule.openTime && (
                                        <p className="text-gray-300">
                                            <span className="text-gray-400">Opens:</span> {schedule.openTimeFormatted}
                                        </p>
                                    )}
                                    {schedule.closeTime && (
                                        <p className="text-gray-300">
                                            <span className="text-gray-400">Closes:</span> {schedule.closeTimeFormatted}
                                        </p>
                                    )}
                                    {schedule.closedUntilFormatted && (
                                        <p className="text-blue-300 font-medium">
                                            <span className="text-blue-400">Admin Extended Until:</span> {schedule.closedUntilFormatted}
                                        </p>
                                    )}
                                </div>

                                {schedule.menuItems && schedule.menuItems.length > 0 && (
                                    <div className="mt-3 pt-3 border-t border-white/10">
                                        <p className="text-xs text-gray-400 font-medium mb-2">Menu:</p>
                                        <div className="flex flex-wrap gap-2">
                                            {(schedule.menuItems as string[]).map((item, idx) => (
                                                <span
                                                    key={idx}
                                                    className="px-2 py-1 text-xs bg-white/5 rounded text-gray-300"
                                                >
                                                    {item}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="text-right ml-4">
                                {schedule.mealCost > 0 && (
                                    <p className="text-sm font-semibold text-cyan-400">
                                        ৳{schedule.mealCost}
                                    </p>
                                )}
                                {schedule.isVegetarian && (
                                    <span className="text-xs text-green-400 font-medium">Vegetarian</span>
                                )}
                                {schedule.isSpecial && (
                                    <span className="text-xs text-purple-400 font-medium block">Special</span>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
