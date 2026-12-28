import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  Upload,
  Download,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import { ApplicationStatusBadge } from '../components/StatusBadge.jsx';
import { api } from '../services/api.js';

const STEPS = [
  { key: 'SUBMITTED', title: 'Application Submitted', fallbackDesc: 'Your application has been received inside Yojana Setu.' },
  { key: 'DOCUMENT_VERIFICATION', title: 'Document Verification', fallbackDesc: 'Sample files are checked against the checklist.' },
  { key: 'DEPARTMENT_REVIEW', title: 'Yojana Setu Review', fallbackDesc: 'Application is reviewed by the Yojana Setu team.' },
  { key: 'FINAL', title: 'Final Decision', fallbackDesc: 'Awaiting final approval or rejection with reason.' },
];

export default function ApplicationDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [uploadingKey, setUploadingKey] = useState('');
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);
  const [pendingDocKey, setPendingDocKey] = useState('sample_supporting_doc');

  const loadDetail = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await api.getApplication(id);
      setData(res);
      setLastUpdated(new Date());
    } catch (err) {
      if (!silent) setError(err.message || 'Unable to load application tracking details.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  // Bounded 15s polling when visible & application is not finalized
  useEffect(() => {
    const status = data?.application?.status;
    if (!status || status === 'APPROVED' || status === 'REJECTED') return undefined;
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') loadDetail({ silent: true });
    }, 15000);
    const onFocus = () => loadDetail({ silent: true });
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [data?.application?.status, loadDetail]);

  const attachSampleDoc = async (docKey, file = null, replace = false) => {
    if (!data?.application) return;
    setUploadingKey(docKey);
    setUploadError('');
    try {
      const fd = new FormData();
      fd.append('docKey', docKey);
      if (replace) fd.append('replace', 'true');
      if (file) {
        fd.append('file', file);
      } else {
        fd.append('useSample', 'true');
      }
      await api.uploadApplicationDocument(data.application.id, fd);
      await loadDetail();
    } catch (err) {
      setUploadError(err.message || 'Upload failed.');
    } finally {
      setUploadingKey('');
    }
  };

  if (loading) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-5xl px-4 py-10">
          <div className="h-72 rounded-md border border-welfare-line bg-white animate-pulse" />
        </div>
      </PublicLayout>
    );
  }

  if (error || !data?.application) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-3xl px-4 py-12">
          <div className="rounded-md border border-red-200 bg-red-50 p-6 flex flex-wrap items-center justify-between gap-4">
            <span className="text-sm font-medium text-red-700">{error || 'Application not found.'}</span>
            <button
              type="button"
              onClick={loadDetail}
              className="inline-flex items-center gap-1 rounded bg-red-700 px-3 py-1.5 text-xs font-bold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        </div>
      </PublicLayout>
    );
  }

  const { application: app, events, documents, readiness } = data;
  const eventsByStatus = new Map();
  for (const ev of events) {
    eventsByStatus.set(ev.status, ev);
  }

  const statusOrder = ['SUBMITTED', 'DOCUMENT_VERIFICATION', 'DEPARTMENT_REVIEW', 'APPROVED', 'REJECTED'];
  const currentIdx = statusOrder.indexOf(app.status);
  const isRejected = app.status === 'REJECTED';
  const isApproved = app.status === 'APPROVED';

  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/applications" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Applications
          </Link>
          <button
            type="button"
            onClick={loadDetail}
            className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Status
          </button>
        </div>

        {/* Header card with navy left border (Page 08) */}
        <div className="rounded-md border border-welfare-line border-l-4 border-l-navy bg-white p-6 shadow-card flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Application Reference:{' '}
              <span className="font-mono text-navy">{app.reference_number}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-navy">{app.scheme_title}</h1>
            <div className="text-xs text-slate-500">
              Category: {app.scheme_category} · Yojana Setu prototype programme. The Yojana Setu team reviews these submissions. No government application or payment is created.
            </div>
          </div>
          <ApplicationStatusBadge status={app.status} />
        </div>

        {app.latest_remark && (
          <div
            className={`rounded-md border p-4 text-xs ${
              isRejected
                ? 'border-red-200 bg-red-50 text-red-900'
                : isApproved
                ? 'border-welfare-greenBorder bg-welfare-greenSoft text-green-900'
                : 'border-blue-200 bg-blue-50 text-navy'
            }`}
          >
            <span className="font-bold uppercase tracking-wide">Latest Reviewer Remark:</span>{' '}
            {app.latest_remark}
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left column: vertical timeline */}
          <section className="lg:col-span-7 rounded-md border border-welfare-line bg-white p-6 shadow-card">
            <h2 className="text-base font-bold text-slate-900 mb-6">Tracking History</h2>
            <ol className="relative space-y-6 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {STEPS.map((step) => {
                let ev = null;
                let state = 'pending';
                let title = step.title;

                if (step.key === 'FINAL') {
                  if (isApproved) {
                    ev = eventsByStatus.get('APPROVED');
                    state = 'approved';
                    title = 'Final Decision — Approved';
                  } else if (isRejected) {
                    ev = eventsByStatus.get('REJECTED');
                    state = 'rejected';
                    title = 'Final Decision — Rejected';
                  }
                } else {
                  ev = eventsByStatus.get(step.key);
                  const stepIdx = statusOrder.indexOf(step.key);
                  if (ev) {
                    state = 'done';
                  } else if (!isRejected && !isApproved && currentIdx === stepIdx) {
                    state = 'active';
                  } else if (isRejected || isApproved) {
                    state = 'skipped';
                  }
                }

                return (
                  <li key={step.key} className="relative flex gap-4">
                    <div
                      className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${
                        state === 'approved' || state === 'done'
                          ? 'border-welfare-green bg-welfare-greenSoft text-welfare-green'
                          : state === 'rejected'
                          ? 'border-red-600 bg-red-50 text-red-600'
                          : state === 'active'
                          ? 'border-navy bg-blue-50 text-navy'
                          : 'border-slate-200 bg-white text-slate-400'
                      }`}
                    >
                      {state === 'approved' || state === 'done' ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : state === 'rejected' ? (
                        <XCircle className="h-4 w-4" />
                      ) : (
                        <Clock className="h-4 w-4" />
                      )}
                    </div>
                    <div className="pt-0.5 space-y-0.5">
                      <div
                        className={`text-sm font-bold ${
                          state === 'rejected'
                            ? 'text-red-700'
                            : state === 'approved' || state === 'done'
                            ? 'text-slate-900'
                            : 'text-slate-500'
                        }`}
                      >
                        {title}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500">
                        {ev
                          ? new Date(ev.created_at).toLocaleString('en-IN')
                          : state === 'skipped'
                          ? 'No recorded event'
                          : 'Pending'}
                      </div>
                      <p className="text-xs text-slate-600">
                        {ev?.remark || step.fallbackDesc}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Full chronological audit log */}
            {events.length > 0 && (
              <div className="mt-8 border-t border-slate-100 pt-5 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Recorded Events Log ({events.length})
                </h3>
                <ul className="space-y-2 text-xs">
                  {events.map((ev) => (
                    <li key={ev.id} className="flex flex-wrap justify-between gap-2 rounded bg-slate-50 px-3 py-2 border border-slate-100">
                      <div>
                        <span className="font-bold text-slate-800">{ev.title}</span>
                        {ev.remark && <span className="text-slate-600"> — {ev.remark}</span>}
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(ev.created_at).toLocaleString('en-IN')}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Right column: Info + Documents */}
          <aside className="lg:col-span-5 space-y-5">
            <div className="rounded-md border border-welfare-line bg-white p-5 shadow-card space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Application Info</h2>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Submitted On</dt>
                  <dd className="font-semibold text-slate-800">
                    {new Date(app.submitted_at).toLocaleDateString('en-IN')}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Last Updated</dt>
                  <dd className="font-semibold text-slate-800">
                    {new Date(app.updated_at).toLocaleDateString('en-IN')}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Scheme Deadline</dt>
                  <dd className="font-semibold text-slate-800">
                    {app.scheme_deadline ? String(app.scheme_deadline).slice(0, 10) : 'No fixed deadline'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Uploaded (Required)</dt>
                  <dd className="font-bold text-navy">{readiness.uploadedCount ?? readiness.completedRequired} of {readiness.requiredCount}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Verified by Reviewer</dt>
                  <dd className="font-bold text-welfare-green">{readiness.verifiedCount ?? 0} of {readiness.requiredCount}</dd>
                </div>
                {(readiness.flaggedCount || 0) > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-red-600">Flagged for Correction</dt>
                    <dd className="font-bold text-red-700">{readiness.flaggedCount}</dd>
                  </div>
                )}
                {lastUpdated && (
                  <div className="flex justify-between">
                    <dt className="text-slate-400">Last Checked</dt>
                    <dd className="text-slate-500">{lastUpdated.toLocaleTimeString('en-IN')}</dd>
                  </div>
                )}
              </dl>
              <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-welfare-green transition-all"
                  style={{ width: `${readiness.readinessPercent}%` }}
                />
              </div>
            </div>

            <div className="rounded-md border border-welfare-line bg-white p-5 shadow-card space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Checklist & Uploaded Documents</h2>

              {uploadError && (
                <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
                  {uploadError}
                </div>
              )}

              <div className="space-y-2.5">
                {readiness.checklist.map((item) => (
                  <div
                    key={item.docKey}
                    className="rounded border border-slate-200 bg-slate-50 p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs">
                        <div className="font-bold text-slate-800">{item.name}</div>
                        <div className="text-[11px] text-slate-500">{item.howToObtain}</div>
                      </div>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          item.uploaded
                            ? 'bg-welfare-greenSoft text-welfare-green'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {item.uploaded ? item.uploadedDoc.reviewStatus : 'Missing'}
                      </span>
                    </div>

                    {item.uploaded ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <a
                          href={api.getDocumentDownloadUrl(app.id, item.uploadedDoc.id)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-navy hover:underline"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {item.uploadedDoc.fileName} (Download sample)
                        </a>
                        {!isApproved && !isRejected && (
                          <button
                            type="button"
                            onClick={() => {
                              setPendingDocKey(item.docKey);
                              fileInputRef.current?.click();
                            }}
                            className="text-[10px] font-semibold text-slate-600 hover:text-navy hover:underline"
                          >
                            Replace
                          </button>
                        )}
                      </div>
                    ) : !isApproved && !isRejected ? (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={uploadingKey === item.docKey}
                          onClick={() => attachSampleDoc(item.docKey)}
                          className="inline-flex items-center gap-1 rounded bg-navy px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-navy-light disabled:opacity-50"
                        >
                          {uploadingKey === item.docKey ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Upload className="h-3 w-3" />
                          )}
                          Supply sample
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingDocKey(item.docKey);
                            fileInputRef.current?.click();
                          }}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Upload file
                        </button>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400">Read-only (finalized)</div>
                    )}
                  </div>
                ))}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) attachSampleDoc(pendingDocKey, file, true);
                  e.target.value = '';
                }}
              />

              {documents.length === 0 && (
                <p className="text-center text-xs text-slate-500">
                  No documents uploaded yet. Use &ldquo;Supply sample&rdquo; above to complete the demo checklist.
                </p>
              )}
            </div>

            {(isApproved || isRejected) && (
              <Link
                to={`/schemes/${app.scheme_slug}`}
                className="flex w-full items-center justify-center gap-2 rounded bg-welfare-green px-4 py-2.5 text-xs font-bold text-white hover:bg-welfare-greenHover transition"
              >
                Start another application
              </Link>
            )}

            <Link
              to={`/schemes/${app.scheme_slug}`}
              className="flex w-full items-center justify-center gap-2 rounded border border-slate-300 bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-200 transition"
            >
              <FileText className="h-4 w-4" /> View Scheme Details
            </Link>
          </aside>
        </div>
      </div>
    </PublicLayout>
  );
}
