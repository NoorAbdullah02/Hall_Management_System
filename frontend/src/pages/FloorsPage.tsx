import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, Layers, Trash2, Users, DoorOpen, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { floorsAPI, hallsAPI } from '@/lib/api';
import { useAuthStore, isSuperAdmin, canManageFloors } from '@/store/authStore';

export default function FloorsPage() {
    const { user } = useAuthStore();
    const queryClient = useQueryClient();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [newFloor, setNewFloor] = useState({ hallId: '', floorNumber: 1, name: '' });

    const { data: floorsData, isLoading } = useQuery({
        queryKey: ['floors'],
        queryFn: () => floorsAPI.getAll(),
    });

    const { data: hallsData } = useQuery({
        queryKey: ['halls'],
        queryFn: () => hallsAPI.getAll(),
    });

    const createMutation = useMutation({
        mutationFn: (data: { hallId: string; floorNumber: number; name?: string }) =>
            floorsAPI.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['floors'] });
            setIsCreateOpen(false);
            setNewFloor({ hallId: '', floorNumber: 1, name: '' });
            toast.success('Floor created successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to create floor');
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => floorsAPI.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['floors'] });
            toast.success('Floor deleted successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to delete floor');
        },
    });

    const floors = floorsData?.data?.data?.floors || [];
    const halls = hallsData?.data?.data?.halls || [];

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newFloor.hallId) {
            toast.error('Please select a hall');
            return;
        }
        createMutation.mutate(newFloor);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                        <Layers className="w-8 h-8 text-purple-400" />
                        Floors Management
                    </h1>
                    <p className="text-gray-400 mt-1">Manage floors across all halls</p>
                </div>
                {user && canManageFloors(user.role) && (
                    <button
                        onClick={() => setIsCreateOpen(true)}
                        className="btn-secondary flex items-center gap-2 w-fit"
                    >
                        <Plus className="w-5 h-5" />
                        Add Floor
                    </button>
                )}
            </div>

            {/* Floors table */}
            {isLoading ? (
                <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
                </div>
            ) : floors.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <Layers className="w-16 h-16 text-gray-500 mx-auto mb-4" />
                    <p className="text-gray-400">No floors found. Create your first floor!</p>
                </div>
            ) : (
                <div className="table-container overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr>
                                <th className="table-header">Floor</th>
                                <th className="table-header">Hall</th>
                                <th className="table-header">Admin</th>
                                <th className="table-header">Rooms</th>
                                <th className="table-header text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {floors.map((floor: any) => (
                                <motion.tr
                                    key={floor.id}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="table-row"
                                >
                                    <td className="table-cell">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                                                <span className="text-purple-400 font-bold">{floor.floorNumber}</span>
                                            </div>
                                            <span className="text-white font-medium">{floor.name || `Floor ${floor.floorNumber}`}</span>
                                        </div>
                                    </td>
                                    <td className="table-cell text-gray-400">
                                        {halls.find((h: any) => h.id === floor.hallId)?.name || 'Unknown'}
                                    </td>
                                    <td className="table-cell">
                                        {floor.admin ? (
                                            <div className="flex items-center gap-2">
                                                <Users className="w-4 h-4 text-cyan-400" />
                                                <span className="text-white">{floor.admin.name}</span>
                                            </div>
                                        ) : (
                                            <span className="text-gray-500">Not assigned</span>
                                        )}
                                    </td>
                                    <td className="table-cell">
                                        <div className="flex items-center gap-2">
                                            <DoorOpen className="w-4 h-4 text-green-400" />
                                            <span className="text-white">{floor.roomCount || 0}</span>
                                        </div>
                                    </td>
                                    <td className="table-cell text-right">
                                        {user && (isSuperAdmin(user.role) || canManageFloors(user.role)) && (
                                            <button
                                                onClick={() => {
                                                    if (confirm('Are you sure?')) {
                                                        deleteMutation.mutate(floor.id);
                                                    }
                                                }}
                                                className="p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </td>
                                </motion.tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Create modal */}
            {isCreateOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="glass-card p-6 w-full max-w-md"
                    >
                        <h2 className="text-xl font-semibold text-white mb-6">Add New Floor</h2>
                        <form onSubmit={handleCreate} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Select Hall *
                                </label>
                                <select
                                    value={newFloor.hallId}
                                    onChange={(e) => setNewFloor({ ...newFloor, hallId: e.target.value })}
                                    className="input-field cursor-pointer"
                                >
                                    <option value="" className="bg-gray-900">Select a hall</option>
                                    {halls.map((hall: any) => (
                                        <option key={hall.id} value={hall.id} className="bg-gray-900">
                                            {hall.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Floor Number *
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    value={newFloor.floorNumber}
                                    onChange={(e) => setNewFloor({ ...newFloor, floorNumber: parseInt(e.target.value) || 1 })}
                                    className="input-field"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Floor Name (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={newFloor.name}
                                    onChange={(e) => setNewFloor({ ...newFloor, name: e.target.value })}
                                    className="input-field"
                                    placeholder="e.g., Ground Floor"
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
                                    className="flex-1 btn-secondary flex items-center justify-center gap-2"
                                >
                                    {createMutation.isPending ? (
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                    ) : (
                                        'Create Floor'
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
