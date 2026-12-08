import { useState, useEffect } from 'react';
import { Plus, Sparkles, Search, Image as ImageIcon, CheckCircle2, Loader2 } from 'lucide-react';
import api, { formatDate } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

const CATEGORIES = ['Water', 'Electricity', 'Cleaning', 'Security', 'Parking', 'Lift', 'Maintenance', 'Other'];

export default function ComplaintsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [complaints, setComplaints] = useState([]);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [resolveModal, setResolveModal] = useState(null);
  const [proofModal, setProofModal] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [aiTip, setAiTip] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Water',
    priority: 'medium',
  });

  const canManage = user?.role === 'admin' || user?.role === 'secretary';

  const loadComplaints = async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (filterStatus) params.append('status', filterStatus);
      const res = await api.get(`/complaints?${params.toString()}`);
      if (res.success) setComplaints(res.complaints || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadComplaints();
  }, []);

  const handleAITriage = async () => {
    if (!form.title && !form.description) {
      return showToast('Enter a title or description first for AI analysis', 'error');
    }
    setAiLoading(true);
    try {
      const res = await api.post('/ai/analyze-complaint', {
        mode: 'triage',
        title: form.title,
        description: form.description,
      });
      if (res.success && res.analysis) {
        setForm((prev) => ({
          ...prev,
          category: res.analysis.category || prev.category,
          priority: res.analysis.priority || prev.priority,
        }));
        setAiTip(res.analysis.tips || '');
        showToast('AI suggested category & priority!', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAIDraftResolution = async () => {
    if (!resolveModal) return;
    setAiLoading(true);
    try {
      const res = await api.post('/ai/analyze-complaint', {
        mode: 'resolve',
        title: resolveModal.title,
        description: resolveModal.description,
        category: resolveModal.category,
        status: resolveModal.status,
        flatNumber: resolveModal.flatNumber,
      });
      if (res.success && res.analysis) {
        setResolveModal((prev) => ({
          ...prev,
          status: res.analysis.suggestedStatus || prev.status,
          resolutionNote: res.analysis.resolutionNote || prev.resolutionNote,
        }));
        showToast('AI drafted resolution note!', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('category', form.category);
      fd.append('priority', form.priority);
      if (imageFile) fd.append('image', imageFile);

      const res = await api.post('/complaints', fd);
      if (res.success) {
        showToast('Complaint submitted successfully', 'success');
        setCreateOpen(false);
        setForm({ title: '', description: '', category: 'Water', priority: 'medium' });
        setImageFile(null);
        setAiTip('');
        loadComplaints();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put(`/complaints/${resolveModal._id}/status`, {
        status: resolveModal.status,
        resolutionNote: resolveModal.resolutionNote,
      });
      if (res.success) {
        showToast(res.message, 'success');
        setResolveModal(null);
        loadComplaints();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Complaints Desk</h1>
          <p className="text-sm text-slate-500">Submit issues, triage with Gemini AI, and track resolution notes</p>
        </div>
        <button onClick={() => setCreateOpen(true)} className="btn-aqua">
          <Plus className="w-4 h-4" /> File Complaint
        </button>
      </div>

      <div className="card-surface p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search complaints or flat..."
            className="input-field pl-9"
          />
        </div>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="input-field w-auto">
          <option value="">All Status</option>
          <option value="Pending">Pending</option>
          <option value="In Progress">In Progress</option>
          <option value="Resolved">Resolved</option>
          <option value="Rejected">Rejected</option>
        </select>
        <button onClick={loadComplaints} className="btn-aqua-outline">Filter</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {complaints.map((c) => (
          <div key={c._id} className="card-surface p-6 card-hover flex flex-col justify-between space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {c.category}
                    </span>
                    <StatusBadge status={c.priority} />
                  </div>
                  <h3 className="font-extrabold text-slate-900 text-base mt-2">{c.title}</h3>
                </div>
                <StatusBadge status={c.status} />
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">{c.description}</p>

              <p className="text-[11px] text-slate-400">
                {c.block?.name || ''} • Flat {c.flatNumber} • By {c.resident?.fullName || 'Resident'} • {formatDate(c.createdAt)}
              </p>

              {c.resolutionNote && (
                <div className="p-3 rounded-xl bg-cyan-50/70 border border-cyan-100 text-xs text-slate-700">
                  <span className="font-extrabold text-[#0077b6]">Resolution Note: </span>
                  {c.resolutionNote}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              {c.imageUrl ? (
                <button
                  onClick={() => setProofModal({ url: c.imageUrl, title: c.title })}
                  className="btn-aqua-outline text-xs py-1.5 px-3"
                >
                  <ImageIcon className="w-3.5 h-3.5" /> View Photo
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">No photo attached</span>
              )}

              {canManage && (
                <button
                  onClick={() => setResolveModal({ ...c })}
                  className="btn-aqua text-xs py-1.5 px-3"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Update Status
                </button>
              )}
            </div>
          </div>
        ))}
        {complaints.length === 0 && (
          <div className="col-span-full text-center py-12 text-sm text-slate-400">No complaints found</div>
        )}
      </div>

      {/* File Complaint Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Submit New Complaint">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Water leakage near kitchen sink"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Description *</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the issue clearly..."
              className="input-field"
            />
          </div>

          <button
            type="button"
            onClick={handleAITriage}
            disabled={aiLoading}
            className="btn-aqua-outline w-full text-xs py-2"
          >
            {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            AI Auto-Detect Category, Priority &amp; Tips
          </button>

          {aiTip && (
            <div className="p-3 rounded-xl bg-cyan-50 border border-cyan-100 text-xs text-cyan-900">
              <span className="font-extrabold">SocietyAI Tip:</span> {aiTip}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-field">
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="input-field">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Attach Photo (Optional)</label>
            <input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files?.[0] || null)} className="text-xs" />
          </div>
          <button type="submit" className="btn-aqua w-full">Submit Complaint</button>
        </form>
      </Modal>

      {/* Update Status Modal */}
      <Modal open={Boolean(resolveModal)} onClose={() => setResolveModal(null)} title="Update Complaint Status">
        {resolveModal && (
          <form onSubmit={handleUpdateStatus} className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 text-xs">
              <p className="font-bold text-slate-900">{resolveModal.title}</p>
              <p className="text-slate-600 mt-1">{resolveModal.description}</p>
            </div>

            <button
              type="button"
              onClick={handleAIDraftResolution}
              disabled={aiLoading}
              className="btn-aqua-outline w-full text-xs py-2"
            >
              {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              AI Draft Resolution Note
            </button>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
              <select
                value={resolveModal.status}
                onChange={(e) => setResolveModal({ ...resolveModal, status: e.target.value })}
                className="input-field"
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Resolution Note</label>
              <textarea
                rows={3}
                value={resolveModal.resolutionNote || ''}
                onChange={(e) => setResolveModal({ ...resolveModal, resolutionNote: e.target.value })}
                className="input-field"
              />
            </div>
            <button type="submit" className="btn-aqua w-full">Save Status Update</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(proofModal)} onClose={() => setProofModal(null)} title={proofModal?.title || 'Photo'}>
        {proofModal && <img src={proofModal.url} alt={proofModal.title} className="w-full rounded-xl max-h-[70vh] object-contain" />}
      </Modal>
    </div>
  );
}
