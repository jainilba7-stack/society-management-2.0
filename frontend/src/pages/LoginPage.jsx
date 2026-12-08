import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const DEMO_ACCOUNTS = [
  { label: 'Main Admin', email: 'admin@society.com', pass: 'Admin@123' },
  { label: 'Block A Sec', email: 'sec.blocka@society.com', pass: 'Sec@123' },
  { label: 'Resident (Paid)', email: 'jainil@society.com', pass: 'Resident@123' },
  { label: 'Resident (Pending)', email: 'rahul@society.com', pass: 'Resident@123' },
];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await login(email, password);
      if (res.success) {
        showToast(`Welcome back, ${res.user.fullName}!`, 'success');
        navigate('/dashboard');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md card-surface p-8 space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-aqua-gradient flex items-center justify-center text-white font-black text-xl shadow-md">
              S
            </div>
            <span className="font-extrabold text-2xl text-slate-900">SocietyOS AI</span>
          </Link>
          <p className="text-sm text-slate-500">Sign in to access your society portal</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@society.com"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
            />
          </div>
          <button type="submit" disabled={submitting} className="btn-aqua w-full py-3">
            <LogIn className="w-4 h-4" />
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="border-t border-slate-100 pt-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#00b4d8]" /> Quick Demo Login Fill
          </p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.pass);
                }}
                className="text-left px-3 py-2 rounded-xl border border-slate-200 hover:border-cyan-300 hover:bg-cyan-50/50 transition"
              >
                <p className="text-xs font-bold text-slate-800">{acc.label}</p>
                <p className="text-[10px] text-slate-500 truncate">{acc.email}</p>
              </button>
            ))}
          </div>
        </div>

        <p className="text-center text-xs text-slate-500">
          New resident?{' '}
          <Link to="/register" className="font-bold text-[#0096c7] hover:underline">
            Register your flat here
          </Link>
        </p>
      </div>
    </div>
  );
}
