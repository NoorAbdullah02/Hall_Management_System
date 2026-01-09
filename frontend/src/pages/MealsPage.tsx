import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { UtensilsCrossed, QrCode, Loader2, Clock, Scan, Calendar, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { mealsAPI, hallsAPI, usersAPI } from '@/lib/api';
import { useAuthStore, canGenerateQR, canScanQR } from '@/store/authStore';
import { formatDateTime } from '@/lib/utils';

import Link from 'react-router-dom';
import MealAdminDashboard from '@/components/dashboard/MealAdminDashboard';
import { isAdmin } from '@/store/authStore';

export default function MealsPage() {
    const { user } = useAuthStore();
    const queryClient = useQueryClient();
    const [isGenerateOpen, setIsGenerateOpen] = useState(false);
    // ... existing state ...

    // If admin, show the full dashboard
    if (user && (isAdmin(user.role) || user.role === 'hall_admin' || user.role === 'meal_admin')) {
        return <MealAdminDashboard />;
    }

    // ... existing student logic ...
    const [isScanOpen, setIsScanOpen] = useState(false);
    const [newQR, setNewQR] = useState({ hallId: '', mealType: 'breakfast', expiryMinutes: 30 });
    const [scanData, setScanData] = useState({ qrData: '', studentId: '' });
    const [generatedQR, setGeneratedQR] = useState<string | null>(null);

    const { data: studentMealData } = useQuery({
        queryKey: ['student-meal-status'],
        queryFn: () => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            return mealsAPI.getStudentMealStatus(tomorrow.toISOString());
        },
        enabled: user?.role === 'student',
    });

    const toggleMutation = useMutation({
        mutationFn: (status: 'on' | 'off') => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            return mealsAPI.toggleStudentMeal({
                date: tomorrow.toISOString(),
                status
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['student-meal-status'] });
            toast.success('Meal status updated');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to toggle meal');
        }
    });

    const { data: qrData, isLoading } = useQuery({
        queryKey: ['meal-qr'],
        queryFn: () => mealsAPI.getQRCodes(),
    });

    const { data: hallsData } = useQuery({
        queryKey: ['halls'],
        queryFn: () => hallsAPI.getAll(),
    });

    const { data: studentsData } = useQuery({
        queryKey: ['students'],
        queryFn: () => usersAPI.getAll('student'),
        enabled: canScanQR(user?.role || 'student'),
    });

    const generateMutation = useMutation({
        mutationFn: (data: { hallId: string; date: string; mealType: string; expiryMinutes?: number }) =>
            mealsAPI.generateQR(data),
        onSuccess: (response) => {
            queryClient.invalidateQueries({ queryKey: ['meal-qr'] });
            setGeneratedQR(response.data.data.qr.qrCode);
            toast.success('Meal QR generated successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to generate QR');
        },
    });

    const scanMutation = useMutation({
        mutationFn: (data: { qrData: string; studentId: string }) => mealsAPI.scanQR(data),
        onSuccess: (response) => {
            setIsScanOpen(false);
            setScanData({ qrData: '', studentId: '' });
            toast.success(`Meal recorded for ${response.data.data.student.name}`);
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to scan QR');
        },
    });

    const qrCodes = qrData?.data?.data?.qrCodes || [];
    const halls = hallsData?.data?.data?.halls || [];
    const students = studentsData?.data?.data?.users || [];

    const handleGenerate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newQR.hallId) {
            toast.error('Please select a hall');
            return;
        }
        generateMutation.mutate({
            ...newQR,
            date: new Date().toISOString(),
        });
    };

    const handleScan = (e: React.FormEvent) => {
        e.preventDefault();
        if (!scanData.qrData || !scanData.studentId) {
            toast.error('QR data and student are required');
            return;
        }
        scanMutation.mutate(scanData);
    };

    const mealTypeColors: Record<string, string> = {
        breakfast: 'text-yellow-400 bg-yellow-500/20',
        lunch: 'text-green-400 bg-green-500/20',
        dinner: 'text-purple-400 bg-purple-500/20',
    };

    return (
        <div className="space-y-6">
            {/* Student Meal Toggle */}
            {user?.role === 'student' && (
                <div className="max-w-xl mx-auto">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="glass-card p-8 border-t-4 border-cyan-500 overflow-hidden relative"
                    >
                        <div className="absolute top-0 right-0 p-4 opacity-10">
                            <UtensilsCrossed className="w-24 h-24" />
                        </div>

                        <div className="relative z-10">
                            <div className="flex items-center justify-between mb-8">
                                <div>
                                    <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                                        <Calendar className="w-6 h-6 text-cyan-400" />
                                        Meal for Tomorrow
                                    </h2>
                                    <p className="text-cyan-400 font-medium mt-1">
                                        {(() => {
                                            const tomorrow = new Date();
                                            tomorrow.setDate(tomorrow.getDate() + 1);
                                            return tomorrow.toLocaleDateString('default', {
                                                weekday: 'long',
                                                year: 'numeric',
                                                month: 'long',
                                                day: 'numeric'
                                            });
                                        })()}
                                    </p>
                                </div>
                                <div className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest ${(() => {
                                    const now = new Date();
                                    return (now.getHours() > 20 || (now.getHours() === 20 && now.getMinutes() >= 30))
                                        ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                        : 'bg-green-500/20 text-green-400 border border-green-500/30';
                                })()}`}>
                                    {(() => {
                                        const now = new Date();
                                        return (now.getHours() > 20 || (now.getHours() === 20 && now.getMinutes() >= 30)) ? 'Closed' : 'Open';
                                    })()}
                                </div>
                            </div>

                            <div className="bg-white/5 rounded-3xl p-8 mb-8 border border-white/5">
                                <div className="flex items-center justify-between">
                                    <div className="space-y-1">
                                        <span className="text-sm font-bold text-gray-500 uppercase tracking-widest block">Whole Day Status</span>
                                        <div className="flex items-center gap-3">
                                            <span className={`text-3xl font-black ${studentMealData?.data?.data?.mealStatus?.some((m: any) => m.status === 'on') ? 'text-green-400' : 'text-gray-600'}`}>
                                                {studentMealData?.data?.data?.mealStatus?.some((m: any) => m.status === 'on') ? 'ON' : 'OFF'}
                                            </span>
                                            {studentMealData?.data?.data?.isDefault && (
                                                <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest bg-white/5 px-2 py-0.5 rounded">Default</span>
                                            )}
                                            {studentMealData?.data?.data?.mealStatus?.some((m: any) => m.status === 'on') && (
                                                <div className="flex gap-1">
                                                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                                                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse delay-75" />
                                                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse delay-150" />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <button
                                        disabled={(() => {
                                            const now = new Date();
                                            return (now.getHours() > 20 || (now.getHours() === 20 && now.getMinutes() >= 30)) || toggleMutation.isPending;
                                        })()}
                                        onClick={() => {
                                            const isOn = studentMealData?.data?.data?.mealStatus?.some((m: any) => m.status === 'on');
                                            toggleMutation.mutate(isOn ? 'off' : 'on');
                                        }}
                                        className={`group relative inline-flex h-12 w-24 items-center rounded-full transition-all duration-300 focus:outline-none shadow-lg ${studentMealData?.data?.data?.mealStatus?.some((m: any) => m.status === 'on')
                                            ? 'bg-gradient-to-r from-cyan-600 to-blue-600 shadow-cyan-500/20'
                                            : 'bg-slate-800'
                                            } ${(() => {
                                                const now = new Date();
                                                return (now.getHours() > 20 || (now.getHours() === 20 && now.getMinutes() >= 30)) ? 'opacity-40 cursor-not-allowed grayscale' : 'hover:scale-105 active:scale-95';
                                            })()}`}
                                    >
                                        <span className={`inline-block h-10 w-10 transform rounded-full bg-white shadow-md transition-all duration-300 ${studentMealData?.data?.data?.mealStatus?.some((m: any) => m.status === 'on') ? 'translate-x-[52px]' : 'translate-x-1'}`} />
                                    </button>
                                </div>
                                <div className="mt-6 flex flex-wrap gap-2">
                                    {['Breakfast', 'Lunch', 'Dinner'].map(meal => (
                                        <div key={meal} className="px-3 py-1 rounded-lg bg-white/5 border border-white/5 text-[10px] uppercase font-bold text-gray-400">
                                            {meal}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="flex items-start gap-4 p-5 rounded-2xl bg-cyan-500/5 border border-cyan-500/10 text-cyan-400 text-sm leading-relaxed">
                                <AlertCircle className="w-6 h-6 flex-shrink-0" />
                                <div>
                                    <p className="font-bold mb-1">Meal Policy</p>
                                    <p className="opacity-80">
                                        You can turn your whole-day meal <span className="font-bold underline">ON</span> or <span className="font-bold underline">OFF</span> for tomorrow until <span className="text-white font-bold bg-cyan-500/20 px-1.5 py-0.5 rounded">8:30 PM tonight</span>. Once closed, statuses cannot be changed.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}

            {/* Admin Header */}
            {user && (user.role === 'hall_admin' || user.role === 'super_admin') && (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                            <UtensilsCrossed className="w-8 h-8 text-yellow-400" />
                            Meal Management
                        </h1>
                        <p className="text-gray-400 mt-1">QR-based meal tracking system</p>
                    </div>
                    <div className="flex gap-3">
                        {canScanQR(user.role) && (
                            <button
                                onClick={() => setIsScanOpen(true)}
                                className="btn-outline flex items-center gap-2"
                            >
                                <Scan className="w-5 h-5" />
                                Scan Meal
                            </button>
                        )}
                        {canGenerateQR(user.role) && (
                            <button
                                onClick={() => setIsGenerateOpen(true)}
                                className="btn-primary flex items-center gap-2"
                            >
                                <QrCode className="w-5 h-5" />
                                Generate QR
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* QR Codes list - Admin only */}
            {user && (user.role === 'hall_admin' || user.role === 'super_admin') && (
                <>
                    {isLoading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="w-8 h-8 text-yellow-400 animate-spin" />
                        </div>
                    ) : qrCodes.length === 0 ? (
                        <div className="glass-card p-12 text-center">
                            <QrCode className="w-16 h-16 text-gray-500 mx-auto mb-4" />
                            <p className="text-gray-400">No meal QR codes generated yet</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {qrCodes.slice(0, 12).map((qr: any) => (
                                <motion.div
                                    key={qr.id}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="glass-card p-6"
                                >
                                    <div className="flex items-start justify-between mb-4">
                                        <span className={`badge ${mealTypeColors[qr.mealType]} capitalize`}>
                                            {qr.mealType}
                                        </span>
                                        <span className={`text-xs ${new Date(qr.expiresAt) > new Date() ? 'text-green-400' : 'text-red-400'}`}>
                                            {new Date(qr.expiresAt) > new Date() ? 'Active' : 'Expired'}
                                        </span>
                                    </div>
                                    <div className="qr-container mb-4">
                                        <img src={qr.qrCode} alt="Meal QR" className="w-32 h-32" />
                                    </div>
                                    <div className="space-y-2 text-sm">
                                        <div className="flex items-center gap-2 text-gray-400">
                                            <Clock className="w-4 h-4" />
                                            <span>Expires: {formatDateTime(qr.expiresAt)}</span>
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </>
            )}

            {/* Generate QR Modal */}
            {isGenerateOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="glass-card p-6 w-full max-w-md"
                    >
                        <h2 className="text-xl font-semibold text-white mb-6 flex items-center gap-2">
                            <QrCode className="w-6 h-6 text-cyan-400" />
                            Generate Meal QR
                        </h2>

                        {generatedQR ? (
                            <div className="text-center">
                                <div className="qr-container mb-4 mx-auto w-fit">
                                    <img src={generatedQR} alt="Generated QR" className="w-64 h-64" />
                                </div>
                                <p className="text-green-400 mb-4">QR Code generated successfully!</p>
                                <button
                                    onClick={() => { setIsGenerateOpen(false); setGeneratedQR(null); }}
                                    className="btn-primary w-full"
                                >
                                    Done
                                </button>
                            </div>
                        ) : (
                            <form onSubmit={handleGenerate} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">Hall *</label>
                                    <select
                                        value={newQR.hallId}
                                        onChange={(e) => setNewQR({ ...newQR, hallId: e.target.value })}
                                        className="input-field cursor-pointer"
                                    >
                                        <option value="" className="bg-gray-900">Select hall</option>
                                        {halls.map((hall: any) => (
                                            <option key={hall.id} value={hall.id} className="bg-gray-900">{hall.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">Meal Type</label>
                                    <select
                                        value={newQR.mealType}
                                        onChange={(e) => setNewQR({ ...newQR, mealType: e.target.value })}
                                        className="input-field cursor-pointer"
                                    >
                                        <option value="breakfast" className="bg-gray-900">Breakfast</option>
                                        <option value="lunch" className="bg-gray-900">Lunch</option>
                                        <option value="dinner" className="bg-gray-900">Dinner</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">Expiry (minutes)</label>
                                    <input
                                        type="number"
                                        min={5}
                                        max={120}
                                        value={newQR.expiryMinutes}
                                        onChange={(e) => setNewQR({ ...newQR, expiryMinutes: parseInt(e.target.value) || 30 })}
                                        className="input-field"
                                    />
                                </div>
                                <div className="flex gap-3 pt-4">
                                    <button
                                        type="button"
                                        onClick={() => setIsGenerateOpen(false)}
                                        className="flex-1 px-4 py-3 rounded-lg border border-white/10 text-gray-400 hover:bg-white/5"
                                    >
                                        Cancel
                                    </button>
                                    <button type="submit" disabled={generateMutation.isPending} className="flex-1 btn-primary">
                                        {generateMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Generate'}
                                    </button>
                                </div>
                            </form>
                        )}
                    </motion.div>
                </div>
            )}

            {/* Scan Modal */}
            {isScanOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="glass-card p-6 w-full max-w-md"
                    >
                        <h2 className="text-xl font-semibold text-white mb-6 flex items-center gap-2">
                            <Scan className="w-6 h-6 text-cyan-400" />
                            Scan Meal QR
                        </h2>
                        <form onSubmit={handleScan} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">QR Data</label>
                                <textarea
                                    value={scanData.qrData}
                                    onChange={(e) => setScanData({ ...scanData, qrData: e.target.value })}
                                    className="input-field"
                                    rows={3}
                                    placeholder="Paste scanned QR data here..."
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">Student *</label>
                                <select
                                    value={scanData.studentId}
                                    onChange={(e) => setScanData({ ...scanData, studentId: e.target.value })}
                                    className="input-field cursor-pointer"
                                >
                                    <option value="" className="bg-gray-900">Select student</option>
                                    {students.map((student: any) => (
                                        <option key={student.id} value={student.id} className="bg-gray-900">{student.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button type="button" onClick={() => setIsScanOpen(false)} className="flex-1 px-4 py-3 rounded-lg border border-white/10 text-gray-400 hover:bg-white/5">Cancel</button>
                                <button type="submit" disabled={scanMutation.isPending} className="flex-1 btn-primary">
                                    {scanMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Record Meal'}
                                </button>
                            </div>
                        </form>
                    </motion.div>
                </div>
            )}
        </div>
    );
}
