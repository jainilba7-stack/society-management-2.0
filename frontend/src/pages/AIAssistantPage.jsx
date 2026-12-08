import { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, Bot, User as UserIcon, Loader2, Trash2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

const SUGGESTED_PROMPTS = [
  'Give me a complete summary of my current society status and dues.',
  'Which complaints are currently open and what should be prioritized?',
  'Draft a polite reminder message for pending maintenance payments.',
  'Analyze recent announcements and highlight urgent items.',
];

export default function AIAssistantPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Hello ${user?.fullName || ''}! I am **SocietyAI**, connected directly to your live MongoDB society records via Gemini 3.1 Flash Lite.\n\nAsk me anything about your ${
        user?.role === 'admin'
          ? 'entire society blocks, collections, bills, and complaints'
          : user?.role === 'secretary'
            ? 'assigned block flats, dues, notices, and complaints'
            : 'flat bills, maintenance dues, electricity readings, and notices'
      }.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [contextBadge, setContextBadge] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const nextMessages = [...messages, { role: 'user', content: text }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await api.post('/ai/chat', {
        message: text,
        history: nextMessages.slice(-8),
      });
      if (res.contextSummary) {
        setContextBadge(`${res.contextSummary.roleLabel} • ${res.contextSummary.scope}`);
      }
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.reply || 'No response received.' },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Error: ${err.message}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 h-[calc(100vh-8.5rem)] flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-[#00b4d8]" /> SocietyAI Assistant
          </h1>
          <p className="text-xs text-slate-500">
            Powered by <span className="font-bold text-slate-700">@google/genai</span> (gemini-3.1-flash-lite)
            {contextBadge ? ` • Scope: ${contextBadge}` : ''}
          </p>
        </div>
        <button
          onClick={() => setMessages(messages.slice(0, 1))}
          className="btn-aqua-outline text-xs py-2 px-3 self-start"
        >
          <Trash2 className="w-3.5 h-3.5" /> Clear Chat
        </button>
      </div>

      <div className="flex-1 card-surface flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/60">
          {messages.map((m, i) => (
            <div key={i} className={`flex items-start gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  m.role === 'user' ? 'bg-slate-900 text-white' : 'bg-aqua-gradient text-white shadow'
                }`}
              >
                {m.role === 'user' ? <UserIcon className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-slate-900 text-white rounded-tr-sm'
                    : 'bg-white border border-slate-200 text-slate-800 rounded-tl-sm shadow-sm'
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs font-bold text-[#0096c7]">
              <Loader2 className="w-4 h-4 animate-spin" /> Thinking with live society data...
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="px-4 py-2.5 bg-white border-t border-slate-100 flex gap-2 overflow-x-auto">
          {SUGGESTED_PROMPTS.map((p) => (
            <button
              key={p}
              onClick={() => sendMessage(p)}
              className="shrink-0 text-xs font-semibold px-3 py-1.5 rounded-full bg-cyan-50 text-cyan-800 hover:bg-cyan-100 transition"
            >
              {p}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 bg-white border-t border-slate-200 flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask SocietyAI about dues, residents, blocks, notices, or complaints..."
            className="input-field"
          />
          <button type="submit" disabled={loading || !input.trim()} className="btn-aqua px-5 py-2.5 shrink-0">
            <Send className="w-4 h-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
