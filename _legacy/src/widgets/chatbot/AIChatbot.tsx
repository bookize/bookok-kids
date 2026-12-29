"use client";

import { useEffect, useRef, useState } from "react";
import { X, Send, Bot, Sparkles } from "lucide-react";
import { useChatbot } from "@widgets/chatbot/ChatbotContext";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import { renderSafeMarkdown } from "@shared/lib/renderSafeMarkdown";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { supabaseUrl, supabaseAnonKey } from "@shared/lib/supabase";
import { safeFetch } from "@shared/lib/api";
import { trackEvent } from "@shared/lib/analytics";

interface ChatBookItem {
    id?: string | number;
    bookid?: string | number;
    cover_url?: string;
    title?: string;
    author?: string;
}

interface Message {
    role: "user" | "assistant" | "system";
    content: string;
    books?: ChatBookItem[];
}

export default function AIChatbot() {
    const { user } = useAuth();
    const { openLoginModal } = useLoginModal();
    const { isChatOpen, closeChat, toggleChat } = useChatbot();
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const [keyboardOffset, setKeyboardOffset] = useState(0);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isChatOpen]);

    // C4: Handle mobile keyboard visibility
    useEffect(() => {
        if (!isChatOpen || typeof window === 'undefined') return;

        let active = true;
        let showListener: Promise<PluginListenerHandle> | null = null;
        let hideListener: Promise<PluginListenerHandle> | null = null;

        if (Capacitor.isNativePlatform()) {
            import('@capacitor/keyboard').then(({ Keyboard }) => {
                if (!active) return;
                showListener = Keyboard.addListener('keyboardDidShow', (info) => {
                    setKeyboardOffset(info.keyboardHeight);
                    setTimeout(scrollToBottom, 100);
                });
                hideListener = Keyboard.addListener('keyboardDidHide', () => {
                    setKeyboardOffset(0);
                });
            }).catch(err => console.warn("Failed to load Capacitor Keyboard:", err));
        } else {
            const vv = window.visualViewport;
            if (vv) {
                const handleResize = () => {
                    const offset = window.innerHeight - vv.height;
                    setKeyboardOffset(offset > 0 ? offset : 0);
                    setTimeout(scrollToBottom, 100);
                };
                vv.addEventListener('resize', handleResize);
                vv.addEventListener('scroll', handleResize);
                return () => {
                    active = false;
                    vv.removeEventListener('resize', handleResize);
                    vv.removeEventListener('scroll', handleResize);
                };
            }
        }

        return () => {
            active = false;
            if (showListener) showListener.then((l) => l.remove());
            if (hideListener) hideListener.then((l) => l.remove());
        };
    }, [isChatOpen]);

    const handleSend = async () => {
        if (!input.trim() || isLoading) return;

        if (Capacitor.isNativePlatform()) {
            await Haptics.impact({ style: ImpactStyle.Light });
        }

        const userMessage: Message = { role: "user", content: input };
        setMessages(prev => [...prev, userMessage]);
        setInput("");
        setIsLoading(true);
        trackEvent("ai_chat_send", {
            chat_mode: "floating",
            has_active_child: false,
        });

        try {
            const response = await safeFetch(`${supabaseUrl}/functions/v1/chat`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': supabaseAnonKey
                },
                body: JSON.stringify({ messages: [...messages, userMessage] })
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.error || `HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            const botMessage = {
                role: "assistant" as const,
                content: data.result?.content || data.result || "답변을 불러오지 못했습니다.",
                books: data.books || data.result?.books || []
            };

            setMessages(prev => [...prev, botMessage]);
        } catch (error: unknown) {
            console.error("AI Chatbot Native Fetch Error:", error);
            setMessages(prev => [...prev, { role: "assistant", content: "죄송해요, 잠시 문제가 발생했어요. 다시 시도해주시겠어요?" }]);
        } finally {
            setIsLoading(false);
        }
    };

    // Desktop Floating Button
    const DesktopTrigger = () => (
        <button
            onClick={() => {
                if (!user) return openLoginModal();
                toggleChat();
            }}
            className={`fixed bottom-8 right-8 z-50 p-4 rounded-full shadow-2xl transition-all duration-300 hidden lg:flex items-center gap-2 group ${isChatOpen ? 'bg-gray-800 rotate-90 scale-0' : 'bg-[#16A34A] hover:bg-[#15803D] scale-100 hover:scale-110'}`}
        >
            <Sparkles className="text-yellow-300 fill-current animate-pulse" size={24} />
            <span className="text-white font-bold pr-2">AI 책 추천</span>
        </button>
    );

    if (!isChatOpen && typeof window !== 'undefined' && window.innerWidth >= 1024) {
        return <DesktopTrigger />;
    }

    if (!isChatOpen) return <DesktopTrigger />;

    return (
        <>
            {/* Overlay for Mobile (Optional, currently just modal) */}
            <div className={`fixed inset-0 z-60 flex items-end sm:items-center justify-center sm:p-4 transition-all duration-300 ${isChatOpen ? 'visible bg-black/30 backdrop-blur-sm' : 'invisible bg-transparent pointer-events-none'}`}>

                {/* Chat Window */}
                <div className={`bg-white w-full sm:max-w-md h-dvh sm:h-[600px] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden transition-all duration-300 transform ${isChatOpen ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'}`}>

                    {/* Header */}
                    <div className="bg-[#16A34A] p-4 flex items-center justify-between text-white shrink-0">
                        <div className="flex items-center gap-3">
                            <div className="bg-white/20 p-2 rounded-full">
                                <Bot size={24} className="text-white" />
                            </div>
                            <div>
                                <h3 className="font-bold text-lg">AI 사서</h3>
                                <p className="text-xs text-green-100">무엇이든 물어보세요!</p>
                            </div>
                        </div>
                        <button onClick={closeChat} className="p-2 hover:bg-white/20 rounded-full transition-colors">
                            <X size={20} />
                        </button>
                    </div>

                    {/* Messages Area */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
                        {messages.length === 0 && (
                            <div className="text-center text-gray-400 mt-10 space-y-2">
                                <Sparkles size={40} className="mx-auto text-green-300" />
                                <p className="text-sm">&quot;6세 아이가 좋아할 공룡 책 추천해줘&quot;</p>
                                <p className="text-sm">&quot;초등학생 필독서가 뭐야?&quot;</p>
                            </div>
                        )}

                        {messages.map((msg, idx) => (
                            <div key={idx} className="space-y-1.5">
                                <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-[80%] p-3.5 rounded-2xl text-sm leading-relaxed ${msg.role === 'user'
                                        ? 'bg-[#16A34A] text-white rounded-br-none shadow-md shadow-green-100'
                                        : 'bg-white text-gray-800 rounded-bl-none border border-gray-100 shadow-sm'
                                        }`}>
                                        {msg.role === 'assistant' ? (
                                            <div
                                                className="prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1 prose-li:my-0 text-gray-800"
                                                dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(msg.content.replace(/\[RECOMMENDED_BOOKS:.*?\]/g, "").trim()) }}
                                            />
                                        ) : (
                                            msg.content
                                        )}
                                    </div>
                                </div>
                                {msg.books && msg.books.length > 0 && (
                                    <div className="flex gap-2 overflow-x-auto py-1 px-1 scrollbar-hide my-1">
                                        {msg.books.map((b, bIdx) => (
                                            <a
                                                key={bIdx}
                                                href={`/book?id=${b.id || b.bookid}`}
                                                className="flex items-center gap-2 bg-white border border-gray-100 rounded-xl p-2 shrink-0 shadow-2xs hover:border-green-300 transition-all max-w-[200px]"
                                            >
                                                {b.cover_url && (
                                                    <img src={b.cover_url} alt={b.title} className="w-10 h-14 object-cover rounded-md shrink-0" />
                                                )}
                                                <div className="overflow-hidden">
                                                    <p className="text-xs font-bold text-gray-900 truncate">{b.title}</p>
                                                    <p className="text-[10px] text-gray-400 truncate">{b.author}</p>
                                                </div>
                                            </a>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                        {isLoading && (
                            <div className="flex justify-start">
                                <div className="bg-white p-4 rounded-2xl rounded-bl-none border border-gray-100 shadow-sm">
                                    <div className="flex gap-1">
                                        <div className="w-2 h-2 bg-gray-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                        <div className="w-2 h-2 bg-gray-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                        <div className="w-2 h-2 bg-gray-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                    </div>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Input Area — keyboard-aware */}
                    <div className="p-4 bg-white border-t border-gray-100 shrink-0" style={{ paddingBottom: `calc(0.5rem + ${keyboardOffset}px + env(safe-area-inset-bottom, 0px))` }}>
                        <div className="flex gap-2">
                            <input
                                ref={inputRef}
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                                placeholder="궁금한 책 이야기를 해보세요..."
                                className="flex-1 bg-gray-100 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-green-500 text-base font-medium text-gray-900 transition-all"
                                enterKeyHint="send"
                            />
                            <button
                                onClick={handleSend}
                                disabled={!input.trim() || isLoading}
                                className="bg-[#16A34A] text-white p-3 rounded-xl hover:bg-[#15803D] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-lg shadow-green-100"
                            >
                                <Send size={20} />
                            </button>
                        </div>
                    </div>

                </div>
            </div>

            {/* Restore floating button if chat is open but we want a way to minimize? (Usually modal handles it via X) */}
        </>
    );
}
