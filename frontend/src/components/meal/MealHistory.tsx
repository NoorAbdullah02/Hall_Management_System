import { useQuery } from '@tanstack/react-query';
import { mealsAPI } from '@/lib/api';
import { Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';

export default function MealHistory() {
    const { data: historyData, isLoading: isLoadingHistory } = useQuery({
        queryKey: ['meals', 'student', 'history'],
        queryFn: () => {
            const end = new Date();
            const start = new Date();
            start.setDate(end.getDate() - 30);
            return mealsAPI.getStudentMealStatus({
                startDate: start.toISOString(),
                endDate: end.toISOString()
            });
        }
    });

    const mealHistory = Array.isArray(historyData?.data?.data?.mealStatus) ? historyData.data.data.mealStatus : [];

    return (
        <div className="glass-card overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead className="bg-white/5">
                        <tr>
                            <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Date</th>
                            <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Meal</th>
                            <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
                            <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Recorded At</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {isLoadingHistory ? (
                            <tr>
                                <td colSpan={4} className="px-6 py-12 text-center">
                                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-purple-400" />
                                </td>
                            </tr>
                        ) : mealHistory.filter((m: any) => m.isScanned || m.status === 'on').length === 0 ? (
                            <tr>
                                <td colSpan={4} className="px-6 py-12 text-center text-gray-500 text-sm">
                                    No past meal records found.
                                </td>
                            </tr>
                        ) : (
                            mealHistory
                                .filter((m: any) => m.isScanned || m.status === 'on')
                                .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())
                                .map((record: any, idx: number) => (
                                    <motion.tr 
                                        key={idx}
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        className="hover:bg-white/5 transition-colors"
                                    >
                                        <td className="px-6 py-4 font-mono text-xs text-white">
                                            {new Date(record.date).toLocaleDateString()}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">{record.mealType}</span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2 py-1 rounded-[4px] text-[10px] font-black uppercase tracking-tighter ${record.isScanned ? 'bg-purple-500/20 text-purple-400' : 'bg-emerald-500/20 text-emerald-400'
                                                }`}>
                                                {record.isScanned ? 'Consumed' : 'Missed (Active)'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-[10px] text-gray-500 font-medium">
                                            {record.scannedAt ? new Date(record.scannedAt).toLocaleTimeString() : '-'}
                                        </td>
                                    </motion.tr>
                                ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
