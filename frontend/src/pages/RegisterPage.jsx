import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function RegisterPage() {
  const [blocks, setBlocks] = useState([]);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    block: '',
    flatNumber: '',
    familyMemberCount: 1,
  });
  const [submitting, setSubmitting] = useState(false);
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get('/blocks/public')
      .then((res) => {
        if (res.success) setBlocks(res.blocks || []);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await register(form);
      if (res.success) {
        showToast('Registration successful! Welcome to SocietyOS.', 'success');
        navigate('/dashboard');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-lg card-surface p-8 space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-aqua-gradient flex items-center justify-center text-white font-black text-xl shadow-md">
              S
            </div>
            <span className="font-extrabold text-2xl text-slate-900">Resident Registration</span>
          </Link>
          <p className="text-sm text-slate-500">Create your resident portal account</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Jainil Shah"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 9876543210"
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="resident@society.com"
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Block</label>
              {blocks.length > 0 ? (
                <select
                  value={form.block}
                  onChange={(e) => setForm({ ...form, block: e.target.value })}
                  className="input-field"
                >
                  <option value="">Select Block</option>
                  {blocks.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={form.block}
                  onChange={(e) => setForm({ ...form, block: e.target.value })}
                  placeholder="Block A"
                  className="input-field"
                />
              )}
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Flat Number</label>
              <input
                type="text"
                value={form.flatNumber}
                onChange={(e) => setForm({ ...form, flatNumber: e.target.value })}
                placeholder="A-105"
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Family Members</label>
              <input
                type="number"
                min="1"
                value={form.familyMemberCount}
                onChange={(e) => setForm({ ...form, familyMemberCount: Number(e.target.value) })}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Password (min 6 chars) *</label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="••••••••"
              className="input-field"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-aqua w-full py-3">
            <UserPlus className="w-4 h-4" />
            {submitting ? 'Creating Account...' : 'Register Resident'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-[#0096c7] hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
