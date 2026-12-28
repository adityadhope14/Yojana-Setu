import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw, ShieldCheck, User } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { api } from '../../services/api.js';

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.adminUsers();
      setUsers(data || []);
    } catch (err) {
      setError(err.message || 'Failed to load user registry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AdminLayout title="Department of Social Welfare">
      <div className="space-y-5">
        <div>
          <h2 className="text-2xl font-extrabold text-navy">User Registry</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Read-only directory of registered accounts (no passwords or secrets displayed).
          </p>
        </div>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1 rounded bg-red-700 px-3 py-1 font-bold text-white"
            >
              <RefreshCw className="h-3 w-3" /> Retry
            </button>
          </div>
        )}

        <div className="rounded-md border border-welfare-line bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Location</th>
                  <th className="px-5 py-3">Profile %</th>
                  <th className="px-5 py-3">Applications</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                      Loading users...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                      No users registered yet.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">{u.name}</td>
                      <td className="px-5 py-3.5 text-slate-600">{u.email}</td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                            u.role === 'ADMIN'
                              ? 'bg-saffron-soft text-saffron-hover border-saffron-border'
                              : 'bg-blue-50 text-navy border-blue-200'
                          }`}
                        >
                          {u.role === 'ADMIN' ? <ShieldCheck className="h-3 w-3" /> : <User className="h-3 w-3" />}
                          {u.role}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {u.state ? `${u.district ? `${u.district}, ` : ''}${u.state}` : '—'}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-700">
                        {u.role === 'CITIZEN' ? `${u.completion_percent || 0}%` : '—'}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-700">
                        {u.application_count}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
