import '../index.css';
import { StrictMode, useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { Sparkles, LayoutDashboard, LogOut } from 'lucide-react';
import axiosClient from './api/axiosClient';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AiCopilotPage from './pages/AiCopilotPage';

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('society_user'));
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (localStorage.getItem('society_token')) {
      axiosClient
        .get('/auth/me')
        .then((res) => {
          if (res.user) {
            localStorage.setItem('society_user', JSON.stringify(res.user));
            setUser(res.user);
          }
        })
        .catch(() => {
          localStorage.removeItem('society_token');
          localStorage.removeItem('society_user');
          setUser(null);
        });
    }
  }, []);

  const handleAuth = (token, nextUser) => {
    localStorage.setItem('society_token', token);
    localStorage.setItem('society_user', JSON.stringify(nextUser));
    setUser(nextUser);
  };

  const handleLogout = () => {
    localStorage.removeItem('society_token');
    localStorage.removeItem('society_user');
    setUser(null);
  };

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <Link to={user ? '/dashboard' : '/login'} className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-600 text-white font-black flex items-center justify-center">S</div>
            <span className="font-extrabold text-lg">SocietyOS</span>
            <span className="text-[10px] font-bold bg-cyan-100 text-cyan-800 px-2 py-0.5 rounded-full">2.0</span>
          </Link>

          {user && (
            <nav className="flex items-center gap-2 sm:gap-4 text-xs font-bold">
              <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-slate-700 hover:text-cyan-700">
                <LayoutDashboard className="w-4 h-4" /> Dashboard
              </Link>
              <Link to="/copilot" className="inline-flex items-center gap-1.5 text-cyan-700 hover:text-cyan-800">
                <Sparkles className="w-4 h-4" /> AI Copilot
              </Link>
              <span className="hidden md:inline text-slate-400">
                {user.fullName} ({user.role})
              </span>
              <button onClick={handleLogout} className="inline-flex items-center gap-1 text-rose-600 hover:underline">
                <LogOut className="w-4 h-4" /> Logout
              </button>
            </nav>
          )}
        </header>

        <Routes>
          <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <LoginPage onAuth={handleAuth} />} />
          <Route
            path="/dashboard"
            element={user ? <DashboardPage user={user} onUserUpdate={(u) => setUser(u)} /> : <Navigate to="/login" replace />}
          />
          <Route path="/copilot" element={user ? <AiCopilotPage /> : <Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
