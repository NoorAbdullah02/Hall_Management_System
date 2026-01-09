import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'react-qr-code';
import { Clock, CheckCircle2, XCircle, RefreshCw, Calendar } from 'lucide-react';
import { mealsAPI } from '@/lib/api';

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
}

export default function StudentMealQR() {
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [selectedMeal, setSelectedMeal] = useState<'breakfast' | 'lunch' | 'dinner'>('lunch');
    const [qrData, setQrData] = useState<MealQRData | null>(null);
    const [mealStatus, setMealStatus] = useState<MealStatusData | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [timeRemaining, setTimeRemaining] = useState<string>('');

    const mealTypes = [
        { value: 'breakfast', label: 'Breakfast', icon: '🌅', time: '7:00 AM - 9:00 AM' },
        { value: 'lunch', label: 'Lunch', icon: '🍱', time: '12:00 PM - 2:00 PM' },
        { value: 'dinner', label: 'Dinner', icon: '🍽️', time: '7:00 PM - 9:00 PM' },
    ];

    // Fetch meal status on load
    useEffect(() => {
        fetchMealStatus();
    }, [selectedDate, selectedMeal]);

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
            // Verify if res.data exists before accessing
            if (res?.data) {
                const data = res.data;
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
        setLoading(true);
        setError(null);

        try {
            const res = await mealsAPI.generateStudentQR({
                date: selectedDate,
                mealType: selectedMeal,
            });

            const data = res.data;
            setQrData(data);
            setError(null);
            // Refresh status to show new state
            fetchMealStatus();
        } catch (err: any) {
            setError(err.response?.data?.error || err.message || 'Failed to generate QR code');
            setQrData(null);
        } finally {
            setLoading(false);
        }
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
                            {mealTypes.map((meal) => (
                                <button
                                    key={meal.value}
                                    onClick={() => setSelectedMeal(meal.value as any)}
                                    className={`p-3 rounded-xl border transition-all ${selectedMeal === meal.value
                                        ? 'bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border-cyan-500'
                                        : 'bg-white/5 border-white/10 hover:border-white/20'
                                        }`}
                                >
                                    <div className="text-2xl mb-1">{meal.icon}</div>
                                    <div className="text-xs text-gray-300">{meal.label}</div>
                                </button>
                            ))}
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
                            <div className="inline-block p-6 bg-white rounded-2xl shadow-lg">
                                <img src={qrData.qrCode} alt="Meal QR Code" className="w-64 h-64" />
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
                                    disabled={loading}
                                    className="px-8 py-3 bg-gradient-to-r from-cyan-500 to-purple-500 hover:from-cyan-600 hover:to-purple-600 rounded-xl font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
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
        </div>
    );
}
