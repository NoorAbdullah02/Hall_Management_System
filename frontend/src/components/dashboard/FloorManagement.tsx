import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { roomsAPI } from '@/lib/api';
import {
    Users,
    DoorOpen,
    ShieldAlert,
    ShieldCheck,
    Loader2,
    Search,
    Filter,
    MoreVertical,
    UserPlus
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Room {
    id: string;
    roomNumber: string;
    capacity: number;
    occupancy: number;
    available: number;
    isLocked: boolean;
}

export default function FloorManagement() {
    const [searchQuery, setSearchQuery] = useState('');
    const [filter, setFilter] = useState<'all' | 'available' | 'full'>('all');

    const { data: roomsData, isLoading } = useQuery({
        queryKey: ['rooms'],
        queryFn: () => roomsAPI.getAll(),
    });

    const rooms: Room[] = roomsData?.data?.data?.rooms || [];

    const filteredRooms = rooms.filter(room => {
        const matchesSearch = room.roomNumber.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesFilter =
            filter === 'all' ||
            (filter === 'available' && room.available > 0) ||
            (filter === 'full' && room.available === 0);
        return matchesSearch && matchesFilter;
    });

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] text-gray-400">
                <Loader2 className="w-10 h-10 animate-spin mb-4 text-cyan-400" />
                <p>Loading floor data...</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Controls */}
            <div className="flex flex-wrap gap-4 items-center justify-between">
                <div className="relative flex-1 min-w-[300px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                    <input
                        type="text"
                        placeholder="Search rooms..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 bg-slate-900/50 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 transition-all"
                    />
                </div>

                <div className="flex items-center gap-2 bg-slate-900/50 p-1 rounded-xl border border-white/10">
                    {(['all', 'available', 'full'] as const).map((f) => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all capitalize ${filter === f
                                    ? 'bg-cyan-500/20 text-cyan-400'
                                    : 'text-gray-400 hover:text-white'
                                }`}
                        >
                            {f}
                        </button>
                    ))}
                </div>
            </div>

            {/* Room Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <AnimatePresence mode="popLayout">
                    {filteredRooms.map((room) => (
                        <motion.div
                            key={room.id}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            layout
                            className="glass-card group hover:border-cyan-500/50 transition-all duration-300"
                        >
                            <div className="p-6 space-y-4">
                                <div className="flex justify-between items-start">
                                    <div className="flex items-center gap-3">
                                        <div className={`p-3 rounded-xl ${room.isLocked ? 'bg-red-500/10 text-red-400' : 'bg-green-500/10 text-green-400'
                                            }`}>
                                            <DoorOpen size={24} />
                                        </div>
                                        <div>
                                            <h3 className="text-xl font-bold text-white">Room {room.roomNumber}</h3>
                                            <p className="text-sm text-gray-400 flex items-center gap-1">
                                                {room.isLocked ? (
                                                    <><ShieldAlert size={14} /> Locked</>
                                                ) : (
                                                    <><ShieldCheck size={14} /> Available</>
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                    <button className="text-gray-400 hover:text-white transition-colors">
                                        <MoreVertical size={20} />
                                    </button>
                                </div>

                                {/* Occupancy Bar */}
                                <div className="space-y-2">
                                    <div className="flex justify-between text-sm">
                                        <span className="text-gray-400">Occupancy</span>
                                        <span className="text-white font-medium">
                                            {room.occupancy}/{room.capacity} Students
                                        </span>
                                    </div>
                                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                                        <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${(room.occupancy / room.capacity) * 100}%` }}
                                            className={`h-full rounded-full ${room.available === 0
                                                    ? 'bg-gradient-to-r from-red-500 to-orange-500'
                                                    : 'bg-gradient-to-r from-cyan-500 to-blue-500'
                                                }`}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="bg-white/5 rounded-xl p-3 border border-white/5">
                                        <p className="text-xs text-gray-400 mb-1">Available Seats</p>
                                        <p className="text-lg font-bold text-cyan-400">{room.available}</p>
                                    </div>
                                    <div className="bg-white/5 rounded-xl p-3 border border-white/5">
                                        <p className="text-xs text-gray-400 mb-1">Status</p>
                                        <p className={`text-sm font-bold ${room.available === 0 ? 'text-red-400' : 'text-green-400'
                                            }`}>
                                            {room.available === 0 ? 'FULL' : 'VACANT'}
                                        </p>
                                    </div>
                                </div>

                                <button className="w-full py-3 bg-white/5 hover:bg-cyan-500/10 border border-white/10 hover:border-cyan-500/30 rounded-xl font-medium text-white transition-all flex items-center justify-center gap-2">
                                    <UserPlus size={18} />
                                    Assign Student
                                </button>
                            </div>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>

            {filteredRooms.length === 0 && (
                <div className="text-center py-20 bg-white/5 rounded-2xl border border-dashed border-white/10">
                    <DoorOpen className="w-16 h-16 mx-auto mb-4 text-gray-600 opacity-20" />
                    <h3 className="text-xl font-semibold text-gray-400">No rooms found</h3>
                    <p className="text-gray-500 mt-2">Adjust your filters or search query and try again.</p>
                </div>
            )}
        </div>
    );
}
