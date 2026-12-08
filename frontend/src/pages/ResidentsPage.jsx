import { useState, useEffect } from 'react';
import { Search, Edit2, Trash2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

export default function ResidentsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [residents, setResidents] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [search, setSearch] = useState('');
  const [blockId, setBlockId] = useState('');
  const [editModal, setEditModal] = useState(null);

  const loadResidents = async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (blockId) params.append('blockId', blockId);
      const res = await api.get(`/residents?${params.toString()}`);
      if (res.success) setResidents(res.residents || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadResidents();
    api.get('/blocks').then((res) => setBlocks(res.blocks || [])).catch(() => {});
  }, []);

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put(`/residents/${editModal._id}`, {
        fullName: editModal.fullName,
        phone: editModal.phone,
        accountStatus: editModal.accountStatus,
        familyMemberCount: editModal.familyMemberCount,
        role: editModal.role,
      });
      if (res.success) {
        showToast('Resident updated', 'success');
        setEditModal(null);
        loadResidents();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Remove resident ${name}?`)) return;
    try {
      await api.delete(`/residents/${id}`);
      showToast('Resident removed', 'success');
      loadResidents();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Residents Directory</h1>
        <p className="text-sm text-slate-500">Manage resident profiles, block assignments, and account status</p>
      </div>

      <div className="card-surface p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone, flat..."
            className="input-field pl-9"
          />
        </div>
        {user?.role === 'admin' && (
          <select value={blockId} onChange={(e) => setBlockId(e.target.value)} className="input-field w-auto">
            <option value="">All Blocks</option>
            {blocks.map((b) => (
              <option key={b._id} value={b._id}>{b.name}</option>
            ))}
          </select>
        )}
        <button onClick={loadResidents} className="btn-aqua-outline">Filter</button>
      </div>

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-extrabold uppercase text-slate-500 bg-slate-50/70">
              <th className="px-6 py-3.5">Resident</th>
              <th className="px-6 py-3.5">Role</th>
              <th className="px-6 py-3.5">Block / Flat</th>
              <th className="px-6 py-3.5">Phone</th>
              <th className="px-6 py-3.5">Status</th>
              <th className="px-6 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {residents.map((r) => (
              <tr key={r._id} className="hover:bg-cyan-50/30">
                <td className="px-6 py-4">
                  <p className="font-bold text-slate-900">{r.fullName}</p>
                  <p className="text-xs text-slate-500">{r.email}</p>
                </td>
                <td className="px-6 py-4 capitalize text-xs font-bold text-slate-700">{r.role}</td>
                <td className="px-6 py-4 font-semibold text-slate-700">
                  {r.block?.name || 'N/A'} {r.flatNumber ? `• ${r.flatNumber}` : ''}
                </td>
                <td className="px-6 py-4 text-xs text-slate-600">{r.phone || '—'}</td>
                <td className="px-6 py-4"><StatusBadge status={r.accountStatus} /></td>
                <td className="px-6 py-4 text-right space-x-2">
                  <button
                    onClick={() => setEditModal({ ...r })}
                    className="p-1.5 rounded-lg text-cyan-700 hover:bg-cyan-50"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  {user?.role === 'admin' && (
                    <button
                      onClick={() => handleDelete(r._id, r.fullName)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={Boolean(editModal)} onClose={() => setEditModal(null)} title="Edit Resident">
        {editModal && (
          <form onSubmit={handleUpdate} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={editModal.fullName}
                onChange={(e) => setEditModal({ ...editModal, fullName: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={editModal.phone || ''}
                  onChange={(e) => setEditModal({ ...editModal, phone: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Account Status</label>
                <select
                  value={editModal.accountStatus}
                  onChange={(e) => setEditModal({ ...editModal, accountStatus: e.target.value })}
                  className="input-field"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="pending">Pending</option>
                </select>
              </div>
            </div>
            {user?.role === 'admin' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Role</label>
                <select
                  value={editModal.role}
                  onChange={(e) => setEditModal({ ...editModal, role: e.target.value })}
                  className="input-field"
                >
                  <option value="resident">Resident</option>
                  <option value="secretary">Secretary</option>
                </select>
              </div>
            )}
            <button type="submit" className="btn-aqua w-full">Save Changes</button>
          </form>
        )}
      </Modal>
    </div>
  );
}
