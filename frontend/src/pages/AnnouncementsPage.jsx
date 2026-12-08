import { useState, useEffect } from 'react';
import { Megaphone, Plus, Forward, Sparkles, Loader2 } from 'lucide-react';
import api, { formatDate } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [announcements, setAnnouncements] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    scope: user?.role === 'admin' ? 'society' : 'block',
    priority: 'normal',
  });

  const canCreate = user?.role === 'admin' || user?.role === 'secretary';

  const loadAnnouncements = async () => {
    try {
      const res = await api.get('/announcements');
      if (res.success) setAnnouncements(res.announcements || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadAnnouncements();
  }, []);

  const handleAIDraft = async () => {
    if (!aiTopic.trim()) return showToast('Enter a short topic for AI to draft', 'error');
    setAiLoading(true);
    try {
      const res = await api.post('/ai/draft-announcement', {
        topic: aiTopic,
        scope: form.scope,
      });
      if (res.success && res.draft) {
        setForm((prev) => ({
          ...prev,
          title: res.draft.title,
          description: res.draft.description,
          priority: res.draft.priority,
        }));
        showToast('AI drafted announcement!', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/announcements', form);
      if (res.success) {
        showToast('Announcement published & residents notified!', 'success');
        setCreateOpen(false);
        setForm({ title: '', description: '', scope: user?.role === 'admin' ? 'society' : 'block', priority: 'normal' });
        setAiTopic('');
        loadAnnouncements();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleForward = async (id) => {
    try {
      const res = await api.post(`/announcements/${id}/forward`);
      if (res.success) {
        showToast(res.message, 'success');
        loadAnnouncements();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Announcements &amp; Notices</h1>
          <p className="text-sm text-slate-500">Official society-wide and block-level notices with AI Notice Writer</p>
        </div>
        {canCreate && (
          <button onClick={() => setCreateOpen(true)} className="btn-aqua">
            <Plus className="w-4 h-4" /> Create Notice
          </button>
        )}
      </div>

      <div className="space-y-4">
        {announcements.map((a) => (
          <div key={a._id} className="card-surface p-6 card-hover space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-50 text-[#0096c7] flex items-center justify-center shrink-0">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-slate-900">{a.title}</h3>
                  <p className="text-xs text-slate-500">
                    By {a.createdBy?.fullName || 'Admin'} • {formatDate(a.createdAt)} • Scope:{' '}
                    <span className="uppercase font-bold text-slate-700">{a.scope}</span>
                    {a.isForwarded && ' • Forwarded'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={a.priority} />
                {user?.role === 'secretary' && a.scope === 'society' && !a.isForwarded && (
                  <button
                    onClick={() => handleForward(a._id)}
                    className="btn-aqua-outline text-xs py-1.5 px-3"
                  >
                    <Forward className="w-3.5 h-3.5" /> Forward to My Block
                  </button>
                )}
              </div>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{a.description}</p>
          </div>
        ))}
        {announcements.length === 0 && (
          <div className="text-center py-12 text-sm text-slate-400">No announcements published yet</div>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Publish Announcement">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-cyan-50/70 border border-cyan-200 space-y-2">
            <label className="block text-xs font-extrabold text-[#0077b6] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> AI Notice Writer (Gemini)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="e.g. Water tank cleaning tomorrow 10am to 2pm"
                className="input-field py-2 text-xs"
              />
              <button type="button" onClick={handleAIDraft} disabled={aiLoading} className="btn-aqua text-xs py-2 px-3 shrink-0">
                {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Draft'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Notice Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Notice Details *</label>
            <textarea
              required
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {user?.role === 'admin' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Scope</label>
                <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} className="input-field">
                  <option value="society">Entire Society</option>
                  <option value="block">Specific Block</option>
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="input-field">
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          <button type="submit" className="btn-aqua w-full">Publish &amp; Notify</button>
        </form>
      </Modal>
    </div>
  );
}
