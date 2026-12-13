import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Home,
  Users,
  IndianRupee,
  Clock,
  MessageSquareWarning,
  Sparkles,
  RefreshCw,
  ArrowRight,
  Megaphone,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import api, { formatCurrency, formatDate } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';

const PIE_COLORS = ['#00b4d8', '#f59e0b'];

export default function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState(null);
  const [residentData, setResidentData] = useState({ payments: [], electricity: [], complaints: [], announcements: [] });
  const [personalDues, setPersonalDues] = useState({ maintenance: 0, electricity: 0 });
  const [insights, setInsights] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const role = user?.role || 'resident';

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      if (role === 'resident') {
        const [payRes, elecRes, compRes, annRes] = await Promise.all([
          api.get('/maintenance/payments?scope=mine'),
          api.get('/electricity/my-bills'),
          api.get('/complaints'),
          api.get('/announcements'),
        ]);
        setResidentData({
          payments: payRes.payments || [],
          electricity: elecRes.bills || [],
          complaints: compRes.complaints || [],
          announcements: annRes.announcements || [],
        });
      } else {
        const [res, myPayRes, myElecRes] = await Promise.all([
          api.get('/reports/stats'),
          api.get('/maintenance/payments?scope=mine'),
          api.get('/electricity/my-bills'),
        ]);
        if (res.success) setDashboardData(res);
        const maintPending = (myPayRes.payments || [])
          .filter((p) => p.status === 'pending')
          .reduce((s, p) => s + (p.totalPaid || p.amount || 0), 0);
        const elecPending = (myElecRes.bills || [])
          .filter((b) => b.status !== 'paid')
          .reduce((s, b) => s + (b.amount || 0), 0);
        setPersonalDues({ maintenance: maintPending, electricity: elecPending });
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const generateInsights = async () => {
    setAiLoading(true);
    try {
      const res = await api.post('/ai/insights');
      if (res.success) setInsights(res.insights);
    } catch (err) {
      showToast(`AI Insights: ${err.message}`, 'error');
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, [role]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#00b4d8]" />
        <span className="text-sm font-semibold">Loading dashboard...</span>
      </div>
    );
  }

  // Resident Dashboard
  if (role === 'resident') {
    const pendingPayments = residentData.payments.filter((p) => p.status === 'pending');
    const pendingTotal = pendingPayments.reduce((s, p) => s + (p.totalPaid || p.amount || 0), 0);
    const pendingElec = residentData.electricity.filter((e) => e.status !== 'paid');
    const pendingElecTotal = pendingElec.reduce((s, e) => s + (e.amount || 0), 0);
    const openComplaints = residentData.complaints.filter((c) => c.status !== 'Resolved' && c.status !== 'Rejected');

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Welcome, {user?.fullName}</h1>
            <p className="text-sm text-slate-500">
              {user?.blockName || user?.block?.name || 'Society'} • Flat {user?.flatNumber || 'Unassigned'}
            </p>
          </div>
          <div className="flex gap-2.5">
            <button onClick={generateInsights} disabled={aiLoading} className="btn-aqua">
              <Sparkles className="w-4 h-4" />
              {aiLoading ? 'Analyzing...' : 'Generate AI Summary'}
            </button>
          </div>
        </div>

        {/* AI Insights Card */}
        {insights && (
          <div className="rounded-2xl bg-gradient-to-br from-cyan-50 to-white border border-cyan-200 p-6 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-[#0077b6] font-extrabold text-sm">
              <Sparkles className="w-4 h-4" /> SocietyAI Personal Insights
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{insights.summary}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {insights.highlights?.length > 0 && (
                <div className="bg-white/80 rounded-xl p-4 border border-cyan-100">
                  <p className="text-xs font-extrabold text-slate-700 mb-2">Key Highlights</p>
                  <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                    {insights.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
              )}
              {insights.recommendations?.length > 0 && (
                <div className="bg-white/80 rounded-xl p-4 border border-cyan-100">
                  <p className="text-xs font-extrabold text-slate-700 mb-2">Recommended Actions</p>
                  <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                    {insights.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="card-surface p-5 card-hover">
            <p className="text-xs font-bold text-slate-500">My Flat</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{user?.flatNumber || 'N/A'}</p>
            <p className="text-xs text-[#0096c7] font-semibold mt-1">{user?.blockName || user?.block?.name || 'No Block'}</p>
          </div>
          <div className="card-surface p-5 card-hover">
            <p className="text-xs font-bold text-slate-500">Pending Maintenance</p>
            <p className="text-2xl font-extrabold text-amber-600 mt-1">{formatCurrency(pendingTotal)}</p>
            <Link to="/maintenance" className="text-xs font-bold text-[#0096c7] hover:underline mt-1 inline-flex items-center gap-1">
              {pendingPayments.length > 0 ? 'Pay Now' : 'View Bills'} <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="card-surface p-5 card-hover">
            <p className="text-xs font-bold text-slate-500">Pending Electricity</p>
            <p className="text-2xl font-extrabold text-amber-600 mt-1">{formatCurrency(pendingElecTotal)}</p>
            <Link to="/electricity" className="text-xs font-bold text-[#0096c7] hover:underline mt-1 inline-flex items-center gap-1">
              {pendingElec.length > 0 ? 'Pay Light Bill' : 'View Bills'} <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="card-surface p-5 card-hover">
            <p className="text-xs font-bold text-slate-500">Open Complaints</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{openComplaints.length}</p>
            <Link to="/complaints" className="text-xs font-bold text-[#0096c7] hover:underline mt-1 inline-flex items-center gap-1">
              Manage Complaints <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="card-surface p-5 card-hover">
            <p className="text-xs font-bold text-slate-500">Active Notices</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{residentData.announcements.length}</p>
            <Link to="/announcements" className="text-xs font-bold text-[#0096c7] hover:underline mt-1 inline-flex items-center gap-1">
              Read Notices <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card-surface p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-slate-900 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#00b4d8]" /> Latest Announcements
              </h3>
              <Link to="/announcements" className="text-xs font-bold text-[#0096c7] hover:underline">
                View All
              </Link>
            </div>
            <div className="space-y-3">
              {residentData.announcements.slice(0, 4).map((a) => (
                <div key={a._id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-sm text-slate-900">{a.title}</p>
                    <StatusBadge status={a.priority} />
                  </div>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">{a.description}</p>
                </div>
              ))}
              {residentData.announcements.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-6">No announcements available</p>
              )}
            </div>
          </div>

          <div className="card-surface p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-slate-900 flex items-center gap-2">
                <MessageSquareWarning className="w-4 h-4 text-[#00b4d8]" /> My Recent Complaints
              </h3>
              <Link to="/complaints" className="text-xs font-bold text-[#0096c7] hover:underline">
                File / View All
              </Link>
            </div>
            <div className="space-y-3">
              {residentData.complaints.slice(0, 4).map((c) => (
                <div key={c._id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm text-slate-900">{c.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{c.category} • {formatDate(c.createdAt)}</p>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
              ))}
              {residentData.complaints.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-6">No complaints filed yet</p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Admin & Secretary Dashboard
  const stats = dashboardData?.stats || {};
  const charts = dashboardData?.charts || {};
  const pieData = [
    { name: 'Paid', value: charts.paidVsPending?.paid || 0 },
    { name: 'Pending', value: charts.paidVsPending?.pending || 0 },
  ];

  const kpiCards = [
    { label: 'Total Blocks', value: stats.totalBlocks ?? 0, icon: Building2, color: 'text-cyan-600 bg-cyan-50' },
    { label: 'Total Flats', value: stats.totalFlats ?? 0, icon: Home, color: 'text-sky-600 bg-sky-50' },
    { label: 'Residents', value: stats.totalResidents ?? 0, icon: Users, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Collected', value: formatCurrency(stats.totalCollected), icon: IndianRupee, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Pending Dues', value: formatCurrency(stats.totalPending), icon: Clock, color: 'text-amber-600 bg-amber-50' },
    { label: 'Complaints', value: stats.totalComplaints ?? 0, icon: MessageSquareWarning, color: 'text-rose-600 bg-rose-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {role === 'admin' ? 'Main Secretary Dashboard' : `${user?.blockName || user?.block?.name || 'Block'} Secretary Dashboard`}
          </h1>
          <p className="text-sm text-slate-500">Real-time society operations, collections &amp; AI insights</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={fetchDashboard} className="btn-aqua-outline">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
          <button onClick={generateInsights} disabled={aiLoading} className="btn-aqua">
            <Sparkles className="w-4 h-4" />
            {aiLoading ? 'Analyzing...' : 'AI Executive Insights'}
          </button>
        </div>
      </div>

      {insights && (
        <div className="rounded-2xl bg-gradient-to-br from-cyan-50 to-white border border-cyan-200 p-6 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-[#0077b6] font-extrabold text-sm">
            <Sparkles className="w-4 h-4" /> Gemini SocietyAI Operational Briefing
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{insights.summary}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {insights.highlights?.length > 0 && (
              <div className="bg-white/90 rounded-xl p-4 border border-cyan-100">
                <p className="text-xs font-extrabold text-slate-800 mb-2">Key Highlights</p>
                <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                  {insights.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>
            )}
            {insights.recommendations?.length > 0 && (
              <div className="bg-white/90 rounded-xl p-4 border border-cyan-100">
                <p className="text-xs font-extrabold text-slate-800 mb-2">Recommended Actions</p>
                <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                  {insights.recommendations.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {user?.flatNumber && (
        <div className="card-surface p-4 bg-gradient-to-r from-cyan-50/80 to-white border-cyan-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold text-[#0077b6] uppercase tracking-wider">
              My Personal Flat Bills ({user.flatNumber})
            </p>
            <p className="text-sm text-slate-700 mt-0.5">
              Pending Maintenance: <span className="font-extrabold text-slate-900">{formatCurrency(personalDues.maintenance)}</span>
              {' • '}
              Pending Electricity: <span className="font-extrabold text-slate-900">{formatCurrency(personalDues.electricity)}</span>
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/maintenance" className="btn-aqua-outline text-xs py-2 px-3">Pay Maintenance</Link>
            <Link to="/electricity" className="btn-aqua text-xs py-2 px-3">Pay Light Bill</Link>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {kpiCards.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="card-surface p-4 card-hover">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${k.color}`}>
                <Icon className="w-4 h-4" />
              </div>
              <p className="text-xs font-bold text-slate-500">{k.label}</p>
              <p className="text-xl font-extrabold text-slate-900 mt-0.5 truncate">{k.value}</p>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-6">
          <h3 className="font-extrabold text-slate-900 mb-4 text-sm">Monthly Collection Trend</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.monthlyCollection || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area type="monotone" dataKey="collected" stroke="#00b4d8" fill="#cffafe" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-6">
          <h3 className="font-extrabold text-slate-900 mb-4 text-sm">Paid vs Pending Bills</h3>
          <div className="h-64 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>
                  {pieData.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-6">
          <h3 className="font-extrabold text-slate-900 mb-4 text-sm">Block-wise Collection</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.blockWiseCollection || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="blockName" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="amount" fill="#00b4d8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-6">
          <h3 className="font-extrabold text-slate-900 mb-4 text-sm">Complaints by Category</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.complaintsByCategory || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0077b6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-extrabold text-slate-900 text-sm">Recent Maintenance Payments</h3>
            <Link to="/maintenance" className="text-xs font-bold text-[#0096c7] hover:underline">
              View All
            </Link>
          </div>
          <div className="space-y-2.5">
            {(dashboardData?.recentPayments || []).map((p) => (
              <div key={p._id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{p.resident?.fullName || 'Resident'}</p>
                  <p className="text-slate-500">{p.block?.name} • Flat {p.flat?.flatNumber}</p>
                </div>
                <div className="text-right flex items-center gap-2.5">
                  <span className="font-extrabold text-slate-900">{formatCurrency(p.totalPaid)}</span>
                  <StatusBadge status={p.status} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-extrabold text-slate-900 text-sm">Recent Complaints</h3>
            <Link to="/complaints" className="text-xs font-bold text-[#0096c7] hover:underline">
              View All
            </Link>
          </div>
          <div className="space-y-2.5">
            {(dashboardData?.recentComplaints || []).map((c) => (
              <div key={c._id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{c.title}</p>
                  <p className="text-slate-500">{c.block?.name} • Flat {c.flatNumber} • {c.category}</p>
                </div>
                <StatusBadge status={c.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
