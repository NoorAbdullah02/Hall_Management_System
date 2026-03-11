import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { billingAPI, hallsAPI, mealsAPI } from '@/lib/api';
import {
    CreditCard,
    Save,
    RefreshCw,
    AlertCircle,
    CheckCircle2,
    Loader2,
    DollarSign,
    Building2,
    Plus,
    X,
    Search
} from 'lucide-react';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';

const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

export default function MonthlyBillingManager() {
    const queryClient = useQueryClient();

    const getPrevMonth = () => {
        const d = new Date();
        d.setMonth(d.getMonth() - 1);
        return {
            month: MONTHS[d.getMonth()],
            year: d.getFullYear()
        };
    };

    const prev = getPrevMonth();
    const [hallId, setHallId] = useState('');
    const [month, setMonth] = useState(prev.month);
    const [year, setYear] = useState(prev.year);
    const [isSavingConfig, setIsSavingConfig] = useState(false);
    const [studentSearchId, setStudentSearchId] = useState('');
    const [searchedBills, setSearchedBills] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);

    const { data: hallsData } = useQuery({
        queryKey: ['halls'],
        queryFn: () => hallsAPI.getAll(),
    });

    const halls = hallsData?.data?.data?.halls || [];

    const { data: configData, isLoading: isLoadingConfig, refetch: refetchConfig } = useQuery({
        queryKey: ['meal-config', hallId],
        queryFn: () => mealsAPI.getMealConfig(hallId),
        enabled: !!hallId,
    });

    const [formConfig, setFormConfig] = useState({
        hallCharge: 0,
        breakfastCost: 0,
        lunchCost: 0,
        dinnerCost: 0,
        otherCharges: {} as Record<string, number>
    });

    const [newChargeKey, setNewChargeKey] = useState('');
    const [newChargeValue, setNewChargeValue] = useState('');

    useEffect(() => {
        if (configData?.data?.data?.config) {
            const cfg = configData.data.data.config;
            setFormConfig({
                hallCharge: cfg.hallCharge || 0,
                breakfastCost: cfg.breakfastCost || 0,
                lunchCost: cfg.lunchCost || 0,
                dinnerCost: cfg.dinnerCost || 0,
                otherCharges: cfg.otherCharges || {}
            });
        }
    }, [configData]);

    const handleSaveConfig = async () => {
        if (!hallId) {
            toast.error('Please select a hall');
            return;
        }

        setIsSavingConfig(true);
        try {
            await mealsAPI.updateMealConfig(hallId, formConfig);
            toast.success('Hall charges saved successfully');
            refetchConfig();
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Failed to save configuration');
        } finally {
            setIsSavingConfig(false);
        }
    };

    const handleAddOtherCharge = () => {
        if (!newChargeKey || !newChargeValue) return;
        setFormConfig(prevCfg => ({
            ...prevCfg,
            otherCharges: {
                ...prevCfg.otherCharges,
                [newChargeKey]: parseInt(newChargeValue) || 0
            }
        }));
        setNewChargeKey('');
        setNewChargeValue('');
    };

    const handleRemoveOtherCharge = (key: string) => {
        setFormConfig(prevCfg => {
            const next = { ...prevCfg.otherCharges };
            delete next[key];
            return { ...prevCfg, otherCharges: next };
        });
    };

    const generateBillsMutation = useMutation({
        mutationFn: (data: { month: string; year: number }) => billingAPI.generateBills(data.month, data.year),
        onSuccess: (res) => {
            toast.success(res.data?.message || 'Bills generated successfully');
            queryClient.invalidateQueries({ queryKey: ['student-bills'] });
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to generate bills');
        }
    });

    const handleSearchStudent = async () => {
        if (!studentSearchId) {
            toast.error('Please enter a Student ID');
            return;
        }

        setIsSearching(true);
        try {
            const res = await billingAPI.getStudentBills(studentSearchId);
            setSearchedBills(res.data?.data?.bills || []);
            if (res.data?.data?.bills?.length === 0) {
                toast.error('No bills found for this student');
            }
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Search failed');
        } finally {
            setIsSearching(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Global Charges Configuration */}
                <div className="glass-card p-6 border-l-4 border-cyan-500">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-xl font-bold text-white flex items-center gap-2">
                            <Building2 className="text-cyan-400" />
                            Hall Charges Setup
                        </h3>
                        {isLoadingConfig && <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />}
                    </div>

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

                        <AnimatePresence mode="wait">
                            {hallId ? (
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    className="space-y-4"
                                >
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2 text-cyan-400/80">
                                                <DollarSign className="inline-block w-3 h-3 mr-1" />
                                                Base Hall Rent (TK)
                                            </label>
                                            <input
                                                type="number"
                                                value={formConfig.hallCharge}
                                                onChange={(e) => setFormConfig(prevCfg => ({ ...prevCfg, hallCharge: parseInt(e.target.value) || 0 }))}
                                                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white font-bold"
                                            />
                                        </div>
                                        <div className="flex items-end">
                                            <button
                                                onClick={handleSaveConfig}
                                                disabled={isSavingConfig}
                                                className="w-full h-[48px] bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded-xl font-bold transition-all flex items-center justify-center gap-2"
                                            >
                                                {isSavingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save size={18} />}
                                                Save Settings
                                            </button>
                                        </div>
                                    </div>

                                    <div className="pt-4 border-t border-white/5">
                                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Other Monthly Charges</label>

                                        <div className="space-y-2 mb-4">
                                            {Object.entries(formConfig.otherCharges).map(([key, value]) => (
                                                <div key={key} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                                                    <div className="flex flex-col">
                                                        <span className="text-white text-sm font-bold">{key}</span>
                                                        <span className="text-cyan-400 text-xs font-mono">{value} TK</span>
                                                    </div>
                                                    <button
                                                        onClick={() => handleRemoveOtherCharge(key)}
                                                        className="p-1.5 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-colors"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="flex gap-2">
                                            <input
                                                type="text"
                                                placeholder="Charge Name (e.g. WiFi)"
                                                value={newChargeKey}
                                                onChange={(e) => setNewChargeKey(e.target.value)}
                                                className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-xs text-white"
                                            />
                                            <input
                                                type="number"
                                                placeholder="TK"
                                                value={newChargeValue}
                                                onChange={(e) => setNewChargeValue(e.target.value)}
                                                className="w-20 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-xs text-white text-center"
                                            />
                                            <button
                                                onClick={handleAddOtherCharge}
                                                className="p-2 bg-cyan-500 text-white rounded-xl hover:bg-cyan-600 transition-colors"
                                            >
                                                <Plus size={18} />
                                            </button>
                                        </div>
                                    </div>
                                </motion.div>
                            ) : (
                                <div className="text-center p-8 bg-white/5 border border-dashed border-white/10 rounded-2xl">
                                    <AlertCircle className="w-8 h-8 text-gray-600 mx-auto mb-2" />
                                    <p className="text-gray-500 text-sm">Select a hall to configure charges</p>
                                </div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>

                {/* Batch Bill Generation */}
                <div className="glass-card p-6 border-l-4 border-purple-500">
                    <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                        <RefreshCw className="text-purple-400" />
                        Batch Generate Bills
                    </h3>
                    <p className="text-sm text-gray-400 mb-8">
                        Generate monthly bills for all students. This will calculate total meal costs based on individual daily statuses and add hall charges.
                    </p>

                    <div className="space-y-6">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Month</label>
                                <select
                                    value={month}
                                    onChange={(e) => setMonth(e.target.value)}
                                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
                                >
                                    {MONTHS.map(m => (
                                        <option key={m} value={m} className="bg-slate-900">{m}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Year</label>
                                <select
                                    value={year}
                                    onChange={(e) => setYear(parseInt(e.target.value))}
                                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
                                >
                                    {[2025, 2026, 2027].map(y => (
                                        <option key={y} value={y} className="bg-slate-900">{y}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <button
                            onClick={() => generateBillsMutation.mutate({ month, year })}
                            disabled={generateBillsMutation.isPending}
                            className="w-full py-5 bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 text-white rounded-2xl font-black text-lg shadow-xl shadow-purple-500/20 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                        >
                            {generateBillsMutation.isPending ? (
                                <RefreshCw className="w-6 h-6 animate-spin" />
                            ) : (
                                <CreditCard className="w-6 h-6" />
                            )}
                            GENERATE MONTHLY BILLS
                        </button>

                        <div className="p-4 rounded-xl bg-purple-500/5 border border-purple-500/10 flex items-start gap-3">
                            <CheckCircle2 className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
                            <p className="text-[11px] text-gray-400 leading-relaxed font-medium">
                                <strong>Smart Calculation:</strong> Every student's individual meal 'ON' statuses across 30 days are summed accurately. Hall rent and WiFi/Security charges are automatically added.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Student Bill Lookup */}
            <div className="glass-card p-6 border-l-4 border-emerald-500">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                        <Search className="text-emerald-400" />
                        Student Bill Lookup
                    </h3>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            placeholder="Enter Student ID (e.g. STU-2026-0001)"
                            value={studentSearchId}
                            onChange={(e) => setStudentSearchId(e.target.value)}
                            className="bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white w-64 focus:ring-2 focus:ring-emerald-500/50 outline-none"
                        />
                        <button
                            onClick={handleSearchStudent}
                            disabled={isSearching}
                            className="px-6 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold transition-all flex items-center gap-2 disabled:opacity-50"
                        >
                            {isSearching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                            Lookup
                        </button>
                    </div>
                </div>

                <AnimatePresence>
                    {searchedBills.length > 0 && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="overflow-x-auto"
                        >
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="border-b border-white/5 text-[10px] font-black text-gray-500 uppercase tracking-widest">
                                        <th className="px-4 py-3">Month/Year</th>
                                        <th className="px-4 py-3 text-right">Meal Cost</th>
                                        <th className="px-4 py-3 text-right">Hall Rent</th>
                                        <th className="px-4 py-3 text-right">Other</th>
                                        <th className="px-4 py-3 text-right">Total</th>
                                        <th className="px-4 py-3 text-center">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="text-sm">
                                    {searchedBills.map((bill) => (
                                        <tr key={bill.id} className="border-b border-white/5 hover:bg-white/5 transition-colors group">
                                            <td className="px-4 py-4 font-bold text-white uppercase tracking-tighter">
                                                {bill.month} <span className="text-gray-500">{bill.year}</span>
                                            </td>
                                            <td className="px-4 py-4 text-right font-mono text-cyan-400">{bill.mealCost} TK</td>
                                            <td className="px-4 py-4 text-right font-mono text-gray-400">{bill.hallCost} TK</td>
                                            <td className="px-4 py-4 text-right font-mono text-gray-400">{bill.otherCosts} TK</td>
                                            <td className="px-4 py-4 text-right font-black text-emerald-400 text-base">{bill.totalAmount} TK</td>
                                            <td className="px-4 py-4 text-center">
                                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${bill.isPaid
                                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/20'
                                                    : 'bg-rose-500/20 text-rose-400 border border-rose-500/20'
                                                    }`}>
                                                    {bill.isPaid ? 'Paid' : 'Unpaid'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Warning Note */}
            <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/10 flex items-start gap-3 text-amber-200/70 text-sm">
                <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                <p>
                    <strong>Administrator Notice:</strong> Bill generation is an idempotent operation. Regenerating bills for the same month/year will update existing records with current meal costs and hall configurations. Payments already made will be preserved.
                </p>
            </div>
        </div>
    );
}
