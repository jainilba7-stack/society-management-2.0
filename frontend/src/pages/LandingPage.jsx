import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Building2, UserCheck, Sparkles, CreditCard, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-aqua-gradient flex items-center justify-center text-white font-black text-xl shadow-md shadow-cyan-200">
              S
            </div>
            <div>
              <span className="font-extrabold text-xl text-slate-900 tracking-tight">SocietyOS</span>
              <span className="text-xs bg-cyan-100 text-cyan-800 font-bold px-2.5 py-0.5 rounded-full ml-2">
                React + Gemini AI
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <button onClick={() => navigate('/dashboard')} className="btn-aqua">
                  Go to Dashboard ({user?.role?.toUpperCase()})
                </button>
                <button onClick={logout} className="btn-aqua-outline">
                  Log Out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-aqua-outline">
                  Sign In
                </Link>
                <Link to="/register" className="btn-aqua">
                  Register Resident
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto px-6 py-16 flex flex-col justify-center">
        <div className="text-center max-w-3xl mx-auto space-y-6">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-100 text-cyan-800 font-bold text-xs uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> AI-Powered Multi-Block Society Platform
          </span>
          <h1 className="text-4xl sm:text-6xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Modern, Seamless Society Administration
          </h1>
          <p className="text-lg text-slate-600 leading-relaxed">
            Built with React, Node.js, Express &amp; Gemini AI. Empower Main Secretaries, Block Secretaries, and
            Residents with smart maintenance billing, Razorpay payments, complaint triage, and an AI Copilot.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-4">
            <button
              onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}
              className="btn-aqua text-base px-8 py-3.5"
            >
              Access Portal <ArrowRight className="w-5 h-5" />
            </button>
            <Link to="/register" className="btn-aqua-outline text-base px-8 py-3.5">
              New Resident Registration
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-16">
          <div className="card-surface p-7 card-hover">
            <div className="w-12 h-12 rounded-xl bg-cyan-50 text-[#0096c7] flex items-center justify-center mb-4">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="font-extrabold text-xl text-slate-900 mb-2">Main Secretary</h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Manage Blocks A–M, assign secretaries, issue maintenance &amp; electricity bills, view collection charts,
              export CSV reports, and audit logs.
            </p>
          </div>

          <div className="card-surface p-7 card-hover">
            <div className="w-12 h-12 rounded-xl bg-cyan-50 text-[#0096c7] flex items-center justify-center mb-4">
              <Building2 className="w-6 h-6" />
            </div>
            <h3 className="font-extrabold text-xl text-slate-900 mb-2">Block Secretary</h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Strictly scoped to their assigned block. Forward society notices, resolve block complaints with AI-drafted
              updates, and monitor block dues.
            </p>
          </div>

          <div className="card-surface p-7 card-hover">
            <div className="w-12 h-12 rounded-xl bg-cyan-50 text-[#0096c7] flex items-center justify-center mb-4">
              <UserCheck className="w-6 h-6" />
            </div>
            <h3 className="font-extrabold text-xl text-slate-900 mb-2">Resident Member</h3>
            <p className="text-sm text-slate-500 leading-relaxed">
              Pay maintenance via Razorpay, download receipts, track electricity meter bills, submit complaints with AI
              categorization, and chat with SocietyAI.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-[#00b4d8] shrink-0" />
            <span className="text-xs font-bold text-slate-700">Gemini 3.1 Flash Lite AI Copilot &amp; Insights</span>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <CreditCard className="w-5 h-5 text-[#00b4d8] shrink-0" />
            <span className="text-xs font-bold text-slate-700">Razorpay Checkout &amp; Instant Receipts</span>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
            <Zap className="w-5 h-5 text-[#00b4d8] shrink-0" />
            <span className="text-xs font-bold text-slate-700">Electricity Metering &amp; Cloudinary Proof Uploads</span>
          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 py-5 text-center text-xs text-slate-400">
        © 2026 SocietyOS AI • React + Node/Express + MongoDB + Gemini AI
      </footer>
    </div>
  );
}
