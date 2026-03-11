import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { complaintsAPI } from '@/lib/api';
import { X, Send, Loader2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

interface ComplaintModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function ComplaintModal({ isOpen, onClose }: ComplaintModalProps) {
    const queryClient = useQueryClient();
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [category, setCategory] = useState('maintenance');
    const [priority, setPriority] = useState('medium');

    const mutation = useMutation({
        mutationFn: (data: { title: string; description: string; category: string; priority: string }) =>
            complaintsAPI.create(data),
        onSuccess: () => {
            toast.success('Complaint filed successfully');
            queryClient.invalidateQueries({ queryKey: ['complaints'] });
            onClose();
            setTitle('');
            setDescription('');
        },
        onError: (err: any) => {
            toast.error(err.response?.data?.error || 'Failed to file complaint');
        }
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim() || !description.trim()) return;
        mutation.mutate({ title, description, category, priority });
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="glass-card w-full max-w-md overflow-hidden bg-slate-900/90 border-white/10"
                    >
                        <div className="p-6 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-cyan-500/10 to-blue-500/10">
                            <h2 className="text-xl font-bold text-white flex items-center gap-2">
                                <AlertCircle className="text-cyan-400" size={24} />
                                File a Complaint
                            </h2>
                            <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Title</label>
                                <input
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="Brief summary of the issue"
                                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:border-cyan-500 transition-all"
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Category</label>
                                    <select
                                        value={category}
                                        onChange={(e) => setCategory(e.target.value)}
                                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:border-cyan-500 transition-all appearance-none"
                                    >
                                        <option value="maintenance" className="bg-slate-900">Maintenance</option>
                                        <option value="meal" className="bg-slate-900">Meal Related</option>
                                        <option value="security" className="bg-slate-900">Security</option>
                                        <option value="other" className="bg-slate-900">Other</option>
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Priority</label>
                                    <select
                                        value={priority}
                                        onChange={(e) => setPriority(e.target.value)}
                                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:border-cyan-500 transition-all appearance-none"
                                    >
                                        <option value="low" className="bg-slate-900">Low</option>
                                        <option value="medium" className="bg-slate-900">Medium</option>
                                        <option value="high" className="bg-slate-900">High</option>
                                        <option value="urgent" className="bg-slate-900">Urgent</option>
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Description</label>
                                <textarea
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    rows={4}
                                    placeholder="Detailed description of your complaint..."
                                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:border-cyan-500 transition-all resize-none"
                                    required
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={mutation.isPending}
                                className="w-full py-4 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:shadow-lg hover:shadow-cyan-500/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:grayscale"
                            >
                                {mutation.isPending ? (
                                    <Loader2 className="animate-spin" size={20} />
                                ) : (
                                    <>
                                        <Send size={20} />
                                        Submit Complaint
                                    </>
                                )}
                            </button>
                        </form>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
