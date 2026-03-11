import {
    TrendingUp,
    Clock,
    CheckCircle2,
    AlertCircle,
    ArrowUpRight
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface FinancialOverviewProps {
    data: {
        pending: { count: number; amount: number };
        verified: { count: number; amount: number };
        collectionRate: number;
        outstanding: number;
    };
}

export default function FinancialOverview({ data }: FinancialOverviewProps) {
    const totalPotential = data.verified.amount + data.pending.amount;
    const verifiedPercent = totalPotential > 0 ? (data.verified.amount / totalPotential) * 100 : 0;
    const pendingPercent = totalPotential > 0 ? (data.pending.amount / totalPotential) * 100 : 0;

    // SVG Pie Chart logic
    const radius = 40;
    const circumference = 2 * Math.PI * radius;
    const verifiedOffset = circumference - (verifiedPercent / 100) * circumference;

    return (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Main Stats Card */}
            <div className="xl:col-span-2 glass-card p-8 border-l-4 border-emerald-500 overflow-hidden relative">
                <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 blur-[100px] rounded-full -z-10" />

                <div className="flex flex-col md:flex-row justify-between gap-8 h-full">
                    <div className="space-y-6">
                        <div>
                            <h3 className="text-sm font-black text-emerald-400 uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
                                <TrendingUp size={16} />
                                Revenue Summary
                            </h3>
                            <div className="flex items-baseline gap-4">
                                <span className="text-6xl font-black text-white tracking-tighter">
                                    {formatCurrency(data.verified.amount)}
                                </span>
                                <div className="flex flex-col">
                                    <span className="text-emerald-500 font-bold text-xs uppercase flex items-center gap-1">
                                        <ArrowUpRight size={14} />
                                        Received
                                    </span>
                                    <span className="text-gray-500 text-[10px] font-bold uppercase tracking-widest">Total Verified</span>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-8 pt-6 border-t border-white/5">
                            <div className="space-y-1">
                                <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest">Outstanding</p>
                                <p className="text-2xl font-bold text-white tracking-tight">{formatCurrency(data.pending.amount)}</p>
                                <p className="text-[10px] text-gray-500 font-medium">Pending Verification</p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-[10px] font-black text-cyan-500 uppercase tracking-widest">Collection Rate</p>
                                <div className="flex items-center gap-3">
                                    <p className="text-2xl font-bold text-white tracking-tight">{data.collectionRate}%</p>
                                    <div className="w-16 h-1.5 bg-white/5 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-cyan-500 shadow-[0_0_10px_#06b6d4]"
                                            style={{ width: `${data.collectionRate}%` }}
                                        />
                                    </div>
                                </div>
                                <p className="text-[10px] text-gray-500 font-medium">Verified vs Total</p>
                            </div>
                        </div>
                    </div>

                    {/* Chart Section */}
                    <div className="flex flex-col items-center justify-center p-6 bg-slate-900/40 rounded-3xl border border-white/5 shadow-inner min-w-[240px]">
                        <div className="relative w-40 h-40 flex items-center justify-center mb-6">
                            <svg className="w-full h-full transform -rotate-90">
                                {/* Background circle */}
                                <circle
                                    cx="80"
                                    cy="80"
                                    r={radius}
                                    fill="transparent"
                                    stroke="currentColor"
                                    strokeWidth="12"
                                    className="text-white/5"
                                />
                                {/* Verified segment */}
                                <circle
                                    cx="80"
                                    cy="80"
                                    r={radius}
                                    fill="transparent"
                                    stroke="currentColor"
                                    strokeWidth="12"
                                    strokeDasharray={circumference}
                                    strokeDashoffset={verifiedOffset}
                                    strokeLinecap="round"
                                    className="text-emerald-500 drop-shadow-[0_0_8px_rgba(16,185,129,0.5)] transition-all duration-1000"
                                />
                                {/* Pending segment */}
                                <circle
                                    cx="80"
                                    cy="80"
                                    r={radius}
                                    fill="transparent"
                                    stroke="currentColor"
                                    strokeWidth="8"
                                    strokeDasharray={circumference}
                                    style={{
                                        strokeDashoffset: circumference - (pendingPercent / 100) * circumference,
                                        transform: `rotate(${(verifiedPercent / 100) * 360}deg)`,
                                        transformOrigin: '80px 80px'
                                    }}
                                    strokeLinecap="round"
                                    className="text-amber-500/50"
                                />
                            </svg>
                            <div className="absolute flex flex-col items-center">
                                <span className="text-2xl font-black text-white tracking-tighter">{data.collectionRate}%</span>
                                <span className="text-[8px] font-black text-gray-500 uppercase tracking-widest">Efficiency</span>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 w-full gap-3">
                            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
                                    <span className="text-gray-400">Verified</span>
                                </div>
                                <span className="text-white">{Math.round(verifiedPercent)}%</span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-amber-500/50" />
                                    <span className="text-gray-400">Pending</span>
                                </div>
                                <span className="text-white">{Math.round(pendingPercent)}%</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Quick Insights Card */}
            <div className="glass-card p-8 border-l-4 border-amber-500 flex flex-col justify-between">
                <div className="space-y-6">
                    <h3 className="text-sm font-black text-amber-500 uppercase tracking-[0.2em] flex items-center gap-2">
                        <AlertCircle size={16} />
                        Financial Health
                    </h3>

                    <div className="space-y-4">
                        <div className="p-4 rounded-2xl bg-white/5 border border-white/5 group hover:bg-white/10 transition-colors">
                            <div className="flex items-center justify-between mb-2">
                                <div className="p-2 bg-amber-500/10 rounded-lg">
                                    <Clock size={16} className="text-amber-500" />
                                </div>
                                <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Awaiting Verification</span>
                            </div>
                            <p className="text-2xl font-bold text-white tracking-tight">{data.pending.count}</p>
                            <p className="text-[10px] text-gray-500 font-medium">Payment requests processed</p>
                        </div>

                        <div className="p-4 rounded-2xl bg-white/5 border border-white/5 group hover:bg-white/10 transition-colors">
                            <div className="flex items-center justify-between mb-2">
                                <div className="p-2 bg-emerald-500/10 rounded-lg">
                                    <CheckCircle2 size={16} className="text-emerald-500" />
                                </div>
                                <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Successful Flows</span>
                            </div>
                            <p className="text-2xl font-bold text-white tracking-tight">{data.verified.count}</p>
                            <p className="text-[10px] text-gray-500 font-medium">Verified transactions</p>
                        </div>
                    </div>
                </div>

                <div className="pt-6 border-t border-white/5 text-[10px] text-gray-500 font-medium leading-relaxed">
                    <span className="text-amber-500 font-black">Note:</span> Revenue figures represent the sum of all monthly bills verified through student payment submissions.
                </div>
            </div>
        </div>
    );
}
