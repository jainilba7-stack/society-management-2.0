import { useState, useEffect } from 'react';
import { Building2, Plus, UserCheck, Eye, Trash2 } from 'lucide-react';
import api, { formatCurrency } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

export default function BlocksPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [blocks, setBlocks] = useState([]);
  const [residents, setResidents] = useState([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ name: '', totalFlatsCount: 40, description: '' });

  const [assignModal, setAssignModal] = useState(null);
  const [selectedSecretary, setSelectedSecretary] = useState('');

  const [detailModal, setDetailModal] = useState(null);

  const isAdmin = user?.role === 'admin';

  const loadBlocks = async () => {
    setLoading(true);
    try {
      const res = await api.get('/blocks');
      if (res.success) setBlocks(res.blocks || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBlocks();
    if (isAdmin) {
      api.get('/residents').then((res) => setResidents(res.residents || [])).catch(() => {});
    }
  }, []);

  const handleCreateBlock = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/blocks', createForm);
      if (res.success) {
        showToast('Block created successfully', 'success');
        setCreateOpen(false);
        setCreateForm({ name: '', totalFlatsCount: 40, description: '' });
        loadBlocks();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAssignSecretary = async (e) => {
    e.preventDefault();
    if (!assignModal || !selectedSecretary) return;
    try {
      const res = await api.put(`/blocks/${assignModal._id}/assign-secretary`, {
        secretaryId: selectedSecretary,
      });
      if (res.success) {
        showToast(res.message, 'success');
        setAssignModal(null);
        setSelectedSecretary('');
        loadBlocks();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleViewDetails = async (id) => {
    try {
      const res = await api.get(`/blocks/${id}`);
      if (res.success) setDetailModal(res);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete ${name}?`)) return;
    try {
      await api.delete(`/blocks/${id}`);
      showToast(`${name} deleted`, 'success');
      loadBlocks();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Society Blocks</h1>
          <p className="text-sm text-slate-500">Manage blocks, assigned secretaries, and flat payment ratios</p>
        </div>
        {isAdmin && (
          <button onClick={() => setCreateOpen(true)} className="btn-aqua">
            <Plus className="w-4 h-4" /> Add Block
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-center py-12 text-sm text-slate-400">Loading blocks...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {blocks.map((b) => (
            <div key={b._id} className="card-surface p-6 card-hover flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-cyan-50 text-[#0096c7] flex items-center justify-center">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-lg text-slate-900">{b.name}</h3>
                      <p className="text-xs text-slate-500">
                        Secretary: <span className="font-semibold text-slate-700">{b.secretary?.fullName || 'Unassigned'}</span>
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-3 line-clamp-2">{b.description || 'Residential block'}</p>

                <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100 text-center">
                  <div>
                    <p className="text-xs text-slate-400">Flats</p>
                    <p className="font-extrabold text-slate-900">{b.totalFlats ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Paid</p>
                    <p className="font-extrabold text-emerald-600">{b.paidFlatsCount ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Pending</p>
                    <p className="font-extrabold text-amber-600">{b.pendingFlatsCount ?? 0}</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button onClick={() => handleViewDetails(b._id)} className="btn-aqua-outline flex-1 text-xs py-2">
                  <Eye className="w-3.5 h-3.5" /> Details
                </button>
                {isAdmin && (
                  <>
                    <button
                      onClick={() => {
                        setAssignModal(b);
                        setSelectedSecretary(b.secretary?._id || '');
                      }}
                      className="btn-aqua text-xs py-2 px-3"
                    >
                      <UserCheck className="w-3.5 h-3.5" /> Secretary
                    </button>
                    <button
                      onClick={() => handleDelete(b._id, b.name)}
                      className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New Block">
        <form onSubmit={handleCreateBlock} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Block Name *</label>
            <input
              type="text"
              required
              value={createForm.name}
              onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              placeholder="Block N"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Total Flats Capacity</label>
            <input
              type="number"
              value={createForm.totalFlatsCount}
              onChange={(e) => setCreateForm({ ...createForm, totalFlatsCount: Number(e.target.value) })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={createForm.description}
              onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
              className="input-field"
            />
          </div>
          <button type="submit" className="btn-aqua w-full">Create Block</button>
        </form>
      </Modal>

      <Modal open={Boolean(assignModal)} onClose={() => setAssignModal(null)} title={`Assign Secretary • ${assignModal?.name || ''}`}>
        <form onSubmit={handleAssignSecretary} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Select User</label>
            <select
              required
              value={selectedSecretary}
              onChange={(e) => setSelectedSecretary(e.target.value)}
              className="input-field"
            >
              <option value="">Choose a user...</option>
              {residents.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.fullName} ({r.role}) - {r.email}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-aqua w-full">Assign Secretary</button>
        </form>
      </Modal>

      <Modal open={Boolean(detailModal)} onClose={() => setDetailModal(null)} title={detailModal?.block?.name || 'Block Details'} maxWidth="max-w-2xl">
        {detailModal && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50">
                <p className="text-xs text-slate-500">Flats</p>
                <p className="font-extrabold text-lg">{detailModal.stats?.totalFlats}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <p className="text-xs text-slate-500">Residents</p>
                <p className="font-extrabold text-lg">{detailModal.stats?.totalResidents}</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50">
                <p className="text-xs text-emerald-700">Paid Flats</p>
                <p className="font-extrabold text-lg text-emerald-700">{detailModal.stats?.paidFlats}</p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50">
                <p className="text-xs text-amber-700">Pending</p>
                <p className="font-extrabold text-lg text-amber-700">{detailModal.stats?.pendingFlats}</p>
              </div>
            </div>

            <div>
              <h4 className="font-extrabold text-slate-900 mb-2">Flats ({detailModal.flats?.length || 0})</h4>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {(detailModal.flats || []).map((f) => (
                  <div key={f._id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-900">{f.flatNumber}</span>
                      <span className="text-slate-500 ml-2">{f.ownerName || 'Vacant'}</span>
                    </div>
                    <StatusBadge status={f.maintenanceStatus} />
                  </div>
                ))}
                {detailModal.flats?.length === 0 && (
                  <p className="p-4 text-center text-xs text-slate-400">No flats added in this block yet</p>
                )}
              </div>
            </div>

            <div>
              <h4 className="font-extrabold text-slate-900 mb-2">Recent Payments</h4>
              <div className="space-y-2">
                {(detailModal.recentPayments || []).slice(0, 5).map((p) => (
                  <div key={p._id} className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-slate-50">
                    <span>{p.resident?.fullName || 'Resident'} ({p.flat?.flatNumber})</span>
                    <span className="font-bold">{formatCurrency(p.totalPaid)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
