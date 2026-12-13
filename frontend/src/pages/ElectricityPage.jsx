import { useState, useEffect } from 'react';
import {
  Zap,
  Plus,
  Image as ImageIcon,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  Download,
  Printer,
  CheckCircle,
  ExternalLink,
} from 'lucide-react';
import api, { formatCurrency, formatDate } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

const PROVIDERS = ['Torrent Power', 'DGVCL', 'UGVCL', 'MGVCL', 'PGVCL', 'Society Sub-Meter', 'Other'];

export default function ElectricityPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = user?.role === 'admin' || user?.role === 'secretary';

  const [activeTab, setActiveTab] = useState('mine');
  const [myBills, setMyBills] = useState([]);
  const [manageBills, setManageBills] = useState([]);
  const [manageFilter, setManageFilter] = useState('all'); // 'all' | 'common_area' | 'flat'
  const [blocks, setBlocks] = useState([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [proofModal, setProofModal] = useState(null);
  const [fallbackPayModal, setFallbackPayModal] = useState(null);
  const [externalPayModal, setExternalPayModal] = useState(null);
  const [receiptModal, setReceiptModal] = useState(null);

  const [billFile, setBillFile] = useState(null);
  const [externalFile, setExternalFile] = useState(null);
  const [externalForm, setExternalForm] = useState({ utrNumber: '', providerApp: 'Torrent Power App / GPay' });
  const [syncing, setSyncing] = useState(false);

  const [form, setForm] = useState({
    month: 'December',
    year: 2026,
    block: '',
    flatNumber: '',
    utilityProvider: 'Torrent Power',
    consumerNumber: '',
    unitsConsumed: '',
    meterReading: '',
    amount: '',
    dueDate: '',
    description: '',
  });

  const loadBills = async () => {
    try {
      const myRes = await api.get('/electricity/my-bills');
      if (myRes.success) setMyBills(myRes.bills || []);

      if (canManage) {
        const params = new URLSearchParams();
        if (manageFilter !== 'all') params.append('billType', manageFilter);
        const mgmtRes = await api.get(`/electricity?${params.toString()}`);
        if (mgmtRes.success) setManageBills(mgmtRes.bills || []);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadBills();
  }, [manageFilter]);

  useEffect(() => {
    if (canManage) {
      api.get('/blocks').then((res) => setBlocks(res.blocks || [])).catch(() => {});
    }
  }, [canManage]);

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

  const handleSyncBills = async (scope) => {
    setSyncing(true);
    try {
      const res = await api.post('/electricity/sync', { scope });
      if (res.success) {
        showToast(res.message, 'success');
        loadBills();
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSyncing(false);
    }
  };

  const verifyPayment = async (billId, rzpResponse = {}, method = 'razorpay') => {
    try {
      const res = await api.post('/electricity/verify-payment', {
        billId,
        razorpayOrderId: rzpResponse.razorpay_order_id,
        razorpayPaymentId: rzpResponse.razorpay_payment_id,
        razorpaySignature: rzpResponse.razorpay_signature,
        paymentMethod: method,
      });
      if (res.success) {
        showToast('Electricity bill paid & receipt emailed!', 'success');
        setFallbackPayModal(null);
        loadBills();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handlePayOnline = async (bill) => {
    try {
      showToast('Initializing Razorpay Checkout...', 'info');
      const orderRes = await api.post('/electricity/create-order', { billId: bill._id });

      if (typeof window.Razorpay !== 'undefined' && orderRes.success) {
        const options = {
          key: orderRes.key,
          amount: orderRes.order.amount,
          currency: 'INR',
          name: 'SocietyOS AI',
          description: `${bill.utilityProvider || 'Electricity'} Bill - ${bill.month} ${bill.year}`,
          order_id: orderRes.order.id,
          prefill: {
            name: user?.fullName || '',
            email: user?.email || '',
            contact: user?.phone || '9876543210',
          },
          theme: { color: '#00b4d8' },
          handler: async (response) => {
            await verifyPayment(bill._id, response, 'razorpay');
          },
          modal: {
            ondismiss: () => setFallbackPayModal(bill),
          },
        };
        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        setFallbackPayModal(bill);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleExternalSubmit = async (e) => {
    e.preventDefault();
    if (!externalPayModal) return;
    try {
      const fd = new FormData();
      fd.append('utrNumber', externalForm.utrNumber);
      fd.append('providerApp', externalForm.providerApp);
      if (externalFile) fd.append('receiptImage', externalFile);

      const res = await api.post(`/electricity/${externalPayModal._id}/external-pay`, fd);
      if (res.success) {
        showToast(res.message, 'success');
        setExternalPayModal(null);
        setExternalForm({ utrNumber: '', providerApp: 'Torrent Power App / GPay' });
        setExternalFile(null);
        loadBills();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const openReceipt = async (billId) => {
    try {
      const res = await api.get(`/electricity/receipt/${billId}`);
      if (res.success) setReceiptModal(res.receipt);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggleCommonStatus = async (bill) => {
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

  const billsToRender = activeTab === 'mine' ? myBills : manageBills;

  const isPersonalOwner = (b) =>
    (b.resident && (b.resident._id === user?.id || b.resident._id === user?._id || b.resident === user?.id)) ||
    (user?.flatNumber && b.flatNumber && user.flatNumber.toUpperCase() === b.flatNumber.toUpperCase());

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Electricity &amp; Utility Bills</h1>
          <p className="text-sm text-slate-500">
            Residents (including Admin/Secretary for their own flat) pay personal Torrent/GEB bills; committee manages common-area meters.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {activeTab === 'mine' && user?.flatNumber && (
            <button onClick={() => handleSyncBills('mine')} disabled={syncing} className="btn-aqua-outline">
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              Fetch My Torrent/GEB Bill
            </button>
          )}
          {activeTab === 'manage' && canManage && (
            <>
              <button onClick={() => handleSyncBills('all')} disabled={syncing} className="btn-aqua-outline">
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                Sync Flat Utility Bills
              </button>
              <button onClick={() => setCreateOpen(true)} className="btn-aqua">
                <Plus className="w-4 h-4" /> Add Utility Bill
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
          <button
            onClick={() => setActiveTab('mine')}
            className={`px-4 py-2 rounded-lg text-xs font-extrabold transition ${
              activeTab === 'mine' ? 'bg-aqua-gradient text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Flat Light Bills ({myBills.length})
          </button>
          {canManage && (
            <button
              onClick={() => setActiveTab('manage')}
              className={`px-4 py-2 rounded-lg text-xs font-extrabold transition ${
                activeTab === 'manage' ? 'bg-aqua-gradient text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Society / Block Utility Desk ({manageBills.length})
            </button>
          )}
        </div>

        {activeTab === 'manage' && canManage && (
          <div className="flex items-center gap-2">
            {['all', 'common_area', 'flat'].map((f) => (
              <button
                key={f}
                onClick={() => setManageFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                  manageFilter === f
                    ? 'bg-cyan-50 border-cyan-300 text-[#0077b6]'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                {f === 'all' ? 'All Bills' : f === 'common_area' ? 'Common Area Only' : 'Residents Flats'}
              </button>
            ))}
          </div>
        )}
      </div>

      {activeTab === 'mine' && !user?.flatNumber && (
        <div className="card-surface p-6 text-sm text-slate-600">
          Your account currently has no flat assigned. Once a flat is linked to your profile, your personal Torrent/GEB electricity bills will appear here so you can pay them online.
        </div>
      )}

      {/* Bills Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {billsToRender.map((b) => {
          const isCommon = b.billType === 'common_area' || !b.flatNumber;
          const canSelfPay = b.status !== 'paid' && (isPersonalOwner(b) || (isCommon && canManage));

          return (
            <div key={b._id} className="card-surface p-6 card-hover flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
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

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-cyan-50 text-[#0077b6] border border-cyan-100">
                    {b.utilityProvider || 'Torrent Power'}
                  </span>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                    {isCommon ? 'Common Meter' : 'Personal Flat'}
                  </span>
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

                {(b.consumerNumber || b.meterReading) && (
                  <p className="text-[11px] font-mono text-slate-500">
                    {b.consumerNumber ? `Service #${b.consumerNumber}` : ''}
                    {b.consumerNumber && b.meterReading ? ' • ' : ''}
                    {b.meterReading ? `Meter: ${b.meterReading}` : ''}
                  </p>
                )}

                {b.transactionId && (
                  <p className="text-[11px] font-mono text-emerald-700">Txn: {b.transactionId}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  {(b.billImageUrl || b.externalReceiptUrl) && (
                    <button
                      onClick={() =>
                        setProofModal({
                          url: b.externalReceiptUrl || b.billImageUrl,
                          title: `${b.month} ${b.year} Bill / Receipt`,
                        })
                      }
                      className="btn-aqua-outline text-xs py-1.5 px-2.5"
                    >
                      <ImageIcon className="w-3.5 h-3.5" /> Proof
                    </button>
                  )}
                  {b.status === 'paid' && (
                    <button
                      onClick={() => openReceipt(b._id)}
                      className="text-xs font-bold text-[#0096c7] hover:underline inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> Receipt
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canSelfPay && (
                    <>
                      <button onClick={() => handlePayOnline(b)} className="btn-aqua text-xs py-1.5 px-3">
                        <CreditCard className="w-3.5 h-3.5" /> Pay Now
                      </button>
                      {!isCommon && (
                        <button
                          onClick={() => setExternalPayModal(b)}
                          className="btn-aqua-outline text-xs py-1.5 px-2.5"
                          title="Already paid directly on Torrent Power / GPay?"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Paid on App
                        </button>
                      )}
                    </>
                  )}

                  {activeTab === 'manage' && canManage && isCommon && (
                    <button onClick={() => toggleCommonStatus(b)} className="btn-aqua-outline text-xs py-1.5 px-2.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {b.status === 'paid' ? 'Mark Pending' : 'Mark Paid'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {billsToRender.length === 0 && (
          <div className="col-span-full text-center py-12 text-sm text-slate-400">
            No electricity bills found in this view
          </div>
        )}
      </div>

      {/* Add Bill Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Electricity / Common Meter Bill">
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
              <label className="block text-xs font-bold text-slate-700 mb-1">Utility Provider</label>
              <select value={form.utilityProvider} onChange={(e) => setForm({ ...form, utilityProvider: e.target.value })} className="input-field">
                {PROVIDERS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Consumer / Service No.</label>
              <input
                type="text"
                value={form.consumerNumber}
                onChange={(e) => setForm({ ...form, consumerNumber: e.target.value })}
                placeholder="e.g. TP-104200"
                className="input-field"
              />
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
              <label className="block text-xs font-bold text-slate-700 mb-1">Flat No (Blank = Common Area)</label>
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

      {/* Fallback Razorpay / Test UPI Modal */}
      <Modal open={Boolean(fallbackPayModal)} onClose={() => setFallbackPayModal(null)} title="Complete Electricity Payment">
        {fallbackPayModal && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-xl bg-cyan-50 border border-cyan-100">
              <p className="text-xs text-slate-600">{fallbackPayModal.utilityProvider || 'Electricity'} Amount Payable</p>
              <p className="text-2xl font-extrabold text-slate-900">{formatCurrency(fallbackPayModal.amount)}</p>
              <p className="text-xs text-slate-500 mt-1">
                {fallbackPayModal.flatNumber ? `Flat ${fallbackPayModal.flatNumber}` : `${fallbackPayModal.block?.name} Common Area`} •{' '}
                {fallbackPayModal.month} {fallbackPayModal.year}
              </p>
            </div>
            <p className="text-xs text-slate-500">
              If Razorpay popup was closed or blocked in test mode, confirm payment with simulated UPI verification:
            </p>
            <button onClick={() => verifyPayment(fallbackPayModal._id, {}, 'upi')} className="btn-aqua w-full">
              <CheckCircle className="w-4 h-4" /> Confirm &amp; Mark Paid (Test UPI)
            </button>
          </div>
        )}
      </Modal>

      {/* External Torrent/GEB/GPay Payment Receipt Submission */}
      <Modal open={Boolean(externalPayModal)} onClose={() => setExternalPayModal(null)} title="Log Direct Torrent / GPay Payment">
        {externalPayModal && (
          <form onSubmit={handleExternalSubmit} className="space-y-4 text-sm">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <p className="font-bold text-slate-900">
                {externalPayModal.utilityProvider} — {formatCurrency(externalPayModal.amount)}
              </p>
              <p className="text-slate-500 mt-0.5">
                Flat {externalPayModal.flatNumber} • Service #{externalPayModal.consumerNumber || 'N/A'}
              </p>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Paid Via</label>
              <input
                type="text"
                value={externalForm.providerApp}
                onChange={(e) => setExternalForm({ ...externalForm, providerApp: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">UTR / Transaction Reference *</label>
              <input
                type="text"
                required
                value={externalForm.utrNumber}
                onChange={(e) => setExternalForm({ ...externalForm, utrNumber: e.target.value })}
                placeholder="e.g. UPI4290184910"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Payment Screenshot (Optional)</label>
              <input type="file" accept="image/*,.pdf" onChange={(e) => setExternalFile(e.target.files?.[0] || null)} className="text-xs" />
            </div>
            <button type="submit" className="btn-aqua w-full">Submit Receipt &amp; Mark Paid</button>
          </form>
        )}
      </Modal>

      {/* Electricity Receipt Modal */}
      <Modal open={Boolean(receiptModal)} onClose={() => setReceiptModal(null)} title="Electricity Payment Receipt">
        {receiptModal && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-emerald-700">ELECTRICITY BILL PAID</p>
                <p className="text-2xl font-extrabold text-slate-900">{formatCurrency(receiptModal.amount)}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-emerald-600" />
            </div>
            <div className="space-y-2 text-xs border border-slate-200 rounded-xl p-4">
              <div className="flex justify-between"><span className="text-slate-500">Provider:</span><span className="font-bold">{receiptModal.utilityProvider}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Consumer No:</span><span className="font-mono font-bold">{receiptModal.consumerNumber || 'N/A'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Scope:</span><span className="font-bold">{receiptModal.block?.name} {receiptModal.flatNumber ? `• Flat ${receiptModal.flatNumber}` : '• Common Area'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Paid By:</span><span className="font-bold">{receiptModal.paidBy?.fullName || receiptModal.resident?.fullName || 'Resident'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Period / Units:</span><span className="font-bold">{receiptModal.month} {receiptModal.year} ({receiptModal.unitsConsumed} kWh)</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Transaction ID:</span><span className="font-mono font-bold">{receiptModal.transactionId}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Payment Date:</span><span className="font-bold">{formatDate(receiptModal.paymentDate)}</span></div>
            </div>
            <button onClick={() => window.print()} className="btn-aqua w-full">
              <Printer className="w-4 h-4" /> Print / Save PDF Receipt
            </button>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(proofModal)} onClose={() => setProofModal(null)} title={proofModal?.title || 'Bill Proof'}>
        {proofModal && <img src={proofModal.url} alt={proofModal.title} className="w-full rounded-xl max-h-[70vh] object-contain" />}
      </Modal>
    </div>
  );
}
