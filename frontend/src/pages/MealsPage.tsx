import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { UtensilsCrossed, QrCode, Loader2, Clock, Scan, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import { mealsAPI, hallsAPI, usersAPI } from '@/lib/api';
import { useAuthStore, canGenerateQR, canScanQR } from '@/store/authStore';
import { formatDateTime } from '@/lib/utils';
import MealAdminDashboard from '@/components/dashboard/MealAdminDashboard';
import { isAdmin } from '@/store/authStore';
import StudentMealCalendar from '@/components/meal/StudentMealCalendar';

export default function MealsPage() {
    const { user } = useAuthStore();
    const queryClient = useQueryClient();
    const [isGenerateOpen, setIsGenerateOpen] = useState(false);

    // If admin, show the full dashboard
    if (user && (isAdmin(user.role) || user.role === 'hall_admin' || user.role === 'meal_admin')) {
        return <MealAdminDashboard />;
    }

    // Student logic
    const [isScanOpen, setIsScanOpen] = useState(false);
    const [newQR, setNewQR] = useState({ hallId: '', mealType: 'breakfast', expiryMinutes: 30 });
    const [scanData, setScanData] = useState({ qrData: '', studentId: '' });
    const [generatedQR, setGeneratedQR] = useState<string | null>(null);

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
        <div className="space-y-10">
            {/* Student Meal Management */}
            {user?.role === 'student' && (
                <div className="max-w-7xl mx-auto space-y-10">
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex flex-col md:flex-row md:items-end justify-between gap-6"
                    >
                        <div>
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20">
                                    <Calendar className="w-6 h-6 text-cyan-400" />
                                </div>
                                <span className="text-[10px] font-black text-cyan-500 uppercase tracking-[0.3em]">Student Portal</span>
                            </div>
                            <h1 className="text-4xl md:text-5xl font-black text-white tracking-tight">
                                My Meal <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">Calendar</span>
                            </h1>
                            <p className="text-gray-500 mt-3 font-medium max-w-lg">
                                High-precision nutritional planning. Manage your meal preferences and track your consumption history with real-time sync.
                            </p>
                        </div>

                        <div className="glass-card px-6 py-4 border-l-4 border-cyan-500/50">
                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Current Hall</p>
                            <p className="text-sm font-bold text-white">{user.seat?.hall.name || 'Not Assigned'}</p>
                        </div>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="glass-card p-4 md:p-8 border-t-2 border-white/5 shadow-2xl relative overflow-hidden"
                    >
                        <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/5 blur-[100px] -z-10 rounded-full" />
                        <StudentMealCalendar />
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
