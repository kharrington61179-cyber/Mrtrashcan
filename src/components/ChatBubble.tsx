import { useState, useRef, useEffect } from "react";

interface Message { role: "bot" | "user"; text: string; }

const QA: Record<string, string> = {
  "what areas do you service": "We proudly serve Morris County, Sussex County, and Warren County in New Jersey. Enter your address during signup to check immediate availability!",
  "how much does it cost": "Plans start at $10/week for Trash Can Retrieval, $15/week for Back & Forth (most popular), and $20/week for Apartment Valet. All plans include a 14-day free trial!",
  "is there a free trial": "Yes! You get 14 days completely free — no credit card required. Cancel anytime during the trial with no charge.",
  "how does it work": "We send a crew to your home to take your bins to the curb on your scheduled trash day. After pickup, we return them to where you keep them. You get before/after photo verification and smart notifications.",
  "do you handle recycling": "Yes! We offer separate recycling service. Just tell us your recycling schedule during signup and we'll take care of both garbage and recycling bins.",
  "can i skip a week": "Absolutely! Pause your service anytime from your dashboard. You won't be charged for skipped weeks, and you can resume whenever you're ready.",
  "is there a contract": "No contracts — ever. Cancel anytime from your dashboard, no phone calls or hassle.",
  "how do i get started": "It takes about 2 minutes! Head to /signup, enter your address, pick your trash day, choose a plan, and you're all set. Your 14-day free trial starts immediately.",
  "hi": "Hello! 👋 I'm Mr. Trashcan's virtual assistant. How can I help you today?",
  "hello": "Hello! 👋 I'm Mr. Trashcan's virtual assistant. How can I help you today?",
  "hey": "Hey there! 👋 How can I help you with your trash service questions?",
  "help": "I can help with: pricing, service areas, free trial, how it works, recycling, skipping weeks, contracts, and getting started. What would you like to know?",
  "thanks": "You're welcome! 😊 If you have more questions, just ask. Ready to get started? Visit /signup for your 14-day free trial!",
  "thank you": "You're welcome! 😊 Ready to get started? Visit /signup for your 14-day free trial!",
};

const QUICK_REPLIES = [
  "What areas do you service?",
  "How much does it cost?",
  "Is there a free trial?",
  "How does it work?",
  "How do I get started?",
];

const GREETING = "Hi there! 👋 I'm the Mr. Trashcan assistant. Ask me anything about our service! 🗑️";

export function ChatBubble() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "bot", text: GREETING },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  const findAnswer = (q: string): string | null => {
    const clean = q.toLowerCase().replace(/[?.,!]/g, "").trim();
    // Exact match
    if (QA[clean]) return QA[clean];
    // Partial match
    for (const [key, val] of Object.entries(QA)) {
      if (clean.includes(key) || key.includes(clean)) return val;
    }
    return null;
  };

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages(prev => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setTyping(true);

    setTimeout(() => {
      const answer = findAnswer(trimmed);
      setMessages(prev => [
        ...prev,
        { role: "bot", text: answer || "I'm not sure about that. Try asking about pricing, service areas, free trial, or how it works. You can also visit /signup to get started!" },
      ]);
      setTyping(false);
    }, 600 + Math.random() * 800);
  };

  return (
    <>
      {/* Floating bubble button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-24 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg hover:bg-emerald-700 transition-all md:bottom-6"
          aria-label="Open chat"
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 9.75a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 0 1 .778-.332 48.294 48.294 0 0 0 5.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z" />
          </svg>
        </button>
      )}

      {/* Chat window */}
      {open && (
        <div className="fixed bottom-20 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-[380px] flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl md:bottom-6">
          {/* Header */}
          <div className="flex items-center justify-between rounded-t-2xl bg-emerald-600 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-sm font-bold">M</div>
              <div>
                <p className="text-sm font-semibold">Mr. Trashcan</p>
                <p className="text-[10px] text-emerald-200">Online • Usually replies instantly</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-white/20">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3" style={{ maxHeight: "320px" }}>
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-emerald-600 text-white rounded-br-md"
                    : "bg-slate-100 text-slate-800 rounded-bl-md"
                }`}>
                  {m.text}
                </div>
              </div>
            ))}
            {typing && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3">
                  <div className="flex gap-1">
                    <div className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: "0ms" }} />
                    <div className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: "150ms" }} />
                    <div className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick Replies */}
          {messages.length <= 1 && (
            <div className="flex flex-wrap gap-1.5 px-4 pb-2">
              {QUICK_REPLIES.map((q) => (
                <button
                  key={q}
                  onClick={() => send(q)}
                  className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") send(input); }}
              placeholder="Type your question..."
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500/30"
            />
            <button
              onClick={() => send(input)}
              disabled={!input.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 transition-all"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
