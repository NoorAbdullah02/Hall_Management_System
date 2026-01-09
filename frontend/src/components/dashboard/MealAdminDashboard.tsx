import React, { useState } from 'react';
import { useAuthStore } from '@/store/authStore';
import { motion } from 'framer-motion';
import { QrCode, Calendar, DollarSign, Utensils } from 'lucide-react';
import MealAdminScanner from '@/components/meal/MealAdminScanner';
import MealScheduleManager from '@/components/meal/MealScheduleManager';

export default function MealAdminDashboard() {
    const { user } = useAuthStore();
    const [activeTab, setActiveTab] = useState<'scan' | 'manage-menu' | 'costs'>('scan');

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
                            Menu Planner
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
                </div>
            </header>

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

                {activeTab === 'costs' && (
                    <div className="glass-card p-8 flex flex-col items-center justify-center text-gray-400 min-h-[400px]">
                        <DollarSign className="w-16 h-16 mb-4 opacity-20" />
                        <h3 className="text-xl font-semibold text-white mb-2">Daily Cost Management</h3>
                        <p className="max-w-md text-center">Use the "Daily Meal Costs" page in the sidebar for full cost management features.</p>
                    </div>
                )}
            </motion.div>
        </div>
    );
}
