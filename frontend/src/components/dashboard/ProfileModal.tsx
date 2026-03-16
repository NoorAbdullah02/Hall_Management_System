import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { usersAPI } from '@/lib/api';
import { X, Camera, User, Phone, Loader2, Save, DoorOpen } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/authStore';
import { RoomChangeModal } from '@/components/RoomChangeModal';

interface ProfileModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
    const queryClient = useQueryClient();
    const { user, setUser } = useAuthStore();
    const [name, setName] = useState(user?.name || '');
    const [phone, setPhone] = useState(user?.phone || '');
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(user?.image || null);
    const [uploading, setUploading] = useState(false);
    const [showRoomChange, setShowRoomChange] = useState(false);

    const updateMutation = useMutation({
        mutationFn: (data: any) => usersAPI.update(user!.id, data),
        onSuccess: (res) => {
            const updatedUser = { ...user!, ...res.data.data.user };
            setUser(updatedUser);
            toast.success('Profile updated');
            queryClient.invalidateQueries({ queryKey: ['auth-me'] });
            if (!file) onClose();
        },
        onError: (err: any) => {
            toast.error(err.response?.data?.error || 'Failed to update profile');
        }
    });

    const uploadMutation = useMutation({
        mutationFn: (file: File) => usersAPI.uploadProfileImage(file),
        onSuccess: (res) => {
            const updatedUser = { ...user!, image: res.data.data.imageUrl };
            setUser(updatedUser);
            toast.success('Profile image updated');
            queryClient.invalidateQueries({ queryKey: ['auth-me'] });
            setUploading(false);
            onClose();
        },
        onError: (err: any) => {
            toast.error(err.response?.data?.error || 'Failed to upload image');
            setUploading(false);
        }
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;

        updateMutation.mutate({ name, phone });

        if (file) {
            setUploading(true);
            uploadMutation.mutate(file);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.[0]) {
            const selectedFile = e.target.files[0];
            setFile(selectedFile);
            setPreview(URL.createObjectURL(selectedFile));
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="glass-card w-full max-w-md overflow-hidden bg-slate-900 border-white/10"
                    >
                        <div className="p-6 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-blue-500/10 to-indigo-500/10">
                            <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                <User className="text-blue-400" size={24} />
                                Edit Profile
                            </h2>
                            <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-6">
                            <div className="flex flex-col items-center gap-4">
                                <div className="relative group">
                                    <div className="w-32 h-32 rounded-3xl overflow-hidden border-4 border-white/5 bg-white/5 shadow-2xl relative">
                                        {preview ? (
                                            <img src={preview} alt="Profile" className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-500/20 to-indigo-500/20 text-blue-400">
                                                <User size={48} />
                                            </div>
                                        )}
                                        <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                            <Camera className="text-white" size={32} />
                                        </div>
                                    </div>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleFileChange}
                                        className="absolute inset-0 opacity-0 cursor-pointer"
                                    />
                                </div>
                                <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Click to change photo</p>
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Full Name</label>
                                    <div className="relative">
                                        <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
                                        <input
                                            type="text"
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:border-blue-500 transition-all"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Phone Number</label>
                                    <div className="relative">
                                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
                                        <input
                                            type="tel"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value)}
                                            placeholder="Your contact number"
                                            className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:border-blue-500 transition-all"
                                        />
                                    </div>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={updateMutation.isPending || uploading}
                                className="w-full py-4 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:shadow-lg hover:shadow-blue-500/20 active:scale-[0.98] transition-all disabled:opacity-50"
                            >
                                {updateMutation.isPending || uploading ? (
                                    <Loader2 className="animate-spin" size={20} />
                                ) : (
                                    <>
                                        <Save size={20} />
                                        Update Profile
                                    </>
                                )}
                            </button>

                            {user?.role === 'student' && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        onClose();
                                        setShowRoomChange(true);
                                    }}
                                    className="w-full py-4 bg-gradient-to-r from-orange-500 to-red-600 text-white rounded-xl font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:shadow-lg hover:shadow-orange-500/20 active:scale-[0.98] transition-all"
                                >
                                    <DoorOpen size={20} />
                                    Request Room Change
                                </button>
                            )}
                        </form>
                    </motion.div>
                </div>
            )}
            {user?.role === 'student' && (
                <RoomChangeModal
                    isOpen={showRoomChange}
                    onClose={() => setShowRoomChange(false)}
                />
            )}
        </AnimatePresence>
    );
}
