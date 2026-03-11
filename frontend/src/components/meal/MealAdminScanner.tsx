import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { Scan, CheckCircle2, XCircle, TrendingUp, Users, Clock, Loader2 } from 'lucide-react';
import { mealsAPI } from '@/lib/api';

interface ScanResult {
    success: boolean;
    student?: {
        id: string;
        name: string;
    };
    meal?: {
        type: string;
        date: string;
    };
    scannedAt?: string;
    error?: string;
}

interface ScanStats {
    breakfast: number;
    lunch: number;
    dinner: number;
    total: number;
    recentScans: Array<{
        mealType: string;
        studentName: string;
        scannedAt: string;
    }>;
}

export default function MealAdminScanner() {
    const [scanning, setScanning] = useState(false);
    const [result, setResult] = useState<ScanResult | null>(null);
    const [manualToken, setManualToken] = useState('');
    const [stats, setStats] = useState<ScanStats | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchStats();
        const interval = setInterval(fetchStats, 30000); // Refresh every 30 seconds
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (scanning) {
            const scanner = new Html5QrcodeScanner(
                'qr-reader',
                {
                    fps: 10,
                    qrbox: { width: 300, height: 300 },
                    aspectRatio: 1.0,
                },
                false
            );

            scanner.render(onScanSuccess, onScanError);

            return () => {
                scanner.clear().catch(console.error);
            };
        }
    }, [scanning]);

    const onScanSuccess = async (decodedText: string) => {
        setScanning(false);
        await validateQR(decodedText);
    };

    const onScanError = (_error: any) => {
        // Ignore scan errors, they happen frequently during scanning
    };

    const fetchStats = async () => {
        try {
            const res = await mealsAPI.getScanStats();
            if (res.data) {
                setStats(res.data);
            }
        } catch (err) {
            console.error('Failed to fetch stats:', err);
        }
    };

    const validateQR = async (qrData: string) => {
        setLoading(true);
        setResult(null);

        try {
            const res = await mealsAPI.scanStudentQR(qrData);

            if (res.data.success) {
                setResult({
                    success: true,
                    student: res.data.student,
                    meal: res.data.meal,
                    scannedAt: res.data.scannedAt,
                });
                fetchStats(); // Refresh stats
            } else {
                setResult({
                    success: false,
                    error: res.data.error || 'Validation failed',
                });
            }
        } catch (err: any) {
            setResult({
                success: false,
                error: err.response?.data?.error || err.message || 'Network error',
            });
        } finally {
            setLoading(false);
            // Auto-clear result after 5 seconds
            setTimeout(() => setResult(null), 5000);
        }
    };

    const handleManualSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (manualToken.trim()) {
            validateQR(manualToken);
            setManualToken('');
        }
    };

    return (
        <div className="max-w-6xl mx-auto p-6 space-y-6">
            {/* Header */}
            <div className="text-center">
                <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
                    Meal Scanner
                </h1>
                <p className="text-gray-400 mt-2">Scan student QR codes for meal collection</p>
            </div>

            {/* Statistics Dashboard */}
            {stats && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="backdrop-blur-xl bg-gradient-to-br from-cyan-500/10 to-cyan-500/5 border border-cyan-500/20 rounded-xl p-6">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-cyan-400 text-sm font-medium">Breakfast</span>
                            <span className="text-2xl">🌅</span>
                        </div>
                        <p className="text-3xl font-bold text-white">{stats.breakfast}</p>
                    </div>
                    <div className="backdrop-blur-xl bg-gradient-to-br from-orange-500/10 to-orange-500/5 border border-orange-500/20 rounded-xl p-6">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-orange-400 text-sm font-medium">Lunch</span>
                            <span className="text-2xl">🍱</span>
                        </div>
                        <p className="text-3xl font-bold text-white">{stats.lunch}</p>
                    </div>
                    <div className="backdrop-blur-xl bg-gradient-to-br from-purple-500/10 to-purple-500/5 border border-purple-500/20 rounded-xl p-6">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-purple-400 text-sm font-medium">Dinner</span>
                            <span className="text-2xl">🍽️</span>
                        </div>
                        <p className="text-3xl font-bold text-white">{stats.dinner}</p>
                    </div>
                    <div className="backdrop-blur-xl bg-gradient-to-br from-green-500/10 to-green-500/5 border border-green-500/20 rounded-xl p-6">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-green-400 text-sm font-medium">Total Today</span>
                            <Users className="w-6 h-6 text-green-400" />
                        </div>
                        <p className="text-3xl font-bold text-white">{stats.total}</p>
                    </div>
                </div>
            )}

            <div className="grid md:grid-cols-2 gap-6">
                {/* Scanner Section */}
                <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6 shadow-2xl">
                    <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
                        <Scan className="w-6 h-6 text-cyan-400" />
                        QR Scanner
                    </h2>

                    {!scanning ? (
                        <div className="space-y-4">
                            <button
                                onClick={() => setScanning(true)}
                                className="w-full py-4 bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-600 hover:to-purple-600 rounded-xl font-semibold transition-all"
                            >
                                <Scan className="inline w-5 h-5 mr-2" />
                                Start Camera Scanner
                            </button>

                            {/* Manual Input */}
                            <form onSubmit={handleManualSubmit} className="space-y-3">
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={manualToken}
                                        onChange={(e) => setManualToken(e.target.value)}
                                        placeholder="Enter 10-char token (e.g. ABCD1-EFGH2)"
                                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 transition-all font-mono uppercase tracking-wider"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={!manualToken.trim() || loading}
                                    className="w-full py-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                >
                                    {loading ? (
                                        <>
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                            Validating...
                                        </>
                                    ) : (
                                        'Validate Token'
                                    )}
                                </button>
                            </form>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div id="qr-reader" className="rounded-xl overflow-hidden"></div>
                            <button
                                onClick={() => setScanning(false)}
                                className="w-full py-3 bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 rounded-xl font-semibold transition-all"
                            >
                                Stop Scanner
                            </button>
                        </div>
                    )}

                    {/* Scan Result */}
                    <AnimatePresence>
                        {result && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                className={`mt-4 p-4 rounded-xl border ${result.success
                                    ? 'bg-green-500/10 border-green-500/50'
                                    : 'bg-red-500/10 border-red-500/50'
                                    }`}
                            >
                                {result.success ? (
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2 text-green-400 font-semibold">
                                            <CheckCircle2 className="w-5 h-5" />
                                            Meal Scanned Successfully!
                                        </div>
                                        <div className="text-sm text-gray-300 space-y-1">
                                            <p>
                                                <strong className="text-white">Student:</strong> {result.student?.name}
                                            </p>
                                            <p>
                                                <strong className="text-white">Meal:</strong>{' '}
                                                {(result.meal?.type || '').charAt(0).toUpperCase() + (result.meal?.type || '').slice(1)}
                                            </p>
                                            <p>
                                                <strong className="text-white">Time:</strong>{' '}
                                                {result.scannedAt && new Date(result.scannedAt).toLocaleTimeString()}
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex items-start gap-2 text-red-400">
                                        <XCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                                        <div>
                                            <p className="font-semibold">Validation Failed</p>
                                            <p className="text-sm text-gray-300 mt-1">{result.error}</p>
                                        </div>
                                    </div>
                                )}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Recent Scans */}
                <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6 shadow-2xl">
                    <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
                        <Clock className="w-6 h-6 text-purple-400" />
                        Recent Scans
                    </h2>

                    {stats?.recentScans && stats.recentScans.length > 0 ? (
                        <div className="space-y-2 max-h-96 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                            {stats.recentScans.map((scan, index) => (
                                <motion.div
                                    key={index}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: index * 0.05 }}
                                    className="p-3 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-all"
                                >
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="font-medium text-white">{scan.studentName}</p>
                                            <p className="text-sm text-gray-400">
                                                {scan.mealType.charAt(0).toUpperCase() + scan.mealType.slice(1)}
                                            </p>
                                        </div>
                                        <div className="text-right text-xs text-gray-400">
                                            {new Date(scan.scannedAt).toLocaleTimeString()}
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-12 text-gray-500">
                            <TrendingUp className="w-12 h-12 mx-auto mb-3 opacity-50" />
                            <p>No scans yet today</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Instructions */}
            <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
                <h3 className="font-semibold text-white mb-3">📋 Scanner Instructions</h3>
                <ul className="space-y-2 text-sm text-gray-300">
                    <li>1. Click "Start Camera Scanner" to activate QR code scanning</li>
                    <li>2. Position the student's QR code within the frame</li>
                    <li>3. The system will automatically validate and record the meal collection</li>
                    <li>4. Alternatively, use manual token input for offline QR codes</li>
                    <li>5. Students will receive email confirmation upon successful scan</li>
                </ul>
            </div>
        </div>
    );
}
