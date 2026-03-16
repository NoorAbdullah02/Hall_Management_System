import { useRef, useState } from 'react';
import QRCode from 'react-qr-code';
import { motion } from 'framer-motion';
import { User, Sparkles, Download, Loader2 } from 'lucide-react';
import html2canvas from 'html2canvas';
import toast from 'react-hot-toast';
import { getRoleDisplayName } from '@/lib/utils'; // Adjust path if needed
import { User as UserType } from '@/store/authStore';

// Extended User type for extra details fetched from API
interface ExtendedUser extends UserType {
    hallName?: string;
    roomNumber?: string;
    seatNumber?: string;
}

interface DigitalIDCardProps {
    user: ExtendedUser;
}

export default function DigitalIDCard({ user }: DigitalIDCardProps) {
    const cardRef = useRef<HTMLDivElement>(null);
    const [isDownloading, setIsDownloading] = useState(false);

    const handleDownload = async () => {
        if (!cardRef.current) return;

        try {
            setIsDownloading(true);

            const canvas = await html2canvas(cardRef.current, {
                backgroundColor: '#0f172a',
                scale: 3,
                useCORS: true,
            });

            const link = document.createElement('a');
            link.href = canvas.toDataURL('image/png');
            link.download = `${user.name.replace(/\s+/g, '_')}_ID_Card_${new Date().toISOString().split('T')[0]}.png`;
            link.click();

            toast.success('ID Card downloaded successfully!');
        } catch (error) {
            console.error('Failed to download ID Card:', error);
            toast.error('Failed to download ID Card');
        } finally {
            setIsDownloading(false);
        }
    };

    const qrData = JSON.stringify({
        id: user.id,
        role: user.role,
        type: 'digital_id',
        valid: true,
        generatedAt: new Date().toISOString()
    });

    return (
        <div className="flex flex-col items-center gap-4">
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                ref={cardRef}
                className="w-full max-w-[320px] aspect-[3/4.5] rounded-3xl overflow-hidden relative shadow-2xl bg-slate-900 border border-white/20"
            >
                {/* Background Patterns */}
                <div className="absolute inset-0 bg-gradient-to-br from-cyan-900/40 via-purple-900/40 to-slate-900 z-0" />
                <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-white/10 to-transparent z-0" />
                <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-cyan-500/20 rounded-full blur-2xl z-0" />
                <div className="absolute top-10 -left-10 w-32 h-32 bg-purple-500/20 rounded-full blur-2xl z-0" />

                {/* Content */}
                <div className="relative z-10 h-full flex flex-col p-6 items-center text-center">
                    {/* Header */}
                    <div className="flex items-center gap-2 mb-6">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center">
                            <Sparkles className="w-4 h-4 text-white" />
                        </div>
                        <span className="font-bold text-lg text-white tracking-wide">SMARTHALL</span>
                    </div>

                    {/* Photo */}
                    <div className="w-28 h-28 rounded-full p-1 bg-gradient-to-br from-cyan-400 to-purple-500 mb-4 shadow-lg shrink-0">
                        <div className="w-full h-full rounded-full overflow-hidden bg-slate-800 flex items-center justify-center border-4 border-slate-900">
                            {user.profileImage ? (
                                <img src={user.profileImage} alt={user.name} className="w-full h-full object-cover" />
                            ) : (
                                <User className="w-12 h-12 text-white/50" />
                            )}
                        </div>
                    </div>

                    {/* Check if user is active/verified - assume yes for now */}
                    <div className="mb-4">
                        <h2 className="text-xl font-bold text-white mb-1 line-clamp-1">{user.name}</h2>
                        <span className="inline-block px-3 py-1 rounded-full bg-white/10 text-cyan-300 text-xs font-medium uppercase tracking-wider border border-white/10">
                            {getRoleDisplayName(user.role)}
                        </span>
                    </div>

                    {/* Details Grid */}
                    <div className="w-full grid grid-cols-2 gap-3 mb-6 bg-white/5 p-4 rounded-2xl border border-white/5 backdrop-blur-sm">
                        <div className="text-left">
                            <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-0.5">Hall</p>
                            <p className="text-sm font-semibold text-white truncate">{user.hallName || 'Not Assigned'}</p>
                        </div>
                        <div className="text-left">
                            <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-0.5">Room</p>
                            <div className="flex items-center gap-1 text-white">
                                <span className="text-sm font-semibold">{user.roomNumber || '—'}</span>
                                {user.seatNumber && <span className="text-xs opacity-70">/ Seat {user.seatNumber}</span>}
                            </div>
                        </div>
                    </div>

                    {/* QR Code */}
                    <div className="mt-auto bg-white p-3 rounded-xl shadow-lg">
                        <div className="w-24 h-24">
                            <QRCode
                                value={qrData}
                                size={256}
                                style={{ height: "auto", maxWidth: "100%", width: "100%" }}
                                viewBox={`0 0 256 256`}
                            />
                        </div>
                    </div>
                </div>

                {/* Bottom decorative bar */}
                <div className="absolute bottom-0 left-0 w-full h-1.5 bg-gradient-to-r from-cyan-500 via-purple-500 to-pink-500" />
            </motion.div>

            <button
                onClick={handleDownload}
                disabled={isDownloading}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-700 text-white hover:bg-cyan-600 disabled:bg-slate-700 disabled:text-slate-400 transition-colors text-sm font-medium border border-cyan-600 disabled:border-slate-600"
            >
                {isDownloading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                    <Download className="w-4 h-4" />
                )}
                {isDownloading ? 'Downloading...' : 'Save ID Card'}
            </button>
        </div>
    );
}
