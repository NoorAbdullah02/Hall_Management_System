import { useState } from 'react';
import { QrCode, Building } from 'lucide-react';
import FloorManagement from '@/components/dashboard/FloorManagement';

export default function FloorAdminDashboard() {
    const [activeTab, setActiveTab] = useState<'rooms' | 'scan'>('rooms');

    return (
        <div className="space-y-6">
            <header className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">
                        Floor Admin Dashboard
                    </h1>
                    <p className="text-gray-400 mt-1">Manage assigned floors and assist with meal scanning</p>
                </div>
                <div className="flex bg-slate-800/50 p-1 rounded-xl border border-white/10">
                    <button
                        onClick={() => setActiveTab('rooms')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'rooms'
                            ? 'bg-cyan-500/20 text-cyan-400 shadow-lg shadow-cyan-500/10'
                            : 'text-gray-400 hover:text-white'
                            }`}
                    >
                        <span className="flex items-center gap-2">
                            <Building size={16} />
                            Floor Management
                        </span>
                    </button>
                    <button
                        onClick={() => setActiveTab('scan')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'scan'
                            ? 'bg-purple-500/20 text-purple-400 shadow-lg shadow-purple-500/10'
                            : 'text-gray-400 hover:text-white'
                            }`}
                    >
                        <span className="flex items-center gap-2">
                            <QrCode size={16} />
                            Meal Scanner
                        </span>
                    </button>
                </div>
            </header>

            {activeTab === 'rooms' && (
                <FloorManagement />
            )}

            {activeTab === 'scan' && (
                <MealAdminScanner />
            )}
        </div>
    );
}
