import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, CreditCard, Loader2, CheckCircle, XCircle, Clock, Upload, CheckSquare, Square } from 'lucide-react';
import toast from 'react-hot-toast';
import { paymentsAPI, billingAPI } from '@/lib/api';
import { useAuthStore, canVerifyPayments } from '@/store/authStore';
import { formatDateTime, formatCurrency, getStatusBadgeColor } from '@/lib/utils';

export default function PaymentsPage() {
    const { user } = useAuthStore();
    const queryClient = useQueryClient();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [newPayment, setNewPayment] = useState({ amount: 5000, month: '', year: new Date().getFullYear(), transactionId: '' });
    const [selectedIds, setSelectedIds] = useState<string[]>([]);

    const { data, isLoading } = useQuery({
        queryKey: ['payments'],
        queryFn: () => paymentsAPI.getAll(),
    });

    const createMutation = useMutation({
        mutationFn: async (data: { amount: number; month: string; year: number; transactionId?: string }) => {
            const response = await paymentsAPI.create(data);
            const paymentId = response.data.data.payment.id;

            if (selectedFile) {
                await paymentsAPI.uploadReceipt(paymentId, selectedFile);
            }
            return response;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['payments'] });
            setIsCreateOpen(false);
            setNewPayment({ amount: 5000, month: '', year: new Date().getFullYear(), transactionId: '' });
            setSelectedFile(null);
            toast.success('Payment submitted successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to submit payment');
        },
    });

    const verifyMutation = useMutation({
        mutationFn: ({ id, status }: { id: string; status: 'verified' | 'rejected' }) =>
            paymentsAPI.verify(id, status),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['payments'] });
            toast.success('Payment status updated');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to update payment');
        },
    });

    const bulkVerifyMutation = useMutation({
        mutationFn: ({ ids, status }: { ids: string[]; status: 'verified' | 'rejected' }) =>
            paymentsAPI.bulkVerify(ids, status),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['payments'] });
            toast.success(`Successfully ${variables.status} ${variables.ids.length} payments`);
            setSelectedIds([]);
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to update payments');
        },
    });

    const payments = data?.data?.data?.payments || [];
    const canVerify = user && canVerifyPayments(user.role);
    const isStudent = user?.role === 'student';

    // Filter only pending payments for bulk actions usually, but we can allow re-verifying
    // For selection, we might only want to allow selecting pending items or all items. 
    // Let's allow selecting any, but bulk action might only affect relevant ones or just force update.
    // Ideally, only pending items should be actionable, but super admins might want to fix errors.

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newPayment.month) {
            toast.error('Please select a month');
            return;
        }
        createMutation.mutate(newPayment);
    };

    const toggleSelect = (id: string) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const toggleSelectAll = () => {
        if (selectedIds.length === payments.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(payments.map((p: any) => p.id));
        }
    };

    const handleBulkAction = (status: 'verified' | 'rejected') => {
        if (!selectedIds.length) return;
        if (window.confirm(`Are you sure you want to mark ${selectedIds.length} payments as ${status}?`)) {
            bulkVerifyMutation.mutate({ ids: selectedIds, status });
        }
    };

    const months = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];

    const { data: billsData, isLoading: isLoadingBills } = useQuery({
        queryKey: ['student-bills'],
        queryFn: () => paymentsAPI.getAllBills(),
        enabled: isStudent,
    });

    const bills = billsData?.data?.data?.bills || [];
    const unpaidBills = bills.filter((b: any) => !b.isPaid);

    const handlePayBill = (bill: any) => {
        setNewPayment({
            amount: bill.totalAmount,
            month: bill.month,
            year: bill.year,
            transactionId: ''
        });
        setIsCreateOpen(true);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                        <CreditCard className="w-8 h-8 text-pink-400" />
                        Payments & Billing
                    </h1>
                    <p className="text-gray-400 mt-1">
                        {isStudent ? 'Manage your bills and payments' : 'All payment and billing records'}
                    </p>
                </div>
                {isStudent ? (
                    <button
                        onClick={() => setIsCreateOpen(true)}
                        className="btn-primary flex items-center gap-2 w-fit"
                    >
                        <Plus className="w-5 h-5" />
                        New Payment
                    </button>
                ) : (
                    <div className="flex gap-3">
                        <button
                            onClick={() => {
                                const month = months[new Date().getMonth()];
                                const year = new Date().getFullYear();
                                if (window.confirm(`Generate bills for ${month} ${year}? This will overwrite existing unverified bills.`)) {
                                    billingAPI.generateBills(month, year)
                                        .then(() => {
                                            toast.success('Bills generation started successfully');
                                            queryClient.invalidateQueries({ queryKey: ['payments'] });
                                        })
                                        .catch((err: any) => toast.error(err.response?.data?.error || 'Failed to generate bills'));
                                }
                            }}
                            className="px-4 py-2 bg-gradient-to-r from-orange-500 to-red-500 text-white rounded-lg font-bold text-sm shadow-lg shadow-orange-500/20 hover:scale-105 transition-all"
                        >
                            Generate Monthly Bills
                        </button>
                    </div>
                )}
            </div>

            {/* Bulk Actions Bar */}
            <AnimatePresence>
                {canVerify && selectedIds.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="bg-cyan-500/10 border border-cyan-500/20 p-4 rounded-xl flex items-center justify-between"
                    >
                        <span className="text-cyan-400 font-medium">
                            {selectedIds.length} payment{selectedIds.length > 1 ? 's' : ''} selected
                        </span>
                        <div className="flex gap-3">
                            <button
                                onClick={() => handleBulkAction('verified')}
                                disabled={bulkVerifyMutation.isPending}
                                className="px-4 py-2 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 text-sm font-bold flex items-center gap-2"
                            >
                                {bulkVerifyMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                                Verify Selected
                            </button>
                            <button
                                onClick={() => handleBulkAction('rejected')}
                                disabled={bulkVerifyMutation.isPending}
                                className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 text-sm font-bold flex items-center gap-2"
                            >
                                <XCircle className="w-4 h-4" />
                                Reject Selected
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Unpaid Bills Section */}
            {isStudent && (isLoadingBills || unpaidBills.length > 0) && (
                <div className="space-y-4">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <Clock className="w-5 h-5 text-yellow-400" />
                        Unpaid Bills
                    </h2>
                    {isLoadingBills ? (
                        <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin text-yellow-400" /></div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {unpaidBills.map((bill: any) => (
                                <motion.div
                                    key={bill.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="glass-card p-5 border-l-4 border-l-yellow-500 bg-yellow-500/5"
                                >
                                    <div className="flex justify-between items-start mb-3">
                                        <div>
                                            <p className="text-white font-bold text-lg">{bill.month} {bill.year}</p>
                                            <p className="text-xs text-gray-500 font-mono">BILL_ID: {bill.id.slice(0, 8)}</p>
                                        </div>
                                        <span className="bg-yellow-500/20 text-yellow-400 px-2 py-1 rounded text-[10px] font-black uppercase">Unpaid</span>
                                    </div>
                                    <div className="space-y-1 mb-4">
                                        <div className="flex justify-between text-xs">
                                            <span className="text-gray-400">Hall Charges</span>
                                            <span className="text-gray-300">{formatCurrency(bill.hallCost)}</span>
                                        </div>
                                        <div className="flex justify-between text-xs">
                                            <span className="text-gray-400">Meal Costs</span>
                                            <span className="text-gray-300">{formatCurrency(bill.mealCost)}</span>
                                        </div>
                                        <div className="flex justify-between text-xs">
                                            <span className="text-gray-400">Other Costs</span>
                                            <span className="text-gray-300">{formatCurrency(bill.otherCosts)}</span>
                                        </div>
                                        <div className="flex justify-between text-sm font-bold pt-2 border-t border-white/5 mt-2">
                                            <span className="text-white">Total Amount</span>
                                            <span className="text-cyan-400">{formatCurrency(bill.totalAmount)}</span>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handlePayBill(bill)}
                                        className="w-full py-2 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold transition-all shadow-lg shadow-pink-500/20"
                                    >
                                        Pay Now
                                    </button>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Stats */}
            {isStudent && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {/* ... stats content ... */}
                    <div className="glass-card p-4 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-lg bg-green-500/20 flex items-center justify-center">
                            <CheckCircle className="w-6 h-6 text-green-400" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-white">
                                {payments.filter((p: any) => p.status === 'verified').length}
                            </p>
                            <p className="text-sm text-gray-400">Verified</p>
                        </div>
                    </div>
                    <div className="glass-card p-4 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-lg bg-yellow-500/20 flex items-center justify-center">
                            <Clock className="w-6 h-6 text-yellow-400" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-white">
                                {payments.filter((p: any) => p.status === 'pending').length}
                            </p>
                            <p className="text-sm text-gray-400">Pending</p>
                        </div>
                    </div>
                    <div className="glass-card p-4 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-lg bg-pink-500/20 flex items-center justify-center">
                            <CreditCard className="w-6 h-6 text-pink-400" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-white">
                                {formatCurrency(payments.filter((p: any) => p.status === 'verified').reduce((sum: number, p: any) => sum + p.amount, 0))}
                            </p>
                            <p className="text-sm text-gray-400">Total Paid</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Payments table */}
            {isLoading ? (
                <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 text-pink-400 animate-spin" />
                </div>
            ) : payments.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <CreditCard className="w-16 h-16 text-gray-500 mx-auto mb-4" />
                    <p className="text-gray-400">No payments found</p>
                </div>
            ) : (
                <div className="table-container overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr>
                                {canVerify && (
                                    <th className="table-header w-10 text-center">
                                        <button onClick={toggleSelectAll} className="hover:text-cyan-400">
                                            {selectedIds.length === payments.length && payments.length > 0 ? (
                                                <CheckSquare className="w-5 h-5" />
                                            ) : (
                                                <Square className="w-5 h-5 text-gray-500" />
                                            )}
                                        </button>
                                    </th>
                                )}
                                {!isStudent && <th className="table-header">Student</th>}
                                <th className="table-header">Month</th>
                                <th className="table-header">Amount</th>
                                <th className="table-header">Transaction ID</th>
                                <th className="table-header">Status</th>
                                <th className="table-header">Date</th>
                                {canVerify && <th className="table-header text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {payments.map((payment: any) => (
                                <motion.tr
                                    key={payment.id}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className={`table-row ${selectedIds.includes(payment.id) ? 'bg-cyan-500/5' : ''}`}
                                >
                                    {canVerify && (
                                        <td className="table-cell text-center">
                                            <button onClick={() => toggleSelect(payment.id)} className="hover:text-cyan-400">
                                                {selectedIds.includes(payment.id) ? (
                                                    <CheckSquare className="w-5 h-5 text-cyan-400" />
                                                ) : (
                                                    <Square className="w-5 h-5 text-gray-600" />
                                                )}
                                            </button>
                                        </td>
                                    )}
                                    {!isStudent && (
                                        <td className="table-cell">
                                            <span className="text-white">{payment.student?.name}</span>
                                        </td>
                                    )}
                                    <td className="table-cell text-white">{payment.month} {payment.year}</td>
                                    <td className="table-cell font-semibold text-cyan-400">{formatCurrency(payment.amount)}</td>
                                    <td className="table-cell text-gray-400">{payment.transactionId || '-'}</td>
                                    <td className="table-cell">
                                        <span className={`badge ${getStatusBadgeColor(payment.status)}`}>{payment.status}</span>
                                    </td>
                                    <td className="table-cell text-gray-400 text-sm">{formatDateTime(payment.createdAt)}</td>
                                    {canVerify && (
                                        <td className="table-cell text-right">
                                            {payment.status === 'pending' && (
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        onClick={() => verifyMutation.mutate({ id: payment.id, status: 'verified' })}
                                                        className="p-2 rounded-lg bg-green-500/10 text-green-400 hover:bg-green-500/20"
                                                        title="Approve"
                                                    >
                                                        <CheckCircle className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => verifyMutation.mutate({ id: payment.id, status: 'rejected' })}
                                                        className="p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20"
                                                        title="Reject"
                                                    >
                                                        <XCircle className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    )}
                                </motion.tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Create payment modal */}
            {isCreateOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="glass-card p-6 w-full max-w-md"
                    >
                        <h2 className="text-xl font-semibold text-white mb-6">Make Payment</h2>
                        <form onSubmit={handleCreate} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">Month *</label>
                                    <select
                                        value={newPayment.month}
                                        onChange={(e) => setNewPayment({ ...newPayment, month: e.target.value })}
                                        className="input-field cursor-pointer"
                                    >
                                        <option value="" className="bg-gray-900">Select</option>
                                        {months.map(m => <option key={m} value={m} className="bg-gray-900">{m}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">Year</label>
                                    <input
                                        type="number"
                                        value={newPayment.year}
                                        onChange={(e) => setNewPayment({ ...newPayment, year: parseInt(e.target.value) })}
                                        className="input-field"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">Amount (৳)</label>
                                <input
                                    type="number"
                                    value={newPayment.amount}
                                    onChange={(e) => setNewPayment({ ...newPayment, amount: parseInt(e.target.value) || 0 })}
                                    className="input-field"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">Transaction ID</label>
                                <input
                                    type="text"
                                    value={newPayment.transactionId}
                                    onChange={(e) => setNewPayment({ ...newPayment, transactionId: e.target.value })}
                                    className="input-field"
                                    placeholder="e.g., BKash/Nagad TxID"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">Receipt (optional)</label>
                                <div className="flex items-center gap-3">
                                    <label className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-dashed border-white/20 text-gray-400 hover:border-cyan-500/50 hover:text-cyan-400 cursor-pointer transition-all">
                                        <Upload className="w-5 h-5" />
                                        <span className="text-sm">
                                            {selectedFile ? selectedFile.name : 'Upload image or PDF'}
                                        </span>
                                        <input
                                            type="file"
                                            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                                            accept="image/*,.pdf"
                                            className="hidden"
                                        />
                                    </label>
                                    {selectedFile && (
                                        <button
                                            type="button"
                                            onClick={() => setSelectedFile(null)}
                                            className="p-3 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20"
                                        >
                                            <XCircle className="w-5 h-5" />
                                        </button>
                                    )}
                                </div>
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button type="button" onClick={() => setIsCreateOpen(false)} className="flex-1 px-4 py-3 rounded-lg border border-white/10 text-gray-400 hover:bg-white/5">Cancel</button>
                                <button type="submit" disabled={createMutation.isPending} className="flex-1 btn-primary">
                                    {createMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Submit'}
                                </button>
                            </div>
                        </form>
                    </motion.div>
                </div>
            )}
        </div>
    );
}
