import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, Building2, Trash2, Edit, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { hallsAPI } from '@/lib/api';
import { useAuthStore, isSuperAdmin } from '@/store/authStore';
import { formatDate } from '@/lib/utils';

export default function HallsPage() {
    const { user } = useAuthStore();
    const queryClient = useQueryClient();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [newHall, setNewHall] = useState({ name: '', address: '', description: '' });

    const { data, isLoading } = useQuery({
        queryKey: ['halls'],
        queryFn: () => hallsAPI.getAll(),
    });

    const createMutation = useMutation({
        mutationFn: (data: { name: string; address?: string; description?: string }) =>
            hallsAPI.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['halls'] });
            setIsCreateOpen(false);
            setNewHall({ name: '', address: '', description: '' });
            toast.success('Hall created successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to create hall');
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => hallsAPI.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['halls'] });
            toast.success('Hall deleted successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to delete hall');
        },
    });

    const halls = data?.data?.data?.halls || [];

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newHall.name.trim()) {
            toast.error('Hall name is required');
            return;
        }
        createMutation.mutate(newHall);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                        <Building2 className="w-8 h-8 text-cyan-400" />
                        Halls Management
                    </h1>
                    <p className="text-gray-400 mt-1">Manage all halls in the system</p>
                </div>
                <button
                    onClick={() => setIsCreateOpen(true)}
                    className="btn-primary flex items-center gap-2 w-fit"
                >
                    <Plus className="w-5 h-5" />
                    Add Hall
                </button>
            </div>

            {/* Halls grid */}
            {isLoading ? (
                <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
                </div>
            ) : halls.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <Building2 className="w-16 h-16 text-gray-500 mx-auto mb-4" />
                    <p className="text-gray-400">No halls found. Create your first hall!</p>
                </div>
            ) : (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                >
                    {halls.map((hall: any) => (
                        <motion.div
                            key={hall.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="glass-card p-6 hover:border-cyan-400/30 transition-all group"
                        >
                            <div className="flex items-start justify-between mb-4">
                                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
                                    <Building2 className="w-6 h-6 text-white" />
                                </div>
                                {user && isSuperAdmin(user.role) && (
                                    <button
                                        onClick={() => {
                                            if (confirm('Are you sure you want to delete this hall?')) {
                                                deleteMutation.mutate(hall.id);
                                            }
                                        }}
                                        className="opacity-0 group-hover:opacity-100 p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                            <h3 className="text-xl font-semibold text-white mb-2">{hall.name}</h3>
                            {hall.address && (
                                <p className="text-gray-400 text-sm mb-2">{hall.address}</p>
                            )}
                            {hall.description && (
                                <p className="text-gray-500 text-sm mb-4">{hall.description}</p>
                            )}
                            <div className="flex items-center justify-between pt-4 border-t border-white/10">
                                <span className="text-sm text-gray-500">
                                    {hall.floorCount || 0} Floors
                                </span>
                                <span className="text-xs text-gray-500">
                                    Created {formatDate(hall.createdAt)}
                                </span>
                            </div>
                        </motion.div>
                    ))}
                </motion.div>
            )}

            {/* Create modal */}
            {isCreateOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="glass-card p-6 w-full max-w-md"
                    >
                        <h2 className="text-xl font-semibold text-white mb-6">Create New Hall</h2>
                        <form onSubmit={handleCreate} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Hall Name *
                                </label>
                                <input
                                    type="text"
                                    value={newHall.name}
                                    onChange={(e) => setNewHall({ ...newHall, name: e.target.value })}
                                    className="input-field"
                                    placeholder="e.g., Shahjalal Hall"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Address
                                </label>
                                <input
                                    type="text"
                                    value={newHall.address}
                                    onChange={(e) => setNewHall({ ...newHall, address: e.target.value })}
                                    className="input-field"
                                    placeholder="e.g., University Campus"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Description
                                </label>
                                <textarea
                                    value={newHall.description}
                                    onChange={(e) => setNewHall({ ...newHall, description: e.target.value })}
                                    className="input-field"
                                    rows={3}
                                    placeholder="Brief description of the hall..."
                                />
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setIsCreateOpen(false)}
                                    className="flex-1 px-4 py-3 rounded-lg border border-white/10 text-gray-400 hover:bg-white/5 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={createMutation.isPending}
                                    className="flex-1 btn-primary flex items-center justify-center gap-2"
                                >
                                    {createMutation.isPending ? (
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                    ) : (
                                        <>
                                            <Plus className="w-5 h-5" />
                                            Create
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </motion.div>
                </div>
            )}
        </div>
    );
}
