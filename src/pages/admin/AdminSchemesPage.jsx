import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, Pencil, Power, Archive, RefreshCw } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { CategoryChip, MethodBadge, SourceStatusBadge } from '../../components/StatusBadge.jsx';
import { api } from '../../services/api.js';

export default function AdminSchemesPage() {
  const [schemes, setSchemes] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [actionBusy, setActionBusy] = useState('');

  const load = useCallback(async (q = '') => {
    setLoading(true);
    setError('');
    try {
      const data = await api.adminSchemes({ search: q });
      setSchemes(data || []);
    } catch (err) {
      setError(err.message || 'Failed to load schemes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(search);
  }, [load, search]);

  const toggleStatus = async (scheme) => {
    setActionBusy(scheme.id);
    try {
      await api.adminToggleSchemeStatus(scheme.id, !scheme.is_active, Boolean(scheme.is_draft));
      await load(search);
    } catch (err) {
      setError(err.message || 'Failed to update scheme status.');
    } finally {
      setActionBusy('');
    }
  };

  const confirmArchive = async () => {
    if (!archiveTarget) return;
    setActionBusy(archiveTarget.id);
    try {
      await api.adminArchiveScheme(archiveTarget.id);
      setArchiveTarget(null);
      await load(search);
    } catch (err) {
      setError(err.message || 'Failed to archive scheme.');
    } finally {
      setActionBusy('');
    }
  };

  return (
    <AdminLayout title="Department of Social Welfare">
      <div className="space-y-5">
        {/* Top row matching PDF pages 09 & 11 */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-navy">Scheme Management</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage government welfare schemes — active changes immediately update citizen discovery.
            </p>
          </div>
          <Link
            to="/admin/schemes/new"
            className="inline-flex items-center gap-2 rounded bg-navy px-4 py-2.5 text-xs font-bold text-white hover:bg-navy-light shadow-sm"
          >
            <Plus className="h-4 w-4" /> Add New Scheme
          </Link>
        </div>

        {/* Wide search bar */}
        <div className="rounded-md border border-welfare-line bg-white p-3.5 shadow-card">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search schemes by title or category..."
              className="w-full rounded border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm focus:border-navy focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => load(search)}
              className="inline-flex items-center gap-1 rounded bg-red-700 px-3 py-1 font-bold text-white"
            >
              <RefreshCw className="h-3 w-3" /> Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-24 rounded-md border border-welfare-line bg-white animate-pulse" />
            ))}
          </div>
        ) : schemes.length === 0 ? (
          <div className="rounded-md border border-welfare-line bg-white p-10 text-center text-xs text-slate-500">
            No schemes match your search.
          </div>
        ) : (
          <div className="space-y-3">
            {schemes.map((scheme) => (
              <article
                key={scheme.id}
                className="rounded-md border border-welfare-line bg-white p-5 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{scheme.title}</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                        scheme.is_draft
                          ? 'bg-amber-50 text-amber-800 border-amber-300'
                          : scheme.is_active
                          ? 'bg-welfare-greenSoft text-welfare-green border-welfare-greenBorder'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {scheme.is_draft ? 'Draft' : scheme.is_active ? 'Published' : 'Inactive'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-1">{scheme.summary}</p>
                  <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500 pt-0.5">
                    <CategoryChip category={scheme.canonical_category || scheme.category} />
                    <MethodBadge method={scheme.application_method} secondaryMethod={scheme.secondary_method} />
                    <SourceStatusBadge status={scheme.source_status || (scheme.is_practice ? 'PROVIDER_LISTING' : 'UNVERIFIED')} />
                    <span>{scheme.application_count} application{scheme.application_count === 1 ? '' : 's'}</span>
                    <span>{scheme.rules?.length || 0} rule{scheme.rules?.length === 1 ? '' : 's'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/schemes/${scheme.slug}`}
                    className="rounded border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 hover:text-navy"
                    title="View public page"
                    aria-label={`View ${scheme.title}`}
                  >
                    <Eye className="h-4 w-4" />
                  </Link>
                  <Link
                    to={`/admin/schemes/${scheme.id}/edit`}
                    className="rounded border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 hover:text-navy"
                    title="Edit scheme"
                    aria-label={`Edit ${scheme.title}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    disabled={actionBusy === scheme.id}
                    onClick={() => toggleStatus(scheme)}
                    className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                      scheme.is_active
                        ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                        : 'border-welfare-greenBorder bg-welfare-greenSoft text-welfare-green hover:bg-green-100'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {scheme.is_draft ? 'Publish' : scheme.is_active ? 'Deactivate' : 'Reactivate'}
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy === scheme.id}
                    onClick={() => setArchiveTarget(scheme)}
                    className="rounded border border-red-200 p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                    title="Archive scheme (preserves applications)"
                    aria-label={`Archive ${scheme.title}`}
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Confirm Archive Modal */}
      {archiveTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-md bg-white p-6 shadow-elevated space-y-4">
            <h3 className="text-base font-bold text-navy">Archive Scheme?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Archiving <strong>{archiveTarget.title}</strong> removes it from public discovery and stops new submissions while preserving all{' '}
              <strong>{archiveTarget.application_count}</strong> existing application record(s).
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                className="rounded border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmArchive}
                className="rounded bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
              >
                Confirm Archive
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
