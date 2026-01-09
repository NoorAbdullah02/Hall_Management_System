import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    Settings,
    DollarSign,
    Plus,
    Trash2,
    Loader2,
    Save,
    FileText,
    AlertCircle,
    Building,
    CheckCircle,
    Calendar,
    X
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { mealsAPI, billingAPI, hallsAPI } from '@/lib/api';
import toast from 'react-hot-toast';
import { formatCurrency } from '@/lib/utils';

export default function HallAdminDashboard() {
    const [isGenerating, setIsGenerating] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [billingConfig, setBillingConfig] = useState({ month: 'January', year: new Date().getFullYear() });

    // Fetch hall info
    const { data: hallsData } = useQuery({
        queryKey: ['admin-halls'],
        queryFn: () => hallsAPI.getAll(),
    });

    const hall = hallsData?.data?.data?.halls?.[0];

    // --- Stats ---
    const { data: statsData } = useQuery({
        queryKey: ['hall-stats', hall?.id],
        queryFn: () => hallsAPI.getStats(hall.id),
        enabled: !!hall?.id,
    });

    const stats = statsData?.data?.data || null;

    // --- Billing ---
    const generateBillsMutation = useMutation({
        mutationFn: (data: { month: string; year: number }) => billingAPI.generateBills(data.month, data.year),
        onSuccess: (response) => {
            setIsGenerating(false);
            toast.success(response.data.data.message);
        },
        onError: (error: any) => {
            setIsGenerating(false);
            toast.error(error.response?.data?.error || 'Failed to generate bills');
        }
    });

    const handleGenerateBills = () => {
        if (window.confirm(`Generate bills for ${billingConfig.month} ${billingConfig.year}? This will calculate costs for all students.`)) {
            setIsGenerating(true);
            generateBillsMutation.mutate(billingConfig);
        }
    };

    const months = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];

    return (
        <div className="space-y-8">
            {/* Header / Actions */}
            <div className="flex justify-between items-center bg-white/5 p-6 rounded-2xl border border-white/10">
                <div>
                    <h1 className="text-2xl font-bold text-white">Dashboard</h1>
                    <p className="text-gray-400 text-sm">Welcome back, Hall Admin</p>
                </div>
                <button
                    onClick={() => setIsSettingsOpen(true)}
                    className="btn-secondary flex items-center gap-2"
                >
                    <Settings className="w-5 h-5" />
                    Hall Configuration
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Stats Section */}
                <section className="glass-card p-6">
                    <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                        <Building className="w-6 h-6 text-emerald-400" />
                        Hall Stats
                    </h2>
                    <div className="space-y-4">
                        <div className="flex justify-between text-sm py-2 border-b border-white/5">
                            <span className="text-gray-400">Total Students</span>
                            <span className="text-white font-bold">{stats?.totalStudents || 0}</span>
                        </div>
                        <div className="flex justify-between text-sm py-2 border-b border-white/5">
                            <span className="text-gray-400">Meals ON (Today)</span>
                            <span className="text-green-400 font-bold">{stats?.activeMealsToday || 0}</span>
                        </div>
                        <div className="flex justify-between text-sm py-2 border-b border-white/5">
                            <span className="text-gray-400">Meals OFF (Today)</span>
                            <span className="text-red-400 font-bold">{(stats?.totalStudents || 0) - (stats?.activeMealsToday || 0)}</span>
                        </div>
                        <div className="flex justify-between text-sm py-2">
                            <span className="text-gray-400">Target Revenue ({stats?.month || 'Current'})</span>
                            <span className="text-white font-bold">{formatCurrency(stats?.targetRevenue || 0)}</span>
                        </div>
                    </div>
                </section>

                {/* Billing Generation Section */}
                <section className="space-y-6">
                    <div className="glass-card p-6 border border-purple-500/20 bg-purple-500/5">
                        <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                            <FileText className="w-6 h-6 text-purple-400" />
                            Monthly Billing
                        </h2>

                        <div className="p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/20 mb-6 flex gap-3">
                            <AlertCircle className="w-5 h-5 text-yellow-500 shrink-0" />
                            <p className="text-xs text-yellow-200/80">
                                Generating bills will calculate total costs (Hall + Meals + Others) for all active students in this hall. Ensure meal costs are updated before proceeding.
                            </p>
                        </div>

                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-2 uppercase">Month</label>
                                    <select
                                        value={billingConfig.month}
                                        onChange={(e) => setBillingConfig({ ...billingConfig, month: e.target.value })}
                                        className="input-field"
                                    >
                                        {months.map(m => <option key={m} value={m} className="bg-slate-900">{m}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-2 uppercase">Year</label>
                                    <input
                                        type="number"
                                        value={billingConfig.year}
                                        onChange={(e) => setBillingConfig({ ...billingConfig, year: parseInt(e.target.value) || 2026 })}
                                        className="input-field"
                                    />
                                </div>
                            </div>

                            <button
                                onClick={handleGenerateBills}
                                disabled={isGenerating}
                                className="w-full py-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-purple-500/20"
                            >
                                {isGenerating ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
                                Generate Monthly Bills
                            </button>
                        </div>
                    </div>
                </section>
            </div>

            {/* Settings Modal */}
            <AnimatePresence>
                {isSettingsOpen && hall && (
                    <SettingsModal hallId={hall.id} onClose={() => setIsSettingsOpen(false)} />
                )}
            </AnimatePresence>
        </div>
    );
}

function SettingsModal({ hallId, onClose }: { hallId: string; onClose: () => void }) {
    const queryClient = useQueryClient();
    const [dailyDate, setDailyDate] = useState(new Date().toISOString().split('T')[0]);
    const [activeTab, setActiveTab] = useState<'global' | 'daily'>('global');

    // Global Config Query
    const { data: configData } = useQuery({
        queryKey: ['meal-config', hallId],
        queryFn: () => mealsAPI.getMealConfig(hallId),
    });

    const [formConfig, setFormConfig] = useState<any>(null);

    // Initialize form
    if (configData?.data?.data?.config && !formConfig) {
        setFormConfig(configData.data.data.config);
    }

    const currentConfig = formConfig || {
        breakfastCost: 0,
        lunchCost: 0,
        dinnerCost: 0,
        hallCharge: 0,
        otherCharges: {}
    };

    // Daily Config Query
    const { data: dailyConfigData } = useQuery({
        queryKey: ['daily-meal-config', hallId, dailyDate],
        queryFn: () => mealsAPI.getDailyMealCosts(hallId, dailyDate),
    });

    const [dailyForm, setDailyForm] = useState<any>(null);
    const fetchedDaily = dailyConfigData?.data?.data?.config;

    // Correctly sync daily form state using useEffect
    useEffect(() => {
        if (activeTab === 'daily') {
            if (fetchedDaily) {
                setDailyForm(fetchedDaily);
            } else {
                setDailyForm({
                    date: dailyDate,
                    breakfastCost: currentConfig.breakfastCost,
                    lunchCost: currentConfig.lunchCost,
                    dinnerCost: currentConfig.dinnerCost,
                });
            }
        }
    }, [activeTab, fetchedDaily, dailyDate, currentConfig]);

    const updateConfigMutation = useMutation({
        mutationFn: (data: any) => mealsAPI.updateMealConfig(hallId, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['meal-config'] });
            toast.success('Configuration saved');
        },
        onError: (error: any) => toast.error(error.response?.data?.error || 'Failed to save')
    });

    const updateDailyMutation = useMutation({
        mutationFn: (data: any) => mealsAPI.updateDailyMealCosts(hallId, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['daily-meal-config'] });
            toast.success('Daily costs updated');
        },
        onError: (error: any) => toast.error(error.response?.data?.error || 'Failed to update')
    });

    const handleSaveGlobal = (e: React.FormEvent) => {
        e.preventDefault();
        updateConfigMutation.mutate(formConfig);
    };

    return (
        <>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
                onClick={onClose}
            />
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                drag
                dragConstraints={{ left: -100, right: 100, top: -100, bottom: 100 }}
                className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-2xl bg-[#0f172a] border border-white/10 rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col max-h-[90vh]"
            >
                <div className="flex justify-between items-center p-6 border-b border-white/5 bg-white/5">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <Settings className="w-5 h-5 text-cyan-400" />
                        Hall Configuration
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex border-b border-white/5">
                    <button
                        onClick={() => setActiveTab('global')}
                        className={`flex-1 py-3 text-sm font-bold border-b-2 transition-colors ${activeTab === 'global' ? 'border-cyan-400 text-cyan-400 bg-cyan-400/5' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        Global Defaults
                    </button>
                    <button
                        onClick={() => setActiveTab('daily')}
                        className={`flex-1 py-3 text-sm font-bold border-b-2 transition-colors ${activeTab === 'daily' ? 'border-emerald-400 text-emerald-400 bg-emerald-400/5' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        Daily Pricing
                    </button>
                </div>

                <div className="p-6 overflow-y-auto">
                    {activeTab === 'global' ? (
                        <form onSubmit={handleSaveGlobal} className="space-y-6">
                            <div className="grid grid-cols-3 gap-4">
                                <CostInput
                                    label="Breakfast"
                                    value={currentConfig.breakfastCost}
                                    onChange={(v) => setFormConfig({ ...currentConfig, breakfastCost: v })}
                                />
                                <CostInput
                                    label="Lunch"
                                    value={currentConfig.lunchCost}
                                    onChange={(v) => setFormConfig({ ...currentConfig, lunchCost: v })}
                                />
                                <CostInput
                                    label="Dinner"
                                    value={currentConfig.dinnerCost}
                                    onChange={(v) => setFormConfig({ ...currentConfig, dinnerCost: v })}
                                />
                            </div>

                            <div className="space-y-4 pt-4 border-t border-white/5">
                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-2 font-mono uppercase tracking-tighter">Monthly Hall Charge</label>
                                    <input
                                        type="number"
                                        value={currentConfig.hallCharge}
                                        onChange={(e) => setFormConfig({ ...currentConfig, hallCharge: parseInt(e.target.value) || 0 })}
                                        className="input-field"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="block text-sm font-medium text-gray-400 font-mono uppercase tracking-tighter">Other Charges (Addons)</label>
                                    {Object.entries(currentConfig.otherCharges as Record<string, number>).map(([key, val], idx) => (
                                        <div key={idx} className="flex gap-2">
                                            <input type="text" value={key} disabled className="input-field flex-1 opacity-50" />
                                            <input
                                                type="number"
                                                value={val}
                                                onChange={(e) => {
                                                    const newCharges = { ...(currentConfig.otherCharges as object), [key]: parseInt(e.target.value) || 0 };
                                                    setFormConfig({ ...currentConfig, otherCharges: newCharges });
                                                }}
                                                className="input-field w-24"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const newCharges = { ...(currentConfig.otherCharges as any) };
                                                    delete newCharges[key];
                                                    setFormConfig({ ...currentConfig, otherCharges: newCharges });
                                                }}
                                                className="p-3 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const name = prompt('Enter charge name (e.g. WiFi, Laundry):');
                                            if (name) {
                                                const newCharges = { ...(currentConfig.otherCharges as any), [name]: 0 };
                                                setFormConfig({ ...currentConfig, otherCharges: newCharges });
                                            }
                                        }}
                                        className="text-xs text-cyan-400 flex items-center gap-1 hover:text-white mt-2"
                                    >
                                        <Plus className="w-3 h-3" /> Add Charge
                                    </button>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={updateConfigMutation.isPending}
                                className="btn-primary w-full flex items-center justify-center gap-2"
                            >
                                {updateConfigMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                                Save Global Changes
                            </button>
                        </form>
                    ) : (
                        <div className="space-y-6">
                            <div className="flex items-center justify-between bg-emerald-500/10 p-4 rounded-xl border border-emerald-500/20">
                                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                    <Calendar className="w-4 h-4 text-emerald-400" />
                                    Select Date
                                </h3>
                                <input
                                    type="date"
                                    value={dailyDate}
                                    onChange={(e) => setDailyDate(e.target.value)}
                                    className="bg-slate-900 border border-white/10 text-white text-sm rounded-lg p-2"
                                />
                            </div>

                            {dailyForm && (
                                <div className="grid grid-cols-3 gap-4">
                                    <CostInput
                                        label="Breakfast"
                                        value={dailyForm.breakfastCost}
                                        onChange={(v) => setDailyForm({ ...dailyForm, breakfastCost: v })}
                                    />
                                    <CostInput
                                        label="Lunch"
                                        value={dailyForm.lunchCost}
                                        onChange={(v) => setDailyForm({ ...dailyForm, lunchCost: v })}
                                    />
                                    <CostInput
                                        label="Dinner"
                                        value={dailyForm.dinnerCost}
                                        onChange={(v) => setDailyForm({ ...dailyForm, dinnerCost: v })}
                                    />
                                </div>
                            )}

                            <div className="p-4 rounded-xl bg-orange-500/10 border border-orange-500/20">
                                <p className="text-xs text-orange-200">
                                    <strong>Note:</strong> Changing costs for a specific date will override the global default for that day. This is useful for special feasts or holidays.
                                </p>
                            </div>

                            <button
                                onClick={() => updateDailyMutation.mutate({ ...dailyForm, date: dailyDate })}
                                disabled={updateDailyMutation.isPending}
                                className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-all flex items-center justify-center gap-2"
                            >
                                {updateDailyMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                                Optimize Daily Costs
                            </button>
                        </div>
                    )}
                </div>
            </motion.div>
        </>
    );
}

function CostInput({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
    return (
        <div>
            <label className="block text-[10px] font-bold text-gray-500 mb-1 uppercase tracking-widest">{label}</label>
            <div className="relative">
                <DollarSign className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-500" />
                <input
                    type="number"
                    value={value}
                    onChange={(e) => onChange(parseInt(e.target.value) || 0)}
                    className="input-field pl-7 py-2 text-sm"
                />
            </div>
        </div>
    );
}
