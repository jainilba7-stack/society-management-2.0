import { useState, useEffect } from 'react';
import { Home, Plus, Search, Trash2, LogOut } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';

export default function FlatsPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [flats, setFlats] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [search, setSearch] = useState('');
  const [filterBlock, setFilterBlock] = useState('');
  const [filterOccupancy, setFilterOccupancy] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    flatNumber: '',
    block: '',
    ownerName: '',
    phone: '',
    email: '',
    familyMembers: 1,
    occupancyStatus: 'occupied',
    utilityProvider: 'Torrent Power',
    electricityConsumerNumber: '',
  });

  const canManage = user?.role === 'admin' || user?.role === 'secretary';

  const loadFlats = async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (filterBlock) params.append('block', filterBlock);
      if (filterOccupancy) params.append('occupancyStatus', filterOccupancy);
      const res = await api.get(`/flats?${params.toString()}`);
      if (res.success) setFlats(res.flats || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadFlats();
    api.get('/blocks').then((res) => setBlocks(res.blocks || [])).catch(() => {});
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/flats', form);
      if (res.success) {
        showToast('Flat added successfully', 'success');
        setCreateOpen(false);
        setForm({
          flatNumber: '',
          block: '',
          ownerName: '',
          phone: '',
          email: '',
          familyMembers: 1,
          occupancyStatus: 'occupied',
          utilityProvider: 'Torrent Power',
          electricityConsumerNumber: '',
        });
        loadFlats();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleVacate = async () => {
    if (!window.confirm('Are you sure you want to vacate/sell your flat? This will release it for a new resident.')) return;
    try {
      const res = await api.post('/flats/vacate');
      if (res.success) {
        showToast(res.message, 'success');
        await refreshUser();
        loadFlats();
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this flat?')) return;
    try {
      await api.delete(`/flats/${id}`);
      showToast('Flat deleted', 'success');
      loadFlats();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Flats Directory</h1>
          <p className="text-sm text-slate-500">View flat occupancy, owners, and maintenance status</p>
        </div>
        <div className="flex gap-2.5">
          {user?.role === 'resident' && user?.flatNumber && (
            <button onClick={handleVacate} className="btn-aqua-outline text-rose-600 border-rose-300 hover:bg-rose-50">
              <LogOut className="w-4 h-4" /> Vacate / Sell Flat ({user.flatNumber})
            </button>
          )}
          {canManage && (
            <button onClick={() => setCreateOpen(true)} className="btn-aqua">
              <Plus className="w-4 h-4" /> Add Flat
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="card-surface p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search flat number, owner, or phone..."
            className="input-field pl-9"
          />
        </div>
        {user?.role === 'admin' && (
          <select value={filterBlock} onChange={(e) => setFilterBlock(e.target.value)} className="input-field w-auto">
            <option value="">All Blocks</option>
            {blocks.map((b) => (
              <option key={b._id} value={b._id}>{b.name}</option>
            ))}
          </select>
        )}
        <select value={filterOccupancy} onChange={(e) => setFilterOccupancy(e.target.value)} className="input-field w-auto">
          <option value="">All Status</option>
          <option value="occupied">Occupied</option>
          <option value="vacant">Vacant</option>
          <option value="rented">Rented</option>
        </select>
        <button onClick={loadFlats} className="btn-aqua-outline">Apply</button>
      </div>

      <div className="card-surface overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-extrabold uppercase text-slate-500 bg-slate-50/70">
              <th className="px-6 py-3.5">Flat</th>
              <th className="px-6 py-3.5">Block</th>
              <th className="px-6 py-3.5">Owner</th>
              <th className="px-6 py-3.5">Contact</th>
              <th className="px-6 py-3.5">Utility / Service No</th>
              <th className="px-6 py-3.5">Occupancy</th>
              <th className="px-6 py-3.5">Maintenance</th>
              {user?.role === 'admin' && <th className="px-6 py-3.5 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {flats.map((f) => (
              <tr key={f._id} className="hover:bg-cyan-50/30">
                <td className="px-6 py-4 font-extrabold text-slate-900 flex items-center gap-2">
                  <Home className="w-4 h-4 text-[#00b4d8]" /> {f.flatNumber}
                </td>
                <td className="px-6 py-4 font-semibold text-slate-700">{f.block?.name || 'N/A'}</td>
                <td className="px-6 py-4 text-slate-800 font-semibold">{f.ownerName || 'Unassigned'}</td>
                <td className="px-6 py-4 text-xs text-slate-500">{f.phone || f.email || '—'}</td>
                <td className="px-6 py-4 text-xs">
                  <p className="font-bold text-slate-700">{f.utilityProvider || 'Torrent Power'}</p>
                  <p className="font-mono text-slate-500">{f.electricityConsumerNumber || 'Not linked'}</p>
                </td>
                <td className="px-6 py-4"><StatusBadge status={f.occupancyStatus} /></td>
                <td className="px-6 py-4"><StatusBadge status={f.maintenanceStatus} /></td>
                {user?.role === 'admin' && (
                  <td className="px-6 py-4 text-right">
                    <button onClick={() => handleDelete(f._id)} className="text-rose-600 hover:text-rose-800 p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {flats.length === 0 && (
              <tr>
                <td colSpan={8} className="px-6 py-10 text-center text-sm text-slate-400">No flats found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add New Flat">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Flat Number *</label>
              <input
                type="text"
                required
                value={form.flatNumber}
                onChange={(e) => setForm({ ...form, flatNumber: e.target.value })}
                placeholder="A-105"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Block *</label>
              <select
                required
                value={form.block}
                onChange={(e) => setForm({ ...form, block: e.target.value })}
                className="input-field"
              >
                <option value="">Select Block</option>
                {blocks.map((b) => (
                  <option key={b._id} value={b._id}>{b.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Owner Name</label>
            <input
              type="text"
              value={form.ownerName}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Occupancy</label>
              <select
                value={form.occupancyStatus}
                onChange={(e) => setForm({ ...form, occupancyStatus: e.target.value })}
                className="input-field"
              >
                <option value="occupied">Occupied</option>
                <option value="vacant">Vacant</option>
                <option value="rented">Rented</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Utility Provider</label>
              <select
                value={form.utilityProvider}
                onChange={(e) => setForm({ ...form, utilityProvider: e.target.value })}
                className="input-field"
              >
                <option value="Torrent Power">Torrent Power</option>
                <option value="DGVCL">DGVCL</option>
                <option value="UGVCL">UGVCL</option>
                <option value="MGVCL">MGVCL</option>
                <option value="PGVCL">PGVCL</option>
                <option value="Society Sub-Meter">Society Sub-Meter</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Consumer / Service No.</label>
              <input
                type="text"
                value={form.electricityConsumerNumber}
                onChange={(e) => setForm({ ...form, electricityConsumerNumber: e.target.value })}
                placeholder="e.g. TP-A105-9001"
                className="input-field"
              />
            </div>
          </div>
          <button type="submit" className="btn-aqua w-full">Create Flat</button>
        </form>
      </Modal>
    </div>
  );
}
