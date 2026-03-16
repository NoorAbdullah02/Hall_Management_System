import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Trash2, Search, Loader2, UserX, UserCheck, Upload, X, FileText, CheckCircle, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { usersAPI } from '@/lib/api';
import { useAuthStore, isSuperAdmin } from '@/store/authStore';
import { formatDate, getRoleDisplayName, getRoleBadgeColor, getInitials, formatLocalDate } from '@/lib/utils';

export default function UsersPage() {
    const { user } = useAuthStore();
    const queryClient = useQueryClient();
    const [roleFilter, setRoleFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [dateFilter, setDateFilter] = useState(formatLocalDate(new Date()));
    const [isImportOpen, setIsImportOpen] = useState(false);

    const { data, isLoading } = useQuery({
        queryKey: ['users', roleFilter, searchQuery, dateFilter],
        queryFn: () => usersAPI.getAll(roleFilter || undefined, searchQuery || undefined, undefined, dateFilter),
    });

    const deleteMutation = useMutation({
        mutationFn: (id: string) => usersAPI.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
            toast.success('User deleted');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to delete user');
        },
    });

    const toggleApprovalMutation = useMutation({
        mutationFn: ({ id, isApproved }: { id: string; isApproved: boolean }) =>
            usersAPI.update(id, { isApproved }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
            toast.success('User approval status updated');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to update user');
        },
    });

    const toggleActiveMutation = useMutation({
        mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
            usersAPI.update(id, { isActive }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
            toast.success('User status updated');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to update user');
        },
    });

    const users = data?.data?.data?.users || [];
    const canDelete = user && isSuperAdmin(user.role);

    const roleOptions = [
        { value: '', label: 'All Roles' },
        { value: 'hall_admin', label: 'Hall Admin' },
        { value: 'floor_admin', label: 'Floor Admin' },
        { value: 'meal_admin', label: 'Meal Admin' },
        { value: 'student', label: 'Student' },
    ];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                        <Users className="w-8 h-8 text-blue-400" />
                        User Management
                    </h1>
                    <p className="text-gray-400 mt-1">Manage all system users</p>
                </div>
                {canDelete && (
                    <button
                        onClick={() => setIsImportOpen(true)}
                        className="btn-secondary flex items-center gap-2"
                    >
                        <Upload className="w-5 h-5" />
                        Bulk Import
                    </button>
                )}
            </div>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by name or email..."
                        className="input-field pl-12"
                    />
                </div>
                <div className="flex gap-4">
                    <input
                        type="date"
                        value={dateFilter}
                        onChange={(e) => setDateFilter(e.target.value)}
                        className="input-field w-auto cursor-pointer"
                    />
                    <select
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value)}
                        className="input-field w-auto cursor-pointer"
                    >
                        {roleOptions.map(opt => (
                            <option key={opt.value} value={opt.value} className="bg-gray-900">{opt.label}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Users table */}
            {isLoading ? (
                <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
                </div>
            ) : users.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <Users className="w-16 h-16 text-gray-500 mx-auto mb-4" />
                    <p className="text-gray-400">No users found</p>
                </div>
            ) : (
                <div className="table-container overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr>
                                <th className="table-header">User</th>
                                <th className="table-header text-center">Meal</th>
                                <th className="table-header">Room/Seat</th>
                                <th className="table-header">Role</th>
                                <th className="table-header">Status</th>
                                <th className="table-header">Joined</th>
                                <th className="table-header text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((u: any) => (
                                <motion.tr
                                    key={u.id}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="table-row"
                                >
                                    <td className="table-cell">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold text-sm">
                                                {getInitials(u.name)}
                                            </div>
                                            <div>
                                                <p className="text-white font-medium">{u.name}</p>
                                                <p className="text-sm text-gray-500">{u.email}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="table-cell text-center">
                                        {u.role === 'student' ? (
                                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${u.mealStatus === 'on' ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 'bg-red-500/20 text-red-400 border border-red-500/30'}`}>
                                                {u.mealStatus ? u.mealStatus.toUpperCase() : 'OFF'}
                                            </span>
                                        ) : (
                                            <span className="text-gray-600">—</span>
                                        )}
                                    </td>
                                    <td className="table-cell">
                                        {u.role === 'student' ? (
                                            u.room ? (
                                                <div className="flex flex-col">
                                                    <span className="text-white font-medium">Room {u.room}</span>
                                                    <span className="text-[10px] text-gray-500 font-mono">SEAT: {u.seat}</span>
                                                </div>
                                            ) : (
                                                <span className="text-gray-500 italic text-sm">Unassigned</span>
                                            )
                                        ) : (
                                            <span className="text-gray-600">—</span>
                                        )}
                                    </td>
                                    <td className="table-cell">
                                        <span className={`badge ${getRoleBadgeColor(u.role)}`}>
                                            {getRoleDisplayName(u.role)}
                                        </span>
                                        {u.assignedFloor && (
                                            <p className="text-xs text-gray-500 mt-1">
                                                {u.assignedFloor.name || `Floor ${u.assignedFloor.floorNumber}`}
                                            </p>
                                        )}
                                    </td>
                                    <td className="table-cell">
                                        <div className="flex flex-col gap-1">
                                            <span className={`badge ${u.isActive ? 'badge-success' : 'badge-error'}`}>
                                                {u.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                            <span className={`badge ${u.isApproved ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'} border`}>
                                                {u.isApproved ? 'Approved' : 'Pending'}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="table-cell text-gray-400 text-sm">{formatDate(u.createdAt)}</td>
                                    <td className="table-cell text-right">
                                        <div className="flex justify-end gap-2">
                                            <button
                                                onClick={() => toggleActiveMutation.mutate({ id: u.id, isActive: !u.isActive })}
                                                className={`p-2 rounded-lg ${u.isActive ? 'bg-yellow-500/10 text-yellow-400 hover:bg-yellow-500/20' : 'bg-green-500/10 text-green-400 hover:bg-green-500/20'}`}
                                                title={u.isActive ? 'Deactivate' : 'Activate'}
                                            >
                                                {u.isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                                            </button>
                                            {user && isSuperAdmin(user.role) && !u.isApproved && (
                                                <button
                                                    onClick={() => toggleApprovalMutation.mutate({ id: u.id, isApproved: true })}
                                                    className="p-2 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20"
                                                    title="Approve User"
                                                >
                                                    <CheckCircle className="w-4 h-4" />
                                                </button>
                                            )}
                                            {user && isSuperAdmin(user.role) && u.isApproved && u.role !== 'student' && (
                                                <button
                                                    onClick={() => toggleApprovalMutation.mutate({ id: u.id, isApproved: false })}
                                                    className="p-2 rounded-lg bg-orange-500/10 text-orange-400 hover:bg-orange-500/20"
                                                    title="Revoke Approval"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            )}
                                            {canDelete && (
                                                <button
                                                    onClick={() => {
                                                        if (confirm(`Delete ${u.name}?`)) {
                                                            deleteMutation.mutate(u.id);
                                                        }
                                                    }}
                                                    className="p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20"
                                                    title="Delete"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </motion.tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Import Modal */}
            <AnimatePresence>
                {isImportOpen && (
                    <ImportModal onClose={() => setIsImportOpen(false)} />
                )}
            </AnimatePresence>
        </div>
    );
}

function ImportModal({ onClose }: { onClose: () => void }) {
    const queryClient = useQueryClient();
    const [dragActive, setDragActive] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [parsedData, setParsedData] = useState<any[]>([]);
    const [error, setError] = useState<string | null>(null);

    // Process CSV
    const processFile = (file: File) => {
        if (file.type !== 'text/csv' && !file.name.endsWith('.csv')) {
            setError('Please upload a valid CSV file');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target?.result as string;
            const lines = text.split(/\r\n|\n/).filter(line => line.trim() !== '');

            if (lines.length < 2) {
                setError('CSV file is empty or missing headers');
                return;
            }

            const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
            const required = ['name', 'email', 'role'];
            const missing = required.filter(r => !headers.includes(r));

            if (missing.length > 0) {
                setError(`Missing columns: ${missing.join(', ')}`);
                return;
            }

            const data = lines.slice(1).map(line => {
                const values = line.split(',').map(v => v.trim());
                const obj: any = {};
                headers.forEach((h, i) => {
                    obj[h] = values[i];
                });
                return obj;
            });

            setParsedData(data);
            setFile(file);
            setError(null);
        };
        reader.readAsText(file);
    };

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true);
        } else if (e.type === 'dragleave') {
            setDragActive(false);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            processFile(e.dataTransfer.files[0]);
        }
    };

    const importMutation = useMutation({
        mutationFn: (users: any[]) => usersAPI.bulkImport(users),
        onSuccess: (response) => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
            toast.success(response.data.message);
            onClose();
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Import failed');
        }
    });

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="glass-card bg-[#0f172a] w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex justify-between items-center p-6 border-b border-white/10">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <Upload className="w-5 h-5 text-blue-400" />
                        Bulk Import Users
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-white">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="p-6 overflow-y-auto">
                    {!file ? (
                        <div
                            className={`border-2 border-dashed rounded-xl p-12 text-center transition-all ${dragActive ? 'border-blue-400 bg-blue-400/10' : 'border-white/10 hover:border-white/20 hover:bg-white/5'}`}
                            onDragEnter={handleDrag}
                            onDragLeave={handleDrag}
                            onDragOver={handleDrag}
                            onDrop={handleDrop}
                        >
                            <FileText className="w-12 h-12 text-gray-500 mx-auto mb-4" />
                            <p className="text-lg text-white font-medium mb-2">Drag & Drop CSV File</p>
                            <p className="text-sm text-gray-400 mb-6">or click to browse</p>
                            <label className="btn-primary cursor-pointer inline-block">
                                Browse Files
                                <input
                                    type="file"
                                    accept=".csv"
                                    className="hidden"
                                    onChange={(e) => e.target.files?.[0] && processFile(e.target.files[0])}
                                />
                            </label>
                            <div className="mt-8 text-xs text-gray-500">
                                <p className="font-bold uppercase mb-2">Required Columns</p>
                                <div className="flex justify-center gap-2">
                                    <span className="bg-white/5 px-2 py-1 rounded">name</span>
                                    <span className="bg-white/5 px-2 py-1 rounded">email</span>
                                    <span className="bg-white/5 px-2 py-1 rounded">role</span>
                                    <span className="bg-white/5 px-2 py-1 rounded border border-dashed border-white/20">phone (opt)</span>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div className="flex items-center justify-between bg-white/5 p-4 rounded-xl border border-white/10">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                                        <FileText className="w-5 h-5 text-green-400" />
                                    </div>
                                    <div>
                                        <p className="text-white font-medium">{file.name}</p>
                                        <p className="text-xs text-gray-400">{parsedData.length} records found</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => { setFile(null); setParsedData([]); }}
                                    className="text-gray-400 hover:text-white"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="border border-white/10 rounded-xl overflow-hidden">
                                <table className="w-full text-sm">
                                    <thead className="bg-white/5">
                                        <tr>
                                            {Object.keys(parsedData[0] || {}).map(k => (
                                                <th key={k} className="px-4 py-3 text-left font-bold text-gray-400 uppercase text-xs">{k}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {parsedData.slice(0, 5).map((row, i) => (
                                            <tr key={i}>
                                                {Object.values(row).map((v: any, j) => (
                                                    <td key={j} className="px-4 py-2 text-gray-300">{v}</td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {parsedData.length > 5 && (
                                    <div className="bg-white/5 px-4 py-2 text-xs text-center text-gray-500 border-t border-white/10">
                                        ...and {parsedData.length - 5} more rows
                                    </div>
                                )}
                            </div>

                            <button
                                onClick={() => importMutation.mutate(parsedData)}
                                disabled={importMutation.isPending}
                                className="btn-primary w-full flex items-center justify-center gap-2"
                            >
                                {importMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
                                Import {parsedData.length} Users
                            </button>
                        </div>
                    )}

                    {error && (
                        <div className="mt-4 p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center gap-3">
                            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                            <p className="text-sm text-red-200">{error}</p>
                        </div>
                    )}
                </div>
            </motion.div>
        </div>
    );
}
