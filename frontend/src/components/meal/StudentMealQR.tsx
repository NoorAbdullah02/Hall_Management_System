import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, CheckCircle2, XCircle, RefreshCw, Calendar } from 'lucide-react';
import { mealsAPI } from '@/lib/api';
import toast from 'react-hot-toast';
import { useQuery } from '@tanstack/react-query';
import { formatLocalDate } from '@/lib/utils';

interface MealQRData {
    qrCode: string;
    qrToken: string;
    expiresAt: string;
    mealDetails: {
        type: string;
        date: string;
        status: string;
    };
}

interface MealStatusData {
    hasMeal: boolean;
    status: 'on' | 'off';
    isScanned: boolean;
    scannedAt?: string;
    qr?: {
        qrCode: string;
        qrToken: string;
        expiresAt: string;
        isExpired: boolean;
    };
    activeMeal?: {
        type: string;
        displayName: string;
        minutesRemaining: number;
        timeWindow: string;
    };
    nextMeal?: {
        type: string;
        displayName: string;
        startsIn: number;
        timeWindow: string;
    };
}

export default function StudentMealQR() {
    const [selectedDate, setSelectedDate] = useState(formatLocalDate(new Date())); // YYYY-MM-DD format in local time
    const [selectedMeal, setSelectedMeal] = useState<'breakfast' | 'lunch' | 'dinner'>('lunch');
    const [qrData, setQrData] = useState<MealQRData | null>(null);
    const [mealStatus, setMealStatus] = useState<MealStatusData | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [timeRemaining, setTimeRemaining] = useState<string>('');

    const mealTypes = [
        { value: 'breakfast', label: 'Breakfast', icon: '🌅', time: '7:00 AM - 10:00 AM' },
        { value: 'lunch', label: 'Lunch', icon: '🍱', time: '1:00 PM - 3:00 PM' },
        { value: 'dinner', label: 'Dinner', icon: '🍽️', time: '7:00 PM - 9:30 PM' },
    ];

    // Fetch all meal statuses for the selected date
    const { data: allMealsData } = useQuery({
        queryKey: ['meals', 'student', 'status-all', selectedDate],
        queryFn: async () => {
            try {
                const results = await Promise.all(
                    mealTypes.map(meal =>
                        mealsAPI.getQR(selectedDate, meal.value)
                    )
                );
                return results.map(res => res?.data?.data);
            } catch (error) {
                console.error('Failed to fetch all meal statuses:', error);
                return [];
            }
        },
        refetchInterval: 5000,
    });

    // Get status for each meal type
    const mealStatusMap = useMemo(() => {
        const statusMap: Record<string, any> = {};
        if (allMealsData) {
            mealTypes.forEach((meal, index) => {
                statusMap[meal.value] = allMealsData[index];
            });
        }
        return statusMap;
    }, [allMealsData]);

    const getMealStatus = (mealType: string) => mealStatusMap[mealType];

    // Fetch meal status on load
    useEffect(() => {
        fetchMealStatus();
    }, [selectedDate, selectedMeal]);

    // Track if we've auto-selected the active meal on mount
    const [hasAutoSelected, setHasAutoSelected] = useState(false);

    useEffect(() => {
        if (!hasAutoSelected && mealStatus?.activeMeal) {
            setSelectedMeal(mealStatus.activeMeal.type as any);
            setHasAutoSelected(true);
        }
    }, [mealStatus, hasAutoSelected]);

    // Update countdown timer
    useEffect(() => {
        if (!qrData?.expiresAt) return;

        const interval = setInterval(() => {
            const now = new Date().getTime();
            const expiry = new Date(qrData.expiresAt).getTime();
            const diff = expiry - now;

            if (diff <= 0) {
                setTimeRemaining('Expired');
                clearInterval(interval);
            } else {
                const hours = Math.floor(diff / (1000 * 60 * 60));
                const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                const seconds = Math.floor((diff % (1000 * 60)) / 1000);
                setTimeRemaining(`${hours}h ${minutes}m ${seconds}s`);
            }
        }, 1000);

        return () => clearInterval(interval);
    }, [qrData]);

    const fetchMealStatus = async () => {
        try {
            const res = await mealsAPI.getQR(selectedDate, selectedMeal);
            if (res?.data?.success) {
                const data = res.data.data;
                setMealStatus(data);
                if (data.qr && !data.qr.isExpired) {
                    setQrData({
                        qrCode: data.qr.qrCode,
                        qrToken: data.qr.qrToken,
                        expiresAt: data.qr.expiresAt,
                        mealDetails: { type: selectedMeal, date: selectedDate, status: data.status },
                    });
                } else {
                    setQrData(null);
                }
            }
        } catch (err) {
            console.error('Failed to fetch meal status:', err);
        }
    };

    const generateQR = async () => {
        const mealStat = getMealStatus(selectedMeal);

        // Check if meal is OFF
        if (mealStat?.status === 'off' && !mealStat?.hasMeal) {
            toast.error(`${selectedMeal} is turned OFF. Please turn it ON first in Meal Management.`);
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const res = await mealsAPI.generateStudentQR({
                date: selectedDate,
                mealType: selectedMeal,
            });

            if (res.data?.success) {
                setQrData(res.data.data);
                setError(null);
                // Refresh status to show new state
                fetchMealStatus();
            } else {
                setError(res.data?.message || 'Failed to generate QR code');
                setQrData(null);
            }
        } catch (err: any) {
            setError(err.response?.data?.error || err.response?.data?.message || err.message || 'Failed to generate QR code');
            setQrData(null);
        } finally {
            setLoading(false);
        }
    };

    const formatMinutes = (minutes: number) => {
        if (minutes <= 0) return 'now';
        if (minutes === 1) return '1 minute';
        if (minutes < 60) return `${minutes}m`;

        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        return m === 0 ? `${h}h` : `${h}h ${m}m`;
    };

    const handleRefresh = () => {
        setQrData(null);
        fetchMealStatus();
    };

    return (
        <div className="max-w-4xl mx-auto p-6 space-y-6">
            {/* Header */}
            <div className="text-center">
                <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
                    My Meal QR Code
                </h1>
                <p className="text-gray-400 mt-2">Generate your meal token for collection</p>
            </div>

            {/* Date and Meal Selection */}
            <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6 shadow-2xl">
                <div className="grid md:grid-cols-2 gap-4">
                    {/* Date Picker */}
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                            <Calendar className="inline mr-2 w-4 h-4" />
                            Select Date
                        </label>
                        <input
                            type="date"
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 transition-all"
                        />
                    </div>

                    {/* Meal Type Selection */}
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Select Meal Type</label>
                        <div className="grid grid-cols-3 gap-2">
                            {mealTypes.map((meal) => {
                                const mealStat = getMealStatus(meal.value);
                                const isOff = mealStat?.status === 'off';
                                const isDisabled = isOff && !mealStat?.hasMeal;

                                return (
                                    <button
                                        key={meal.value}
                                        onClick={() => {
                                            if (isDisabled) {
                                                toast.error(`${meal.label} is turned OFF`);
                                                return;
                                            }
                                            setSelectedMeal(meal.value as any);
                                        }}
                                        disabled={isDisabled}
                                        className={`p-3 rounded-xl border transition-all ${isDisabled
                                            ? 'opacity-50 cursor-not-allowed bg-red-500/10 border-red-500/30'
                                            : selectedMeal === meal.value
                                                ? 'bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border-cyan-500'
                                                : 'bg-white/5 border-white/10 hover:border-white/20 cursor-pointer'
                                            }`}
                                        title={isDisabled ? `${meal.label} is OFF` : `Select ${meal.label}`}
                                    >
                                        <div className={`text-2xl mb-1 ${isDisabled ? 'opacity-50' : ''}`}>{meal.icon}</div>
                                        <div className="text-xs text-gray-300">{meal.label}</div>
                                        {isDisabled && <div className="text-[10px] text-red-400 mt-1">OFF</div>}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Meal Status Info */}
                {mealStatus && (
                    <div className="mt-4 p-4 rounded-xl bg-white/5 border border-white/10">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm text-gray-400">
                                    Meal Status:{' '}
                                    <span
                                        className={`font-semibold ${mealStatus.status === 'on' ? 'text-green-400' : 'text-red-400'
                                            }`}
                                    >
                                        {mealStatus.status.toUpperCase()}
                                    </span>
                                </p>
                                {mealStatus.isScanned && (
                                    <p className="text-sm text-gray-400 mt-1">
                                        <CheckCircle2 className="inline w-4 h-4 text-green-400 mr-1" />
                                        Collected at {new Date(mealStatus.scannedAt!).toLocaleString()}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* QR Code Display */}
            <AnimatePresence mode="wait">
                {qrData ? (
                    <motion.div
                        key="qr-card"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="backdrop-blur-xl bg-gradient-to-br from-cyan-500/10 to-purple-500/10 border border-cyan-500/30 rounded-2xl p-8 shadow-2xl"
                    >
                        <div className="text-center space-y-6">
                            {/* QR Code */}
                            <div className="inline-block p-6 bg-white rounded-2xl shadow-lg relative group">
                                <img src={qrData.qrCode} alt="Meal QR Code" className="w-64 h-64" />
                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-2xl">
                                    <p className="text-white text-sm font-medium">Scan to collect meal</p>
                                </div>
                            </div>

                            {/* Manual Token Display */}
                            <div className="space-y-2">
                                <p className="text-xs text-gray-400 uppercase tracking-widest font-bold">Manual Collection Token</p>
                                <div className="flex items-center justify-center gap-2">
                                    <div className="px-6 py-3 bg-white/5 border border-white/20 rounded-xl text-2xl font-mono font-bold text-white tracking-widest">
                                        {qrData.qrToken}
                                    </div>
                                    <button
                                        onClick={() => {
                                            navigator.clipboard.writeText(qrData.qrToken);
                                            toast.success('Token copied to clipboard!');
                                        }}
                                        className="p-3 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl text-cyan-400 transition-all active:scale-95"
                                        title="Copy Token"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></svg>
                                    </button>
                                </div>
                                <p className="text-[10px] text-gray-500 italic">One-time use only. Give this code to admin if QR scanning fails.</p>
                            </div>

                            {/* Timer */}
                            <div
                                className={`inline-flex items-center gap-2 px-6 py-3 rounded-full ${timeRemaining === 'Expired'
                                    ? 'bg-red-500/20 text-red-400'
                                    : 'bg-cyan-500/20 text-cyan-400'
                                    }`}
                            >
                                <Clock className="w-5 h-5" />
                                <span className="font-mono font-semibold">
                                    {timeRemaining === 'Expired' ? 'QR Code Expired' : `Expires in ${timeRemaining}`}
                                </span>
                            </div>

                            {/* Meal Details */}
                            <div className="space-y-2 text-sm text-gray-300">
                                <p>
                                    <strong className="text-white">Meal:</strong>{' '}
                                    {qrData.mealDetails.type.charAt(0).toUpperCase() + qrData.mealDetails.type.slice(1)}
                                </p>
                                <p>
                                    <strong className="text-white">Date:</strong>{' '}
                                    {new Date(qrData.mealDetails.date).toLocaleDateString()}
                                </p>
                            </div>

                            {/* Refresh Button */}
                            <button
                                onClick={handleRefresh}
                                className="px-6 py-2 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-all"
                            >
                                <RefreshCw className="inline w-4 h-4 mr-2" />
                                Refresh
                            </button>
                        </div>
                    </motion.div>
                ) : (
                    <motion.div
                        key="generate-card"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-8 text-center"
                    >
                        {error && (
                            <div className="mb-4 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 flex items-center justify-center gap-2">
                                <XCircle className="w-5 h-5" />
                                {error}
                            </div>
                        )}

                        {mealStatus?.isScanned ? (
                            <div className="space-y-4">
                                <CheckCircle2 className="w-16 h-16 text-green-400 mx-auto" />
                                <h3 className="text-xl font-semibold text-white">Meal Already Collected</h3>
                                <p className="text-gray-400">
                                    You collected this meal at {new Date(mealStatus.scannedAt!).toLocaleString()}
                                </p>
                            </div>
                        ) : mealStatus?.status === 'off' ? (
                            <div className="space-y-4">
                                <XCircle className="w-16 h-16 text-red-400 mx-auto" />
                                <h3 className="text-xl font-semibold text-white">Meal is Off</h3>
                                <p className="text-gray-400">You have turned off this meal for the selected date.</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-cyan-500 to-purple-500 flex items-center justify-center text-3xl">
                                    🎫
                                </div>
                                <h3 className="text-xl font-semibold text-white">Generate Your Meal QR Code</h3>
                                <p className="text-gray-400">
                                    Click below to generate your QR code for meal collection
                                </p>
                                <button
                                    onClick={generateQR}
                                    disabled={loading || (mealStatus?.activeMeal?.type !== selectedMeal)}
                                    className="px-8 py-3 bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-600 hover:to-purple-600 rounded-xl font-semibold transition-all disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed"
                                >
                                    {loading ? (
                                        <>
                                            <RefreshCw className="inline w-5 h-5 mr-2 animate-spin" />
                                            Generating...
                                        </>
                                    ) : (
                                        'Generate QR Code'
                                    )}
                                </button>
                                {mealStatus?.activeMeal && mealStatus.activeMeal.type !== selectedMeal && (
                                    <p className="text-sm text-orange-400 mt-2">
                                        You can only generate tokens for {mealStatus.activeMeal.displayName} right now.
                                    </p>
                                )}
                                {!mealStatus?.activeMeal && (
                                    <div className="text-sm space-y-3 mt-2 p-4 bg-amber-500/5 border border-amber-500/20 rounded-lg">
                                        <div className="flex items-center gap-2 text-amber-400">
                                            <Clock className="w-5 h-5" />
                                            <p className="font-semibold">No meal service right now</p>
                                        </div>
                                        {mealStatus?.nextMeal && (
                                            <>
                                                <div className="space-y-1">
                                                    <p className="text-gray-300">
                                                        <span className="font-semibold">{mealStatus.nextMeal.displayName}</span> arrives in{' '}
                                                        <span className="font-bold text-cyan-400">{formatMinutes(mealStatus.nextMeal.startsIn || 0)}</span>
                                                    </p>
                                                    <p className="text-xs text-gray-500">
                                                        Service hours: <span className="text-cyan-400 font-semibold">{mealStatus.nextMeal.timeWindow}</span>
                                                    </p>
                                                </div>
                                            </>
                                        )}
                                        {/* Meal Times Info */}
                                        <div className="border-t border-amber-500/20 pt-3 mt-3">
                                            <p className="text-xs font-semibold text-gray-400 mb-2">Daily Meal Schedule:</p>
                                            <div className="space-y-1 text-xs text-gray-300">
                                                <p>🌅 <span className="font-semibold">Breakfast:</span> 7:00 AM - 10:00 AM</p>
                                                <p>🍱 <span className="font-semibold">Lunch:</span> 1:00 PM - 3:00 PM</p>
                                                <p>🍽️ <span className="font-semibold">Dinner:</span> 7:00 PM - 9:30 PM</p>
                                            </div>
                                            <p className="text-[10px] text-gray-500 mt-2 italic">
                                                💡 <span className="font-semibold">Meal Admin</span> can open/close times for special cases
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>


            {/* Instructions */}
            <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
                <h3 className="font-semibold text-white mb-3">📋 Instructions</h3>
                <ul className="space-y-2 text-sm text-gray-300">
                    <li>1. Select the date and meal type for which you want to collect food</li>
                    <li>2. Click "Generate QR Code" to create your unique meal token</li>
                    <li>3. Show this QR code to the meal admin when collecting your meal</li>
                    <li>4. The QR code expires at the end of the meal time slot</li>
                    <li>5. You will receive an email confirmation once your meal is scanned</li>
                </ul>
            </div>

            {/* Meal Times Schedule */}
            <div className="backdrop-blur-xl bg-gradient-to-br from-cyan-500/10 to-blue-500/10 border border-cyan-500/30 rounded-2xl p-6">
                <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-cyan-400" />
                    Meal Service Hours
                </h3>
                <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-white/5 rounded-lg p-4 border border-cyan-500/20">
                            <p className="text-2xl mb-2">🌅</p>
                            <h4 className="font-bold text-cyan-400 mb-1">Breakfast</h4>
                            <p className="text-white font-semibold">7:00 AM - 10:00 AM</p>
                            <p className="text-xs text-gray-400 mt-1">3 hours available</p>
                        </div>
                        <div className="bg-white/5 rounded-lg p-4 border border-cyan-500/20">
                            <p className="text-2xl mb-2">🍱</p>
                            <h4 className="font-bold text-cyan-400 mb-1">Lunch</h4>
                            <p className="text-white font-semibold">1:00 PM - 3:00 PM</p>
                            <p className="text-xs text-gray-400 mt-1">2 hours available</p>
                        </div>
                        <div className="bg-white/5 rounded-lg p-4 border border-cyan-500/20">
                            <p className="text-2xl mb-2">🍽️</p>
                            <h4 className="font-bold text-cyan-400 mb-1">Dinner</h4>
                            <p className="text-white font-semibold">7:00 PM - 9:30 PM</p>
                            <p className="text-xs text-gray-400 mt-1">2.5 hours available</p>
                        </div>
                    </div>
                    <div className="bg-orange-500/10 border border-orange-500/30 rounded-lg p-4 mt-3">
                        <p className="text-sm text-orange-300 font-semibold mb-1">⚙️ Admin Override</p>
                        <p className="text-xs text-gray-300">
                            Meal Admins can open or extend meal times for special cases. If a meal is opened outside normal hours, you'll be able to generate QR codes during that time.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
