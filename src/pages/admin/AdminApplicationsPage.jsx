import React, { useEffect, useState, useCallback } from 'react';
import { Search, Eye, Download, CheckCircle2, XCircle, Loader2, RefreshCw, X } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { ApplicationStatusBadge } from '../../components/StatusBadge.jsx';
import { api } from '../../services/api.js';

export default function AdminApplicationsPage() {
  const [apps, setApps] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Review modal state
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [remark, setRemark] = useState('');
  const [deciding, setDeciding] = useState(false);
  const [decisionError, setDecisionError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.adminApplications({ status: statusFilter, search });
      setApps(data || []);
    } catch (err) {
      setError(err.message || 'Failed to load application queue.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  // Refresh queue when returning to browser window and poll every 15s while tab is visible
  useEffect(() => {
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, 15000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(id);
    };
  }, [load]);

  const openReview = async (appRow) => {
    setSelected(appRow);
    setRemark('');
    setDecisionError('');
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await api.getApplication(appRow.id);
      setDetail(res);
    } catch (err) {
      setDecisionError(err.message || 'Could not load application details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDecision = async (nextStatus) => {
    if (!selected) return;
    if (remark.trim().length < 3) {
      setDecisionError('Please enter a clear reason or remark (at least 3 characters) before recording a decision.');
      return;
    }
    setDeciding(true);
    setDecisionError('');
    try {
      await api.adminDecideApplication(selected.id, {
        status: nextStatus,
        remark: remark.trim(),
        expectedVersion: detail?.application?.version || selected?.version,
      });
      setSelected(null);
      await load();
    } catch (err) {
      setDecisionError(err.message || 'Could not record decision.');
      if (err.status === 409) {
        const fresh = await api.getApplication(selected.id).catch(() => null);
        if (fresh) setDetail(fresh);
      }
    } finally {
      setDeciding(false);
    }
  };

  const updateDocReview = async (docId, review_status) => {
    if (!selected) return;
    try {
      await api.adminReviewDocument(selected.id, docId, review_status);
      const refreshed = await api.getApplication(selected.id);
      setDetail(refreshed);
    } catch (err) {
      setDecisionError(err.message || 'Failed to update document status.');
    }
  };

  return (
    <AdminLayout title="Yojana Setu Admin Review Console">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold text-navy">Application Management</h2>
            <div className="text-xs text-slate-500 mt-0.5">
              Yojana Setu review queue — inspect sample documents and record dated decisions with remarks. Private external trackers never appear here.
            </div>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Queue
          </button>
        </div>

        {/* Search + Filter bar */}
        <div className="rounded-md border border-welfare-line bg-white p-3.5 shadow-card flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by reference ID, applicant, or scheme..."
              className="w-full rounded border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-navy focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-navy focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="DOCUMENT_VERIFICATION">Document Verification</option>
            <option value="CORRECTION_REQUIRED">Correction Requested</option>
            <option value="DEPARTMENT_REVIEW">Yojana Setu Review</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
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
                  <th className="px-5 py-3">Application ID</th>
                  <th className="px-5 py-3">Applicant</th>
                  <th className="px-5 py-3">Programme</th>
                  <th className="px-5 py-3">Documents</th>
                  <th className="px-5 py-3">Submitted</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                      Loading review queue...
                    </td>
                  </tr>
                ) : apps.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                      No applications found matching the current filter.
                    </td>
                  </tr>
                ) : (
                  apps.map((app) => (
                    <tr key={app.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5 font-mono font-bold text-navy">{app.reference_number}</td>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{app.applicant_name}</div>
                        <div className="text-[11px] text-slate-500">{app.applicant_email}</div>
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-800">
                        <div>{app.scheme_title}</div>
                      </td>
                      <td className="px-5 py-3.5 text-[11px] font-semibold text-slate-600">
                        {app.uploaded_docs_count ?? 0}/{app.required_docs_count ?? 0} uploaded
                        <div className="text-[10px] text-welfare-green">
                          {app.verified_docs_count ?? 0} verified
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-500">
                        {new Date(app.submitted_at).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-5 py-3.5">
                        <ApplicationStatusBadge status={app.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openReview(app)}
                          className="inline-flex items-center gap-1 rounded border border-navy/25 bg-blue-50 px-3 py-1.5 text-xs font-bold text-navy hover:bg-blue-100"
                        >
                          <Eye className="h-3.5 w-3.5" /> Review
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Review Modal (matching res/application_review.png) */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deciding) setSelected(null);
          }}
        >
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-lg bg-white shadow-elevated">
            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-lg font-extrabold text-navy">Application Review</h3>
                <div className="font-mono text-xs text-slate-500 mt-0.5">
                  Ref: {selected.reference_number}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close review modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Applicant</div>
                  <div className="font-bold text-slate-900 mt-0.5">{selected.applicant_name}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Contact</div>
                  <div className="font-medium text-slate-700 mt-0.5">{selected.applicant_email}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Scheme</div>
                  <div className="font-bold text-navy mt-0.5">{selected.scheme_title}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Submitted On</div>
                  <div className="font-medium text-slate-700 mt-0.5">
                    {new Date(selected.submitted_at).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Current Status:</span>
                <ApplicationStatusBadge status={selected.status} />
              </div>

              {selected.applicant_note && (
                <div className="rounded bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                  <strong>Applicant note:</strong> {selected.applicant_note}
                </div>
              )}

              {/* Sample Documents Review */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Uploaded Sample Documents
                </div>
                {detailLoading ? (
                  <div className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading documents...
                  </div>
                ) : detail?.documents?.length ? (
                  <div className="space-y-2">
                    {detail.documents.map((doc) => {
                      const isSuperseded = doc.is_current === false;
                      const isFinalized = selected.status === 'APPROVED' || selected.status === 'REJECTED';
                      return (
                      <div
                        key={doc.id}
                        className={`rounded border px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                          isSuperseded ? 'border-slate-200 bg-slate-100/70 opacity-75' : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <div>
                          <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                            <span>{doc.doc_name}</span>
                            {isSuperseded && (
                              <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600">
                                Superseded
                              </span>
                            )}
                          </div>
                          <a
                            href={api.getDocumentDownloadUrl(selected.id, doc.id)}
                            className="inline-flex items-center gap-1 text-[11px] text-navy hover:underline"
                          >
                            <Download className="h-3 w-3" /> {doc.file_name}
                          </a>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                            {isSuperseded ? 'SUPERSEDED' : doc.review_status}
                          </span>
                          {!isSuperseded && !isFinalized && (
                            <>
                              <button
                                type="button"
                                onClick={() => updateDocReview(doc.id, 'VERIFIED')}
                                className="rounded bg-welfare-greenSoft px-2 py-1 text-[10px] font-bold text-welfare-green hover:bg-green-100"
                              >
                                Verify
                              </button>
                              <button
                                type="button"
                                onClick={() => updateDocReview(doc.id, 'ISSUE_NOTED')}
                                className="rounded bg-red-50 px-2 py-1 text-[10px] font-bold text-red-700 hover:bg-red-100"
                              >
                                Flag
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-xs text-slate-500">No sample documents uploaded yet.</div>
                )}
              </div>

              {/* Admin Remarks */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Admin Remarks / Decision Reason *
                </label>
                <textarea
                  rows={3}
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  placeholder="Provide a clear reason visible to the citizen on their timeline..."
                  className="w-full rounded border border-slate-300 px-3 py-2 text-xs focus:border-navy focus:outline-none"
                />
              </div>

              {decisionError && (
                <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {decisionError}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-6 py-3.5">
              <button
                type="button"
                disabled={deciding || selected.status === 'APPROVED' || selected.status === 'REJECTED'}
                onClick={() => handleDecision('DOCUMENT_VERIFICATION')}
                className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
              >
                Verify Docs
              </button>
              <button
                type="button"
                disabled={deciding || selected.status === 'APPROVED' || selected.status === 'REJECTED'}
                onClick={() => handleDecision('CORRECTION_REQUIRED')}
                className="rounded border border-orange-300 bg-orange-50 px-3 py-2 text-xs font-bold text-orange-900 hover:bg-orange-100 disabled:opacity-50"
              >
                Request Correction
              </button>
              <button
                type="button"
                disabled={deciding || selected.status === 'APPROVED' || selected.status === 'REJECTED'}
                onClick={() => handleDecision('DEPARTMENT_REVIEW')}
                className="rounded border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-900 hover:bg-indigo-100 disabled:opacity-50"
              >
                Yojana Setu Review
              </button>
              <button
                type="button"
                disabled={deciding || selected.status === 'APPROVED' || selected.status === 'REJECTED'}
                onClick={() => handleDecision('REJECTED')}
                className="inline-flex items-center gap-1 rounded bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" /> Reject
              </button>
              <button
                type="button"
                disabled={
                  deciding ||
                  selected.status === 'APPROVED' ||
                  selected.status === 'REJECTED' ||
                  !detail?.readiness?.allRequiredVerified
                }
                onClick={() => handleDecision('APPROVED')}
                title={!detail?.readiness?.allRequiredVerified ? 'Requires all mandatory sample documents individually VERIFIED with zero flags and Yojana Setu Review stage' : 'Approve application'}
                className="inline-flex items-center gap-1 rounded bg-welfare-green px-3.5 py-2 text-xs font-bold text-white hover:bg-welfare-greenHover disabled:opacity-50"
              >
                {deciding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                Approve
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
