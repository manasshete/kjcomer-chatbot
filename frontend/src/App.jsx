import ChatWidget from './components/ChatWidget';

function App() {
    return (
        // Full-page standalone mode — also works perfectly in an <iframe>
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900 flex items-center justify-center relative overflow-hidden">

            {/* Decorative background blobs */}
            <div className="absolute top-0 left-0 w-[600px] h-[600px] bg-purple-700 opacity-10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-indigo-600 opacity-10 rounded-full blur-3xl translate-x-1/3 translate-y-1/3 pointer-events-none" />

            {/* Hero Text */}
            <div className="text-center select-none z-0">
                <div className="text-6xl mb-4">🎓</div>
                <h1 className="text-4xl font-bold text-white mb-3 tracking-tight">
                    Smart College Assistant
                </h1>
                <p className="text-purple-300 text-lg max-w-md mx-auto">
                    Ask me anything about admissions, courses, fees, hostel, placements and more.
                </p>
                <p className="text-slate-500 text-sm mt-6 animate-pulse">
                    Click the chat bubble in the bottom-right corner ↘
                </p>
            </div>

            {/* Floating Chat Widget */}
            <ChatWidget />
        </div>
    );
}

export default App;
