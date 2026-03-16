import { useEffect, useState, useRef } from 'react';
import Vapi from '@vapi-ai/web';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, MessageSquare, Loader2, X, Sparkles, Send, Bot, User, Volume2, VolumeX } from 'lucide-react';
import { createPortal } from 'react-dom';
import { aiAPI } from '@/lib/api';


export default function VapiAssistant() {
    const [vapi, setVapi] = useState<any>(null);
    const [isConnecting, setIsConnecting] = useState(false);
    const [isActive, setIsActive] = useState(false);
    const [messages, setMessages] = useState<{ role: 'ai' | 'user'; text: string; id: string }[]>([]);
    const [showChat, setShowChat] = useState(false);
    const [inputText, setInputText] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    // Initialize Vapi once
    useEffect(() => {
        const key = import.meta.env.VITE_VAPI_PUBLIC_KEY;
        if (!key) {
            console.warn('Vapi Public Key is missing.');
            return;
        }

        try {
            const vapiInstance = new Vapi(key);
            setVapi(vapiInstance);

            const handleCallStart = () => {
                setIsConnecting(false);
                setIsActive(true);
                setIsTyping(false);
                setMessages((prev) => {
                    if (prev.length === 0) {
                        return [{ 
                            role: 'ai', 
                            text: "Hello! I'm your SmartHall assistant. I'm listening. How can I help you today?", 
                            id: 'welcome' 
                        }];
                    }
                    return prev;
                });
            };

            const handleCallEnd = () => {
                setIsActive(false);
                setIsConnecting(false);
                setIsTyping(false);
            };

            const handleMessage = (message: any) => {
                if (message.type === 'transcript') {
                    if (message.transcriptType === 'partial') {
                        setIsTyping(true);
                    } else if (message.transcriptType === 'final') {
                        setIsTyping(false);
                        setMessages((prev) => {
                            const lastMsg = prev[prev.length - 1];
                            if (lastMsg && lastMsg.text === message.transcript && lastMsg.role === (message.role === 'assistant' ? 'ai' : 'user')) {
                                return prev;
                            }
                            return [
                                ...prev,
                                {
                                    role: message.role === 'assistant' ? 'ai' : 'user',
                                    text: message.transcript,
                                    id: Math.random().toString(36).substr(2, 9),
                                },
                            ];
                        });
                    }
                }
            };

            const handleError = (error: any) => {
                console.error('Vapi Error:', error);
                setIsConnecting(false);
                setIsActive(false);
                setIsTyping(false);
            };

            vapiInstance.on('call-start', handleCallStart);
            vapiInstance.on('call-end', handleCallEnd);
            vapiInstance.on('message', handleMessage);
            vapiInstance.on('error', handleError);

            return () => {
                vapiInstance.off('call-start', handleCallStart);
                vapiInstance.off('call-end', handleCallEnd);
                vapiInstance.off('message', handleMessage);
                vapiInstance.off('error', handleError);
                vapiInstance.stop();
            };
        } catch (err) {
            console.error('Vapi AI initialization failed:', err);
        }
    }, []);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTo({
                top: scrollRef.current.scrollHeight,
                behavior: 'smooth'
            });
        }
    }, [messages, showChat, isTyping]);

    const startAssistant = async () => {
        if (!vapi || isActive) {
            if (!vapi) console.error('Vapi not initialized');
            return;
        }
        setIsConnecting(true);
        setShowChat(true);
        try {
            const assistantId = import.meta.env.VITE_VAPI_ASSISTANT_ID;
            if (assistantId) {
                await vapi.start(assistantId);
            } else {
                await vapi.start({
                    name: "SmartHall Assistant",
                    model: {
                        provider: "openai",
                        model: "gpt-4o",
                        messages: [
                            {
                                role: "system",
                                content: "You are SmartHall AI, a professional hall management assistant. Your goal is to help users manage rooms, meals, and hall administration efficiently. Keep responses helpful, brief, and professional. Always acknowledge the context of a student housing environment."
                            }
                        ]
                    },
                    voice: "jennifer-playht",
                });
            }
        } catch (error) {
            console.error('Failed to start Vapi:', error);
            setIsConnecting(false);
        }
    };

    const stopAssistant = () => {
        if (vapi) vapi.stop();
        setIsActive(false);
    };

    const handleSendMessage = (e?: React.FormEvent) => {
        e?.preventDefault();
        const text = inputText.trim();
        if (!text) return;

        const userMsg = { role: 'user' as const, text, id: Date.now().toString() };
        setMessages(prev => [...prev, userMsg]);
        setInputText('');

        if (isActive && vapi) {
            vapi.send({
                type: 'add-message',
                message: {
                    role: 'user',
                    content: text
                }
            });
        } else {
            setIsTyping(true);
            aiAPI.chat(text, messages)
                .then(res => {
                    const aiMsg = {
                        role: 'ai' as const,
                        text: res.data.content,
                        id: Date.now().toString()
                    };
                    setMessages(prev => [...prev, aiMsg]);
                })
                .catch(err => {
                    console.error('Text chat error:', err);
                    setMessages(prev => [...prev, {
                        role: 'ai',
                        text: "I'm sorry, I'm having trouble connecting to my text services. Please try a voice call!",
                        id: Date.now().toString()
                    }]);
                })
                .finally(() => {
                    setIsTyping(false);
                });
        }
    };


    const assistantContent = (
        <div className="fixed bottom-6 right-6 z-[9999] flex flex-col items-end gap-4 pointer-events-none">
            <AnimatePresence>
                {showChat && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20, transformOrigin: 'bottom right' }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        className="pointer-events-auto glass-card w-[350px] sm:w-[400px] h-[600px] flex flex-col overflow-hidden mb-2 bg-[#030712]/95 backdrop-blur-2xl border-white/20 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
                    >
                        <div className="p-4 bg-gradient-to-r from-blue-600/10 to-indigo-600/10 border-b border-white/10 flex justify-between items-center">
                            <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${isActive ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 shadow-[0_0_15px_rgba(34,211,238,0.2)]' : 'bg-white/5 text-gray-400 border border-white/10'}`}>
                                    <Sparkles className={`w-5 h-5 ${isActive ? 'animate-pulse' : ''}`} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-white text-sm tracking-tight text-left">SmartHall AI</h3>
                                    <div className="flex items-center gap-1.5">
                                        <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'bg-gray-500'}`} />
                                        <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">
                                            {isActive ? 'Voice Enabled' : 'Offline'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <button onClick={() => setShowChat(false)} className="p-2 hover:bg-white/10 rounded-full text-gray-400 hover:text-white transition-all">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide bg-gradient-to-b from-transparent to-black/20">
                            {messages.length === 0 && !isTyping ? (
                                <div className="h-full flex flex-col items-center justify-center text-center p-8">
                                    <div className="w-16 h-16 rounded-3xl bg-white/5 flex items-center justify-center mb-6 border border-white/10 shadow-inner">
                                        <Bot className="w-8 h-8 text-blue-400" />
                                    </div>
                                    <h4 className="text-white font-bold mb-2">How can I help today?</h4>
                                    <p className="text-gray-400 text-xs leading-relaxed max-w-[200px]">
                                        I can help you check meal status, report issues, or find room details.
                                    </p>
                                </div>
                            ) : (
                                <>
                                    {messages.map((msg) => (
                                        <motion.div key={msg.id} initial={{ opacity: 0, scale: 0.95, y: 5 }} animate={{ opacity: 1, scale: 1, y: 0 }} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} items-end gap-2.5`}>
                                            {msg.role === 'ai' && (
                                                <div className="w-7 h-7 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0 mb-0.5">
                                                    <Bot className="w-4 h-4 text-blue-400" />
                                                </div>
                                            )}
                                            <div className={`max-w-[80%] p-3.5 rounded-2xl text-[13px] leading-relaxed shadow-sm ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-br-none font-medium' : 'bg-white/10 text-gray-100 rounded-bl-none border border-white/10 backdrop-blur-md'}`}>
                                                {msg.text}
                                            </div>
                                            {msg.role === 'user' && (
                                                <div className="w-7 h-7 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0 mb-0.5">
                                                    <User className="w-4 h-4 text-purple-400" />
                                                </div>
                                            )}
                                        </motion.div>
                                    ))}
                                    {isTyping && (
                                        <div className="flex justify-start items-center gap-2">
                                            <div className="w-7 h-7 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                                                <Bot className="w-4 h-4 text-blue-400" />
                                            </div>
                                            <div className="bg-white/5 px-4 py-3 rounded-2xl rounded-bl-none flex gap-1 items-center border border-white/5">
                                                <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                                <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                                <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        <div className="p-4 pt-2 border-t border-white/10 bg-black/60 backdrop-blur-xl">
                            <form onSubmit={handleSendMessage} className="flex gap-2 relative">
                                <input type="text" value={inputText} onChange={(e) => setInputText(e.target.value)} placeholder="Type your message..." className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-5 py-3.5 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-blue-500/50 transition-all pr-12 ring-1 ring-white/5" />
                                <button type="submit" disabled={!inputText.trim()} className="absolute right-1 top-1 bottom-1 w-10 flex items-center justify-center text-blue-400 hover:text-blue-300 disabled:opacity-30 transition-all transform hover:scale-110 active:scale-95">
                                    <Send className="w-5 h-5" />
                                </button>
                            </form>
                            <div className="mt-4 flex items-center justify-between">
                                <p className="text-[11px] font-medium text-gray-500 flex items-center gap-2">
                                    {isActive ? <><Volume2 className="w-3 h-3 text-cyan-400" />Listening...</> : <><VolumeX className="w-3 h-3" />Voice Offline</>}
                                </p>
                                <button onClick={isActive ? stopAssistant : startAssistant} disabled={isConnecting} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${isActive ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-400 border border-cyan-500/30 hover:from-cyan-500/30 hover:to-blue-500/30'}`}>
                                    {isConnecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : isActive ? <><MicOff className="w-3.5 h-3.5" />End Voice</> : <><Mic className="w-3.5 h-3.5" />Start Voice</>}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <motion.button layoutId="assistant-button" onClick={() => setShowChat(!showChat)} className="pointer-events-auto group relative w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center shadow-[0_10px_30px_rgba(0,0,0,0.4)] hover:scale-110 active:scale-90 transition-all">
                <div className="absolute inset-0 bg-white/0 group-hover:bg-white/10 transition-colors" />
                {isActive ? (
                    <div className="relative">
                        <Mic className="w-8 h-8 text-white" />
                        <motion.span animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }} transition={{ repeat: Infinity, duration: 2 }} className="absolute inset-0 rounded-full border-4 border-white/50" />
                    </div>
                ) : (
                    <MessageSquare className="w-8 h-8 text-white transition-transform group-hover:rotate-[15deg]" />
                )}
                {messages.length > 0 && !showChat && (
                    <span className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 text-[10px] text-white flex items-center justify-center rounded-full border-2 border-[#111827] font-bold shadow-lg">
                        {messages.length}
                    </span>
                )}
            </motion.button>
        </div>
    );

    if (typeof document === 'undefined') return null;
    return createPortal(assistantContent, document.body);
}
