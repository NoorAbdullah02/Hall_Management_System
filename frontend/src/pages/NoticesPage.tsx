import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Megaphone, Trash2, Plus, Loader2, X, Globe, Building2, Calendar, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import { noticesAPI, hallsAPI } from '@/lib/api';
import { useAuthStore, isSuperAdmin } from '@/store/authStore';
import { formatDate } from '@/lib/utils';

export default function NoticesPage() {
    const { user } = useAuthStore();
    const queryClient = useQueryClient();
    const [isCreateOpen, setIsCreateOpen] = useState(false);

    // Form state
    const [form, setForm] = useState({
        title: '',
        content: '',
        isGlobal: false,
        hallId: '',
        expiresAt: '',
    });

    const { data: noticesData, isLoading } = useQuery({
        queryKey: ['notices'],
        queryFn: () => noticesAPI.getAll(),
    });

    const { data: hallsData } = useQuery({
        queryKey: ['halls'],
        queryFn: () => hallsAPI.getAll(),
        enabled: isSuperAdmin((user?.role as any) || ''),
    });

    const createMutation = useMutation({
        mutationFn: (data: any) => noticesAPI.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['notices'] });
            setIsCreateOpen(false);
            setForm({ title: '', content: '', isGlobal: false, hallId: '', expiresAt: '' });
            toast.success('Notice published successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to publish notice');
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => noticesAPI.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['notices'] });
            toast.success('Notice deleted');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to delete notice');
        },
    });

    const notices = noticesData?.data?.data?.notices || [];
    const halls = hallsData?.data?.data?.halls || [];

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();

        // Validation
        if (!form.title || !form.content) {
            toast.error('Title and content are required');
            return;
        }

        const payload = {
            ...form,
            hallId: form.isGlobal ? undefined : (isSuperAdmin((user?.role as any) || '') ? form.hallId : user?.hallId),
            expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : undefined,
        };

        createMutation.mutate(payload);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                        <Megaphone className="w-8 h-8 text-cyan-400" />
                        Notice Board
                    </h1>
                    <p className="text-gray-400 mt-1">Broadcast announcements to students</p>
                </div>
                <button
                    onClick={() => setIsCreateOpen(true)}
                    className="btn-primary flex items-center gap-2"
                >
                    <Plus className="w-5 h-5" />
                    New Notice
                </button>
            </div>

            {/* Notices List */}
            {isLoading ? (
                <div className="flex justify-center py-12">
                    <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
                </div>
            ) : notices.length === 0 ? (
                <div className="glass-card p-12 text-center text-gray-500">
                    <Megaphone className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p>No notices found</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {notices.map((notice: any) => (
                        <motion.div
                            key={notice.id}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="glass-card p-6 flex flex-col relative group"
                        >
                            <div className="flex items-start justify-between mb-4">
                                <div>
                                    <div className="flex items-center gap-2 mb-2">
                                        {notice.isGlobal ? (
                                            <span className="badge badge-success flex items-center gap-1">
                                                <Globe className="w-3 h-3" /> Global
                                            </span>
                                        ) : (
                                            <span className="badge badge-info flex items-center gap-1">
                                                <Building2 className="w-3 h-3" /> Hall
                                            </span>
                                        )}
                                        {notice.expiresAt && new Date(notice.expiresAt) < new Date() && (
                                            <span className="badge bg-red-500/10 text-red-400 border-red-500/20">Expired</span>
                                        )}
                                    </div>
                                    <h3 className="text-lg font-bold text-white leading-tight">{notice.title}</h3>
                                </div>
                                {(isSuperAdmin((user?.role as any) || '') || notice.createdBy?.id === user?.id) && (
                                    <button
                                        onClick={() => {
                                            if (confirm('Delete this notice?')) deleteMutation.mutate(notice.id);
                                        }}
                                        className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                )}
                            </div>

                            <div className="flex-1 text-gray-300 text-sm whitespace-pre-wrap mb-4">
                                {notice.content}
                            </div>

                            <div className="mt-auto pt-4 border-t border-white/5 flex items-center justify-between text-xs text-gray-500">
                                <div className="flex items-center gap-1">
                                    <Calendar className="w-3 h-3" />
                                    {formatDate(notice.createdAt)}
                                </div>
                                {notice.expiresAt && (
                                    <div className="flex items-center gap-1 text-orange-400/80">
                                        <Clock className="w-3 h-3" />
                                        Exp: {formatDate(notice.expiresAt)}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}

            {/* Create Modal */}
            <AnimatePresence>
                {isCreateOpen && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="glass-card w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto"
                        >
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-bold text-white">Create New Notice</h2>
                                <button onClick={() => setIsCreateOpen(false)} className="text-gray-400 hover:text-white">
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            <form onSubmit={handleCreate} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-1">Title</label>
                                    <input
                                        type="text"
                                        value={form.title}
                                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                                        className="input-field"
                                        placeholder="Enter notice title"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-1">Content</label>
                                    <textarea
                                        value={form.content}
                                        onChange={(e) => setForm({ ...form, content: e.target.value })}
                                        className="input-field min-h-[120px]"
                                        placeholder="Write your announcement..."
                                        required
                                    />
                                </div>

                                {isSuperAdmin((user?.role as any) || '') && (
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            id="isGlobal"
                                            checked={form.isGlobal}
                                            onChange={(e) => setForm({ ...form, isGlobal: e.target.checked })}
                                            className="w-4 h-4 rounded border-gray-600"
                                        />
                                        <label htmlFor="isGlobal" className="text-white text-sm cursor-pointer select-none">
                                            Global Notice (Visible to all halls)
                                        </label>
                                    </div>
                                )}

                                {isSuperAdmin((user?.role as any) || '') && !form.isGlobal && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-400 mb-1">Select Hall</label>
                                        <select
                                            value={form.hallId}
                                            onChange={(e) => setForm({ ...form, hallId: e.target.value })}
                                            className="input-field"
                                            required={!form.isGlobal}
                                        >
                                            <option value="" className="bg-gray-900">Select a hall</option>
                                            {halls.map((h: any) => (
                                                <option key={h.id} value={h.id} className="bg-gray-900">{h.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-1">Expires At (Optional)</label>
                                    <input
                                        type="datetime-local"
                                        value={form.expiresAt}
                                        onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                                        className="input-field w-auto"
                                    />
                                </div>

                                <div className="pt-4 flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setIsCreateOpen(false)}
                                        className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl transition-colors font-medium border border-white/10"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={createMutation.isPending}
                                        className="flex-1 btn-primary flex items-center justify-center gap-2"
                                    >
                                        {createMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Publish Notice'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
