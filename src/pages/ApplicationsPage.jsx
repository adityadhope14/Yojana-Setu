import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FileText, ChevronRight, RefreshCw, ExternalLink, MapPin, Eye, EyeOff, Search } from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import { ApplicationStatusBadge, MethodBadge } from '../components/StatusBadge.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';
import { api } from '../services/api.js';

export default function ApplicationsPage() {
  const { lang, t, formatDate } = useLanguage();
  const [internalApps, setInternalApps] = useState([]);
  const [externalApps, setExternalApps] = useState([]);
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [revealedIds, setRevealedIds] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadApps = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [internal, ext] = await Promise.all([
        api.getApplications(),
        api.getExternalApplications(lang),
      ]);
      setInternalApps(internal || []);
      setExternalApps(ext || []);
    } catch (err) {
      setError(err.message || 'Unable to load applications.');
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    loadApps();
  }, [loadApps]);

  // Unified list combining Yojana Setu submissions and private external/office tracking notes
  const combined = [
    ...internalApps.map((app) => ({
      kind: 'INTERNAL',
      id: app.id,
      sortTime: new Date(app.updated_at || app.submitted_at).getTime(),
      title: app.scheme_title,
      slug: app.scheme_slug,
      method: 'INTERNAL',
      status: app.status,
      reference: app.reference_number,
      date: app.submitted_at,
      updatedAt: app.updated_at,
      remark: app.latest_remark,
      raw: app,
    })),
    ...externalApps.map((ext) => ({
      kind: 'TRACKER',
      id: `ext-${ext.id}`,
      sortTime: new Date(ext.updated_at).getTime(),
      title: ext.scheme_title,
      slug: ext.scheme_slug,
      method: ext.route_type || 'EXTERNAL',
      status: ext.tracker_status,
      reference: ext.external_reference,
      maskedReference: ext.masked_reference,
      date: ext.updated_at,
      updatedAt: ext.updated_at,
      remark: ext.note,
      raw: ext,
    })),
  ].sort((a, b) => b.sortTime - a.sortTime);

  const filtered = combined.filter((item) => {
    if (methodFilter !== 'ALL' && item.method !== methodFilter) return false;
    if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${item.title} ${item.reference || ''} ${item.status} ${item.remark || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-navy">{t('myApplications')}</h1>
            <p className="text-xs text-slate-600 mt-0.5">
              {lang === 'mr'
                ? 'योजना सेतूवरील अर्ज व तुमचे खाजगी स्वयं-नोंदणीकृत ट्रॅकर एकाच ठिकाणी.'
                : 'Your Yojana Setu submissions and private self-reported official/office trackers in one place.'}
            </p>
          </div>
          <Link to="/schemes" className="rounded bg-navy px-4 py-2 text-xs font-bold text-white hover:bg-navy-light">
            {t('browseSchemes')}
          </Link>
        </div>

        {/* Search + Method + Status Filters */}
        <div className="rounded-md border border-welfare-line bg-white p-3.5 shadow-card flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'mr' ? 'योजना किंवा संदर्भ क्रमांक शोधा...' : 'Search by scheme or reference...'}
              className="w-full rounded border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs focus:border-navy focus:bg-white focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter by application method"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="rounded border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">{t('filterAllMethods')}</option>
            <option value="INTERNAL">{t('filterDirect')}</option>
            <option value="EXTERNAL">{t('filterOfficialPortal')}</option>
            <option value="OFFLINE">{t('filterInPerson')}</option>
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">{lang === 'mr' ? 'सर्व स्थिती' : 'All Statuses'}</option>
            <option value="SUBMITTED">{t('app_SUBMITTED')}</option>
            <option value="DOCUMENT_VERIFICATION">{t('app_DOCUMENT_VERIFICATION')}</option>
            <option value="CORRECTION_REQUIRED">{t('app_CORRECTION_REQUIRED')}</option>
            <option value="DEPARTMENT_REVIEW">{t('app_DEPARTMENT_REVIEW')}</option>
            <option value="APPROVED">{t('app_APPROVED')}</option>
            <option value="REJECTED">{t('app_REJECTED')}</option>
            <option value="PREPARING">{t('ext_PREPARING')}</option>
            <option value="PORTAL_OPENED">{t('ext_PORTAL_OPENED')}</option>
            <option value="SUBMITTED_EXTERNALLY">{t('ext_SUBMITTED_EXTERNALLY')}</option>
          </select>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-20 rounded-md border border-welfare-line bg-white animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-5 flex items-center justify-between gap-3 text-xs text-red-700">
            <span>{error}</span>
            <button type="button" onClick={loadApps} className="inline-flex items-center gap-1 rounded bg-red-700 px-3 py-1.5 font-bold text-white">
              <RefreshCw className="h-3.5 w-3.5" /> {t('retry')}
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-md border border-welfare-line bg-white p-10 text-center space-y-3">
            <FileText className="h-7 w-7 mx-auto text-slate-300" />
            <div className="text-sm font-bold text-slate-800">
              {combined.length === 0
                ? (lang === 'mr' ? 'अद्याप कोणताही अर्ज नाही' : 'No applications yet')
                : (lang === 'mr' ? 'या फिल्टरशी जुळणारा अर्ज नाही' : 'No applications match your filters')}
            </div>
            <Link to="/schemes" className="inline-flex rounded bg-navy px-4 py-2 text-xs font-bold text-white hover:bg-navy-light">
              {t('browseSchemes')}
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => {
              if (item.kind === 'INTERNAL') {
                return (
                  <Link
                    key={item.id}
                    to={`/applications/${item.id}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-md border border-welfare-line bg-white p-5 shadow-card hover:border-navy/40 transition"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-welfare-greenSoft text-welfare-green">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{item.title}</span>
                          <MethodBadge method="INTERNAL" />
                        </div>
                        <div className="text-xs text-slate-500">
                          {formatDate(item.date)} · <span className="font-mono font-semibold text-navy">{item.reference}</span> · {lang === 'mr' ? 'योजना सेतू संघाकडून पुनरावलोकन' : 'Reviewed by Yojana Setu team'}
                        </div>
                        {item.remark && (
                          <div className="text-xs text-slate-600">
                            <strong>{lang === 'mr' ? 'शेरा:' : 'Update:'}</strong> {item.remark}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <ApplicationStatusBadge status={item.status} />
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-navy">
                        {t('tileTrackTitle')} <ChevronRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                );
              }

              const ext = item.raw;
              const revealed = Boolean(revealedIds[ext.id]);
              return (
                <div key={item.id} className="rounded-md border border-blue-200 bg-white p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${item.method === 'OFFLINE' ? 'bg-orange-50 text-orange-800' : 'bg-blue-50 text-navy'}`}>
                      {item.method === 'OFFLINE' ? <MapPin className="h-5 w-5" /> : <ExternalLink className="h-5 w-5" />}
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/schemes/${item.slug}`} className="text-sm font-bold text-navy hover:underline">
                          {item.title}
                        </Link>
                        <MethodBadge method={item.method} />
                        <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {t('selfReportedLabel')}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {t(`ext_${item.status}`)} · {t('lastUpdatedLabel')}: {formatDate(item.updatedAt)} · {lang === 'mr' ? 'खाजगी वैयक्तिक नोंद' : 'Private personal note — not verified by government'}
                      </div>
                      {item.reference && (
                        <div className="flex items-center gap-2 text-xs text-slate-700 font-mono">
                          <span>{revealed ? item.reference : item.maskedReference}</span>
                          <button
                            type="button"
                            onClick={() => setRevealedIds((p) => ({ ...p, [ext.id]: !p[ext.id] }))}
                            className="text-navy hover:underline inline-flex items-center gap-1 font-sans text-[11px]"
                          >
                            {revealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            {revealed ? 'Hide' : 'Show'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {ext.tracking_url && (
                      <a href={ext.tracking_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded border border-navy/30 bg-blue-50 px-3 py-1.5 text-xs font-bold text-navy hover:bg-blue-100">
                        <ExternalLink className="h-3.5 w-3.5" /> {t('trackOnOfficialPortal')}
                      </a>
                    )}
                    <Link to={`/schemes/${item.slug}`} className="text-xs font-bold text-navy hover:underline">
                      {t('viewDetails')} →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
