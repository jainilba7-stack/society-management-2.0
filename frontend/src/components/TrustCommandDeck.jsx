import { useState } from 'react';
import { ShieldCheck, Sparkles, FileText, Zap, X } from 'lucide-react';
import axiosClient from '../api/axiosClient';

const SHIELD_CHECKS = [
  { label: 'Can I Drill Now?', prompt: 'What are the permitted renovation drilling working hours, quiet break, Sunday rules, and penalty?' },
  { label: 'EV Socket Fine?', prompt: 'What is the EV charging policy and penalty for plugging into common sockets?' },
  { label: 'Sell / Vacate NOC?', prompt: 'How does dues-gated Vacate / Sell Flat flow and Sale NOC timeline work?' },
  { label: 'Pool Off Day?', prompt: 'What are the swimming pool timings, guest charge, and weekly maintenance off day?' },
  { label: 'Visitor Overnight?', prompt: 'How long is visitor parking free and what is the overnight parking rule and fee?' },
  { label: 'Lift Stuck SLA?', prompt: 'What should I do if trapped inside a lift and what is the Lift rescue SLA?' },
];

const CAT_COLORS = {
  Security: 'bg-indigo-500',
  Maintenance: 'bg-cyan-500',
  Utilities: 'bg-amber-500',
  Cleaning: 'bg-emerald-500',
  Event: 'bg-pink-500',
  Other: 'bg-slate-400',
};

