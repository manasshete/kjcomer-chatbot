/**
 * ChatWidget.jsx
 * Floating chatbot widget — opens/closes on button click.
 * Sends messages to the backend /api/chat endpoint.
 * Features: typing animation, auto-scroll, chat history, keyboard support.
 */

import { useState, useRef, useEffect } from 'react';
import MessageBubble from './MessageBubble';

// ─── Config ───────────────────────────────────────────────────────────────────
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/chat';

// Greeting message shown when the chat first opens
const GREETING = {
    id: 1,
    sender: 'bot',
    text: "👋 Hello! I'm your Smart College Assistant. Ask me about admissions, courses, fees, hostel, placements, or anything else about the college!"
};

// Quick question suggestions
const SUGGESTIONS = [
    'What courses are offered?',
    'How do I apply for admission?',
    'Are hostels available?',
    'Tell me about placements'
];

// ─── Component ────────────────────────────────────────────────────────────────
const ChatWidget = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([GREETING]);
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [hasNotification, setHasNotification] = useState(true);

    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);
    const messageIdRef = useRef(2);

    // Auto-scroll to latest message
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Focus input when chat opens
    useEffect(() => {
        if (isOpen) {
            setHasNotification(false);
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    }, [isOpen]);

    /** Generates a unique message ID */
    const nextId = () => messageIdRef.current++;

    /**
     * Sends the user message to the backend and handles the bot response.
     * @param {string} queryText - The question to send
     */
    const sendMessage = async (queryText) => {
        const text = queryText?.trim() || inputValue.trim();
        if (!text || isLoading) return;

        // Add user message
        const userMsg = { id: nextId(), sender: 'user', text };
        setMessages(prev => [...prev, userMsg]);
        setInputValue('');
        setIsLoading(true);

        // Add typing indicator
        const typingId = nextId();
        setMessages(prev => [...prev, { id: typingId, sender: 'bot', type: 'typing', text: '' }]);

        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: text })
            });

            if (!response.ok) throw new Error(`Server error: ${response.status}`);
            const data = await response.json();

            // Replace typing indicator with real reply
            setMessages(prev =>
                prev.map(m =>
                    m.id === typingId
                        ? { id: typingId, sender: 'bot', text: data.reply || "I'm not sure about that." }
                        : m
                )
            );
        } catch (error) {
            console.error('[ChatWidget]', error);
            setMessages(prev =>
                prev.map(m =>
                    m.id === typingId
                        ? { id: typingId, sender: 'bot', text: '⚠️ Could not reach the server. Please check your connection.' }
                        : m
                )
            );
        } finally {
            setIsLoading(false);
            setTimeout(() => inputRef.current?.focus(), 50);
        }
    };

    /** Handle Enter key press in input */
    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    /** Clear chat history */
    const clearChat = () => {
        setMessages([GREETING]);
        messageIdRef.current = 2;
    };

    return (
        <>
            {/* ── Chat Panel ─────────────────────────────────────────────────────── */}
            <div
                className={`fixed bottom-24 right-5 z-50 w-[370px] max-h-[600px] flex flex-col
                    rounded-2xl overflow-hidden shadow-2xl border border-white/10
                    bg-gradient-to-b from-slate-800 to-slate-900 backdrop-blur-xl
                    transition-all duration-300 ease-in-out origin-bottom-right
                    ${isOpen
                        ? 'opacity-100 scale-100 pointer-events-auto translate-y-0'
                        : 'opacity-0 scale-90 pointer-events-none translate-y-4'
                    }`}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-violet-700 to-purple-800 flex-shrink-0">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-lg">
                            🎓
                        </div>
                        <div>
                            <p className="text-white font-semibold text-sm leading-none">College Assistant</p>
                            <p className="text-purple-200 text-xs mt-0.5 flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-green-400 rounded-full inline-block animate-pulse" />
                                Online • Powered by NLP
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {/* Clear button */}
                        <button
                            onClick={clearChat}
                            title="Clear chat"
                            className="w-7 h-7 rounded-full hover:bg-white/20 flex items-center justify-center text-purple-200 hover:text-white transition-colors text-xs"
                        >
                            🗑️
                        </button>
                        {/* Close button */}
                        <button
                            onClick={() => setIsOpen(false)}
                            className="w-7 h-7 rounded-full hover:bg-white/20 flex items-center justify-center text-purple-200 hover:text-white transition-colors font-bold text-lg leading-none"
                        >
                            ×
                        </button>
                    </div>
                </div>

                {/* Messages area */}
                <div className="flex-1 overflow-y-auto px-4 pt-4 pb-2 scroll-smooth custom-scrollbar">
                    {messages.map(msg => (
                        <MessageBubble key={msg.id} message={msg} />
                    ))}
                    <div ref={messagesEndRef} />
                </div>

                {/* Quick suggestions — only shown when idle */}
                {messages.length <= 2 && !isLoading && (
                    <div className="px-4 pt-1 pb-2 flex-shrink-0">
                        <p className="text-gray-500 text-xs mb-1.5">Try asking:</p>
                        <div className="flex flex-wrap gap-1.5">
                            {SUGGESTIONS.map(s => (
                                <button
                                    key={s}
                                    onClick={() => sendMessage(s)}
                                    className="text-xs bg-white/5 hover:bg-violet-600/40 border border-white/10 hover:border-violet-500/50
                             text-gray-300 hover:text-white px-3 py-1.5 rounded-full transition-all duration-200"
                                >
                                    {s}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Input area */}
                <div className="px-3 py-3 border-t border-white/10 flex-shrink-0 flex items-center gap-2">
                    <input
                        ref={inputRef}
                        type="text"
                        value={inputValue}
                        onChange={e => setInputValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Type your question..."
                        disabled={isLoading}
                        className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5
                       text-sm text-gray-100 placeholder-gray-500
                       focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-500/50
                       disabled:opacity-50 transition-all"
                    />
                    <button
                        onClick={() => sendMessage()}
                        disabled={isLoading || !inputValue.trim()}
                        className="w-10 h-10 flex items-center justify-center rounded-xl
                       bg-gradient-to-br from-violet-600 to-purple-700 hover:from-violet-500 hover:to-purple-600
                       disabled:opacity-40 disabled:cursor-not-allowed
                       shadow-lg hover:shadow-violet-500/30
                       transition-all duration-200 active:scale-95"
                        title="Send"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-white">
                            <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
                        </svg>
                    </button>
                </div>

                {/* Footer branding */}
                <div className="text-center py-1.5 text-[10px] text-gray-600 flex-shrink-0">
                    Powered by TF-IDF · Natural Language Processing
                </div>
            </div>

            {/* ── Floating Toggle Button ──────────────────────────────────────────── */}
            <button
                onClick={() => setIsOpen(prev => !prev)}
                className={`fixed bottom-5 right-5 z-50 w-14 h-14 rounded-full shadow-xl
                    flex items-center justify-center text-xl
                    bg-gradient-to-br from-violet-600 to-purple-700
                    hover:from-violet-500 hover:to-purple-600
                    hover:shadow-violet-500/50 hover:shadow-2xl
                    transition-all duration-300 active:scale-95
                    ${isOpen ? 'rotate-0' : 'hover:scale-110'}`}
                title={isOpen ? 'Close chat' : 'Open chat'}
            >
                {/* Notification dot */}
                {hasNotification && !isOpen && (
                    <span className="absolute top-0 right-0 w-3.5 h-3.5 bg-red-500 rounded-full border-2 border-slate-900 animate-ping" />
                )}
                {hasNotification && !isOpen && (
                    <span className="absolute top-0 right-0 w-3.5 h-3.5 bg-red-500 rounded-full border-2 border-slate-900" />
                )}
                <span className={`transition-transform duration-300 ${isOpen ? 'rotate-45' : ''}`}>
                    {isOpen ? '✕' : '💬'}
                </span>
                {!isOpen && (
                    <div className="absolute inset-0 rounded-full bg-gradient-to-br from-violet-600 to-purple-700 animate-ping opacity-30 pointer-events-none" />
                )}
            </button>
        </>
    );
};

export default ChatWidget;
