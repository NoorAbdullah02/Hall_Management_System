import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Search, Loader2, UserCog } from 'lucide-react';
import { usersAPI } from '@/lib/api';
import toast from 'react-hot-toast';

export default function SuperAdminDashboard() {
    const queryClient = useQueryClient();
    const [searchTerm, setSearchTerm] = useState('');

    const { data: usersData, isLoading } = useQuery({
        queryKey: ['all-users', searchTerm],
        queryFn: () => usersAPI.getAll(undefined, searchTerm),
    });

    const updateRoleMutation = useMutation({
        mutationFn: ({ id, role }: { id: string; role: string }) => usersAPI.update(id, { role }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['all-users'] });
            toast.success('Role updated successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to update role');
        }
    });

    const users = usersData?.data?.data?.users || [];

    const handleRoleChange = (userId: string, newRole: string) => {
        if (window.confirm(`Are you sure you want to change this user's role to ${newRole}?`)) {
            updateRoleMutation.mutate({ id: userId, role: newRole });
        }
    };

    const roles = [
        { id: 'student', name: 'Student' },
        { id: 'meal_admin', name: 'Meal Admin' },
        { id: 'floor_admin', name: 'Floor Admin' },
        { id: 'hall_admin', name: 'Hall Admin' },
        { id: 'super_admin', name: 'Super Admin' },
    ];

    return (
        <div className="space-y-8">
            <section className="glass-card p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <ShieldCheck className="w-6 h-6 text-emerald-400" />
                        Role & Access Management
                    </h2>
                    <div className="relative max-w-sm w-full">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                        <input
                            type="text"
                            placeholder="Search users by name or email..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="input-field pl-10"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-white/5">
                                <th className="pb-4 text-xs font-bold text-gray-400 uppercase tracking-widest">User</th>
                                <th className="pb-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Current Role</th>
                                <th className="pb-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Assign New Role</th>
                                <th className="pb-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={4} className="py-8 text-center">
                                        <Loader2 className="w-8 h-8 animate-spin text-emerald-400 mx-auto" />
                                    </td>
                                </tr>
                            ) : users.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="py-8 text-center text-gray-500">No users found.</td>
                                </tr>
                            ) : (
                                users.map((user: any) => (
                                    <tr key={user.id} className="hover:bg-white/[0.02] transition-colors">
                                        <td className="py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-400 font-bold">
                                                    {user.name[0]}
                                                </div>
                                                <div>
                                                    <p className="text-sm font-semibold text-white">{user.name}</p>
                                                    <p className="text-xs text-gray-500">{user.email}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-4">
                                            <span className="badge badge-emerald-outline capitalize">
                                                {user.role.replace('_', ' ')}
                                            </span>
                                        </td>
                                        <td className="py-4">
                                            <select
                                                value={user.role}
                                                onChange={(e) => handleRoleChange(user.id, e.target.value)}
                                                className="bg-slate-900 border border-white/10 text-white text-xs rounded-lg p-2 focus:ring-1 focus:ring-emerald-500 outline-none"
                                            >
                                                {roles.map(r => (
                                                    <option key={r.id} value={r.id}>{r.name}</option>
                                                ))}
                                            </select>
                                        </td>
                                        <td className="py-4 text-center">
                                            {updateRoleMutation.isPending && updateRoleMutation.variables?.id === user.id ? (
                                                <Loader2 className="w-4 h-4 animate-spin text-emerald-400 mx-auto" />
                                            ) : (
                                                <UserCog className="w-4 h-4 text-gray-600 hover:text-emerald-400 cursor-pointer mx-auto" />
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}
