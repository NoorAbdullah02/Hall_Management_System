import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { GraduationCap, ShieldCheck, Sparkles, ArrowRight } from 'lucide-react';

export default function RegisterPage() {
    return (
        <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-[#0a0a0c]">
            {/* Background effects */}
            <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 via-cyan-500/5 to-pink-500/10" />

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="relative w-full max-w-2xl"
            >
                <div className="text-center mb-12">
                    <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center shadow-glow-purple"
                    >
                        <Sparkles className="w-8 h-8 text-white" />
                    </motion.div>
                    <h1 className="text-4xl font-bold gradient-text">Choose Your Path</h1>
                    <p className="text-gray-400 mt-4 text-lg">Select the type of account you want to create</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Student Option */}
                    <Link to="/register/student">
                        <motion.div
                            whileHover={{ scale: 1.02, translateY: -5 }}
                            className="glass-card p-8 group cursor-pointer border-t-4 border-cyan-500 h-full"
                        >
                            <div className="w-14 h-14 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-400 mb-6 group-hover:bg-cyan-500 group-hover:text-white transition-all">
                                <GraduationCap className="w-8 h-8" />
                            </div>
                            <h2 className="text-2xl font-bold text-white mb-2">Student</h2>
                            <p className="text-gray-400 text-sm mb-6">
                                Access your meal status, track billing, and manage your room assignments.
                            </p>
                            <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
                                Get Started <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                            </div>
                        </motion.div>
                    </Link>

                    {/* Admin Option */}
                    <Link to="/register/admin">
                        <motion.div
                            whileHover={{ scale: 1.02, translateY: -5 }}
                            className="glass-card p-8 group cursor-pointer border-t-4 border-purple-500 h-full"
                        >
                            <div className="w-14 h-14 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-400 mb-6 group-hover:bg-purple-500 group-hover:text-white transition-all">
                                <ShieldCheck className="w-8 h-8" />
                            </div>
                            <h2 className="text-2xl font-bold text-white mb-2">Staff / Admin</h2>
                            <p className="text-gray-400 text-sm mb-6">
                                Manage hall configurations, verify meals, and oversee student operations.
                            </p>
                            <div className="flex items-center gap-2 text-purple-400 font-bold text-sm">
                                Get Started <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                            </div>
                        </motion.div>
                    </Link>
                </div>

                <div className="mt-12 text-center">
                    <p className="text-gray-400">
                        Already have an account?{' '}
                        <Link to="/login" className="text-white hover:underline font-bold transition-colors">
                            Sign In
                        </Link>
                    </p>
                </div>
            </motion.div>
        </div>
    );
}
