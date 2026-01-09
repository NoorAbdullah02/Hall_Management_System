import { motion } from 'framer-motion';
import { AlertTriangle, ShieldAlert, Lock } from 'lucide-react';

interface AuthErrorProps {
    message?: string;
    requiredRole?: string;
}

export default function AuthError({ message, requiredRole }: AuthErrorProps) {
    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center justify-center min-h-[400px]"
        >
            <div className="glass-card p-8 max-w-md w-full text-center border border-red-500/20">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/10 flex items-center justify-center">
                    <ShieldAlert className="w-8 h-8 text-red-400" />
                </div>

                <h2 className="text-2xl font-bold text-white mb-2">
                    Access Denied
                </h2>

                <p className="text-gray-400 mb-6">
                    {message || 'You do not have permission to access this page'}
                </p>

                {requiredRole && (
                    <div className="flex items-center justify-center gap-2 text-sm text-gray-500 bg-white/5 rounded-lg p-3">
                        <Lock className="w-4 h-4" />
                        <span>Required role: <span className="text-cyan-400 font-semibold">{requiredRole}</span></span>
                    </div>
                )}

                <div className="mt-6 flex gap-3">
                    <button
                        onClick={() => window.history.back()}
                        className="flex-1 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg transition-colors"
                    >
                        Go Back
                    </button>
                    <button
                        onClick={() => window.location.href = '/dashboard'}
                        className="flex-1 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 rounded-lg transition-colors font-semibold"
                    >
                        Dashboard
                    </button>
                </div>
            </div>
        </motion.div>
    );
}
