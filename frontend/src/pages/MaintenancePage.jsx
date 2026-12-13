import { useState, useEffect } from 'react';
import { Calendar, Plus, CreditCard, Download, Image as ImageIcon, Printer, CheckCircle } from 'lucide-react';
import api, { formatCurrency, formatDate } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

export default function MaintenancePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = user?.role === 'admin' || user?.role === 'secretary';
  const [paymentScope, setPaymentScope] = useState(user?.role === 'resident' ? 'mine' : 'all');
  const [bills, setBills] = useState([]);
  const [payments, setPayments] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [proofModal, setProofModal] = useState(null);
  const [receiptModal, setReceiptModal] = useState(null);
  const [fallbackPayModal, setFallbackPayModal] = useState(null);
  const [billFile, setBillFile] = useState(null);
  const [form, setForm] = useState({
    month: 'December',
    year: 2026,
    amount: 2500,
    dueDate: '',
    lateFee: 100,
    flatNumber: '',
    description: '',
  });

  const loadData = async () => {
    try {
      const payUrl = paymentScope === 'mine' ? '/maintenance/payments?scope=mine' : '/maintenance/payments';
      const [billsRes, payRes] = await Promise.all([
        api.get('/maintenance/bills'),
        api.get(payUrl),
      ]);
      if (billsRes.success) setBills(billsRes.bills || []);
      if (payRes.success) setPayments(payRes.payments || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, [paymentScope]);

  const handleCreateBill = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== '' && v !== null) fd.append(k, v);
      });
      if (billFile) fd.append('billImage', billFile);

      const res = await api.post('/maintenance/bills', fd);
      if (res.success) {
        showToast(res.message, 'success');
        setCreateOpen(false);
        setBillFile(null);
        loadData();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const verifyPayment = async (paymentId, rzpResponse = {}, method = 'razorpay') => {
    try {
      const res = await api.post('/maintenance/verify-payment', {
        paymentId,
        razorpayOrderId: rzpResponse.razorpay_order_id,
        razorpayPaymentId: rzpResponse.razorpay_payment_id,
        razorpaySignature: rzpResponse.razorpay_signature,
        paymentMethod: method,
      });
      if (res.success) {
        showToast('Payment completed & receipt generated!', 'success');
        setFallbackPayModal(null);
        loadData();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handlePayOnline = async (payment) => {
    try {
      showToast('Initializing Razorpay Checkout...', 'info');
      const orderRes = await api.post('/maintenance/create-order', {
        paymentId: payment._id,
        amount: payment.totalPaid,
      });

      if (typeof window.Razorpay !== 'undefined' && orderRes.success) {
        const options = {
          key: orderRes.key,
          amount: orderRes.order.amount,
          currency: 'INR',
          name: 'SocietyOS AI',
          description: 'Monthly Maintenance Payment',
          order_id: orderRes.order.id,
          prefill: {
            name: user?.fullName || '',
            email: user?.email || '',
            contact: user?.phone || '9876543210',
          },
          theme: { color: '#00b4d8' },
          handler: async (response) => {
            await verifyPayment(payment._id, response, 'razorpay');
          },
          modal: {
            ondismiss: () => {
              setFallbackPayModal(payment);
            },
          },
        };
        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        setFallbackPayModal(payment);
      }
    } catch {
      setFallbackPayModal(payment);
    }
  };

  const openReceipt = async (paymentId) => {
    try {
      const res = await api.get(`/maintenance/receipt/${paymentId}`);
      if (res.success) setReceiptModal(res.receipt);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Maintenance Bills &amp; Payments</h1>
          <p className="text-sm text-slate-500">Issue bills, pay online with Razorpay, and download receipts</p>
        </div>
        {user?.role === 'admin' && (
          <button onClick={() => setCreateOpen(true)} className="btn-aqua">
            <Plus className="w-4 h-4" /> Issue Maintenance Bill
          </button>
        )}
      </div>

      {/* Bills List */}
      <div className="space-y-3">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">Issued Bills</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {bills.map((b) => (
            <div key={b._id} className="card-surface p-5 card-hover flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-cyan-50 text-[#0096c7] flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-extrabold text-slate-900">{b.month} {b.year}</h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-800">
                      {b.flatNumber ? `Flat ${b.flatNumber}` : 'All Flats'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{b.description} • Due {formatDate(b.dueDate)}</p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="font-extrabold text-lg text-slate-900">{formatCurrency(b.amount)}</p>
                <p className="text-[11px] text-amber-600 font-semibold">Late fee: {formatCurrency(b.lateFee)}</p>
                {b.billImageUrl && (
                  <button
                    onClick={() => setProofModal({ url: b.billImageUrl, title: `${b.month} ${b.year} Bill Proof` })}
                    className="text-xs font-bold text-[#0096c7] hover:underline inline-flex items-center gap-1 mt-1"
                  >
                    <ImageIcon className="w-3.5 h-3.5" /> Proof
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Payments Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">Payment Records</h2>
          {canManage && (
            <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
              <button
                onClick={() => setPaymentScope('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  paymentScope === 'all' ? 'bg-aqua-gradient text-white' : 'text-slate-600'
                }`}
              >
                Society / Block Payments
              </button>
              <button
                onClick={() => setPaymentScope('mine')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  paymentScope === 'mine' ? 'bg-aqua-gradient text-white' : 'text-slate-600'
                }`}
              >
                My Flat Dues
              </button>
            </div>
          )}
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
                <th className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {payments.map((p) => (
                <tr key={p._id} className="hover:bg-cyan-50/30">
                  <td className="px-6 py-4 font-bold text-slate-900">
                    {p.bill ? `${p.bill.month} ${p.bill.year}` : 'Maintenance'}
                  </td>
                  <td className="px-6 py-4 font-semibold text-slate-800">{p.resident?.fullName || 'Resident'}</td>
                  <td className="px-6 py-4 text-slate-700 font-semibold">
                    {p.block?.name} • {p.flat?.flatNumber}
                  </td>
                  <td className="px-6 py-4 font-extrabold text-slate-900">{formatCurrency(p.totalPaid)}</td>
                  <td className="px-6 py-4"><StatusBadge status={p.status} /></td>
                  <td className="px-6 py-4 text-xs font-mono text-slate-500">{p.transactionId || 'Pending'}</td>
                  <td className="px-6 py-4 text-right">
                    {p.status === 'pending' ? (
                      <button onClick={() => handlePayOnline(p)} className="btn-aqua text-xs py-1.5 px-3">
                        <CreditCard className="w-3.5 h-3.5" /> Pay Now
                      </button>
                    ) : (
                      <button
                        onClick={() => openReceipt(p._id)}
                        className="text-xs font-bold text-[#0096c7] hover:underline inline-flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" /> Receipt
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-sm text-slate-400">No payment records found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Bill Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Issue Maintenance Bill">
        <form onSubmit={handleCreateBill} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Month *</label>
              <input
                type="text"
                required
                value={form.month}
                onChange={(e) => setForm({ ...form, month: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Year *</label>
              <input
                type="number"
                required
                value={form.year}
                onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                className="input-field"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Amount (₹) *</label>
              <input
                type="number"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Late Fee (₹)</label>
              <input
                type="number"
                value={form.lateFee}
                onChange={(e) => setForm({ ...form, lateFee: Number(e.target.value) })}
                className="input-field"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Due Date *</label>
              <input
                type="date"
                required
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Specific Flat (Optional)</label>
              <input
                type="text"
                value={form.flatNumber}
                onChange={(e) => setForm({ ...form, flatNumber: e.target.value })}
                placeholder="e.g. A-101 or leave blank"
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Monthly maintenance charges"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Bill Proof Image (Optional)</label>
            <input type="file" accept="image/*,.pdf" onChange={(e) => setBillFile(e.target.files?.[0] || null)} className="text-xs" />
          </div>
          <button type="submit" className="btn-aqua w-full">Create &amp; Notify Residents</button>
        </form>
      </Modal>

      {/* Fallback Payment Simulation Modal */}
      <Modal open={Boolean(fallbackPayModal)} onClose={() => setFallbackPayModal(null)} title="Complete Maintenance Payment">
        {fallbackPayModal && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-xl bg-cyan-50 border border-cyan-100">
              <p className="text-xs text-slate-600">Amount Payable</p>
              <p className="text-2xl font-extrabold text-slate-900">{formatCurrency(fallbackPayModal.totalPaid)}</p>
              <p className="text-xs text-slate-500 mt-1">
                {fallbackPayModal.block?.name} • Flat {fallbackPayModal.flat?.flatNumber}
              </p>
            </div>
            <p className="text-xs text-slate-500">
              If Razorpay popup was closed or blocked in test mode, you can confirm payment using simulated UPI / Razorpay verification:
            </p>
            <button
              onClick={() => verifyPayment(fallbackPayModal._id, {}, 'upi')}
              className="btn-aqua w-full"
            >
              <CheckCircle className="w-4 h-4" /> Confirm &amp; Mark Paid (Test UPI)
            </button>
          </div>
        )}
      </Modal>

      {/* Receipt Modal */}
      <Modal open={Boolean(receiptModal)} onClose={() => setReceiptModal(null)} title="Payment Receipt">
        {receiptModal && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-emerald-700">PAID SUCCESSFULLY</p>
                <p className="text-2xl font-extrabold text-slate-900">{formatCurrency(receiptModal.totalPaid)}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-emerald-600" />
            </div>
            <div className="space-y-2 text-xs border border-slate-200 rounded-xl p-4">
              <div className="flex justify-between"><span className="text-slate-500">Resident:</span><span className="font-bold">{receiptModal.resident?.fullName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Flat:</span><span className="font-bold">{receiptModal.block?.name} - {receiptModal.flat?.flatNumber}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Bill Period:</span><span className="font-bold">{receiptModal.bill?.month} {receiptModal.bill?.year}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Transaction ID:</span><span className="font-mono font-bold">{receiptModal.transactionId}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Method:</span><span className="uppercase font-bold">{receiptModal.paymentMethod}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Payment Date:</span><span className="font-bold">{formatDate(receiptModal.paymentDate)}</span></div>
            </div>
            <button onClick={() => window.print()} className="btn-aqua w-full">
              <Printer className="w-4 h-4" /> Print / Save PDF Receipt
            </button>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(proofModal)} onClose={() => setProofModal(null)} title={proofModal?.title || 'Proof'}>
        {proofModal && <img src={proofModal.url} alt={proofModal.title} className="w-full rounded-xl max-h-[70vh] object-contain" />}
      </Modal>
    </div>
  );
}
