/**
 * MessageBubble.jsx
 * Renders a single chat message — either from the user or the bot.
 * Includes avatar icons, bubble styling, and fade-in animation.
 */

const MessageBubble = ({ message }) => {
    const isUser = message.sender === 'user';
    const isTyping = message.type === 'typing';

    return (
        <div
            className={`flex items-end gap-2 mb-3 ${isUser ? 'flex-row-reverse' : 'flex-row'} 
                  animate-fade-in`}
        >
            {/* Avatar */}
            <div
                className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold shadow
          ${isUser
                        ? 'bg-gradient-to-br from-violet-500 to-purple-700 text-white'
                        : 'bg-gradient-to-br from-indigo-400 to-cyan-500 text-white'
                    }`}
            >
                {isUser ? '👤' : '🤖'}
            </div>

            {/* Bubble */}
            <div
                className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-md
          ${isUser
                        ? 'bg-gradient-to-br from-violet-600 to-purple-700 text-white rounded-br-none'
                        : 'bg-white/10 backdrop-blur-sm text-gray-100 border border-white/10 rounded-bl-none'
                    }`}
            >
                {isTyping ? (
                    /* Typing animation dots */
                    <div className="flex gap-1.5 items-center py-1 px-1">
                        <span className="w-2 h-2 bg-gray-300 rounded-full animate-bounce [animation-delay:0ms]" />
                        <span className="w-2 h-2 bg-gray-300 rounded-full animate-bounce [animation-delay:150ms]" />
                        <span className="w-2 h-2 bg-gray-300 rounded-full animate-bounce [animation-delay:300ms]" />
                    </div>
                ) : (
                    <p>{message.text}</p>
                )}
            </div>
        </div>
    );
};

export default MessageBubble;
