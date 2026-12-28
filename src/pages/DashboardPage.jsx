import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  FileText,
  Clock,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import { ApplicationStatusBadge, CategoryChip } from '../components/StatusBadge.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';
import { api } from '../services/api.js';

export default function DashboardPage() {
  const { user } = useAuth();
  const { t, formatDate, lang } = useLanguage();
  const [data, setData] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [res, myTickets] = await Promise.all([
        api.getDashboard(),
        api.getMySupportTickets().catch(() => []),
      ]);
      setData(res);
      setTickets(myTickets || []);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const completion = data?.profile?.completion || { percent: 0, missingFields: [], isComplete: false };
  const stats = data?.stats || { eligibleCount: 0, needsConfirmationCount: 0, applicationsCount: 0, pendingActionCount: 0 };

  return (
    <PublicLayout>
      <div className="bg-white border-b border-welfare-line">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-navy">{t('myDashboard')}</h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Welcome back, <span className="font-semibold text-slate-800">{user?.name}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/schemes"
              className="inline-flex items-center gap-1.5 rounded border border-navy/25 bg-blue-50 px-3.5 py-2 text-xs font-bold text-navy hover:bg-blue-100"
            >
              {t('browseSchemes')}
            </Link>
            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 rounded border border-welfare-line bg-slate-50 px-3.5 py-2 text-xs font-bold text-navy hover:bg-slate-100"
            >
              Profile Completion: {completion.percent}%
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        {loading ? (
          <div className="space-y-4">
            <div className="h-24 rounded-md bg-white border border-welfare-line animate-pulse" />
            <div className="grid sm:grid-cols-3 gap-5">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-28 rounded-md bg-white border border-welfare-line animate-pulse" />
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-red-700 font-medium">{error}</div>
            <button
              type="button"
              onClick={loadDashboard}
              className="inline-flex items-center gap-1.5 rounded bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : (
          <>
            {/* Incomplete profile amber warning (Page 03) */}
            {!completion.isComplete && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-card">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                    Complete your profile to see eligible schemes
                  </div>
                  <p className="text-xs text-amber-800">
                    Your profile is <strong>{completion.percent}% complete</strong>. Missing:{' '}
                    {completion.missingFields.slice(0, 5).map((f) => f.label).join(', ')}
                    {completion.missingFields.length > 5 ? ` +${completion.missingFields.length - 5} more` : ''}.
                  </p>
                  <div className="h-2 w-full max-w-md overflow-hidden rounded-full bg-amber-200/80">
                    <div
                      className="h-full rounded-full bg-amber-600 transition-all"
                      style={{ width: `${completion.percent}%` }}
                    />
                  </div>
                </div>
                <Link
                  to="/profile"
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded bg-navy px-4 py-2.5 text-xs font-bold text-white hover:bg-navy-light transition"
                >
                  Update Profile <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            {/* 3 KPI cards */}
            <div className="grid sm:grid-cols-3 gap-5">
              <div className="rounded-md border border-welfare-line bg-white p-5 shadow-card flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {lang === 'mr' ? 'पात्र योजना' : 'Eligible Schemes'}
                  </div>
                  <div className="mt-1 text-3xl font-extrabold text-slate-900">
                    {stats.eligibleCount}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">Based on your profile</div>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-welfare-green text-white">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </div>

              <div className="rounded-md border border-welfare-line bg-white p-5 shadow-card flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {t('myApplications')}
                  </div>
                  <div className="mt-1 text-3xl font-extrabold text-slate-900">
                    {stats.applicationsCount}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">Submitted by you</div>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-navy text-white">
                  <FileText className="h-5 w-5" />
                </div>
              </div>

              <div className="rounded-md border border-welfare-line bg-white p-5 shadow-card flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {lang === 'mr' ? 'प्रलंबित कारवाई' : 'Pending Action'}
                  </div>
                  <div className="mt-1 text-3xl font-extrabold text-slate-900">
                    {stats.pendingActionCount}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">Awaiting review decision</div>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-saffron text-white">
                  <Clock className="h-5 w-5" />
                </div>
              </div>
            </div>

            {/* Completed dashboard matching section (Page 06) */}
            {completion.isComplete && (
              <section className="rounded-md border border-welfare-greenBorder bg-white shadow-card overflow-hidden">
                <div className="flex items-center justify-between bg-welfare-greenSoft px-5 py-3.5 border-b border-welfare-greenBorder">
                  <div className="flex items-center gap-2 text-sm font-bold text-welfare-green">
                    <CheckCircle2 className="h-4 w-4" />
                    Schemes You&apos;re Eligible For ({data.eligibleSchemes.length})
                  </div>
                  <Link
                    to="/profile"
                    className="text-xs font-semibold text-navy hover:underline"
                  >
                    Edit Profile
                  </Link>
                </div>

                {data.eligibleSchemes.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-600">
                    No schemes currently match all saved criteria. Check{' '}
                    <Link to="/schemes" className="font-bold text-navy hover:underline">
                      all schemes
                    </Link>{' '}
                    or update your profile details.
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {data.eligibleSchemes.map((s) => (
                      <li key={s.id}>
                        <Link
                          to={`/schemes/${s.slug}`}
                          className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50 transition"
                        >
                          <div className="space-y-1">
                            <div className="text-sm font-bold text-navy hover:underline">
                              {s.title}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <CategoryChip category={s.category} />
                              {s.deadline && (
                                <span className="text-[11px] text-slate-500">
                                  Deadline: {String(s.deadline).slice(0, 10)}
                                </span>
                              )}
                              <span className="text-[11px] text-welfare-green font-medium">
                                {s.eligibility.passedCount}/{s.eligibility.totalRules} rules matched
                              </span>
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* Needs confirmation follow-ups */}
            {data.needsConfirmationSchemes?.length > 0 && (
              <section className="rounded-md border border-amber-200 bg-amber-50/60 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-start gap-2.5 text-xs text-amber-900">
                    <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>{data.needsConfirmationSchemes.length} scheme{data.needsConfirmationSchemes.length === 1 ? '' : 's'} need{data.needsConfirmationSchemes.length === 1 ? 's' : ''} more details</strong>{' '}
                      before confirming eligibility.
                    </div>
                  </div>
                  <Link to="/eligibility" className="text-xs font-bold text-navy hover:underline">
                    {t('completeMissingDetails')} →
                  </Link>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {data.needsConfirmationSchemes.slice(0, 6).map((s) => (
                    <Link
                      key={s.id}
                      to={`/eligibility?scheme=${encodeURIComponent(s.slug)}&focus=missing`}
                      className="rounded border border-amber-200 bg-white px-3 py-2 text-xs hover:border-navy/40 transition"
                    >
                      <div className="font-bold text-slate-800 truncate">{s.title}</div>
                      <div className="text-[10px] text-amber-800 mt-0.5 truncate">
                        Missing: {(s.eligibility?.missingFacts || []).slice(0, 2).join(', ') || 'Check rules'}
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Recent Applications */}
            <section className="rounded-md border border-welfare-line bg-white shadow-card overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-900">Recent Applications</h2>
                <Link to="/applications" className="text-xs font-bold text-navy hover:underline">
                  View All
                </Link>
              </div>

              {data.recentApplications.length === 0 ? (
                <div className="px-5 py-10 text-center text-xs text-slate-500">
                  No applications yet.{' '}
                  <Link to="/schemes" className="font-bold text-navy hover:underline">
                    Browse schemes
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {data.recentApplications.map((app) => (
                    <li key={app.id}>
                      <Link
                        to={`/applications/${app.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50 transition"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-navy">{app.scheme_title}</span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {app.reference_number}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500">
                            {formatDate(app.submitted_at)} · {app.scheme_category}
                            {app.latest_remark ? ` · Remark: ${app.latest_remark}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <ApplicationStatusBadge status={app.status} />
                          <span className="text-xs font-bold text-navy">{t('tileTrackTitle')} →</span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Citizen Support Tickets / Reported Issues History */}
            {tickets.length > 0 && (
              <section className="rounded-md border border-welfare-line bg-white shadow-card overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                  <h2 className="text-sm font-bold text-slate-900">
                    {lang === 'mr' ? 'माझ्या नोंदवलेल्या समस्या' : 'My Reported Issues'} ({tickets.length})
                  </h2>
                </div>
                <ul className="divide-y divide-slate-100 text-xs">
                  {tickets.map((tk) => (
                    <li key={tk.id} className="px-5 py-3.5 flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="font-mono font-bold text-navy">
                          {tk.reference_number}{' '}
                          <span className="font-sans text-[10px] font-semibold text-slate-500">· {tk.category}</span>
                        </div>
                        <p className="text-slate-700">{tk.description}</p>
                        {tk.admin_note && (
                          <p className="text-welfare-green font-medium">
                            {lang === 'mr' ? 'प्रशासक प्रतिसाद:' : 'Response:'} {tk.admin_note}
                          </p>
                        )}
                      </div>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                        tk.status === 'RESOLVED'
                          ? 'bg-welfare-greenSoft text-welfare-green border-welfare-greenBorder'
                          : tk.status === 'IN_PROGRESS'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}>
                        {tk.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </PublicLayout>
  );
}
