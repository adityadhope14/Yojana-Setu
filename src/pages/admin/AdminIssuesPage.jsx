import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw, CheckCircle2, Clock, MessageSquare } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { api } from '../../services/api.js';

export default function AdminIssuesPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noteDrafts, setNoteDrafts] = useState({});
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.adminSupportTickets();
      setTickets(res || []);
    } catch (err) {
      setError(err.message || 'Failed to load support issues.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateTicket = async (id, status) => {
    setBusyId(id);
    setError('');
    try {
      await api.adminUpdateSupportTicket(id, {
        status,
        admin_note: noteDrafts[id]?.trim() || undefined,
      });
      await load();
    } catch (err) {
      setError(err.message || 'Failed to update ticket.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <AdminLayout title="Support Issues Queue">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold text-navy">Reported Issues</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Track and resolve citizen issue reports submitted through Yojana Setu.
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>

        {error && (
          <div className="rounded border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</div>
        )}

        {loading ? (
          <div className="h-40 rounded-md border border-welfare-line bg-white animate-pulse" />
        ) : tickets.length === 0 ? (
          <div className="rounded-md border border-welfare-line bg-white p-10 text-center text-xs text-slate-500">
            <MessageSquare className="h-7 w-7 mx-auto mb-2 text-slate-300" />
            No issue reports submitted yet.
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map((t) => (
              <article key={t.id} className="rounded-md border border-welfare-line bg-white p-5 shadow-card space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-navy">{t.reference_number}</span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {t.category}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                          t.status === 'RESOLVED'
                            ? 'bg-welfare-greenSoft text-welfare-green border-welfare-greenBorder'
                            : t.status === 'IN_PROGRESS'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-blue-50 text-navy border-blue-200'
                        }`}
                      >
                        {t.status === 'RESOLVED' ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                        {t.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-800">{t.description}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      From: {t.contact_label || 'Guest'}
                      {t.page_path ? ` · Page: ${t.page_path}` : ''}
                      {' · '}
                      {new Date(t.created_at).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                {t.admin_note && (
                  <div className="rounded bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
                    <strong>Current note:</strong> {t.admin_note}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={noteDrafts[t.id] || ''}
                    onChange={(e) => setNoteDrafts((p) => ({ ...p, [t.id]: e.target.value }))}
                    placeholder="Optional admin resolution note..."
                    className="flex-1 min-w-[200px] rounded border border-slate-300 px-3 py-1.5 text-xs focus:border-navy focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busyId === t.id}
                    onClick={() => updateTicket(t.id, 'IN_PROGRESS')}
                    className="rounded border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                  >
                    Mark In Progress
                  </button>
                  <button
                    type="button"
                    disabled={busyId === t.id}
                    onClick={() => updateTicket(t.id, 'RESOLVED')}
                    className="rounded bg-welfare-green px-3 py-1.5 text-xs font-bold text-white hover:bg-welfare-greenHover"
                  >
                    Resolve
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
