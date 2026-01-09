import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Plus,
    Trash2,
    Loader2,
    DollarSign,
    Calendar,
    Search,
    TrendingUp
} from 'lucide-react';
import { expensesAPI, hallsAPI } from '@/lib/api';
import { useAuthStore, isSuperAdmin } from '@/store/authStore';
import { formatCurrency } from '@/lib/utils';
import toast from 'react-hot-toast';

// Validation Schema
const expenseSchema = z.object({
    title: z.string().min(3, 'Title is required'),
    description: z.string().optional(),
    amount: z.string().min(1, 'Amount is required').transform((val) => Number(val)),
    category: z.enum(['repair', 'utility', 'salary', 'other', 'food']),
    hallId: z.string().min(1, 'Hall is required'),
    date: z.string().optional(), // ISO string or empty
});

type ExpenseFormValues = z.infer<typeof expenseSchema>;

export default function ExpensesPage() {
    const { user } = useAuthStore();
    const queryClient = useQueryClient();
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterCategory, setFilterCategory] = useState<string>('all');
    const [selectedHallId, setSelectedHallId] = useState<string | undefined>(undefined);

    // Queries
    const { data: expensesData, isLoading } = useQuery({
        queryKey: ['expenses', selectedHallId],
        queryFn: () => expensesAPI.getAll(selectedHallId),
    });

    const { data: hallsData } = useQuery({
        queryKey: ['halls'],
        queryFn: () => hallsAPI.getAll(),
        enabled: isSuperAdmin(user?.role as any || ''),
    });

    // Mutations
    const createMutation = useMutation({
        mutationFn: (data: ExpenseFormValues) => expensesAPI.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['expenses'] });
            setIsCreateModalOpen(false);
            toast.success('Expense recorded successfully');
            reset();
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to record expense');
        }
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => expensesAPI.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['expenses'] });
            toast.success('Expense deleted');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to delete expense');
        }
    });

    // Form
    const { register, handleSubmit, formState: { errors }, reset } = useForm<ExpenseFormValues>({
        resolver: zodResolver(expenseSchema),
        defaultValues: {
            category: 'other',
            // Ideally pre-select hall if hall_admin
        }
    });

    const categories = ['repair', 'utility', 'salary', 'food', 'other'];
    const expenses = expensesData?.data?.data?.expenses || [];
    const halls = hallsData?.data?.data?.halls || [];

    // Filtered Expenses
    const filteredExpenses = useMemo(() => {
        return expenses.filter((expense: any) => {
            const matchesSearch = expense.title.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesCategory = filterCategory === 'all' || expense.category === filterCategory;
            return matchesSearch && matchesCategory;
        });
    }, [expenses, searchTerm, filterCategory]);

    // Stats
    const totalAmount = useMemo(() => filteredExpenses.reduce((sum: number, e: any) => sum + e.amount, 0), [filteredExpenses]);

    const onSubmit = (data: ExpenseFormValues) => {
        createMutation.mutate(data);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                        <DollarSign className="w-8 h-8 text-green-400" />
                        Expense Tracking
                    </h1>
                    <p className="text-gray-400 mt-1">Manage hall expenditures efficiently</p>
                </div>
                <button
                    onClick={() => setIsCreateModalOpen(true)}
                    className="btn-primary flex items-center gap-2"
                >
                    <Plus className="w-5 h-5" />
                    Record Expense
                </button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="glass-card p-6 bg-gradient-to-br from-green-500/10 to-transparent border-green-500/20">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-sm font-medium text-green-400 mb-1">Total Expenses</p>
                            <h3 className="text-2xl font-bold text-white">{formatCurrency(totalAmount)}</h3>
                        </div>
                        <div className="p-3 rounded-xl bg-green-500/20">
                            <TrendingUp className="w-6 h-6 text-green-400" />
                        </div>
                    </div>
                </div>
                {/* Could add Monthly, Weekly stats here later */}
            </div>

            {/* Filters */}
            <div className="glass-card p-4 flex flex-col md:flex-row gap-4 items-center">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <input
                        type="text"
                        placeholder="Search expenses..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="input-field pl-10 py-2 text-sm w-full"
                    />
                </div>

                <select
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="input-field py-2 text-sm w-full md:w-48"
                >
                    <option value="all">All Categories</option>
                    {categories.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
                </select>

                {isSuperAdmin(user?.role as any || '') && (
                    <select
                        value={selectedHallId || ''}
                        onChange={(e) => setSelectedHallId(e.target.value || undefined)}
                        className="input-field py-2 text-sm w-full md:w-48"
                    >
                        <option value="">All Halls</option>
                        {halls.map((h: any) => <option key={h.id} value={h.id}>{h.name}</option>)}
                    </select>
                )}
            </div>

            {/* List */}
            <div className="glass-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-white/5 text-left">
                            <tr>
                                <th className="p-4 text-xs font-medium text-gray-400 uppercase">Title & Date</th>
                                <th className="p-4 text-xs font-medium text-gray-400 uppercase">Category</th>
                                <th className="p-4 text-xs font-medium text-gray-400 uppercase">Amount</th>
                                <th className="p-4 text-xs font-medium text-gray-400 uppercase text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {isLoading ? (
                                <tr><td colSpan={4} className="p-8 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-cyan-400" /></td></tr>
                            ) : filteredExpenses.length === 0 ? (
                                <tr><td colSpan={4} className="p-8 text-center text-gray-500">No expenses found.</td></tr>
                            ) : (
                                filteredExpenses.map((expense: any) => (
                                    <tr key={expense.id} className="hover:bg-white/5 transition-colors">
                                        <td className="p-4">
                                            <div className="font-medium text-white">{expense.title}</div>
                                            <div className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                                                <Calendar className="w-3 h-3" />
                                                {new Date(expense.date).toLocaleDateString()}
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded text-[10px] uppercase font-bold tracking-wider 
                                                ${expense.category === 'salary' ? 'bg-purple-500/20 text-purple-400' :
                                                    expense.category === 'repair' ? 'bg-orange-500/20 text-orange-400' :
                                                        expense.category === 'food' ? 'bg-green-500/20 text-green-400' :
                                                            'bg-blue-500/20 text-blue-400'}`}>
                                                {expense.category}
                                            </span>
                                        </td>
                                        <td className="p-4 font-mono font-medium text-white">
                                            {formatCurrency(expense.amount)}
                                        </td>
                                        <td className="p-4 text-right">
                                            {(isSuperAdmin(user?.role as any || '') || expense.createdBy?.id === user?.id) && (
                                                <button
                                                    onClick={() => {
                                                        if (confirm('Are you sure you want to delete this expense?')) {
                                                            deleteMutation.mutate(expense.id);
                                                        }
                                                    }}
                                                    disabled={deleteMutation.isPending}
                                                    className="p-2 rounded-lg hover:bg-red-500/10 text-gray-400 hover:text-red-400 transition-colors"
                                                    title="Delete"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create Modal */}
            <AnimatePresence>
                {isCreateModalOpen && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
                            onClick={() => setIsCreateModalOpen(false)}
                        />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-[#0f172a] border border-white/10 rounded-2xl p-6 shadow-xl z-50"
                        >
                            <h2 className="text-xl font-bold text-white mb-6">Record New Expense</h2>
                            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-1">Title</label>
                                    <input
                                        {...register('title')}
                                        className="input-field w-full"
                                        placeholder="e.g. Generator Repair"
                                    />
                                    {errors.title && <p className="text-red-400 text-xs mt-1">{errors.title.message}</p>}
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-1">Amount</label>
                                    <input
                                        type="number"
                                        {...register('amount')}
                                        className="input-field w-full"
                                        placeholder="0.00"
                                    />
                                    {errors.amount && <p className="text-red-400 text-xs mt-1">{errors.amount.message}</p>}
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-400 mb-1">Category</label>
                                        <select {...register('category')} className="input-field w-full">
                                            {categories.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-400 mb-1">Date</label>
                                        <input type="date" {...register('date')} className="input-field w-full" />
                                    </div>
                                </div>

                                {/* Hall Selection - Critical logic */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-1">Hall</label>
                                    {isSuperAdmin(user?.role as any || '') ? (
                                        <select {...register('hallId')} className="input-field w-full">
                                            <option value="">Select Hall</option>
                                            {halls.map((h: any) => <option key={h.id} value={h.id}>{h.name}</option>)}
                                        </select>
                                    ) : (
                                        // For Hall Admin, we might need to input Hall ID manually if we can't fetch their assigned hall easily here.
                                        // But ideally 'halls' query manages this.
                                        // If 'halls' is empty for hall_admin (because getAll is restricted?), we have a UX issue.
                                        // Let's assume for now they must provide ID or we show a text input as fallback.
                                        <input
                                            {...register('hallId')}
                                            className="input-field w-full"
                                            placeholder="Enter Hall ID"
                                        />
                                    )}
                                    {errors.hallId && <p className="text-red-400 text-xs mt-1">{errors.hallId.message}</p>}
                                    {/* Note: This UX for Hall Admin needs improvement if we can't auto-fetch their hall. */}
                                </div>

                                <div className="flex gap-3 mt-6">
                                    <button
                                        type="button"
                                        onClick={() => setIsCreateModalOpen(false)}
                                        className="flex-1 py-2 text-gray-400 hover:text-white transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={createMutation.isPending}
                                        className="flex-1 btn-primary flex justify-center items-center"
                                    >
                                        {createMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Record Expense'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </div>
    );
}
