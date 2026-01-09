import { X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

interface PageHeaderProps {
    title: string;
    subtitle?: string;
    showClose?: boolean;
    onClose?: () => void;
    children?: React.ReactNode;
}

export default function PageHeader({
    title,
    subtitle,
    showClose = true,
    onClose,
    children,
}: PageHeaderProps) {
    const navigate = useNavigate();

    const handleClose = () => {
        if (onClose) {
            onClose();
        } else {
            navigate(-1); // Go back by default
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-start justify-between mb-6"
        >
            <div className="flex-1">
                <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
                    {title}
                </h1>
                {subtitle && (
                    <p className="text-gray-400 mt-2">{subtitle}</p>
                )}
                {children && (
                    <div className="mt-4">{children}</div>
                )}
            </div>

            {showClose && (
                <button
                    onClick={handleClose}
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 transition-all group"
                    title="Close"
                >
                    <X className="w-5 h-5 text-gray-400 group-hover:text-white transition-colors" />
                </button>
            )}
        </motion.div>
    );
}
