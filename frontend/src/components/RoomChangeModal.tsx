import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import { roomChangesAPI, roomsAPI } from '@/lib/api';

interface RoomChangeModalProps {
    isOpen: boolean;
    onClose: () => void;
    studentId: string;
    currentRoomId?: string;
}

export function RoomChangeModal({ isOpen, onClose, studentId, currentRoomId }: RoomChangeModalProps) {
    const queryClient = useQueryClient();
    const [selectedRoomId, setSelectedRoomId] = useState<string>('');
    const [reason, setReason] = useState('');

    const { data: roomsData } = useQuery({
        queryKey: ['rooms'],
        queryFn: () => roomsAPI.getAll(),
    });

    const createMutation = useMutation({
        mutationFn: (data: any) => roomChangesAPI.createRequest(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['room-changes'] });
            toast.success('Room change request submitted!');
            setReason('');
            setSelectedRoomId('');
            onClose();
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to submit request');
        },
    });

    const handleSubmit = () => {
        if (!reason.trim() || reason.length < 10) {
            toast.error('Please provide a reason (min 10 characters)');
            return;
        }

        createMutation.mutate({
            requestedRoomId: selectedRoomId || undefined,
            reason,
        });
    };

    const rooms = roomsData?.data?.data?.rooms || [];
    const otherRooms = rooms.filter((r: any) => r.id !== currentRoomId);

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="bg-slate-900 rounded-xl shadow-2xl max-w-md w-full mx-4 border border-slate-700"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between p-6 border-b border-slate-700">
                            <h3 className="text-xl font-bold text-white">Request Room Change</h3>
                            <button
                                onClick={onClose}
                                className="text-gray-400 hover:text-white transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Preferred Room (Optional)
                                </label>
                                <select
                                    value={selectedRoomId}
                                    onChange={(e) => setSelectedRoomId(e.target.value)}
                                    className="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500"
                                >
                                    <option value="">Any available room</option>
                                    {otherRooms.map((room: any) => (
                                        <option key={room.id} value={room.id}>
                                            Room {room.roomNumber} (Floor {room.floorNumber})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    Reason for Change *
                                </label>
                                <textarea
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    placeholder="Please explain why you want to change rooms..."
                                    maxLength={500}
                                    className="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 resize-none h-24"
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                    {reason.length}/500 characters
                                </p>
                            </div>

                            <div className="bg-amber-900/20 border border-amber-700/50 rounded-lg p-3 flex gap-3">
                                <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                                <p className="text-sm text-amber-100">
                                    Your request will be reviewed by the admin. You'll receive an email once it's approved or rejected.
                                </p>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="flex gap-3 p-6 border-t border-slate-700">
                            <button
                                onClick={onClose}
                                className="flex-1 px-4 py-2 rounded-lg bg-slate-800 text-white hover:bg-slate-700 transition font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmit}
                                disabled={createMutation.isPending || !reason.trim()}
                                className="flex-1 px-4 py-2 rounded-lg bg-cyan-600 text-white hover:bg-cyan-700 disabled:bg-slate-700 disabled:text-slate-400 transition font-medium flex items-center justify-center gap-2"
                            >
                                {createMutation.isPending ? (
                                    <>Submitting...</>
                                ) : (
                                    <>
                                        <Send className="w-4 h-4" />
                                        Submit Request
                                    </>
                                )}
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}

interface RoomChangeRequestsListProps {
    isAdmin?: boolean;
}

export function RoomChangeRequestsList({ isAdmin = false }: RoomChangeRequestsListProps) {
    const queryClient = useQueryClient();
    const [selectedRequest, setSelectedRequest] = useState<string | null>(null);
    const [adminNotes, setAdminNotes] = useState('');

    const { data: requestsData, isLoading } = useQuery({
        queryKey: ['room-changes', isAdmin ? 'all' : 'own'],
        queryFn: () => roomChangesAPI.getAll(),
    });

    const reviewMutation = useMutation({
        mutationFn: ({ requestId, status, notes }: any) =>
            roomChangesAPI.reviewRequest(requestId, status, notes),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['room-changes'] });
            setSelectedRequest(null);
            setAdminNotes('');
            toast.success('Request updated successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to update request');
        },
    });

    const requests = requestsData?.data?.requests || [];

    if (isLoading) {
        return <div className="text-center py-8 text-gray-400">Loading requests...</div>;
    }

    if (requests.length === 0) {
        return (
            <div className="text-center py-12">
                <p className="text-gray-400">No room change requests</p>
            </div>
        );
    }

    const getStatusColor = (status: string) => {
        const colors: { [key: string]: string } = {
            pending: 'bg-yellow-900/20 text-yellow-400 border-yellow-700/50',
            approved: 'bg-green-900/20 text-green-400 border-green-700/50',
            rejected: 'bg-red-900/20 text-red-400 border-red-700/50',
            completed: 'bg-blue-900/20 text-blue-400 border-blue-700/50',
        };
        return colors[status] || colors.pending;
    };

    return (
        <div className="space-y-3">
            {requests.map((req: any) => (
                <div key={req.id} className="glass-card p-4 border border-white/10 hover:border-cyan-500/30 transition">
                    <div className="flex items-start justify-between mb-3">
                        <div>
                            <p className="font-semibold text-white">{req.studentName || 'Student'}</p>
                            <p className="text-sm text-gray-400">{req.reason}</p>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(req.status)}`}>
                            {req.status.charAt(0).toUpperCase() + req.status.slice(1)}
                        </span>
                    </div>

                    {isAdmin && req.status === 'pending' && (
                        <div className="space-y-3 pt-3 border-t border-white/5">
                            <textarea
                                value={selectedRequest === req.id ? adminNotes : ''}
                                onChange={(e) => setAdminNotes(e.target.value)}
                                placeholder="Admin notes (optional)..."
                                maxLength={200}
                                className="w-full px-3 py-2 rounded bg-slate-800 border border-slate-700 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-cyan-500 resize-none h-16"
                                onFocus={() => setSelectedRequest(req.id)}
                            />
                            <div className="flex gap-2">
                                <button
                                    onClick={() =>
                                        reviewMutation.mutate({
                                            requestId: req.id,
                                            status: 'approved',
                                            notes: adminNotes,
                                        })
                                    }
                                    disabled={reviewMutation.isPending}
                                    className="flex-1 px-3 py-2 rounded bg-green-600 hover:bg-green-700 disabled:bg-slate-700 text-white text-sm font-medium transition flex items-center justify-center gap-1"
                                >
                                    <CheckCircle2 className="w-4 h-4" />
                                    Approve
                                </button>
                                <button
                                    onClick={() =>
                                        reviewMutation.mutate({
                                            requestId: req.id,
                                            status: 'rejected',
                                            notes: adminNotes,
                                        })
                                    }
                                    disabled={reviewMutation.isPending}
                                    className="flex-1 px-3 py-2 rounded bg-red-600 hover:bg-red-700 disabled:bg-slate-700 text-white text-sm font-medium transition"
                                >
                                    Reject
                                </button>
                            </div>
                        </div>
                    )}

                    {req.adminNotes && (
                        <div className="mt-3 p-2 rounded bg-slate-800/50 border border-slate-700">
                            <p className="text-xs text-gray-400">
                                <strong>Admin Notes:</strong> {req.adminNotes}
                            </p>
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
