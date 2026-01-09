import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, Loader2, Users, Building2, Layers, DoorOpen, MessageSquareWarning } from 'lucide-react';
import { searchAPI } from '@/lib/api';
import { useAuthStore, isAdmin } from '@/store/authStore';

interface CommandSearchProps {
    open: boolean;
    onClose: () => void;
}

export default function CommandSearch({ open, onClose }: CommandSearchProps) {
    const navigate = useNavigate();
    const { user } = useAuthStore();
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<Record<string, any[]>>({});
    const [loading, setLoading] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(0);

    // Keyboard shortcut to open
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
                e.preventDefault();
                if (open) {
                    onClose();
                } else {
                    // Opens through parent
                }
            }
            if (e.key === 'Escape' && open) {
                onClose();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [open, onClose]);

    // Search
    useEffect(() => {
        if (!query || query.length < 2 || !user || !isAdmin(user.role)) {
            setResults({});
            return;
        }

        const timeout = setTimeout(async () => {
            setLoading(true);
            try {
                const response = await searchAPI.global(query);
                setResults(response.data.data.results);
            } catch (error) {
                console.error('Search failed:', error);
            } finally {
                setLoading(false);
            }
        }, 300);

        return () => clearTimeout(timeout);
    }, [query, user]);

    const handleSelect = (type: string, item: any) => {
        onClose();
        setQuery('');

        switch (type) {
            case 'users':
                navigate(`/users?selected=${item.id}`);
                break;
            case 'halls':
                navigate(`/halls?selected=${item.id}`);
                break;
            case 'floors':
                navigate(`/floors?selected=${item.id}`);
                break;
            case 'rooms':
                navigate(`/rooms?selected=${item.id}`);
                break;
            case 'complaints':
                navigate(`/complaints?selected=${item.id}`);
                break;
            default:
                break;
        }
    };

    const getIcon = (type: string) => {
        switch (type) {
            case 'users':
                return Users;
            case 'halls':
                return Building2;
            case 'floors':
                return Layers;
            case 'rooms':
                return DoorOpen;
            case 'complaints':
                return MessageSquareWarning;
            default:
                return Search;
        }
    };

    const allResults = Object.entries(results).flatMap(([type, items]) =>
        items.map((item) => ({ type, item }))
    );

    return (
        <AnimatePresence>
            {open && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
                        onClick={onClose}
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: -20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -20 }}
                        className="fixed top-[20%] left-1/2 -translate-x-1/2 w-full max-w-xl z-50"
                    >
                        <div className="glass-card overflow-hidden">
                            {/* Search input */}
                            <div className="flex items-center gap-3 p-4 border-b border-white/10">
                                <Search className="w-5 h-5 text-gray-400" />
                                <input
                                    type="text"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Search users, halls, rooms, complaints..."
                                    className="flex-1 bg-transparent text-white placeholder:text-gray-500 focus:outline-none text-lg"
                                    autoFocus
                                />
                                {loading && <Loader2 className="w-5 h-5 text-cyan-400 animate-spin" />}
                                <button onClick={onClose} className="text-gray-400 hover:text-white">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Results */}
                            <div className="max-h-96 overflow-y-auto">
                                {!user || !isAdmin(user.role) ? (
                                    <div className="p-8 text-center text-gray-400">
                                        <p>Search is only available for admins</p>
                                    </div>
                                ) : query.length < 2 ? (
                                    <div className="p-8 text-center text-gray-400">
                                        <p>Type at least 2 characters to search</p>
                                    </div>
                                ) : allResults.length === 0 && !loading ? (
                                    <div className="p-8 text-center text-gray-400">
                                        <p>No results found for "{query}"</p>
                                    </div>
                                ) : (
                                    <div className="p-2">
                                        {Object.entries(results).map(([type, items]) => (
                                            <div key={type}>
                                                <div className="px-3 py-2 text-xs font-semibold text-gray-500 uppercase">
                                                    {type}
                                                </div>
                                                {items.map((item, index) => {
                                                    const Icon = getIcon(type);
                                                    return (
                                                        <button
                                                            key={item.id}
                                                            onClick={() => handleSelect(type, item)}
                                                            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 text-left transition-colors"
                                                        >
                                                            <Icon className="w-4 h-4 text-cyan-400" />
                                                            <div className="flex-1 min-w-0">
                                                                <p className="text-white truncate">
                                                                    {item.name || item.title || item.roomNumber || item.email}
                                                                </p>
                                                                {item.email && item.name && (
                                                                    <p className="text-sm text-gray-500 truncate">{item.email}</p>
                                                                )}
                                                            </div>
                                                            {item.role && (
                                                                <span className="text-xs text-gray-500">{item.role}</span>
                                                            )}
                                                            {item.status && (
                                                                <span className="text-xs text-gray-500">{item.status}</span>
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Footer */}
                            <div className="flex items-center gap-4 px-4 py-3 border-t border-white/10 text-xs text-gray-500">
                                <span><kbd className="px-1.5 py-0.5 rounded bg-white/10">↵</kbd> to select</span>
                                <span><kbd className="px-1.5 py-0.5 rounded bg-white/10">↑↓</kbd> to navigate</span>
                                <span><kbd className="px-1.5 py-0.5 rounded bg-white/10">esc</kbd> to close</span>
                            </div>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
