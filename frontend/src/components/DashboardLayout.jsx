import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Home,
  Users,
  CreditCard,
  Zap,
  MessageSquareWarning,
  Megaphone,
  BarChart3,
  History,
  UserCircle,
  Sparkles,
  Bell,
  LogOut,
  Menu,
  X,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { formatDate } from '../api/client';
import AICopilotDrawer from './AICopilotDrawer';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      if (res.success) {
        setNotifications(res.notifications || []);
        setUnreadCount(res.unreadCount || 0);
      }
    } catch {
      // silent
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // silent
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const role = user?.role || 'resident';

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'secretary', 'resident'] },
    { to: '/ai-assistant', label: 'SocietyAI Assistant', icon: Sparkles, roles: ['admin', 'secretary', 'resident'], badge: 'AI' },
    { to: '/blocks', label: 'Blocks', icon: Building2, roles: ['admin', 'secretary'] },
    { to: '/flats', label: 'Flats', icon: Home, roles: ['admin', 'secretary', 'resident'] },
    { to: '/residents', label: 'Residents', icon: Users, roles: ['admin', 'secretary'] },
    { to: '/maintenance', label: 'Maintenance & Pay', icon: CreditCard, roles: ['admin', 'secretary', 'resident'] },
    { to: '/electricity', label: 'Electricity Bills', icon: Zap, roles: ['admin', 'secretary', 'resident'] },
    { to: '/complaints', label: 'Complaints', icon: MessageSquareWarning, roles: ['admin', 'secretary', 'resident'] },
    { to: '/announcements', label: 'Announcements', icon: Megaphone, roles: ['admin', 'secretary', 'resident'] },
    { to: '/reports', label: 'Reports & Export', icon: BarChart3, roles: ['admin', 'secretary'] },
    { to: '/activity-logs', label: 'Activity Logs', icon: History, roles: ['admin'] },
    { to: '/profile', label: 'My Profile', icon: UserCircle, roles: ['admin', 'secretary', 'resident'] },
  ].filter((item) => item.roles.includes(role));

  return (
    <div className="min-h-screen flex bg-slate-50">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-100 flex items-center justify-between">
          <div
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-aqua-gradient flex items-center justify-center text-white font-black text-lg shadow-md shadow-cyan-200">
              S
            </div>
            <div>
              <span className="font-extrabold text-base text-slate-900">SocietyOS</span>
              <span className="ml-1.5 text-[10px] font-bold bg-cyan-100 text-cyan-800 px-1.5 py-0.5 rounded-full">
                AI
              </span>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3.5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-cyan-50 text-[#0077b6] border border-cyan-200/70 shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge && (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-aqua-gradient text-white">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-slate-100">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 mb-2.5">
            <p className="text-xs font-extrabold text-slate-900 truncate">{user?.fullName}</p>
            <p className="text-[11px] text-slate-500 capitalize">
              {role} {user?.blockName || user?.block?.name ? `• ${user?.blockName || user?.block?.name}` : ''}
              {user?.flatNumber ? ` • ${user.flatNumber}` : ''}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-20 px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-cyan-50 text-cyan-800 border border-cyan-100">
                {role === 'admin' ? 'Main Secretary Portal' : role === 'secretary' ? 'Block Secretary Portal' : 'Resident Portal'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 relative">
            <button
              onClick={() => {
                setNotifOpen(!notifOpen);
                if (!notifOpen) loadNotifications();
              }}
              className="relative p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <span className="font-extrabold text-sm text-slate-900">Notifications</span>
                  <button
                    onClick={markAllRead}
                    className="text-xs font-bold text-[#0096c7] hover:underline flex items-center gap-1"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark all read
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">No notifications yet</div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n._id}
                        className={`px-4 py-3 text-xs ${n.isRead ? 'bg-white' : 'bg-cyan-50/50'}`}
                      >
                        <p className="font-bold text-slate-900">{n.title}</p>
                        <p className="text-slate-600 mt-0.5">{n.message}</p>
                        <p className="text-[10px] text-slate-400 mt-1">{formatDate(n.createdAt)}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <button
              onClick={() => navigate('/profile')}
              className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-xl hover:bg-slate-100 transition"
            >
              <img
                src={
                  user?.profileImage ||
                  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'
                }
                alt={user?.fullName}
                className="w-8 h-8 rounded-full object-cover border border-cyan-200"
              />
              <span className="hidden md:block text-xs font-bold text-slate-800 max-w-[140px] truncate">
                {user?.fullName}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <AICopilotDrawer />
    </div>
  );
}
