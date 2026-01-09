import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Loader2, UserPlus, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { authAPI, floorsAPI } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { useQuery } from '@tanstack/react-query';

const adminRegisterSchema = z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Invalid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string(),
    phone: z.string().optional(),
    role: z.enum(['hall_admin', 'floor_admin', 'meal_admin']),
    floorId: z.string().uuid().optional(),
}).refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
}).refine((data) => data.role !== 'floor_admin' || !!data.floorId, {
    message: 'Floor is required for Floor Admin',
    path: ['floorId'],
});

type RegisterForm = z.infer<typeof adminRegisterSchema>;

const staffRoles = [
    { value: 'hall_admin', label: 'Hall Admin' },
    { value: 'floor_admin', label: 'Floor Admin' },
    { value: 'meal_admin', label: 'Meal Admin' },
];

export default function AdminRegisterPage() {
    const navigate = useNavigate();
    const { login } = useAuthStore();
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const {
        register,
        handleSubmit,
        watch,
        formState: { errors },
    } = useForm<RegisterForm>({
        resolver: zodResolver(adminRegisterSchema),
        defaultValues: {
            role: 'meal_admin',
        }
    });

    const selectedRole = watch('role');

    // Fetch floors for floor_admin assignment
    const { data: floorsData } = useQuery({
        queryKey: ['floors'],
        queryFn: () => floorsAPI.getAll(),
        enabled: selectedRole === 'floor_admin',
    });

    const onSubmit = async (data: RegisterForm) => {
        setIsLoading(true);
        try {
            const { confirmPassword, ...registerData } = data;
            const response = await authAPI.register(registerData);
            const { token, user } = response.data.data;
            login(token, user);
            toast.success(`Welcome, ${user.name}! Admin account created.`);
            navigate('/dashboard');
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Registration failed');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-[#0D0D11]">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(139,92,246,0.1),transparent)]" />

            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative w-full max-w-md"
            >
                <div className="glass-card p-8 border-t-4 border-purple-500">
                    <div className="text-center mb-8">
                        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400">
                            <ShieldCheck className="w-8 h-8" />
                        </div>
                        <h1 className="text-2xl font-bold text-white">Staff Registration</h1>
                        <p className="text-gray-400 mt-2">Create an administrative account</p>
                    </div>

                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">Name</label>
                                <input {...register('name')} className="input-field" placeholder="John Admin" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">Email</label>
                                <input {...register('email')} className="input-field" placeholder="admin@hall.com" />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">Role</label>
                            <select {...register('role')} className="input-field">
                                {staffRoles.map(r => <option key={r.value} value={r.value} className="bg-slate-900">{r.label}</option>)}
                            </select>
                        </div>

                        {selectedRole === 'floor_admin' && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">Assign to Floor</label>
                                <select {...register('floorId')} className="input-field">
                                    <option value="" className="bg-slate-900">Select Floor</option>
                                    {floorsData?.data?.data?.floors?.map((f: any) => (
                                        <option key={f.id} value={f.id} className="bg-slate-900">
                                            Floor {f.floorNumber} ({f.hallName})
                                        </option>
                                    ))}
                                </select>
                                {errors.floorId && <p className="text-red-400 text-xs mt-1">{errors.floorId.message}</p>}
                            </motion.div>
                        )}

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">Phone</label>
                            <input {...register('phone')} className="input-field" placeholder="+880 1XXX-XXXXXX" />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">Password</label>
                            <div className="relative">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    {...register('password')}
                                    className="input-field pr-10"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">Confirm Password</label>
                            <input type="password" {...register('confirmPassword')} className="input-field" />
                        </div>

                        <button type="submit" disabled={isLoading} className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold transition-all flex items-center justify-center gap-2 mt-4 shadow-lg shadow-purple-500/20">
                            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><UserPlus className="w-5 h-5" /> Create Admin Account</>}
                        </button>
                    </form>

                    <div className="mt-6 text-center">
                        <Link to="/login" className="text-xs text-gray-500 hover:text-purple-400 transition-colors">
                            Already have an account? <span className="font-bold">Sign In</span>
                        </Link>
                    </div>
                </div>
            </motion.div>
        </div>
    );
}