export function CitationPills({ citations = [], dark = false, limit = 3 }) {
  if (!citations.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 pt-1">
      {citations.slice(0, limit).map((c, i) => (
        <span
          key={i}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
            dark ? 'bg-slate-950/60 border-cyan-500/30 text-cyan-200' : 'bg-cyan-50 border-cyan-200 text-cyan-800'
          }`}
        >
          <FileText className="w-2.5 h-2.5" /> {c.sourceFile} • p.{c.page}
        </span>
      ))}
    </div>
  );
}

export default function TrustCommandDeck({ expenses, fundSummary, ragDocs }) {
  const [pulseBrief, setPulseBrief] = useState(null);
  const [shieldAnswer, setShieldAnswer] = useState(null);

  const proofCount = expenses.filter((e) => Boolean(e.receiptImageUrl)).length;
  const proofPct = expenses.length ? Math.round((proofCount / expenses.length) * 100) : 100;
  const reservePct = fundSummary.totalCollected > 0
    ? Math.max(0, Math.min(100, Math.round((fundSummary.availableBalance / fundSummary.totalCollected) * 100)))
    : 0;
  const publicDocs = ragDocs.filter((d) => d.visibility === 'public').length;
  const trustScore = Math.min(100, Math.round(proofPct * 0.5 + (fundSummary.availableBalance >= 0 ? Math.min(30, Math.max(10, reservePct * 0.35)) : 0) + (publicDocs > 0 ? 20 : 0)));

  const catTotals = expenses.reduce((acc, ex) => {
    const k = ex.category || 'Other';
    acc[k] = (acc[k] || 0) + (ex.amount || 0);
    return acc;
  }, {});
  const totalSpend = Object.values(catTotals).reduce((s, v) => s + v, 0);
  const catList = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);

  const ask = async (message, setter, label) => {
    setter({ loading: true, label });
    try {
      const res = await axiosClient.post('/ai/chat', { message });
      setter({ loading: false, label, reply: res.reply, confidence: res.confidence, citations: res.citations || [] });
    } catch (err) {
      setter({ loading: false, label, error: err.message });
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950 text-white shadow-lg p-5 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/20 border border-cyan-400/30 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200">
            <ShieldCheck className="w-3.5 h-3.5" /> Zero-Scam Trust & Command Deck
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold">Live Financial Forensics & Embedded Hybrid RAG</h2>
          <p className="text-xs text-slate-300">
            Real-time receipt verification & instant bylaw protection grounded in <b className="text-cyan-300">{ragDocs.length}</b> indexed source(s).
          </p>
        </div>
        <button
          disabled={pulseBrief?.loading}
          onClick={() => ask('Give a crisp 3-bullet Society Executive Pulse Brief in INR: 1) Reserve health, 2) Pending dues/late fee, 3) Complaint SLA status.', setPulseBrief, 'Pulse Brief')}
          className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 px-4 py-2.5 text-xs sm:text-sm font-extrabold disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4" /> {pulseBrief?.loading ? 'Generating...' : 'Generate AI Pulse Brief'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white/5 border border-white/10 p-4 flex items-center gap-4">
          <div className="w-16 h-16 shrink-0 rounded-full bg-slate-800 border-4 border-emerald-400 flex flex-col items-center justify-center">
            <span className="text-lg font-extrabold text-emerald-300 leading-none">{trustScore}%</span>
            <span className="text-[9px] font-bold text-slate-300 uppercase">Trust</span>
          </div>
          <div className="space-y-1 text-xs">
            <p className="font-bold">Receipt Proof: <span className="text-emerald-300">{proofPct}%</span> ({proofCount}/{expenses.length})</p>
            <p className="font-bold">Reserve Ratio: <span className="text-cyan-300">{reservePct}%</span> retained</p>
            <p className="text-slate-300">{publicDocs} Public Knowledge Source(s)</p>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-xl bg-white/5 border border-white/10 p-4 space-y-2.5">
          <div className="flex justify-between text-xs">
            <span className="font-bold text-slate-200">Where Every Rupee Goes</span>
            <span className="font-extrabold text-cyan-300">₹{totalSpend.toLocaleString('en-IN')} Total</span>
          </div>
          {totalSpend > 0 ? (
            <>
              <div className="h-3.5 w-full rounded-full overflow-hidden flex bg-slate-800">
                {catList.map(([cat, amt]) => (
                  <div key={cat} style={{ width: `${(amt / totalSpend) * 100}%` }} className={CAT_COLORS[cat] || 'bg-slate-400'} />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-200">
                {catList.map(([cat, amt]) => (
                  <span key={cat} className="inline-flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${CAT_COLORS[cat] || 'bg-slate-400'}`} />
                    <b>{cat}:</b> ₹{amt.toLocaleString('en-IN')} ({Math.round((amt / totalSpend) * 100)}%)
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-400">No expenses logged yet.</p>
          )}
        </div>
      </div>

      {pulseBrief && !pulseBrief.loading && (
        <div className="rounded-xl bg-white text-slate-900 p-4 space-y-2 border border-cyan-200">
          <div className="flex justify-between items-center">
            <span className="text-xs font-extrabold text-cyan-800 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Live Society AI Pulse Brief
              {pulseBrief.confidence && <span className="uppercase text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">{pulseBrief.confidence}</span>}
            </span>
            <button onClick={() => setPulseBrief(null)} className="text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
          </div>
          {pulseBrief.error ? <p className="text-xs text-rose-600">{pulseBrief.error}</p> : (
            <>
              <p className="text-xs sm:text-sm whitespace-pre-line text-slate-700">{pulseBrief.reply}</p>
              <CitationPills citations={pulseBrief.citations} limit={4} />
            </>
          )}
        </div>
      )}

      <div className="space-y-2.5">
        <p className="text-xs font-bold text-cyan-200 flex items-center gap-1.5"><Zap className="w-3.5 h-3.5" /> Penalty & SLA Shield — Check Before You Act</p>
        <div className="flex flex-wrap gap-2">
          {SHIELD_CHECKS.map((item) => (
            <button
              key={item.label}
              disabled={shieldAnswer?.loading}
              onClick={() => ask(item.prompt, setShieldAnswer, item.label)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold border transition disabled:opacity-50 ${
                shieldAnswer?.label === item.label ? 'bg-cyan-400 text-slate-950 border-cyan-300' : 'bg-white/10 text-white border-white/15 hover:bg-white/20'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {shieldAnswer && (
          <div className="rounded-xl bg-white/10 border border-cyan-400/30 p-3.5 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="font-extrabold text-cyan-300">{shieldAnswer.label}</span>
              {!shieldAnswer.loading && <button onClick={() => setShieldAnswer(null)} className="text-slate-300 hover:text-white"><X className="w-3.5 h-3.5" /></button>}
            </div>
            {shieldAnswer.loading ? <p className="text-slate-200 animate-pulse">Searching society knowledge base...</p>
              : shieldAnswer.error ? <p className="text-rose-300">{shieldAnswer.error}</p>
              : (
                <>
                  <p className="text-slate-100 leading-relaxed">{shieldAnswer.reply}</p>
                  <CitationPills citations={shieldAnswer.citations} dark limit={3} />
                </>
              )}
          </div>
        )}
      </div>
    </div>
  );
}
