import { useState, useEffect } from 'react';
import { History } from 'lucide-react';
import api, { formatDate } from '../api/client';
import { useToast } from '../context/ToastContext';

export default function ActivityLogsPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    api
      .get('/activity-logs')
      .then((res) => {
        if (res.success) setLogs(res.logs || []);
      })
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Activity Audit Logs</h1>
        <p className="text-sm text-slate-500">System-wide trace of registrations, bills, payments, and admin actions</p>
      </div>

      <div className="card-surface divide-y divide-slate-100">
        {logs.map((log) => (
          <div key={log._id} className="p-4 sm:px-6 flex items-start justify-between gap-4 hover:bg-slate-50/70">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-cyan-50 text-[#0096c7] flex items-center justify-center shrink-0 mt-0.5">
                <History className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-sm text-slate-900">{log.action}</p>
                <p className="text-xs text-slate-600 mt-0.5">{log.details}</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {log.user?.fullName || 'System'} ({log.userRole || log.user?.role || 'system'})
                </p>
              </div>
            </div>
            <span className="text-xs text-slate-400 shrink-0">{formatDate(log.createdAt)}</span>
          </div>
        ))}
        {logs.length === 0 && (
          <div className="p-10 text-center text-sm text-slate-400">No activity logs recorded</div>
        )}
      </div>
    </div>
  );
}
