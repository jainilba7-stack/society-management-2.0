import { useState, useEffect } from 'react';
import { Zap, Plus, Image as ImageIcon, CheckCircle2 } from 'lucide-react';
import api, { formatCurrency, formatDate } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

export default function ElectricityPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [bills, setBills] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [proofModal, setProofModal] = useState(null);
  const [billFile, setBillFile] = useState(null);
  const [form, setForm] = useState({
    month: 'December',
    year: 2026,
    block: '',
    flatNumber: '',
    unitsConsumed: '',
    meterReading: '',
    amount: '',
    dueDate: '',
    description: '',
  });

  const canManage = user?.role === 'admin' || user?.role === 'secretary';

  const loadBills = async () => {
    try {
      const res = await api.get('/electricity');
      if (res.success) setBills(res.bills || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadBills();
    if (canManage) {
      api.get('/blocks').then((res) => setBlocks(res.blocks || [])).catch(() => {});
    }
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== '' && v !== null) fd.append(k, v);
      });
      if (billFile) fd.append('billImage', billFile);

      const res = await api.post('/electricity', fd);
      if (res.success) {
        showToast(res.message, 'success');
        setCreateOpen(false);
        setBillFile(null);
        loadBills();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggleStatus = async (bill) => {
    const nextStatus = bill.status === 'paid' ? 'pending' : 'paid';
    try {
      const res = await api.put(`/electricity/${bill._id}/status`, { status: nextStatus });
      if (res.success) {
        showToast(res.message, 'success');
        loadBills();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Electricity Bills</h1>
          <p className="text-sm text-slate-500">Track meter readings, kWh consumption, and block/flat electricity bills</p>
        </div>
        {canManage && (
          <button onClick={() => setCreateOpen(true)} className="btn-aqua">
            <Plus className="w-4 h-4" /> Add Electricity Bill
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {bills.map((b) => (
          <div key={b._id} className="card-surface p-6 card-hover flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900">{b.month} {b.year}</h3>
                    <p className="text-xs text-slate-500">
                      {b.block?.name} {b.flatNumber ? `• Flat ${b.flatNumber}` : '• Common Area'}
                    </p>
                  </div>
                </div>
                <StatusBadge status={b.status} />
              </div>

              <p className="text-xs text-slate-600">{b.description}</p>

              <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 text-xs">
                <div>
                  <p className="text-slate-400">Amount</p>
                  <p className="font-extrabold text-slate-900">{formatCurrency(b.amount)}</p>
                </div>
                <div>
                  <p className="text-slate-400">Units</p>
                  <p className="font-bold text-slate-800">{b.unitsConsumed || 0} kWh</p>
                </div>
                <div>
                  <p className="text-slate-400">Due</p>
                  <p className="font-bold text-slate-800">{formatDate(b.dueDate)}</p>
                </div>
              </div>
              {b.meterReading && (
                <p className="text-[11px] font-mono text-slate-500">Meter Ref: {b.meterReading}</p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              {b.billImageUrl ? (
                <button
                  onClick={() => setProofModal({ url: b.billImageUrl, title: `${b.month} ${b.year} Electricity Bill` })}
                  className="btn-aqua-outline text-xs py-1.5 px-3"
                >
                  <ImageIcon className="w-3.5 h-3.5" /> View Bill
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">No attachment</span>
              )}

              {canManage && (
                <button
                  onClick={() => toggleStatus(b)}
                  className="btn-aqua text-xs py-1.5 px-3"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark {b.status === 'paid' ? 'Pending' : 'Paid'}
                </button>
              )}
            </div>
          </div>
        ))}
        {bills.length === 0 && (
          <div className="col-span-full text-center py-12 text-sm text-slate-400">No electricity bills found</div>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Electricity Bill">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Month *</label>
              <input type="text" required value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Year *</label>
              <input type="number" required value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} className="input-field" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Block</label>
              <select value={form.block} onChange={(e) => setForm({ ...form, block: e.target.value })} className="input-field">
                <option value="">Auto / Select Block</option>
                {blocks.map((b) => (
                  <option key={b._id} value={b._id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Flat No (Optional)</label>
              <input
                type="text"
                value={form.flatNumber}
                onChange={(e) => setForm({ ...form, flatNumber: e.target.value })}
                placeholder="e.g. A-101"
                className="input-field"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Units (kWh)</label>
              <input type="number" value={form.unitsConsumed} onChange={(e) => setForm({ ...form, unitsConsumed: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Meter Reading</label>
              <input type="text" value={form.meterReading} onChange={(e) => setForm({ ...form, meterReading: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Amount (₹) *</label>
              <input type="number" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input-field" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Due Date *</label>
            <input type="date" required value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
            <input type="text" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Bill Image (Optional)</label>
            <input type="file" accept="image/*,.pdf" onChange={(e) => setBillFile(e.target.files?.[0] || null)} className="text-xs" />
          </div>
          <button type="submit" className="btn-aqua w-full">Issue Electricity Bill</button>
        </form>
      </Modal>

      <Modal open={Boolean(proofModal)} onClose={() => setProofModal(null)} title={proofModal?.title || 'Bill Proof'}>
        {proofModal && <img src={proofModal.url} alt={proofModal.title} className="w-full rounded-xl max-h-[70vh] object-contain" />}
      </Modal>
    </div>
  );
}
