import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, DoorOpen, Users, Lock, Unlock, Loader2, QrCode, X, Search, UserPlus, UserMinus, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { roomsAPI, floorsAPI, usersAPI, seatsAPI } from '@/lib/api';
import { useAuthStore, canManageFloors } from '@/store/authStore';
import { formatDate } from '@/lib/utils';

export default function RoomsPage() {
    const { user } = useAuthStore();
    const queryClient = useQueryClient();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [selectedFloor, setSelectedFloor] = useState('');
    const [newRoom, setNewRoom] = useState({ floorId: '', roomNumber: '', capacity: 6 });
    const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
    const [studentSearch, setStudentSearch] = useState('');

    const [pendingSeatNumber, setPendingSeatNumber] = useState<number | null>(null);

    const { data: roomsData, isLoading } = useQuery({
        queryKey: ['rooms', selectedFloor],
        queryFn: () => roomsAPI.getAll(selectedFloor || undefined),
    });

    const { data: floorsData } = useQuery({
        queryKey: ['floors'],
        queryFn: () => floorsAPI.getAll(),
    });

    const { data: selectedRoomData, isLoading: isLoadingRoom } = useQuery({
        queryKey: ['room', selectedRoomId],
        queryFn: () => roomsAPI.getById(selectedRoomId!),
        enabled: !!selectedRoomId,
    });

    const { data: unassignedStudentsData } = useQuery({
        queryKey: ['unassigned-students', studentSearch],
        queryFn: () => usersAPI.getAll('student', studentSearch || undefined, true),
        enabled: !!selectedRoomId && !!user && canManageFloors(user.role),
    });

    const createMutation = useMutation({
        mutationFn: (data: { floorId: string; roomNumber: string; capacity?: number }) =>
            roomsAPI.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['rooms'] });
            setIsCreateOpen(false);
            setNewRoom({ floorId: '', roomNumber: '', capacity: 6 });
            toast.success('Room created successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to create room');
        },
    });

    const assignMutation = useMutation({
        mutationFn: (data: { roomId: string; studentId: string; seatNumber?: number }) =>
            seatsAPI.assign(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['room', selectedRoomId] });
            queryClient.invalidateQueries({ queryKey: ['rooms'] });
            queryClient.invalidateQueries({ queryKey: ['unassigned-students'] });
            setPendingSeatNumber(null);
            toast.success('Student assigned successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to assign student');
        },
    });

    const removeMutation = useMutation({
        mutationFn: (seatId: string) => seatsAPI.remove(seatId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['room', selectedRoomId] });
            queryClient.invalidateQueries({ queryKey: ['rooms'] });
            queryClient.invalidateQueries({ queryKey: ['unassigned-students'] });
            toast.success('Student removed successfully');
        },
        onError: (error: any) => {
            toast.error(error.response?.data?.error || 'Failed to remove student');
        },
    });

    const rooms = roomsData?.data?.data?.rooms || [];
    const floors = floorsData?.data?.data?.floors || [];
    const selectedRoom = selectedRoomData?.data?.data?.room;
    const roomSeats = selectedRoomData?.data?.data?.seats || [];
    const unassignedStudents = unassignedStudentsData?.data?.data?.users || [];

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newRoom.floorId || !newRoom.roomNumber) {
            toast.error('Floor and room number are required');
            return;
        }
        createMutation.mutate(newRoom);
    };

    const getOccupancyColor = (occupancy: number, capacity: number) => {
        const ratio = occupancy / capacity;
        if (ratio >= 1) return 'text-red-400';
        if (ratio >= 0.7) return 'text-yellow-400';
        return 'text-green-400';
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                        <DoorOpen className="w-8 h-8 text-green-400" />
                        Rooms Management
                    </h1>
                    <p className="text-gray-400 mt-1">View and manage all rooms</p>
                </div>
                <div className="flex gap-3">
                    <select
                        value={selectedFloor}
                        onChange={(e) => setSelectedFloor(e.target.value)}
                        className="input-field w-auto cursor-pointer"
                    >
                        <option value="" className="bg-gray-900">All Floors</option>
                        {floors.map((floor: any) => (
                            <option key={floor.id} value={floor.id} className="bg-gray-900">
                                {floor.name || `Floor ${floor.floorNumber}`}
                            </option>
                        ))}
                    </select>
                    {user && canManageFloors(user.role) && (
                        <button
                            onClick={() => setIsCreateOpen(true)}
                            className="btn-primary flex items-center gap-2"
                        >
                            <Plus className="w-5 h-5" />
                            Add Room
                        </button>
                    )}
                </div>
            </div>

            {/* Rooms grid */}
            {isLoading ? (
                <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 text-green-400 animate-spin" />
                </div>
            ) : rooms.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <DoorOpen className="w-16 h-16 text-gray-500 mx-auto mb-4" />
                    <p className="text-gray-400">No rooms found</p>
                </div>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                    {rooms.map((room: any) => (
                        <motion.div
                            key={room.id}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            whileHover={{ y: -4 }}
                            className="glass-card p-4 hover:border-green-400/30 transition-all cursor-pointer group relative overflow-hidden"
                            onClick={() => setSelectedRoomId(room.id)}
                        >
                            <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <ShieldCheck className="w-4 h-4 text-green-400" />
                            </div>
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-lg font-bold text-white uppercase tracking-tight">{room.roomNumber}</span>
                                {room.isLocked ? (
                                    <Lock className="w-4 h-4 text-red-400" />
                                ) : (
                                    <Unlock className="w-4 h-4 text-green-400" />
                                )}
                            </div>
                            <div className="flex items-center gap-2 mb-2">
                                <Users className="w-4 h-4 text-gray-400" />
                                <span className={`font-medium ${getOccupancyColor(room.occupancy, room.capacity)}`}>
                                    {room.occupancy}/{room.capacity}
                                </span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className={`text-xs ${room.available > 0 ? 'text-green-400' : 'text-red-400'}`}>
                                    {room.available > 0 ? `${room.available} available` : 'Full'}
                                </span>
                                <span className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">Manage</span>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}

            {/* Create modal */}
            <AnimatePresence>
                {isCreateOpen && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="glass-card p-6 w-full max-w-md"
                        >
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl font-semibold text-white">Add New Room</h2>
                                <button onClick={() => setIsCreateOpen(false)} className="text-gray-400 hover:text-white">
                                    <X className="w-6 h-6" />
                                </button>
                            </div>
                            <form onSubmit={handleCreate} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">
                                        Select Floor *
                                    </label>
                                    <select
                                        value={newRoom.floorId}
                                        onChange={(e) => setNewRoom({ ...newRoom, floorId: e.target.value })}
                                        className="input-field cursor-pointer"
                                    >
                                        <option value="" className="bg-gray-900">Select a floor</option>
                                        {floors.map((floor: any) => (
                                            <option key={floor.id} value={floor.id} className="bg-gray-900">
                                                {floor.name || `Floor ${floor.floorNumber}`}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">
                                        Room Number *
                                    </label>
                                    <input
                                        type="text"
                                        value={newRoom.roomNumber}
                                        onChange={(e) => setNewRoom({ ...newRoom, roomNumber: e.target.value })}
                                        className="input-field"
                                        placeholder="e.g., 101"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">
                                        Capacity (1-6)
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={6}
                                        value={newRoom.capacity}
                                        onChange={(e) => setNewRoom({ ...newRoom, capacity: parseInt(e.target.value) || 6 })}
                                        className="input-field"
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
                                        className="flex-1 btn-primary"
                                    >
                                        {createMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : 'Create Room'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Room Details Modal */}
            <AnimatePresence>
                {selectedRoomId && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4" onClick={() => { setSelectedRoomId(null); setPendingSeatNumber(null); }}>
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 20 }}
                            className="glass-card w-full max-w-4xl max-h-[90vh] flex flex-col"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Modal Header */}
                            <div className="p-6 border-b border-white/10 flex items-center justify-between bg-white/5">
                                <div>
                                    <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                                        Room {selectedRoom?.roomNumber}
                                        {selectedRoom?.isLocked && <Lock className="w-5 h-5 text-red-400" />}
                                    </h2>
                                    <p className="text-sm text-gray-400">Manage seats and student assignments</p>
                                </div>
                                <div className="flex items-center gap-4">
                                    {selectedRoom?.qrCode && (
                                        <div className="relative group cursor-pointer" onClick={() => window.open(selectedRoom.qrCode)}>
                                            <img src={selectedRoom.qrCode} alt="Room QR" className="w-12 h-12 rounded bg-white p-1" />
                                            <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded">
                                                <QrCode className="w-6 h-6 text-white" />
                                            </div>
                                        </div>
                                    )}
                                    <button
                                        onClick={() => { setSelectedRoomId(null); setPendingSeatNumber(null); }}
                                        className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-full transition-all"
                                    >
                                        <X className="w-6 h-6" />
                                    </button>
                                </div>
                            </div>

                            {/* Modal Content */}
                            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-8 custom-scrollbar">
                                {/* Left: Seats List */}
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                                            <Users className="w-5 h-5 text-blue-400" />
                                            Seats
                                        </h3>
                                        <span className="text-xs bg-white/10 px-2 py-1 rounded text-gray-400">
                                            Occupancy: {selectedRoom?.occupancy}/{selectedRoom?.capacity}
                                        </span>
                                    </div>

                                    {isLoadingRoom ? (
                                        <div className="flex justify-center p-12">
                                            <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 gap-3">
                                            {roomSeats.map((seat: any) => (
                                                <div key={seat.id} className={`glass-card bg-white/5 border-white/5 p-4 flex items-center justify-between group transition-all ${pendingSeatNumber === seat.seatNumber ? 'ring-2 ring-green-500/50 bg-green-500/5' : ''}`}>
                                                    <div className="flex items-center gap-4">
                                                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold ${seat.student ? 'bg-blue-500/20 text-blue-400' : 'bg-white/5 text-gray-600'}`}>
                                                            {seat.seatNumber}
                                                        </div>
                                                        {seat.student ? (
                                                            <div>
                                                                <p className="text-white font-medium">{seat.student.name}</p>
                                                                <p className="text-xs text-gray-500">{seat.student.email}</p>
                                                                <p className="text-[10px] text-gray-600 mt-1 uppercase tracking-tighter">Assigned: {formatDate(seat.assignedAt)}</p>
                                                            </div>
                                                        ) : (
                                                            <div className="flex flex-col">
                                                                <span className="text-gray-500 italic text-sm">Empty Seat</span>
                                                                {user && canManageFloors(user.role) && (
                                                                    <button
                                                                        onClick={() => setPendingSeatNumber(seat.seatNumber)}
                                                                        className="text-[10px] text-green-400 font-bold uppercase tracking-widest hover:underline text-left mt-1"
                                                                    >
                                                                        Assign student to this seat
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="flex items-center gap-2">
                                                        {user && canManageFloors(user.role) && seat.student && (
                                                            <button
                                                                onClick={() => {
                                                                    if (confirm(`Remove ${seat.student.name} from seat ${seat.seatNumber}?`)) {
                                                                        removeMutation.mutate(seat.id);
                                                                    }
                                                                }}
                                                                className="p-2 text-red-500 hover:bg-red-500/20 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                                                title="Remove Student"
                                                            >
                                                                <UserMinus className="w-5 h-5" />
                                                            </button>
                                                        )}

                                                        {!seat.student && pendingSeatNumber === seat.seatNumber && (
                                                            <button
                                                                onClick={() => setPendingSeatNumber(null)}
                                                                className="p-2 text-gray-500 hover:text-white"
                                                            >
                                                                <X className="w-4 h-4" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Right: Add Student */}
                                {user && canManageFloors(user.role) && (
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                                                <UserPlus className="w-5 h-5 text-green-400" />
                                                Assign Student
                                            </h3>
                                            {pendingSeatNumber && (
                                                <div className="flex items-center gap-2 bg-green-500/10 px-2 py-1 rounded border border-green-500/20">
                                                    <span className="text-[10px] font-black text-green-400 uppercase tracking-widest">Target: Seat {pendingSeatNumber}</span>
                                                    <button onClick={() => setPendingSeatNumber(null)} className="text-green-400 hover:text-white">
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                                            <input
                                                type="text"
                                                value={studentSearch}
                                                onChange={(e) => setStudentSearch(e.target.value)}
                                                placeholder="Search unassigned students..."
                                                className="input-field pl-10 text-sm"
                                            />
                                        </div>

                                        <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                                            {unassignedStudents.length === 0 ? (
                                                <div className="flex flex-col items-center justify-center p-8 text-center bg-white/5 rounded-lg border border-dashed border-white/10">
                                                    <Users className="w-8 h-8 text-gray-600 mb-2" />
                                                    <p className="text-gray-500 text-sm italic">No unassigned students found</p>
                                                </div>
                                            ) : (
                                                unassignedStudents.map((student: any) => (
                                                    <div key={student.id} className="p-3 bg-white/5 border border-white/5 rounded-lg flex items-center justify-between hover:bg-white/10 transition-all border-l-2 border-l-transparent hover:border-l-green-400">
                                                        <div className="min-w-0 flex-1">
                                                            <p className="text-white text-sm font-medium truncate">{student.name}</p>
                                                            <p className="text-xs text-gray-500 truncate">{student.email}</p>
                                                            {student.studentId && <p className="text-[10px] text-gray-600 font-mono mt-0.5">{student.studentId}</p>}
                                                        </div>
                                                        <button
                                                            onClick={() => assignMutation.mutate({
                                                                roomId: selectedRoomId!,
                                                                studentId: student.id,
                                                                seatNumber: pendingSeatNumber || undefined
                                                            })}
                                                            disabled={assignMutation.isPending || (selectedRoom?.available === 0)}
                                                            className="ml-4 px-3 py-1.5 bg-green-500/10 text-green-400 hover:bg-green-500/20 rounded-lg transition-colors flex items-center gap-1 text-xs font-bold shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                                                        >
                                                            {assignMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                                                            {pendingSeatNumber ? `TO SEAT ${pendingSeatNumber}` : 'ASSIGN'}
                                                        </button>
                                                    </div>
                                                ))
                                            )}
                                        </div>

                                        {selectedRoom?.available === 0 && (
                                            <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg flex items-start gap-3">
                                                <ShieldCheck className="w-5 h-5 text-yellow-500 shrink-0 mt-0.5" />
                                                <p className="text-xs text-yellow-500 leading-relaxed">
                                                    Room is full. Removal of an existing student is required before new assignments can be made.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
