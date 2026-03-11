import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { paymentsAPI } from '@/lib/api';
import { X, Upload, CreditCard, Loader2, DollarSign, Calendar } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

interface PaymentModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function PaymentModal({ isOpen, onClose }: PaymentModalProps) {
    const queryClient = useQueryClient();
    const [amount, setAmount] = useState('');
    const [month, setMonth] = useState(new Date().toLocaleString('default', { month: 'long' }));
    const [year, setYear] = useState(new Date().getFullYear().toString());
    const [transactionId, setTransactionId] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);

    const paymentMutation = useMutation({
        mutationFn: (data: { amount: number; month: string; year: number; transactionId?: string }) =>
            paymentsAPI.create(data),
        onSuccess: async (res) => {
            const paymentId = res.data.data.payment.id;
            if (file) {
                try {
                    setUploading(true);
                    await paymentsAPI.uploadReceipt(paymentId, file);
                    toast.success('Payment submitted with receipt');
                } catch (err: any) {
                    toast.error('Payment submitted but receipt upload failed');
                } finally {
                    setUploading(false);
                }
            } else {
                toast.success('Payment details submitted');
            }
            queryClient.invalidateQueries({ queryKey: ['student-bills'] });
            queryClient.invalidateQueries({ queryKey: ['payments'] });
            onClose();
            resetForm();
        },
        onError: (err: any) => {
            toast.error(err.response?.data?.error || 'Failed to submit payment');
        }
    });

    const resetForm = () => {
        setAmount('');
        setTransactionId('');
        setFile(null);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!amount || !month || !year) return;
        paymentMutation.mutate({
            amount: Number(amount),
            month,
            year: Number(year),
            transactionId
        });
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.[0]) {
            setFile(e.target.files[0]);
        }
    };

    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    const years = Array.from({ length: 5 }, (_, i) => (new Date().getFullYear() - 2 + i).toString());

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="glass-card w-full max-w-md overflow-hidden bg-slate-900/90 border-white/10"
                    >
                        <div className="p-6 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-purple-500/10 to-pink-500/10">
                            <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                <CreditCard className="text-purple-400" size={24} />
                                Submit Payment
                            </h2>
                            <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Amount (BDT)</label>
                                <div className="relative">
                                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
                                    <input
                                        type="number"
                                        value={amount}
                                        onChange={(e) => setAmount(e.target.value)}
                                        placeholder="Enter amount"
                                        className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:border-purple-500 transition-all"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Month</label>
                                    <div className="relative">
                                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
                                        <select
                                            value={month}
                                            onChange={(e) => setMonth(e.target.value)}
                                            className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:border-purple-500 transition-all appearance-none"
                                        >
                                            {months.map(m => (
                                                <option key={m} value={m} className="bg-slate-900">{m}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Year</label>
                                    <select
                                        value={year}
                                        onChange={(e) => setYear(e.target.value)}
                                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:border-purple-500 transition-all appearance-none"
                                    >
                                        {years.map(y => (
                                            <option key={y} value={y} className="bg-slate-900">{y}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Transaction ID (Optional)</label>
                                <input
                                    type="text"
                                    value={transactionId}
                                    onChange={(e) => setTransactionId(e.target.value)}
                                    placeholder="TrxID if applicable"
                                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:border-purple-500 transition-all"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Upload Receipt</label>
                                <div className="relative group">
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleFileChange}
                                        className="hidden"
                                        id="receipt-upload"
                                    />
                                    <label
                                        htmlFor="receipt-upload"
                                        className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-2xl cursor-pointer transition-all ${file
                                            ? 'border-emerald-500/50 bg-emerald-500/5'
                                            : 'border-white/10 bg-white/5 hover:border-purple-500/50 hover:bg-purple-500/5'
                                            }`}
                                    >
                                        {file ? (
                                            <div className="flex flex-col items-center text-emerald-400">
                                                <Upload size={32} className="mb-2" />
                                                <p className="text-xs font-bold truncate max-w-[200px]">{file.name}</p>
                                                <p className="text-[10px] mt-1 opacity-60">Click to change</p>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center text-gray-500 group-hover:text-purple-400">
                                                <Upload size={32} className="mb-2" />
                                                <p className="text-xs font-bold">Select receipt image</p>
                                                <p className="text-[10px] mt-1 opacity-60">JPG, PNG up to 5MB</p>
                                            </div>
                                        )}
                                    </label>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={paymentMutation.isPending || uploading}
                                className="w-full py-4 bg-gradient-to-r from-purple-500 to-pink-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:shadow-lg hover:shadow-purple-500/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:grayscale"
                            >
                                {paymentMutation.isPending || uploading ? (
                                    <Loader2 className="animate-spin" size={20} />
                                ) : (
                                    <>
                                        <div className="p-1 bg-white/20 rounded-lg">
                                            <DollarSign size={14} />
                                        </div>
                                        Submit for Verification
                                    </>
                                )}
                            </button>
                        </form>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
