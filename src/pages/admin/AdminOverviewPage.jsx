import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Users, FileText, Clock, CheckCircle2, RefreshCw } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { ApplicationStatusBadge } from '../../components/StatusBadge.jsx';
import { api } from '../../services/api.js';

export default function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.adminOverview();
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = data?.stats || {
    totalCitizens: 0,
    totalActiveSchemes: 0,
    directApplicationSchemes: 0,
    officialSchemes: 0,
    totalDirectSubmissions: 0,
    pendingReviews: 0,
    correctionsCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
    decisionsRecorded: 0,
  };

  return (
    <AdminLayout title="Yojana Setu Admin Review Console">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold text-navy">System Overview</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live database totals. Direct Application Schemes are a subset of Total Active Schemes; private citizen trackers are excluded from Applications Received.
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

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <div key={n} className="h-24 rounded-md border border-welfare-line bg-white animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-5 flex items-center justify-between gap-3 text-xs text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1 rounded bg-red-700 px-3 py-1.5 font-bold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-md border border-blue-200 bg-blue-50/50 p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Active Schemes</div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900">{stats.totalActiveSchemes ?? stats.activeSchemes ?? 0}</div>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-navy shadow-sm">
                  <FileText className="h-5 w-5" />
                </div>
              </div>

              <div className="rounded-md border border-welfare-greenBorder bg-welfare-greenSoft p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Direct Application Schemes</div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900">{stats.directApplicationSchemes ?? stats.demoProgrammes ?? 0}</div>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-welfare-green shadow-sm">
                  <FileText className="h-5 w-5" />
                </div>
              </div>

              <div className="rounded-md border border-indigo-200 bg-indigo-50/50 p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Registered Citizens</div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900">{stats.totalCitizens}</div>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-indigo-700 shadow-sm">
                  <Users className="h-5 w-5" />
                </div>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Applications Received</div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900">{stats.totalDirectSubmissions}</div>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm">
                  <FileText className="h-5 w-5" />
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-md border border-amber-200 bg-amber-50/60 p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Pending Review</div>
                  <div className="mt-1 text-2xl font-extrabold text-slate-900">{stats.pendingReviews}</div>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-saffron shadow-sm">
                  <Clock className="h-5 w-5" />
                </div>
              </div>

              <div className="rounded-md border border-orange-200 bg-orange-50/60 p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Corrections Requested</div>
                  <div className="mt-1 text-2xl font-extrabold text-orange-900">{stats.correctionsCount ?? 0}</div>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-orange-700 shadow-sm">
                  <Clock className="h-5 w-5" />
                </div>
              </div>

              <div className="rounded-md border border-welfare-greenBorder bg-welfare-greenSoft p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Approved</div>
                  <div className="mt-1 text-2xl font-extrabold text-welfare-green">{stats.approvedCount}</div>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-welfare-green shadow-sm">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </div>

              <div className="rounded-md border border-red-200 bg-red-50/60 p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Rejected</div>
                  <div className="mt-1 text-2xl font-extrabold text-red-700">{stats.rejectedCount}</div>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-red-600 shadow-sm">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </div>
            </div>

            <div className="rounded-md border border-welfare-line bg-white shadow-card overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">Recent Applications</h3>
                <Link to="/admin/applications" className="text-xs font-bold text-navy hover:underline">
                  View All Queue
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="px-5 py-3">Ref ID</th>
                      <th className="px-5 py-3">Applicant</th>
                      <th className="px-5 py-3">Scheme</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentApplications.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                          No applications submitted yet.
                        </td>
                      </tr>
                    ) : (
                      data.recentApplications.map((app) => (
                        <tr key={app.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3.5 font-mono font-semibold text-navy">{app.reference_number}</td>
                          <td className="px-5 py-3.5 font-medium text-slate-800">{app.applicant_name}</td>
                          <td className="px-5 py-3.5 text-slate-700">{app.scheme_title}</td>
                          <td className="px-5 py-3.5 text-slate-500">
                            {new Date(app.submitted_at).toLocaleDateString('en-IN')}
                          </td>
                          <td className="px-5 py-3.5">
                            <ApplicationStatusBadge status={app.status} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
