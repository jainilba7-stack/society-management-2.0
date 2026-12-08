import { useState, useEffect } from 'react';
import { Download, Sparkles, Loader2 } from 'lucide-react';
import api, { formatCurrency, formatDate } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';

export default function ReportsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [payments, setPayments] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [summary, setSummary] = useState({ totalCollected: 0, totalPending: 0 });
  const [blockId, setBlockId] = useState('');
  const [status, setStatus] = useState('');
  const [aiInsights, setAiInsights] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const loadReports = async () => {
    try {
      const params = new URLSearchParams();
      if (blockId) params.append('blockId', blockId);
      if (status) params.append('status', status);
      const res = await api.get(`/reports/reports?${params.toString()}`);
      if (res.success) {
        setPayments(res.payments || []);
        setSummary(res.summary || { totalCollected: 0, totalPending: 0 });
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadReports();
    if (user?.role === 'admin') {
      api.get('/blocks').then((res) => setBlocks(res.blocks || [])).catch(() => {});
    }
  }, []);

  const exportCSV = () => {
    if (payments.length === 0) return showToast('No records to export', 'error');
    const headers = ['Period', 'Resident', 'Block', 'Flat', 'Amount', 'Status', 'Transaction ID', 'Date'];
    const rows = payments.map((p) => [
      p.bill ? `${p.bill.month} ${p.bill.year}` : 'Maintenance',
      p.resident?.fullName || 'Resident',
      p.block?.name || '',
      p.flat?.flatNumber || '',
      p.totalPaid || 0,
      p.status,
      p.transactionId || 'N/A',
      p.paymentDate ? formatDate(p.paymentDate) : 'Pending',
    ]);
    const csvContent = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `society_financial_report_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV report downloaded!', 'success');
  };

  const generateAIReport = async () => {
    setAiLoading(true);
    try {
      const res = await api.post('/ai/insights');
      if (res.success) setAiInsights(res.insights);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Financial Reports</h1>
          <p className="text-sm text-slate-500">Filter payment ledgers, export CSVs, and generate AI executive briefings</p>
        </div>
        <div className="flex gap-2.5">
          <button onClick={generateAIReport} disabled={aiLoading} className="btn-aqua-outline">
            {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            AI Summary
          </button>
          <button onClick={exportCSV} className="btn-aqua">
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>
      </div>

      {aiInsights && (
        <div className="rounded-2xl bg-gradient-to-br from-cyan-50 to-white border border-cyan-200 p-5 space-y-2">
          <p className="text-xs font-extrabold text-[#0077b6] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" /> Gemini AI Financial Summary
          </p>
          <p className="text-sm text-slate-700">{aiInsights.summary}</p>
          {aiInsights.highlights?.length > 0 && (
            <ul className="text-xs text-slate-600 list-disc pl-5 space-y-1 pt-1">
              {aiInsights.highlights.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-surface p-5">
          <p className="text-xs font-bold text-slate-500">Filtered Records</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{payments.length}</p>
        </div>
        <div className="card-surface p-5">
          <p className="text-xs font-bold text-slate-500">Total Collected</p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">{formatCurrency(summary.totalCollected)}</p>
        </div>
        <div className="card-surface p-5">
          <p className="text-xs font-bold text-slate-500">Total Pending</p>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">{formatCurrency(summary.totalPending)}</p>
        </div>
      </div>

      <div className="card-surface p-4 flex flex-wrap gap-3 items-center">
        {user?.role === 'admin' && (
          <select value={blockId} onChange={(e) => setBlockId(e.target.value)} className="input-field w-auto">
            <option value="">All Blocks</option>
            {blocks.map((b) => (
              <option key={b._id} value={b._id}>{b.name}</option>
            ))}
          </select>
        )}
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field w-auto">
          <option value="">All Status</option>
          <option value="paid">Paid</option>
          <option value="pending">Pending</option>
        </select>
        <button onClick={loadReports} className="btn-aqua-outline">Apply Filter</button>
      </div>

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-extrabold uppercase text-slate-500 bg-slate-50/70">
              <th className="px-6 py-3.5">Period</th>
              <th className="px-6 py-3.5">Resident</th>
              <th className="px-6 py-3.5">Block / Flat</th>
              <th className="px-6 py-3.5">Amount</th>
              <th className="px-6 py-3.5">Status</th>
              <th className="px-6 py-3.5">Txn ID</th>
              <th className="px-6 py-3.5">Paid Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {payments.map((p) => (
              <tr key={p._id} className="hover:bg-cyan-50/30">
                <td className="px-6 py-4 font-bold text-slate-900">
                  {p.bill ? `${p.bill.month} ${p.bill.year}` : 'Maintenance'}
                </td>
                <td className="px-6 py-4 font-semibold text-slate-800">{p.resident?.fullName || 'Resident'}</td>
                <td className="px-6 py-4 text-slate-700">{p.block?.name} • {p.flat?.flatNumber}</td>
                <td className="px-6 py-4 font-extrabold text-slate-900">{formatCurrency(p.totalPaid)}</td>
                <td className="px-6 py-4"><StatusBadge status={p.status} /></td>
                <td className="px-6 py-4 text-xs font-mono text-slate-500">{p.transactionId || 'N/A'}</td>
                <td className="px-6 py-4 text-xs text-slate-500">{p.paymentDate ? formatDate(p.paymentDate) : 'Pending'}</td>
              </tr>
            ))}
            {payments.length === 0 && (
              <tr>
                <td colSpan={7} className="px-6 py-10 text-center text-sm text-slate-400">No records found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
