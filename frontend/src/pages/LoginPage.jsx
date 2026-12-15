import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, LogIn, UserPlus } from 'lucide-react';
import axiosClient from '../api/axiosClient';

export default function LoginPage({ onAuth }) {
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    blockName: 'Block A',
    flatNumber: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const submitAuth = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = isRegister ? '/auth/register' : '/auth/login';
      const payload = isRegister ? form : { email: form.email, password: form.password };
      const res = await axiosClient.post(endpoint, payload);
      if (res.success) {
        onAuth(res.token, res.user);
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const quickDemo = async (email, password) => {
    setError('');
    setLoading(true);
    try {
      const res = await axiosClient.post('/auth/login', { email, password });
      if (res.success) {
        onAuth(res.token, res.user);
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 bg-slate-50">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-7 space-y-5">
        <div className="text-center space-y-1">
          <div className="w-11 h-11 mx-auto rounded-xl bg-cyan-600 text-white flex items-center justify-center shadow">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {isRegister ? 'Register Resident' : 'Welcome to SocietyOS'}
          </h1>
          <p className="text-xs text-slate-500">Transparent Society Funds, Bills &amp; AI Operations</p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={submitAuth} className="space-y-3.5">
          {isRegister && (
            <>
              <input
                type="text"
                required
                placeholder="Full Name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-cyan-500"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={form.blockName}
                  onChange={(e) => setForm({ ...form, blockName: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-cyan-500"
                >
                  <option value="Block A">Block A</option>
                  <option value="Block B">Block B</option>
                  <option value="Block C">Block C</option>
                </select>
                <input
                  type="text"
                  placeholder="Flat (e.g. A-102)"
                  value={form.flatNumber}
                  onChange={(e) => setForm({ ...form, flatNumber: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-cyan-500"
                />
              </div>
            </>
          )}

          <input
            type="email"
            required
            placeholder="Email address"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-cyan-500"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Password (min 6 chars)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-cyan-500"
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold py-2.5 text-sm transition disabled:opacity-50"
          >
            {isRegister ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
            {loading ? 'Please wait...' : isRegister ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div className="border-t border-slate-100 pt-4 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">1-Click Demo Login</p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => quickDemo('admin@society.com', '123456')}
              className="rounded-xl border border-cyan-200 bg-cyan-50/60 hover:bg-cyan-100 px-3 py-2 text-left transition"
            >
              <p className="text-xs font-extrabold text-cyan-900">Demo Admin</p>
              <p className="text-[10px] text-cyan-700 truncate">admin@society.com</p>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => quickDemo('rahul@society.com', '123456')}
              className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-left transition"
            >
              <p className="text-xs font-extrabold text-slate-800">Demo Resident</p>
              <p className="text-[10px] text-slate-500 truncate">rahul@society.com</p>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsRegister(!isRegister);
            setError('');
          }}
          className="w-full text-center text-xs font-bold text-cyan-700 hover:underline"
        >
          {isRegister ? 'Already have an account? Sign In' : 'New resident? Register your flat'}
        </button>
      </div>
    </div>
  );
}
