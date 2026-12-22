import { useState, useEffect } from 'react';
import { IndianRupee, Wallet, Home, CreditCard, Receipt, Sparkles, Plus, Eye, LogOut, X, ShieldCheck, AlertTriangle } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import TrustCommandDeck, { CitationPills } from '../components/TrustCommandDeck';

export default function DashboardPage({ user, onUserUpdate }) {
  const isAdmin = user?.role === 'admin';
  const [bills, setBills] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [fundSummary, setFundSummary] = useState({ totalCollected: 0, totalSpent: 0, availableBalance: 0 });
  const [complaints, setComplaints] = useState([]);
  const [residents, setResidents] = useState([]);
  const [ragDocs, setRagDocs] = useState([]);
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [previewImg, setPreviewImg] = useState(null);

  const [billForm, setBillForm] = useState({ title: '', amount: 2500, lateFee: 100, dueDate: '', targetUserId: 'ALL' });
  const [expForm, setExpForm] = useState({ title: '', category: 'Maintenance', amount: '', vendorName: '' });
  const [expFile, setExpFile] = useState(null);
  const [compForm, setCompForm] = useState({ title: '', description: '', category: 'Other', priority: 'medium' });
  const [compFile, setCompFile] = useState(null);
  const [aiClassifying, setAiClassifying] = useState(false);
  const [sopAdvice, setSopAdvice] = useState('');
  const [similarCount, setSimilarCount] = useState(0);
  const [audits, setAudits] = useState({});
  const [fairness, setFairness] = useState({});

  const showNotice = (text, type = 'success') => {
    setNotice({ text, type });
    setTimeout(() => setNotice({ text: '', type: '' }), 4500);
  };

  const loadAll = async () => {
    try {
      const [bRes, eRes, cRes, meRes, dRes] = await Promise.all([
        axiosClient.get('/bills'),
        axiosClient.get('/expenses'),
        axiosClient.get('/complaints'),
        axiosClient.get('/auth/me'),
        axiosClient.get('/ai/documents').catch(() => ({ documents: [] })),
      ]);
      setBills(bRes.bills || []);
      setExpenses(eRes.expenses || []);
      setFundSummary(eRes.fundSummary || { totalCollected: 0, totalSpent: 0, availableBalance: 0 });
      setComplaints(cRes.complaints || []);
      setRagDocs(dRes.documents || []);
      if (meRes.residents) setResidents(meRes.residents);
      if (meRes.user) onUserUpdate(meRes.user);
    } catch (err) {
      showNotice(err.message, 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const myPendingDues = bills
    .filter((b) => (b.resident?._id === user.id || b.resident === user.id) && b.status === 'pending')
    .reduce((s, b) => s + b.amount + (new Date() > new Date(b.dueDate) ? b.lateFee : 0), 0);

  const handleVacateFlat = async () => {
    if (!window.confirm(`Vacate/sell Flat ${user.flatNumber}?`)) return;
    try {
      const res = await axiosClient.post('/auth/vacate-flat');
      showNotice(res.message);
      onUserUpdate(res.user);
      loadAll();
    } catch (err) {
      showNotice(err.message, 'error');
    }
  };

  const handleCreateBill = async (e) => {
    e.preventDefault();
    try {
      const res = await axiosClient.post('/bills', billForm);
      showNotice(res.message);
      setBillForm({ title: '', amount: 2500, lateFee: 100, dueDate: '', targetUserId: 'ALL' });
      loadAll();
    } catch (err) {
      showNotice(err.message, 'error');
    }
  };

  const handleRazorpay = async (bill) => {
    try {
      const orderRes = await axiosClient.post('/bills/create-order', { billId: bill._id });
      if (typeof window.Razorpay === 'undefined') return showNotice('Razorpay SDK not loaded.', 'error');
      new window.Razorpay({
        key: orderRes.key,
        amount: orderRes.order.amount,
        currency: 'INR',
        name: 'SocietyOS',
        description: `${bill.title} (${bill.flatNumber})`,
        order_id: orderRes.order.id,
        prefill: { name: user.fullName, email: user.email },
        theme: { color: '#0891b2' },
        handler: async (resp) => {
          try {
            const vRes = await axiosClient.post('/bills/verify-payment', {
              billId: bill._id,
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
            showNotice(vRes.message);
            loadAll();
          } catch (err) {
            showNotice(err.message, 'error');
          }
        },
      }).open();
    } catch (err) {
      showNotice(err.message, 'error');
    }
  };

  const handleOfflinePaid = async (billId, method) => {
    try {
      const res = await axiosClient.put(`/bills/${billId}/offline-paid`, { method });
      showNotice(res.message);
      loadAll();
    } catch (err) {
      showNotice(err.message, 'error');
    }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!expFile) return showNotice('Mandatory vendor receipt upload is required!', 'error');
    try {
      const fd = new FormData();
      Object.entries(expForm).forEach(([k, v]) => fd.append(k, v));
      fd.append('receipt', expFile);
      const res = await axiosClient.post('/expenses', fd);
      showNotice(res.message);
      setExpForm({ title: '', category: 'Maintenance', amount: '', vendorName: '' });
      setExpFile(null);
      e.target.reset();
      loadAll();
    } catch (err) {
      showNotice(err.message, 'error');
    }
  };

  const handleAIClassify = async () => {
    if (!compForm.title && !compForm.description) return showNotice('Enter title or description first', 'error');
    setAiClassifying(true);
    try {
      const res = await axiosClient.post('/ai/analyze-complaint', { title: compForm.title, description: compForm.description });
      setCompForm((prev) => ({ ...prev, category: res.category, priority: res.priority }));
      setSimilarCount(res.activeSimilarInBlock || 0);
      setSopAdvice(res.sopAdvice || '');
      showNotice(`AI classified as ${res.category} (${res.priority})`);
    } catch (err) {
      showNotice(err.message, 'error');
    } finally {
      setAiClassifying(false);
    }
  };

  const handleAddComplaint = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.entries(compForm).forEach(([k, v]) => fd.append(k, v));
      if (compFile) fd.append('image', compFile);
      const res = await axiosClient.post('/complaints', fd);
      showNotice(res.message);
      setCompForm({ title: '', description: '', category: 'Other', priority: 'medium' });
      setCompFile(null);
      setSopAdvice('');
      setSimilarCount(0);
      e.target.reset();
      loadAll();
    } catch (err) {
      showNotice(err.message, 'error');
    }
  };

  const handleUpdateComplaint = async (c, status) => {
    const resolutionNote = window.prompt('Enter resolution note:', c.resolutionNote || '');
    if (resolutionNote === null) return;
    try {
      const res = await axiosClient.put(`/complaints/${c._id}`, { status, resolutionNote });
      showNotice(res.message);
      loadAll();
    } catch (err) {
      showNotice(err.message, 'error');
    }
  };

  const handleAuditExpense = async (ex) => {
    setAudits((p) => ({ ...p, [ex._id]: { loading: true } }));
    try {
      const res = await axiosClient.post('/ai/audit-expense', { title: ex.title, category: ex.category, amount: ex.amount, vendorName: ex.vendorName });
      setAudits((p) => ({ ...p, [ex._id]: res }));
    } catch (err) {
      setAudits((p) => ({ ...p, [ex._id]: { error: err.message } }));
    }
  };

  const handleFairnessCheck = async (ex) => {
    setFairness((p) => ({ ...p, [ex._id]: { loading: true } }));
    try {
      const res = await axiosClient.post('/ai/chat', {
        message: `Check transparency for public expense "${ex.title}" (${ex.category}) of ₹${ex.amount} to "${ex.vendorName || 'Vendor'}" in 2 sentences without revealing admin-only contracts.`,
      });
      setFairness((p) => ({ ...p, [ex._id]: { reply: res.reply, citations: res.citations || [] } }));
    } catch (err) {
      setFairness((p) => ({ ...p, [ex._id]: { error: err.message } }));
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {notice.text && (
        <div className={`p-3.5 rounded-xl text-xs font-bold border ${notice.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'}`}>
          {notice.text}
        </div>
      )}

      {/* 4 Live Fund & Flat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Maintenance Collected', val: fundSummary.totalCollected, color: 'text-emerald-700', Icon: IndianRupee, ic: 'text-emerald-600' },
          { label: 'Total Society Expenses', val: fundSummary.totalSpent, color: 'text-rose-600', Icon: Receipt, ic: 'text-rose-600' },
          { label: 'Available Reserve Balance', val: fundSummary.availableBalance, color: 'text-cyan-700', Icon: Wallet, ic: 'text-cyan-600' },
        ].map(({ label, val, color, Icon, ic }) => (
          <div key={label} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex justify-between text-xs font-bold text-slate-500"><span>{label}</span><Icon className={`w-4 h-4 ${ic}`} /></div>
            <p className={`text-2xl font-extrabold mt-2 ${color}`}>₹{val.toLocaleString('en-IN')}</p>
          </div>
        ))}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between text-xs font-bold text-slate-500"><span>My Flat Status</span><Home className="w-4 h-4 text-indigo-600" /></div>
            <p className="text-lg font-extrabold text-slate-900 mt-1">{user.flatNumber ? `${user.blockName} • ${user.flatNumber}` : 'Vacant / No Flat'}</p>
          </div>
          {user.flatNumber && (
            <button onClick={handleVacateFlat} disabled={myPendingDues > 0} className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-40">
              <LogOut className="w-3.5 h-3.5" /> {myPendingDues > 0 ? `Clear ₹${myPendingDues} Dues to Vacate` : 'Vacate / Sell Flat'}
            </button>
          )}
        </div>
      </div>

      {/* Modular Zero-Scam Trust & Command Deck */}
      <TrustCommandDeck expenses={expenses} fundSummary={fundSummary} ragDocs={ragDocs} />

      {/* Maintenance Bills Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-slate-900">Maintenance Bills</h2>
          {isAdmin && (
            <form onSubmit={handleCreateBill} className="flex flex-wrap gap-2 items-center">
              <input type="text" required placeholder="Bill Title" value={billForm.title} onChange={(e) => setBillForm({ ...billForm, title: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs" />
              <input type="number" required value={billForm.amount} onChange={(e) => setBillForm({ ...billForm, amount: e.target.value })} className="w-24 rounded-lg border border-slate-200 px-3 py-1.5 text-xs" />
              <input type="date" required value={billForm.dueDate} onChange={(e) => setBillForm({ ...billForm, dueDate: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs" />
              <select value={billForm.targetUserId} onChange={(e) => setBillForm({ ...billForm, targetUserId: e.target.value })} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                <option value="ALL">All Flat Owners</option>
                {residents.map((r) => <option key={r._id} value={r._id}>{r.flatNumber} ({r.fullName})</option>)}
              </select>
              <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 text-white px-3 py-1.5 text-xs font-bold"><Plus className="w-3.5 h-3.5" /> Issue Bill</button>
            </form>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase bg-slate-50">
                <th className="py-2.5 px-3">Title</th><th className="py-2.5 px-3">Flat</th><th className="py-2.5 px-3">Amount</th><th className="py-2.5 px-3">Due</th><th className="py-2.5 px-3">Status</th><th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bills.map((b) => {
                const isLate = b.status === 'pending' && new Date() > new Date(b.dueDate);
                const isMine = b.resident?._id === user.id || b.resident === user.id;
                return (
                  <tr key={b._id} className="hover:bg-slate-50">
                    <td className="py-3 px-3 font-bold">{b.title}{b.resident?.fullName && <p className="text-[11px] font-normal text-slate-500">{b.resident.fullName}</p>}</td>
                    <td className="py-3 px-3 font-semibold">{b.blockName} • {b.flatNumber}</td>
                    <td className="py-3 px-3 font-extrabold">₹{b.status === 'paid' ? b.totalPaid : b.amount}{isLate && <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">Overdue +₹{b.lateFee}</span>}</td>
                    <td className="py-3 px-3 text-xs text-slate-600">{new Date(b.dueDate).toLocaleDateString()}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${b.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>{b.status}</span>
                      {b.transactionId && <p className="text-[10px] font-mono text-slate-400 mt-0.5">{b.transactionId}</p>}
                    </td>
                    <td className="py-3 px-3 text-right space-x-1.5">
                      {b.status === 'pending' && isMine && <button onClick={() => handleRazorpay(b)} className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 text-white px-2.5 py-1.5 text-xs font-bold"><CreditCard className="w-3.5 h-3.5" /> Pay via Razorpay</button>}
                      {b.status === 'pending' && isAdmin && <button onClick={() => handleOfflinePaid(b._id, 'cash')} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100">Mark Cash/UPI Paid</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Expense Ledger + Complaints */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Transparent Society Expense Ledger</h2>
            <p className="text-xs text-slate-500">Every rupee spent requires mandatory vendor bill proof</p>
          </div>
          {isAdmin && (
            <form onSubmit={handleAddExpense} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input type="text" required placeholder="Expense Title" value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white" />
                <input type="number" required placeholder="Amount (₹)" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white" />
                <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white">
                  {['Security', 'Maintenance', 'Utilities', 'Cleaning', 'Event', 'Other'].map((c) => <option key={c}>{c}</option>)}
                </select>
                <input type="text" placeholder="Vendor Name" value={expForm.vendorName} onChange={(e) => setExpForm({ ...expForm, vendorName: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <input type="file" required accept="image/*,.pdf" onChange={(e) => setExpFile(e.target.files?.[0] || null)} className="text-xs" />
                <button type="submit" className="rounded-lg bg-cyan-600 text-white px-3 py-1.5 text-xs font-bold shrink-0">Log Expense</button>
              </div>
            </form>
          )}
          <div className="space-y-2.5 max-h-80 overflow-y-auto">
            {expenses.map((ex) => (
              <div key={ex._id} className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 space-y-2">
                <div className="flex justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm">{ex.title}</p>
                    <p className="text-xs text-slate-500">{ex.category} • {ex.vendorName || 'Vendor'} • {new Date(ex.expenseDate).toLocaleDateString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-rose-600 text-sm">₹{ex.amount.toLocaleString('en-IN')}</p>
                    <div className="flex justify-end gap-2 mt-0.5">
                      <button onClick={() => setPreviewImg({ url: ex.receiptImageUrl, title: ex.title })} className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-700 hover:underline"><Eye className="w-3 h-3" /> View Bill</button>
                      {isAdmin
                        ? <button onClick={() => handleAuditExpense(ex)} className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:underline"><Sparkles className="w-3 h-3" /> AI Audit</button>
                        : <button onClick={() => handleFairnessCheck(ex)} className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"><ShieldCheck className="w-3 h-3" /> Check Fairness</button>}
                    </div>
                  </div>
                </div>
                {audits[ex._id] && !audits[ex._id].loading && (
                  <div className="p-2 rounded-lg bg-white border border-slate-200 text-[11px]">
                    {audits[ex._id].error ? <span className="text-rose-600">{audits[ex._id].error}</span> : (
                      <><span className={`font-extrabold mr-1.5 ${audits[ex._id].verdict === 'VERIFIED' ? 'text-emerald-700' : audits[ex._id].verdict === 'WARNING' ? 'text-rose-700' : 'text-amber-700'}`}>[{audits[ex._id].verdict}]</span>{audits[ex._id].reason}</>
                    )}
                  </div>
                )}
                {fairness[ex._id] && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px]">
                    {fairness[ex._id].loading ? <span className="animate-pulse font-semibold text-emerald-800">Checking fairness...</span>
                      : fairness[ex._id].error ? <span className="text-rose-600">{fairness[ex._id].error}</span>
                      : <><p className="text-emerald-950"><b className="mr-1">[AI Fairness]</b>{fairness[ex._id].reply}</p><CitationPills citations={fairness[ex._id].citations} limit={2} /></>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">Complaints Desk</h2>
          <form onSubmit={handleAddComplaint} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <input type="text" required placeholder="Complaint Title" value={compForm.title} onChange={(e) => setCompForm({ ...compForm, title: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white" />
            <textarea rows={2} required placeholder="Describe the issue..." value={compForm.description} onChange={(e) => setCompForm({ ...compForm, description: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white" />
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={aiClassifying} onClick={handleAIClassify} className="inline-flex items-center gap-1 rounded-lg border border-cyan-300 bg-cyan-50 px-2.5 py-1.5 text-xs font-bold text-cyan-800">
                <Sparkles className="w-3.5 h-3.5" /> {aiClassifying ? 'Classifying...' : 'AI Auto-Classify'}
              </button>
              <select value={compForm.category} onChange={(e) => setCompForm({ ...compForm, category: e.target.value })} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white">
                {['Water', 'Electricity', 'Cleaning', 'Security', 'Lift', 'Other'].map((c) => <option key={c}>{c}</option>)}
              </select>
              <select value={compForm.priority} onChange={(e) => setCompForm({ ...compForm, priority: e.target.value })} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white">
                {['low', 'medium', 'high', 'urgent'].map((p) => <option key={p}>{p}</option>)}
              </select>
              <input type="file" accept="image/*" onChange={(e) => setCompFile(e.target.files?.[0] || null)} className="text-[11px] flex-1" />
              <button type="submit" className="rounded-lg bg-cyan-600 text-white px-3 py-1.5 text-xs font-bold">Submit</button>
            </div>
            {(sopAdvice || similarCount > 0) && (
              <div className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${similarCount > 0 ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-cyan-50 border-cyan-200 text-cyan-900'}`}>
                {similarCount > 0 && <p className="font-extrabold flex items-center gap-1 text-amber-800"><AlertTriangle className="w-3.5 h-3.5" /> Duplicate Alert: {similarCount} similar active issue(s) in your block!</p>}
                {sopAdvice && <p className="font-semibold">AI SLA / SOP Guidance: {sopAdvice}</p>}
              </div>
            )}
          </form>
          <div className="space-y-2.5 max-h-80 overflow-y-auto">
            {complaints.map((c) => (
              <div key={c._id} className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 space-y-1.5">
                <div className="flex justify-between gap-2">
                  <p className="font-bold text-sm">{c.title}</p>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-800">{c.status}</span>
                </div>
                <p className="text-xs text-slate-600">{c.description}</p>
                <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-500">
                  <span>{c.blockName} • {c.flatNumber} • {c.category} ({c.priority})</span>
                  <div className="flex items-center gap-2">
                    {c.imageUrl && <button onClick={() => setPreviewImg({ url: c.imageUrl, title: c.title })} className="text-cyan-700 font-bold hover:underline">Photo</button>}
                    {isAdmin && (
                      <select value={c.status} onChange={(e) => handleUpdateComplaint(c, e.target.value)} className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-bold">
                        <option>Pending</option><option>In Progress</option><option>Resolved</option>
                      </select>
                    )}
                  </div>
                </div>
                {c.resolutionNote && <p className="text-xs bg-white p-2 rounded-lg border border-slate-200 text-slate-700"><b>Note:</b> {c.resolutionNote}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {previewImg && (
        <div onClick={() => setPreviewImg(null)} className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl max-w-lg w-full p-4 space-y-3">
            <div className="flex justify-between"><h3 className="font-extrabold text-sm">{previewImg.title}</h3><button onClick={() => setPreviewImg(null)} className="text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button></div>
            <img src={previewImg.url} alt={previewImg.title} className="w-full max-h-[70vh] object-contain rounded-xl" />
          </div>
        </div>
      )}
    </div>
  );
}
