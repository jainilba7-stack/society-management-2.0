import { useState } from 'react';
import { Sparkles, Send, Bot, User } from 'lucide-react';
import axiosClient from '../api/axiosClient';

const PROMPTS = [
  'What is our current available society reserve balance?',
  'Summarize my pending maintenance bills and due dates.',
  'Which complaints are currently open?',
];

export default function AiCopilotPage() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Hi! I am SocietyAI. Ask me about society reserve funds, verified expenses, your bills, or open complaints.' },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setInput('');
    setLoading(true);
    try {
      const res = await axiosClient.post('/ai/chat', { message: text });
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', content: `Error: ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[calc(100vh-8rem)] overflow-hidden">
        <div className="px-5 py-4 bg-cyan-600 text-white flex items-center gap-2.5">
          <Sparkles className="w-5 h-5" />
          <div>
            <h1 className="font-extrabold text-base">SocietyAI Copilot</h1>
            <p className="text-[11px] text-cyan-100">Grounded in live MongoDB bills, expenses &amp; complaints</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex items-start gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${m.role === 'user' ? 'bg-slate-900 text-white' : 'bg-cyan-100 text-cyan-800'}`}>
                {m.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${m.role === 'user' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-800'}`}>
                {m.content}
              </div>
            </div>
          ))}
          {loading && <p className="text-xs font-bold text-cyan-700">SocietyAI is thinking...</p>}
        </div>

        <div className="px-4 py-2 bg-white border-t border-slate-100 flex gap-2 overflow-x-auto">
          {PROMPTS.map((p) => (
            <button key={p} onClick={() => sendMessage(p)} className="shrink-0 text-xs font-semibold px-3 py-1 rounded-full bg-cyan-50 text-cyan-800 hover:bg-cyan-100">
              {p}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 bg-white border-t border-slate-200 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask SocietyAI..."
            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-cyan-500"
          />
          <button type="submit" disabled={loading || !input.trim()} className="rounded-xl bg-cyan-600 text-white px-4 py-2 text-sm font-bold flex items-center gap-1.5 disabled:opacity-50">
            <Send className="w-4 h-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
