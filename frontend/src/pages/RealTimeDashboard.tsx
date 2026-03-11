import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
    Building2,
    UtensilsCrossed,
    AlertCircle,
    CreditCard,
    Activity,
    TrendingUp,
    TrendingDown,
    CheckCircle2,
    RefreshCw,
    Brain,
} from 'lucide-react';

interface DashboardMetrics {
    hallStatus: {
        totalHalls: number;
        totalFloors: number;
        totalRooms: number;
        occupiedSeats: number;
        vacantSeats: number;
        occupancyRate: number;
        status: string;
    };
    mealUsage: {
        mealsOnToday: number;
        mealsScannedToday: number;
        mealsPendingToday: number;
        utilizationRate: number;
        byType: Record<string, { total: number; scanned: number }>;
    };
    complaints: {
        pending: number;
        byStatus: Record<string, number>;
        urgentCount: number;
    };
    payments: {
        pending: { count: number; amount: number };
        verified: { count: number; amount: number };
        collectionRate: number;
        outstanding: number;
    };
    systemHealth: {
        overallScore: number;
        status: string;
        uptime: number;
        memoryUsage: number;
    };
}

export default function RealTimeDashboard() {
    const { data: metrics, isLoading, refetch } = useQuery({
        queryKey: ['dashboard-metrics'],
        queryFn: async () => {
            const token = localStorage.getItem('token');
            const res = await fetch('http://localhost:3001/api/dashboard/metrics', {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) throw new Error('Failed to fetch metrics');
            const data = await res.json();
            return data.data as DashboardMetrics;
        },
        refetchInterval: 30000, // Refresh every 30 seconds
    });

    const { data: predictions } = useQuery({
        queryKey: ['ai-predictions'],
        queryFn: async () => {
            const token = localStorage.getItem('token');
            const res = await fetch('http://localhost:3001/api/ai/predictions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ predictionType: 'all' }),
            });
            if (!res.ok) throw new Error('Failed to fetch predictions');
            return res.json();
        },
        refetchInterval: 300000, // Refresh every 5 minutes
    });

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-96">
                <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
                        Real-Time Dashboard
                    </h1>
                    <p className="text-gray-400 mt-1">Live operational metrics and AI predictions</p>
                </div>
                <button
                    onClick={() => refetch()}
                    className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-xl transition-all flex items-center gap-2"
                >
                    <RefreshCw className="w-4 h-4" />
                    Refresh
                </button>
            </div>

            {/* Main Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Hall Status */}
                <MetricCard
                    title="Hall Occupancy"
                    value={`${metrics?.hallStatus?.occupancyRate ?? 0}%`}
                    subtitle={`${metrics?.hallStatus?.occupiedSeats ?? 0}/${(metrics?.hallStatus?.occupiedSeats ?? 0) + (metrics?.hallStatus?.vacantSeats ?? 0)} seats`}
                    icon={Building2}
                    color="cyan"
                    trend={(metrics?.hallStatus?.occupancyRate ?? 0) > 85 ? 'up' : 'stable'}
                />

                {/* Meal Usage */}
                <MetricCard
                    title="Meal Usage Today"
                    value={`${metrics?.mealUsage?.mealsScannedToday ?? 0}/${metrics?.mealUsage?.mealsOnToday ?? 0}`}
                    subtitle={`${metrics?.mealUsage?.utilizationRate ?? 0}% utilized`}
                    icon={UtensilsCrossed}
                    color="green"
                    trend={(metrics?.mealUsage?.utilizationRate ?? 0) > 80 ? 'up' : 'down'}
                />

                {/* Pending Complaints */}
                <MetricCard
                    title="Pending Complaints"
                    value={metrics?.complaints?.pending || 0}
                    subtitle={`${metrics?.complaints?.urgentCount ?? 0} urgent`}
                    icon={AlertCircle}
                    color="orange"
                    trend={(metrics?.complaints?.pending ?? 0) > 10 ? 'up' : 'down'}
                    alert={(metrics?.complaints?.pending ?? 0) > 20}
                />

                {/* Pending Payments */}
                <MetricCard
                    title="Payment Collection"
                    value={`${metrics?.payments?.collectionRate ?? 0}%`}
                    subtitle={`৳${(metrics?.payments?.outstanding ?? 0).toLocaleString()} pending`}
                    icon={CreditCard}
                    color="purple"
                    trend={(metrics?.payments?.collectionRate ?? 0) > 80 ? 'up' : 'down'}
                />
            </div>

            {/* System Health */}
            <div className="glass-card p-6">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <Activity className="w-6 h-6 text-cyan-400" />
                        System Health Status
                    </h2>
                    <div
                        className={`px-4 py-2 rounded-full font-semibold ${(metrics?.systemHealth?.status ?? '') === 'excellent'
                            ? 'bg-green-500/20 text-green-400'
                            : (metrics?.systemHealth?.status ?? '') === 'good'
                                ? 'bg-cyan-500/20 text-cyan-400'
                                : 'bg-orange-500/20 text-orange-400'
                            }`}
                    >
                        {(metrics?.systemHealth?.status ?? 'UNKNOWN').toUpperCase()}
                    </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <HealthMetric
                        label="Overall Score"
                        value={`${metrics?.systemHealth?.overallScore ?? 0}/100`}
                        icon={CheckCircle2}
                        healthy={(metrics?.systemHealth?.overallScore ?? 0) > 80}
                    />
                    <HealthMetric
                        label="Uptime"
                        value={formatUptime(metrics?.systemHealth?.uptime || 0)}
                        icon={Activity}
                        healthy={true}
                    />
                    <HealthMetric
                        label="Memory Usage"
                        value={`${(metrics?.systemHealth?.memoryUsage ?? 0).toFixed(1)} MB`}
                        icon={Activity}
                        healthy={(metrics?.systemHealth?.memoryUsage ?? 0) < 500}
                    />
                    <HealthMetric
                        label="Database"
                        value="Connected"
                        icon={CheckCircle2}
                        healthy={true}
                    />
                </div>
            </div>

            {/* AI Predictions */}
            {predictions?.data && (
                <div className="glass-card p-6">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-6">
                        <Brain className="w-6 h-6 text-purple-400" />
                        AI-Powered Predictions
                    </h2>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Meal Count Prediction */}
                        <PredictionCard
                            title="Tomorrow's Meal Forecast"
                            data={predictions.data.mealCount}
                            type="meal"
                        />

                        {/* Unusual Behavior */}
                        <PredictionCard
                            title="Unusual Behavior Detected"
                            data={predictions.data.unusualBehavior}
                            type="behavior"
                        />

                        {/* Complaint-Prone Floors */}
                        <PredictionCard
                            title="High-Risk Floors"
                            data={predictions.data.complaintFloors}
                            type="complaints"
                        />

                        {/* Financial Defaulters */}
                        <PredictionCard
                            title="Payment Risk Assessment"
                            data={predictions.data.financialDefaulters}
                            type="financial"
                        />
                    </div>
                </div>
            )}

            {/* Detailed Breakdowns */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Meal Breakdown */}
                <div className="glass-card p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">Meal Usage Breakdown</h3>
                    <div className="space-y-3">
                        {Object.entries(metrics?.mealUsage?.byType || {}).map(([meal, data]: any) => (
                            <div key={meal} className="space-y-1">
                                <div className="flex justify-between text-sm">
                                    <span className="text-gray-400 capitalize">{meal}</span>
                                    <span className="text-white font-semibold">
                                        {data.scanned}/{data.total}
                                    </span>
                                </div>
                                <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                                    <div
                                        className={`h-full rounded-full ${meal === 'breakfast'
                                            ? 'bg-yellow-500'
                                            : meal === 'lunch'
                                                ? 'bg-green-500'
                                                : 'bg-purple-500'
                                            }`}
                                        style={{ width: `${data.total > 0 ? (data.scanned / data.total) * 100 : 0}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Complaint Status */}
                <div className="glass-card p-6">
                    <h3 className="text-lg font-semibold text-white mb-4">Complaint Status</h3>
                    <div className="space-y-3">
                        {Object.entries(metrics?.complaints?.byStatus || {}).map(([status, count]: any) => (
                            <div key={status} className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                                <span className="text-gray-400 capitalize">{status.replace('_', ' ')}</span>
                                <span className="text-white font-semibold text-lg">{count}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

function MetricCard({ title, value, subtitle, icon: Icon, color, trend, alert }: any) {
    const colors: Record<string, string> = {
        cyan: 'from-cyan-500 to-blue-500',
        green: 'from-green-500 to-emerald-500',
        orange: 'from-orange-500 to-red-500',
        purple: 'from-purple-500 to-pink-500',
    };

    return (
        <motion.div
            whileHover={{ y: -5 }}
            className={`glass-card p-6 border-l-4 ${alert ? 'border-l-red-500' : `border-l-${color}-500`
                }`}
        >
            <div className="flex items-start justify-between mb-4">
                <div className={`p-3 rounded-xl bg-gradient-to-br ${colors[color]} bg-opacity-20`}>
                    <Icon className="w-6 h-6 text-white" />
                </div>
                {trend === 'up' ? (
                    <TrendingUp className="w-5 h-5 text-green-400" />
                ) : trend === 'down' ? (
                    <TrendingDown className="w-5 h-5 text-red-400" />
                ) : null}
            </div>
            <h3 className="text-sm text-gray-400 mb-1">{title}</h3>
            <p className="text-3xl font-bold text-white mb-1">{value}</p>
            <p className="text-xs text-gray-500">{subtitle}</p>
        </motion.div>
    );
}

function HealthMetric({ label, value, icon: Icon, healthy }: any) {
    return (
        <div className="bg-white/5 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
                <Icon className={`w-4 h-4 ${healthy ? 'text-green-400' : 'text-red-400'}`} />
                <span className="text-xs text-gray-400">{label}</span>
            </div>
            <p className="text-lg font-semibold text-white">{value}</p>
        </div>
    );
}

function PredictionCard({ title, data, type }: any) {
    return (
        <div className="bg-white/5 rounded-xl p-4 border border-white/10">
            <h4 className="font-semibold text-white mb-3">{title}</h4>
            {type === 'meal' && (
                <div className="space-y-2">
                    <p className="text-2xl font-bold text-cyan-400">{data.totalPredicted} meals</p>
                    <p className="text-sm text-gray-400">{data.dayOfWeek}</p>
                    <div className="grid grid-cols-3 gap-2 mt-3">
                        {Object.entries(data.predictions).map(([meal, pred]: any) => (
                            <div key={meal} className="bg-white/5 rounded-lg p-2 text-center">
                                <p className="text-xs text-gray-400 capitalize">{meal}</p>
                                <p className="text-lg font-bold text-white">{pred.predictedCount}</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
            {type === 'behavior' && (
                <div>
                    <p className="text-2xl font-bold text-orange-400">{data.anomaliesDetected} anomalies</p>
                    <p className="text-sm text-gray-400 mt-1">
                        From {data.totalStudentsAnalyzed} students analyzed
                    </p>
                </div>
            )}
            {type === 'complaints' && (
                <div>
                    <p className="text-2xl font-bold text-red-400">{data.highRiskFloors} high-risk floors</p>
                    <p className="text-sm text-gray-400 mt-1">Require immediate attention</p>
                </div>
            )}
            {type === 'financial' && (
                <div>
                    <p className="text-2xl font-bold text-yellow-400">{data.atRiskStudents} at risk</p>
                    <p className="text-sm text-gray-400 mt-1">Payment follow-up needed</p>
                </div>
            )}
        </div>
    );
}

function formatUptime(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    if (days > 0) return `${days}d ${hours}h`;
    return `${hours}h`;
}
