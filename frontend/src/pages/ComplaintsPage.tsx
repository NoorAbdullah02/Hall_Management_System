import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, MessageSquareWarning, Loader2, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import { complaintsAPI } from '@/lib/api';
import { useAuthStore, isAdmin } from '@/store/authStore';
import { formatDateTime, getStatusBadgeColor } from '@/lib/utils';

export default function ComplaintsPage() {
    const { user } = useAuthStore();
    const queryClient = useQueryClient();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [statusFilter, setStatusFilter] = useState('');
    const [newComplaint, setNewComplaint] = useState({ title: '', description: '', category: '', priority: 'medium' });

    const { data, isLoading } = useQuery({
        queryKey: ['complaints', statusFilter],
        queryFn: () => complaintsAPI.getAll(statusFilter || undefined),
    });

    const createMutation = useMutation({
        mutationFn: (data: { title: string; description: string; category?: string; priority?: string }) =>
            complaintsAPI.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['complaints'] });
            setIsCreateOpen(false);
            setNewComplaint({ title: '', description: '', category: '', priority: 'medium' });
            toast.success('Complaint submitted successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to submit complaint');
        },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }: { id: string; data: { status?: string; adminNotes?: string } }) =>
            complaintsAPI.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['complaints'] });
            toast.success('Complaint updated');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to update');
        },
    });

    const complaints = data?.data?.data?.complaints || [];
    const isUserAdmin = user && isAdmin(user.role);

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newComplaint.title || !newComplaint.description) {
            toast.error('Title and description are required');
            return;
        }
        createMutation.mutate(newComplaint);
    };

    const priorityColors: Record<string, string> = {
        low: 'text-green-400',
        medium: 'text-yellow-400',
        high: 'text-red-400',
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                        <MessageSquareWarning className="w-8 h-8 text-orange-400" />
                        Complaints
                    </h1>
                    <p className="text-gray-400 mt-1">
                        {isUserAdmin ? 'Manage all complaints' : 'Your submitted complaints'}
                    </p>
                </div>
                <div className="flex gap-3">
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="input-field w-auto cursor-pointer"
                    >
                        <option value="" className="bg-gray-900">All Status</option>
                        <option value="pending" className="bg-gray-900">Pending</option>
                        <option value="in_progress" className="bg-gray-900">In Progress</option>
                        <option value="resolved" className="bg-gray-900">Resolved</option>
                        <option value="escalated" className="bg-gray-900">Escalated</option>
                    </select>
                    <button
                        onClick={() => setIsCreateOpen(true)}
                        className="btn-primary flex items-center gap-2"
                    >
                        <Plus className="w-5 h-5" />
                        New Complaint
                    </button>
                </div>
            </div>

            {/* Complaints list */}
            {isLoading ? (
                <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 text-orange-400 animate-spin" />
                </div>
            ) : complaints.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <MessageSquareWarning className="w-16 h-16 text-gray-500 mx-auto mb-4" />
                    <p className="text-gray-400">No complaints found</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {complaints.map((complaint: any) => (
                        <motion.div
                            key={complaint.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="glass-card p-6"
                        >
                            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                                <div className="flex-1">
                                    <div className="flex items-start gap-3 mb-2">
                                        <h3 className="text-lg font-semibold text-white">{complaint.title}</h3>
                                        <span className={`badge ${getStatusBadgeColor(complaint.status)}`}>
                                            {complaint.status.replace('_', ' ')}
                                        </span>
                                        <span className={`text-xs ${priorityColors[complaint.priority] || 'text-gray-400'}`}>
                                            {complaint.priority} priority
                                        </span>
                                    </div>
                                    <p className="text-gray-400 mb-3">{complaint.description}</p>
                                    <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
                                        <span className="flex items-center gap-1">
                                            <Clock className="w-4 h-4" />
                                            {formatDateTime(complaint.createdAt)}
                                        </span>
                                        {complaint.category && (
                                            <span className="badge badge-info">{complaint.category}</span>
                                        )}
                                        {complaint.student && (
                                            <span>By: {complaint.student.name}</span>
                                        )}
                                    </div>
                                    {complaint.adminNotes && (
                                        <div className="mt-3 p-3 rounded-lg bg-white/5 border-l-2 border-cyan-400">
                                            <p className="text-sm text-gray-300">{complaint.adminNotes}</p>
                                        </div>
                                    )}
                                </div>

                                {isUserAdmin && complaint.status !== 'resolved' && (
                                    <div className="flex gap-2">
                                        <select
                                            defaultValue={complaint.status}
                                            onChange={(e) => {
                                                updateMutation.mutate({ id: complaint.id, data: { status: e.target.value } });
                                            }}
                                            className="input-field w-auto text-sm cursor-pointer"
                                        >
                                            <option value="pending" className="bg-gray-900">Pending</option>
                                            <option value="in_progress" className="bg-gray-900">In Progress</option>
                                            <option value="resolved" className="bg-gray-900">Resolved</option>
                                            <option value="escalated" className="bg-gray-900">Escalated</option>
                                        </select>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}

            {/* Create modal */}
            {isCreateOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="glass-card p-6 w-full max-w-lg"
                    >
                        <h2 className="text-xl font-semibold text-white mb-6">Submit Complaint</h2>
                        <form onSubmit={handleCreate} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">Title *</label>
                                <input
                                    type="text"
                                    value={newComplaint.title}
                                    onChange={(e) => setNewComplaint({ ...newComplaint, title: e.target.value })}
                                    className="input-field"
                                    placeholder="Brief title of your complaint"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">Description *</label>
                                <textarea
                                    value={newComplaint.description}
                                    onChange={(e) => setNewComplaint({ ...newComplaint, description: e.target.value })}
                                    className="input-field"
                                    rows={4}
                                    placeholder="Describe your complaint in detail..."
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">Category</label>
                                    <select
                                        value={newComplaint.category}
                                        onChange={(e) => setNewComplaint({ ...newComplaint, category: e.target.value })}
                                        className="input-field cursor-pointer"
                                    >
                                        <option value="" className="bg-gray-900">Select</option>
                                        <option value="maintenance" className="bg-gray-900">Maintenance</option>
                                        <option value="cleanliness" className="bg-gray-900">Cleanliness</option>
                                        <option value="electricity" className="bg-gray-900">Electricity</option>
                                        <option value="plumbing" className="bg-gray-900">Plumbing</option>
                                        <option value="other" className="bg-gray-900">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">Priority</label>
                                    <select
                                        value={newComplaint.priority}
                                        onChange={(e) => setNewComplaint({ ...newComplaint, priority: e.target.value })}
                                        className="input-field cursor-pointer"
                                    >
                                        <option value="low" className="bg-gray-900">Low</option>
                                        <option value="medium" className="bg-gray-900">Medium</option>
                                        <option value="high" className="bg-gray-900">High</option>
                                    </select>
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
