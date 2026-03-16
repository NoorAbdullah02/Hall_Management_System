import { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { User, Mail, Phone, Shield, Camera, Loader2, Save, LogOut, Utensils, Wallet, LogIn, Plus, Home } from 'lucide-react';
import { useQueryClient, useMutation, useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/authStore';
import { usersAPI, mealsAPI } from '@/lib/api';
import { getRoleDisplayName, getRoleBadgeColor, getInitials, formatCurrency } from '@/lib/utils';

import DigitalIDCard from '@/components/DigitalIDCard';
import { RoomChangeModal, RoomChangeRequestsList } from '@/components/RoomChangeModal';

export default function ProfilePage() {
    const { user, updateUser } = useAuthStore();
    const queryClient = useQueryClient();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [activeTab, setActiveTab] = useState<'profile' | 'id_card' | 'room_change'>('profile');
    const [isRoomChangeModalOpen, setIsRoomChangeModalOpen] = useState(false);
    const [formData, setFormData] = useState({
        name: user?.name || '',
        phone: user?.phone || '',
    });

    const { data: userDetailsData } = useQuery({
        queryKey: ['user-details', user?.id],
        queryFn: () => usersAPI.getById(user?.id!),
        enabled: !!user?.id,
    });

    const userDetails = userDetailsData?.data?.data?.user;

    const { data: statsData } = useQuery({
        queryKey: ['student-meal-stats'],
        queryFn: () => mealsAPI.getStudentStats(),
        enabled: user?.role === 'student',
    });

    const studentStats = statsData?.data?.data || { todayCost: 0, monthlyTotal: 0 };

    if (!user) return null;

    const uploadMutation = useMutation({
        mutationFn: (file: File) => usersAPI.uploadProfileImage(file),
        onSuccess: (response) => {
            const updatedUser = response.data.data.user;
            updateUser(updatedUser);
            queryClient.invalidateQueries({ queryKey: ['auth-me'] });
            toast.success('Profile picture updated');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to upload image');
        },
    });

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 2 * 1024 * 1024) {
                toast.error('Image size must be less than 2MB');
                return;
            }
            uploadMutation.mutate(file);
        }
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            await usersAPI.update(user.id, formData);
            updateUser(formData);
            setIsEditing(false);
            toast.success('Profile updated successfully');
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Failed to update profile');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="max-w-2xl mx-auto space-y-6">
            {/* Header */}
            <div className="text-center">
                <h1 className="text-2xl font-bold text-white">Profile Settings</h1>
                <p className="text-gray-400 mt-1">Manage your account information</p>
            </div>

            {/* Tab Navigation */}
            <div className="flex p-1 bg-white/5 rounded-xl mb-6">
                <button
                    onClick={() => setActiveTab('profile')}
                    className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'profile'
                        ? 'bg-cyan-500 text-white shadow-lg'
                        : 'text-gray-400 hover:text-white'
                        }`}
                >
                    Profile Details
                </button>
                <button
                    onClick={() => setActiveTab('id_card')}
                    className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'id_card'
                        ? 'bg-purple-500 text-white shadow-lg'
                        : 'text-gray-400 hover:text-white'
                        }`}
                >
                    Digital ID Card
                </button>
                {user.role === 'student' && (
                    <button
                        onClick={() => setActiveTab('room_change')}
                        className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'room_change'
                            ? 'bg-orange-500 text-white shadow-lg'
                            : 'text-gray-400 hover:text-white'
                            }`}
                    >
                        <span className="flex items-center justify-center gap-2">
                            <LogIn className="w-4 h-4" />
                            Room Change
                        </span>
                    </button>
                )}
            </div>

            {activeTab === 'profile' ? (
                <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="glass-card p-8"
                >
                    {/* Avatar */}
                    <div className="flex flex-col items-center mb-8">
                        <div className="relative">
                            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-cyan-500 via-purple-500 to-pink-500 flex items-center justify-center text-white text-3xl font-bold shadow-glow overflow-hidden">
                                {uploadMutation.isPending ? (
                                    <Loader2 className="w-8 h-8 animate-spin" />
                                ) : user.profileImage ? (
                                    <img src={user.profileImage} alt={user.name} className="w-full h-full rounded-full object-cover" />
                                ) : (
                                    getInitials(user.name)
                                )}
                            </div>
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                disabled={uploadMutation.isPending}
                                className={`absolute bottom-0 right-0 w-8 h-8 rounded-full bg-cyan-500 flex items-center justify-center text-white hover:bg-cyan-400 transition-colors ${uploadMutation.isPending ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                                <Camera className="w-4 h-4" />
                            </button>
                            <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleImageUpload}
                                accept="image/*"
                                className="hidden"
                            />
                        </div>
                        <h2 className="text-xl font-bold text-white mt-4">{user.name}</h2>
                        <span className={`badge ${getRoleBadgeColor(user.role)} mt-2`}>
                            <Shield className="w-3 h-3 mr-1" />
                            {getRoleDisplayName(user.role)}
                        </span>
                    </div>

                    {/* Meal Stats for Students */}
                    {user.role === 'student' && (
                        <div className="grid grid-cols-2 gap-4 mb-8">
                            <div className="p-4 rounded-2xl bg-cyan-500/5 border border-cyan-500/10 flex items-center gap-4">
                                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 flex items-center justify-center">
                                    <Utensils className="w-5 h-5 text-cyan-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">Today's Meal</p>
                                    <p className="text-lg font-black text-white">{formatCurrency(studentStats.todayCost)}</p>
                                </div>
                            </div>
                            <div className="p-4 rounded-2xl bg-purple-500/5 border border-purple-500/10 flex items-center gap-4">
                                <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center">
                                    <Wallet className="w-5 h-5 text-purple-400" />
                                </div>
                                <div>
                                    <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">Monthly Total</p>
                                    <p className="text-lg font-black text-white">{formatCurrency(studentStats.monthlyTotal)}</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Info */}
                    <div className="space-y-6">
                        <div className="flex items-center gap-4 p-4 rounded-lg bg-white/5">
                            <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                                <Mail className="w-5 h-5 text-blue-400" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm text-gray-400">Email Address</p>
                                <p className="text-white">{user.email}</p>
                            </div>
                        </div>

                        {isEditing ? (
                            <>
                                <div className="space-y-2">
                                    <label className="block text-sm font-medium text-gray-300">Full Name</label>
                                    <div className="relative">
                                        <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                        <input
                                            type="text"
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            className="input-field pl-12"
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="block text-sm font-medium text-gray-300">Phone Number</label>
                                    <div className="relative">
                                        <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                        <input
                                            type="tel"
                                            value={formData.phone}
                                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                            className="input-field pl-12"
                                            placeholder="+880 1XXX-XXXXXX"
                                        />
                                    </div>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="flex items-center gap-4 p-4 rounded-lg bg-white/5">
                                    <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                                        <User className="w-5 h-5 text-purple-400" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm text-gray-400">Full Name</p>
                                        <p className="text-white">{user.name}</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-4 p-4 rounded-lg bg-white/5">
                                    <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                                        <Phone className="w-5 h-5 text-green-400" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm text-gray-400">Phone Number</p>
                                        <p className="text-white">{user.phone || 'Not provided'}</p>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>

                    {/* Actions */}
                    <div className="mt-8 flex flex-col sm:flex-row gap-3">
                        {isEditing ? (
                            <>
                                <button
                                    onClick={() => setIsEditing(false)}
                                    className="flex-1 px-4 py-3 rounded-lg border border-white/10 text-gray-400 hover:bg-white/5 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSave}
                                    disabled={isSaving}
                                    className="flex-1 btn-primary flex items-center justify-center gap-2"
                                >
                                    {isSaving ? (
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                    ) : (
                                        <>
                                            <Save className="w-5 h-5" />
                                            Save Changes
                                        </>
                                    )}
                                </button>
                            </>
                        ) : (
                            <>
                                <button
                                    onClick={() => setIsEditing(true)}
                                    className="flex-1 btn-outline"
                                >
                                    Edit Profile
                                </button>
                                <button
                                    onClick={() => {
                                        useAuthStore.getState().logout();
                                        window.location.href = '/login';
                                    }}
                                    className="flex-1 px-4 py-3 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 transition-all flex items-center justify-center gap-2"
                                >
                                    <LogOut className="w-5 h-5" />
                                    Sign Out
                                </button>
                            </>
                        )}
                    </div>
                </motion.div>
            ) : activeTab === 'id_card' ? (
                <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="flex justify-center"
                >
                    {userDetails ? (
                        <DigitalIDCard user={{ ...user, ...userDetails }} />
                    ) : (
                        <div className="py-20 flex flex-col items-center gap-3 text-gray-500">
                            <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
                            <p>Loading ID Card Details...</p>
                        </div>
                    )}
                </motion.div>
            ) : (
                <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="w-full"
                >
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Room Change Request Form */}
                        <div className="lg:col-span-2">
                            <div className="glass-card p-8">
                                <div className="flex items-center gap-3 mb-6">
                                    <LogIn className="w-6 h-6 text-orange-400" />
                                    <h3 className="text-xl font-bold text-white">Request Room Change</h3>
                                </div>
                                <button
                                    onClick={() => setIsRoomChangeModalOpen(true)}
                                    className="w-full btn-primary flex items-center justify-center gap-2"
                                >
                                    <Plus className="w-5 h-5" />
                                    Submit New Request
                                </button>
                                <div className="mt-6">
                                    <RoomChangeRequestsList isAdmin={false} />
                                </div>
                            </div>
                        </div>

                        {/* Room Information */}
                        <div>
                            <div className="glass-card p-6">
                                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                                    <Home className="w-5 h-5 text-cyan-400" />
                                    Current Room
                                </h3>
                                <div className="space-y-3">
                                    <div>
                                        <p className="text-sm text-gray-400">Hall</p>
                                        <p className="text-white font-semibold">
                                            {userDetails?.hallName || 'Not Assigned'}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-400">Floor</p>
                                        <p className="text-white font-semibold">
                                            {userDetails?.floorName ? `${userDetails.floorName} (${userDetails.floorNumber})` : 'Not Assigned'}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-400">Room</p>
                                        <p className="text-white font-semibold">
                                            {userDetails?.roomNumber || 'Not Assigned'}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-400">Seat</p>
                                        <p className="text-white font-semibold">
                                            {userDetails?.seatNumber || 'Not Assigned'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </motion.div>
            )}

            {/* Room Change Modal */}
            <RoomChangeModal
                isOpen={isRoomChangeModalOpen}
                onClose={() => setIsRoomChangeModalOpen(false)}
                studentId={user.id}
                currentRoomId={user.seat?.room?.id}
            />
        </div>
    );
}
