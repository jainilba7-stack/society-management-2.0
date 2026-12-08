const STATUS_STYLES = {
  paid: 'bg-emerald-100 text-emerald-700',
  active: 'bg-emerald-100 text-emerald-700',
  resolved: 'bg-emerald-100 text-emerald-700',
  occupied: 'bg-cyan-100 text-cyan-800',
  pending: 'bg-amber-100 text-amber-800',
  'in progress': 'bg-blue-100 text-blue-700',
  rented: 'bg-indigo-100 text-indigo-700',
  vacant: 'bg-slate-100 text-slate-600',
  overdue: 'bg-rose-100 text-rose-700',
  failed: 'bg-rose-100 text-rose-700',
  rejected: 'bg-rose-100 text-rose-700',
  inactive: 'bg-slate-200 text-slate-600',
  urgent: 'bg-rose-100 text-rose-700',
  high: 'bg-orange-100 text-orange-700',
  medium: 'bg-amber-100 text-amber-800',
  normal: 'bg-cyan-50 text-cyan-700',
  low: 'bg-slate-100 text-slate-600',
};

export default function StatusBadge({ status }) {
  const key = (status || '').toString().toLowerCase();
  const cls = STATUS_STYLES[key] || 'bg-slate-100 text-slate-700';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${cls}`}>
      {status || 'N/A'}
    </span>
  );
}
