import { useState, useEffect } from 'react';
import { Sparkles, Send, Bot, User, FileText, Upload, Trash2, BarChart3, Globe } from 'lucide-react';
import axiosClient from '../api/axiosClient';

const PROMPTS = [
  'What is our current available society reserve balance?',
  'What are the late fee and renovation working hour rules?',
  'Is our Lift AMC expense within the approved vendor contract cap?',
];

export default function AiCopilotPage() {
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem('society_user'));
    } catch {
      return null;
    }
  })();
  const isAdmin = user?.role === 'admin';

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hi! I am SocietyAI (CampusX LangChain LCEL: Chat Memory + RunnableParallel + RunnableBranch + Multi-Loader RAG). Ask follow-ups anytime!',
      citations: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const [docs, setDocs] = useState([]);
  const [file, setFile] = useState(null);
  const [webUrl, setWebUrl] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [uploading, setUploading] = useState(false);
  const [evalMetrics, setEvalMetrics] = useState(null);
  const [evalLoading, setEvalLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [aiOffline, setAiOffline] = useState(false);

  const loadDocs = async () => {
    try {
      const res = await axiosClient.get('/ai/documents');
      setDocs(res.documents || []);
      setAiOffline(Boolean(res.offline));
    } catch {
      setDocs([]);
    }
  };

  useEffect(() => {
    loadDocs();
  }, []);

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const history = messages.slice(-6).map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setInput('');
    setLoading(true);
    try {
      const res = await axiosClient.post('/ai/chat', { message: text, history });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply,
          citations: res.citations || [],
          confidence: res.confidence,
          routeMode: res.routeMode,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', content: `Error: ${err.message}`, citations: [] }]);
    } finally {
      setLoading(false);
    }
  };

  const handleIngest = async (e) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setStatusMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('visibility', visibility);
      fd.append('docType', visibility === 'admin_only' ? 'contract' : 'bylaws');
      const res = await axiosClient.post('/ai/ingest', fd);
      setStatusMsg(`Indexed ${res.sourceFile} via ${res.loader || 'Loader'}: ${res.chunksIndexed} chunks`);
      setFile(null);
      e.target.reset();
      loadDocs();
    } catch (err) {
      setStatusMsg(`Upload error: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleIngestUrl = async (e) => {
    e.preventDefault();
    if (!webUrl.trim()) return;
    setUploading(true);
    setStatusMsg('');
    try {
      const res = await axiosClient.post('/ai/ingest-url', { url: webUrl.trim(), visibility, docType: 'web' });
      setStatusMsg(`Indexed ${res.sourceFile} via ${res.loader || 'WebBaseLoader'}: ${res.chunksIndexed} chunks`);
      setWebUrl('');
      loadDocs();
    } catch (err) {
      setStatusMsg(`URL error: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDoc = async (sourceFile) => {
    try {
      await axiosClient.delete(`/ai/documents/${encodeURIComponent(sourceFile)}`);
      loadDocs();
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const runEval = async () => {
    setEvalLoading(true);
    try {
      setEvalMetrics(await axiosClient.get('/ai/eval'));
    } catch (err) {
      setStatusMsg(`Eval error: ${err.message}`);
    } finally {
      setEvalLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Left: Multi-Turn Hybrid RAG Chat */}
      <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[78vh]">
        <div className="px-5 py-4 bg-gradient-to-r from-cyan-600 to-teal-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5" />
            <div>
              <h1 className="font-extrabold text-sm sm:text-base">SocietyAI Hybrid RAG Copilot</h1>
              <p className="text-[11px] text-cyan-100">
                Multi-Turn Memory • PydanticOutputParser • RunnableBranch ({user?.role})
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="w-7 h-7 rounded-full bg-cyan-100 text-cyan-700 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
              )}
              <div className={`max-w-[82%] space-y-1.5 ${m.role === 'user' ? 'items-end flex flex-col' : ''}`}>
                <div
                  className={`rounded-2xl px-4 py-2.5 text-sm whitespace-pre-line shadow-sm ${
                    m.role === 'user' ? 'bg-slate-900 text-white' : 'bg-white text-slate-800 border border-slate-200'
                  }`}
                >
                  {m.routeMode && (
                    <span className="inline-block mb-1 mr-2 text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {m.routeMode}
                    </span>
                  )}
                  {m.confidence && (
                    <span className="inline-block mb-1 text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                      {m.confidence}
                    </span>
                  )}
                  <p>{m.content}</p>
                </div>
                {m.citations?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {m.citations.map((c, ci) => (
                      <span
                        key={ci}
                        title={c.snippet}
                        className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-800"
                      >
                        <FileText className="w-2.5 h-2.5" /> {c.sourceFile} • p.{c.page} ({c.score})
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {m.role === 'user' && (
                <div className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}
          {loading && <div className="text-xs text-slate-500 pl-9 animate-pulse">Running RunnableParallel retrieval + memory chain...</div>}
        </div>

        <div className="px-4 py-2 bg-white border-t border-slate-100 flex gap-2 overflow-x-auto">
          {PROMPTS.map((p) => (
            <button key={p} onClick={() => sendMessage(p)} className="shrink-0 text-xs font-semibold px-3 py-1 rounded-full bg-cyan-50 text-cyan-800 hover:bg-cyan-100">
              {p}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); sendMessage(); }} className="p-4 bg-white border-t border-slate-200 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question or follow-up (memory enabled)..."
            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-cyan-500"
          />
          <button type="submit" disabled={loading || !input.trim()} className="rounded-xl bg-cyan-600 text-white px-4 py-2 text-sm font-bold flex items-center gap-1.5 disabled:opacity-50">
            <Send className="w-4 h-4" /> Send
          </button>
        </form>
      </div>

      {/* Right: Multi-Loader Knowledge Base + RAG Eval */}
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
          <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-cyan-600" /> Knowledge Base ({docs.length})
          </h2>
          <p className="text-xs text-slate-500">Loaders: PyMuPDFLoader, PyPDFLoader, TextLoader, CSVLoader & WebBaseLoader.</p>

          {aiOffline && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900">
              Python RAG service offline. Run <code className="font-mono">npm run dev:ai</code> on port 8000.
            </div>
          )}
          {statusMsg && (
            <div className="p-2.5 rounded-xl bg-cyan-50 border border-cyan-200 text-[11px] font-bold text-cyan-900">{statusMsg}</div>
          )}

          {isAdmin && (
            <div className="space-y-2.5">
              <form onSubmit={handleIngest} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <input type="file" required accept=".pdf,.txt,.md,.csv" onChange={(e) => setFile(e.target.files?.[0] || null)} className="text-xs w-full" />
                <div className="flex gap-2">
                  <select value={visibility} onChange={(e) => setVisibility(e.target.value)} className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white">
                    <option value="public">Public (All Residents)</option>
                    <option value="admin_only">Admin Only (Contracts)</option>
                  </select>
                  <button type="submit" disabled={uploading || !file} className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 text-white px-3 py-1.5 text-xs font-bold disabled:opacity-50">
                    <Upload className="w-3.5 h-3.5" /> {uploading ? 'Indexing...' : 'Index File'}
                  </button>
                </div>
              </form>

              <form onSubmit={handleIngestUrl} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex gap-2">
                <input
                  type="url"
                  required
                  value={webUrl}
                  onChange={(e) => setWebUrl(e.target.value)}
                  placeholder="https://... (WebBaseLoader)"
                  className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                />
                <button type="submit" disabled={uploading || !webUrl.trim()} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 text-white px-2.5 py-1.5 text-xs font-bold disabled:opacity-50">
                  <Globe className="w-3.5 h-3.5" /> Index URL
                </button>
              </form>
            </div>
          )}

          <div className="space-y-2 max-h-52 overflow-y-auto">
            {docs.map((d) => (
              <div key={d.sourceFile} className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{d.sourceFile}</p>
                  <p className="text-[10px] text-slate-500">
                    {d.chunks} chunks • <span className="font-semibold text-cyan-700">{d.loader || 'PyPDFLoader'}</span> • <span className="uppercase font-bold">{d.visibility}</span>
                  </p>
                </div>
                {isAdmin && (
                  <button onClick={() => handleDeleteDoc(d.sourceFile)} className="p-1 text-rose-500 hover:bg-rose-50 rounded" title="Delete">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
            {docs.length === 0 && <p className="text-xs text-slate-400 text-center py-4">No documents indexed yet.</p>}
          </div>
        </div>

        {isAdmin && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-600" /> Live RAG Eval Metrics
              </h2>
              <button onClick={runEval} disabled={evalLoading} className="rounded-lg bg-slate-900 text-white px-3 py-1.5 text-xs font-bold disabled:opacity-50">
                {evalLoading ? 'Running...' : 'Run Benchmark'}
              </button>
            </div>
            {evalMetrics && (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                    <p className="text-[10px] text-emerald-700 font-bold">Retrieval Hit Rate</p>
                    <p className="text-lg font-extrabold text-emerald-900">{evalMetrics.retrievalHitRate}%</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-cyan-50 border border-cyan-200">
                    <p className="text-[10px] text-cyan-700 font-bold">Avg Latency</p>
                    <p className="text-lg font-extrabold text-cyan-900">{evalMetrics.avgRetrievalLatencyMs} ms</p>
                  </div>
                </div>
                {evalMetrics.results?.map((r, i) => (
                  <div key={i} className="p-2 rounded-lg bg-slate-50 border border-slate-100 flex justify-between gap-2 text-[11px]">
                    <span className="truncate font-medium text-slate-700">{r.question}</span>
                    <span className={`font-extrabold shrink-0 ${r.hit ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {r.hit ? 'HIT' : 'MISS'} ({r.topScore})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
