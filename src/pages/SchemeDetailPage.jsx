import React, { useEffect, useState, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Share2,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  XCircle,
  FileText,
  ArrowLeft,
  Loader2,
  Check,
  RefreshCw,
  MapPin,
  Eye,
  EyeOff,
  Trash2,
  BookmarkCheck,
} from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import ExplainModal from '../components/ExplainModal.jsx';
import { CategoryChip, EligibilityBadge, MethodBadge, SourceStatusBadge, TopicChip } from '../components/StatusBadge.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';
import { api } from '../services/api.js';

function getDomain(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

export default function SchemeDetailPage() {
  const { idOrSlug } = useParams();
  const { user } = useAuth();
  const { lang, t, formatDate } = useLanguage();
  const navigate = useNavigate();

  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('benefits');
  const [copied, setCopied] = useState(false);

  // Sample checklist toggle for INTERNAL submission
  const [selectedSampleDocs, setSelectedSampleDocs] = useState({});
  const [savedCheckedKeys, setSavedCheckedKeys] = useState([]);
  const [applicantNote, setApplicantNote] = useState('');
  const [demoFiles, setDemoFiles] = useState({}); // { [docKey]: File }
  const [demoFileErrors, setDemoFileErrors] = useState({});
  const [demoProfile, setDemoProfile] = useState({ display_name: '', age: '', annual_income: '', gender: '', is_farmer: '' });
  const [existingLink, setExistingLink] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [applyError, setApplyError] = useState('');

  // Private External Portal Tracker state (for EXTERNAL schemes)
  const [extTracker, setExtTracker] = useState(null);
  const [extRefInput, setExtRefInput] = useState('');
  const [extNoteInput, setExtNoteInput] = useState('');
  const [showExtRef, setShowExtRef] = useState(false);
  const [trackerBusy, setTrackerBusy] = useState(false);
  const [trackerMsg, setTrackerMsg] = useState('');

  // Explain modal state
  const [explainOpen, setExplainOpen] = useState(false);
  const [explainData, setExplainData] = useState(null);
  const [explainLoading, setExplainLoading] = useState(false);
  const [explainError, setExplainError] = useState('');

  const loadScheme = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getScheme(idOrSlug, lang);
      setPayload(res);
      setExtTracker(res.externalTracker || null);
      setExtRefInput(res.externalTracker?.external_reference || '');
      setExtNoteInput(res.externalTracker?.note || '');
      setSavedCheckedKeys(res.savedChecklist || []);
    } catch (err) {
      setError(err.message || 'Unable to load scheme details.');
    } finally {
      setLoading(false);
    }
  }, [idOrSlug, lang]);

  useEffect(() => {
    loadScheme();
  }, [loadScheme]);

  const handleOpenExplain = async () => {
    if (!payload?.scheme) return;
    setExplainOpen(true);
    setExplainLoading(true);
    setExplainError('');
    try {
      const res = await api.explainScheme(payload.scheme.id, lang);
      setExplainData(res);
    } catch (err) {
      setExplainError(err.message || 'Failed to generate explanation.');
    } finally {
      setExplainLoading(false);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const toggleSavedChecklist = async (docKey) => {
    const next = savedCheckedKeys.includes(docKey)
      ? savedCheckedKeys.filter((k) => k !== docKey)
      : [...savedCheckedKeys, docKey];
    setSavedCheckedKeys(next);
    if (user?.role === 'CITIZEN' && payload?.scheme) {
      try {
        await api.saveChecklist(payload.scheme.slug, next);
      } catch {
        // leave local state intact
      }
    }
  };

  const handleUpdateTracker = async (nextStatus, extra = {}) => {
    if (!user || user.role !== 'CITIZEN' || !payload?.scheme) return;
    setTrackerBusy(true);
    setTrackerMsg('');
    try {
      const saved = await api.saveExternalTracker(payload.scheme.slug, {
        tracker_status: nextStatus,
        external_reference: extra.external_reference !== undefined ? extra.external_reference : extRefInput || null,
        note: extra.note !== undefined ? extra.note : extNoteInput || null,
      });
      setExtTracker(saved);
      setTrackerMsg(
        lang === 'mr'
          ? 'वैयक्तिक नोंद जतन झाली (ही सरकारी मंजुरी नाही).'
          : 'Personal note saved privately (not submitted to any government department).'
      );
    } catch (err) {
      setTrackerMsg(err.message || 'Could not update tracker.');
    } finally {
      setTrackerBusy(false);
    }
  };

  const handleDeleteTracker = async () => {
    if (!payload?.scheme) return;
    setTrackerBusy(true);
    try {
      await api.deleteExternalTracker(payload.scheme.slug);
      setExtTracker(null);
      setExtRefInput('');
      setExtNoteInput('');
      setTrackerMsg(lang === 'mr' ? 'वैयक्तिक नोंद काढून टाकली.' : 'Personal tracker removed.');
    } finally {
      setTrackerBusy(false);
    }
  };

  const ALLOWED_EXT_MIME = ['application/pdf', 'image/png', 'image/jpeg', 'text/plain'];
  const MAX_DEMO_FILE_BYTES = 500 * 1024;

  const handleSelectDemoFile = (docKey, file) => {
    setApplyError('');
    if (!file) return;
    if (!ALLOWED_EXT_MIME.includes(file.type) && !/\.(pdf|png|jpg|jpeg|txt)$/i.test(file.name)) {
      setDemoFileErrors((p) => ({
        ...p,
        [docKey]: lang === 'mr' ? 'फक्त PDF, PNG, JPG किंवा TXT फाईल निवडा.' : 'Only PDF, PNG, JPG, or TXT sample files are accepted.',
      }));
      return;
    }
    if (file.size === 0 || file.size > MAX_DEMO_FILE_BYTES) {
      setDemoFileErrors((p) => ({
        ...p,
        [docKey]: lang === 'mr' ? 'फाईल रिकामी नसावी व कमाल आकार 500 KB असावा.' : 'File must be between 1 byte and 500 KB.',
      }));
      return;
    }
    setDemoFileErrors((p) => ({ ...p, [docKey]: '' }));
    setDemoFiles((p) => ({ ...p, [docKey]: file }));
    // Clear placeholder toggle when a real sample file is selected
    setSelectedSampleDocs((p) => ({ ...p, [docKey]: false }));
  };

  const applyFictionalDemoSample = (schemeObj) => {
    const ruleFields = new Set((schemeObj?.rules || []).map((r) => r.field));
    setDemoProfile({
      display_name: 'Sample Applicant',
      age: schemeObj?.slug === 'setu-demo-senior' ? '64' : '20',
      annual_income: '240000',
      gender: ruleFields.has('gender') ? 'FEMALE' : '',
      is_farmer: ruleFields.has('is_farmer') ? 'true' : '',
    });
  };

  const handleApplyInternal = async () => {
    if (!user) {
      navigate('/citizen/login', { state: { from: `/schemes/${idOrSlug}` } });
      return;
    }
    if (user.role === 'ADMIN') {
      setApplyError(
        lang === 'mr'
          ? 'प्रशासक खात्यावरून नागरिक अर्ज करता येत नाही. कृपया नागरिक खाते वापरा.'
          : 'Admin accounts cannot submit citizen applications. Use a Citizen session.'
      );
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    setApplyError('');
    setExistingLink(null);
    try {
      const fd = new FormData();
      fd.append('schemeId', payload.scheme.id);
      if (applicantNote.trim()) fd.append('applicantNote', applicantNote.trim());

      const cleanedDemoProfile = {
        ...(demoProfile.display_name.trim() ? { display_name: demoProfile.display_name.trim() } : {}),
        ...(demoProfile.age !== '' ? { age: Number(demoProfile.age) } : {}),
        ...(demoProfile.annual_income !== '' ? { annual_income: Number(demoProfile.annual_income) } : {}),
        ...(demoProfile.gender ? { gender: demoProfile.gender } : {}),
        ...(demoProfile.is_farmer !== '' ? { is_farmer: demoProfile.is_farmer === 'true' } : {}),
      };
      if (Object.keys(cleanedDemoProfile).length > 0) {
        fd.append('demoProfile', JSON.stringify(cleanedDemoProfile));
      }

      const fileKeys = [];
      for (const [docKey, file] of Object.entries(demoFiles)) {
        if (file) {
          fd.append(`file_${docKey}`, file);
          fileKeys.push(docKey);
        }
      }

      const sampleDocuments = Object.entries(selectedSampleDocs)
        .filter(([docKey, checked]) => checked && !demoFiles[docKey])
        .map(([docKey]) => ({ docKey, fileName: `sample-${docKey}.txt` }));
      if (sampleDocuments.length > 0) {
        fd.append('sampleDocuments', JSON.stringify(sampleDocuments));
      }

      const res = await api.createApplication(fd, { isFormData: true });
      navigate(`/applications/${res.id}`);
    } catch (err) {
      if (err.status === 409 && err.payload?.existingApplication?.id) {
        setExistingLink(err.payload.existingApplication);
        setApplyError(err.message || 'You have already submitted an application for this programme.');
        return;
      }
      setApplyError(err.message || 'Could not submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="h-64 rounded-md border border-welfare-line bg-white animate-pulse" />
        </div>
      </PublicLayout>
    );
  }

  if (error || !payload?.scheme) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-3xl px-4 py-12">
          <div className="rounded-md border border-red-200 bg-red-50 p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm font-medium text-red-700">{error || 'Scheme not found.'}</div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={loadScheme}
                className="inline-flex items-center gap-1 rounded bg-red-700 px-3 py-1.5 text-xs font-bold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" /> {t('retry')}
              </button>
              <Link to="/schemes" className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700">
                {t('viewSchemes')}
              </Link>
            </div>
          </div>
        </div>
      </PublicLayout>
    );
  }

  const { scheme, eligibility, existingApplication, previousFinalApplication } = payload;
  const requiredDocs = (scheme.documents || []).filter((d) => d.is_required);
  const method = scheme.application_method || 'EXTERNAL';
  const hasSecondaryOffline = scheme.secondary_method === 'OFFLINE';

  const checklistCheckedCount =
    method === 'INTERNAL'
      ? requiredDocs.filter((d) => selectedSampleDocs[d.doc_key] || demoFiles[d.doc_key]).length
      : requiredDocs.filter((d) => savedCheckedKeys.includes(d.doc_key)).length;
  const readinessPct =
    requiredDocs.length === 0 ? 100 : Math.round((checklistCheckedCount / requiredDocs.length) * 100);

  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <Link
          to="/schemes"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {t('allSchemes')}
        </Link>

        {/* Header card */}
        <div className="rounded-md border border-welfare-line border-t-4 border-t-welfare-green bg-white p-6 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryChip category={scheme.canonical_category || scheme.category} />
              <TopicChip topic={scheme.topic_label} />
              <MethodBadge method={method} secondaryMethod={scheme.secondary_method} />
              {scheme.source_status && <SourceStatusBadge status={scheme.source_status} />}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy">{scheme.title}</h1>
            <p className="text-xs text-slate-500">
              {scheme.responsible_org || scheme.ministry || (method === 'INTERNAL' ? 'Yojana Setu' : '')}
              {scheme.jurisdiction ? ` · ${scheme.jurisdiction}` : ''}
              {scheme.application_cycle ? ` · ${scheme.application_cycle}` : ''}
              {scheme.last_checked_at ? ` · ${lang === 'mr' ? 'शेवटची तपासणी:' : 'Last reviewed:'} ${formatDate(scheme.last_checked_at)}` : ''}
            </p>
            {scheme.translationFallback && lang === 'mr' && (
              <p className="text-[11px] font-medium text-amber-800">
                मराठी भाषांतर अद्याप उपलब्ध नसल्याने मूळ इंग्रजी मजकूर दाखवला आहे.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenExplain}
              className="inline-flex items-center gap-2 rounded-md border border-purple-200 bg-purple-50 px-4 py-2.5 text-xs font-bold text-purple-800 hover:bg-purple-100 transition"
            >
              <Sparkles className="h-4 w-4 text-purple-600" />
              {lang === 'mr' ? 'सोपे स्पष्टीकरण' : 'Explain'}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copied ? <Check className="h-4 w-4 text-welfare-green" /> : <Share2 className="h-4 w-4" />}
              {copied ? (lang === 'mr' ? 'कॉपी झाले' : 'Copied') : (lang === 'mr' ? 'शेअर' : 'Share')}
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Tabs */}
          <div className="lg:col-span-8 rounded-md border border-welfare-line bg-white shadow-card overflow-hidden">
            <div className="grid grid-cols-3 border-b border-welfare-line text-center text-xs font-bold uppercase tracking-wide">
              {[
                { key: 'benefits', label: lang === 'mr' ? 'लाभ' : 'Benefits' },
                { key: 'eligibility', label: lang === 'mr' ? 'पात्रता' : 'Eligibility' },
                { key: 'documents', label: lang === 'mr' ? 'कागदपत्रे' : 'Documents' },
              ].map((tb) => (
                <button
                  key={tb.key}
                  type="button"
                  onClick={() => setTab(tb.key)}
                  className={`py-3.5 transition ${tab === tb.key ? 'bg-navy text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                >
                  {tb.label}
                </button>
              ))}
            </div>

            <div className="p-6 space-y-5">
              {tab === 'benefits' && (
                <>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">{lang === 'mr' ? 'योजनेचा सारांश' : 'Scheme Overview'}</h2>
                    <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{scheme.summary}</p>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{lang === 'mr' ? 'मुख्य लाभ' : 'Key Benefits'}</h3>
                    <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{scheme.benefits}</p>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{lang === 'mr' ? 'अर्ज कसा करावा' : 'How to Apply'}</h3>
                    <p className="mt-1.5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">{scheme.apply_steps}</p>
                  </div>
                  {(method === 'OFFLINE' || hasSecondaryOffline) && scheme.offline_office_type && (
                    <div className="rounded-md border border-amber-200 bg-amber-50 p-4 space-y-1.5 text-xs text-amber-950">
                      <div className="flex items-center gap-1.5 font-bold">
                        <MapPin className="h-4 w-4 text-amber-700 shrink-0" />
                        {t('viewWhereHow')}: {scheme.offline_office_type}
                      </div>
                      <p className="leading-relaxed">{scheme.offline_instructions}</p>
                      {scheme.office_contact && (
                        <p className="text-[11px] font-medium text-amber-900">
                          <strong>{lang === 'mr' ? 'कार्यालय संपर्क:' : 'Office contact:'}</strong> {scheme.office_contact}
                        </p>
                      )}
                      {scheme.locator_url && (
                        <a href={scheme.locator_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-navy hover:underline pt-1">
                          <ExternalLink className="h-3 w-3" /> {lang === 'mr' ? 'अधिकृत कार्यालय माहिती' : 'Official Office Info / Locator'}
                        </a>
                      )}
                    </div>
                  )}
                </>
              )}

              {tab === 'eligibility' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-slate-900">{lang === 'mr' ? 'पात्रतेच्या अटी' : 'Eligibility Criteria'}</h2>
                    {eligibility && <EligibilityBadge status={eligibility.status} />}
                  </div>

                  {eligibility ? (
                    <ul className="space-y-2.5">
                      {eligibility.reasons.map((r, idx) => (
                        <li
                          key={idx}
                          className={`rounded border p-3 text-xs flex items-start gap-2.5 ${
                            r.outcome === 'PASS'
                              ? 'border-welfare-greenBorder bg-welfare-greenSoft/60 text-slate-800'
                              : r.outcome === 'UNKNOWN'
                              ? 'border-amber-200 bg-amber-50 text-slate-800'
                              : 'border-red-200 bg-red-50 text-slate-800'
                          }`}
                        >
                          {r.outcome === 'PASS' ? (
                            <CheckCircle2 className="h-4 w-4 text-welfare-green shrink-0 mt-0.5" />
                          ) : r.outcome === 'UNKNOWN' ? (
                            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="font-bold">{r.label}</div>
                            <div className="mt-0.5 text-slate-600">{r.reason}</div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <ul className="space-y-2.5">
                      {(scheme.rules || []).map((r) => (
                        <li key={r.id} className="rounded border border-slate-200 bg-slate-50 p-3 text-xs">
                          <div className="font-bold text-navy">{r.label}</div>
                          {r.explanation && <div className="mt-0.5 text-slate-600">{r.explanation}</div>}
                        </li>
                      ))}
                    </ul>
                  )}
                  <Link
                    to={`/eligibility?scheme=${encodeURIComponent(scheme.slug)}`}
                    className="inline-flex items-center gap-1.5 rounded bg-welfare-green px-4 py-2 text-xs font-bold text-white hover:bg-welfare-greenHover"
                  >
                    {t('checkEligibility')} →
                  </Link>
                </div>
              )}

              {tab === 'documents' && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">{lang === 'mr' ? 'आवश्यक कागदपत्रांची यादी' : 'Required Document Checklist'}</h2>
                    <p className="text-xs text-slate-500">
                      {lang === 'mr'
                        ? `कागदपत्र तयारी: ${readinessPct}% (ही पात्रतेपेक्षा वेगळी आहे). कधीही खरी ओळखपत्रे अपलोड करू नका.`
                        : `Checklist readiness (${readinessPct}%) is tracked separately from eligibility. Never upload real identity documents.`}
                    </p>
                  </div>
                  <div className="space-y-3">
                    {(scheme.documents || []).map((doc) => {
                      const isChecked =
                        method === 'INTERNAL'
                          ? Boolean(selectedSampleDocs[doc.doc_key])
                          : savedCheckedKeys.includes(doc.doc_key);
                      return (
                        <div key={doc.id} className="rounded-md border border-welfare-line bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-2.5">
                            <FileText className="h-4 w-4 text-navy shrink-0 mt-0.5" />
                            <div>
                              <div className="text-xs font-bold text-slate-900">
                                {doc.name}{' '}
                                <span className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${doc.is_required ? 'bg-red-50 text-red-700' : 'bg-slate-200 text-slate-600'}`}>
                                  {doc.is_required ? (lang === 'mr' ? 'आवश्यक' : 'Required') : (lang === 'mr' ? 'पर्यायी' : 'Optional')}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-slate-600">{doc.how_to_obtain}</p>
                            </div>
                          </div>
                          {method === 'INTERNAL' && !existingApplication && user?.role === 'CITIZEN' ? (
                            <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                              <div className="flex flex-wrap gap-2">
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-welfare-greenBorder bg-white px-2.5 py-1.5 text-[11px] font-semibold text-welfare-green hover:bg-welfare-greenSoft">
                                  <input
                                    type="file"
                                    accept=".pdf,.png,.jpg,.jpeg,.txt"
                                    className="hidden"
                                    onChange={(e) => {
                                      handleSelectDemoFile(doc.doc_key, e.target.files?.[0]);
                                      e.target.value = '';
                                    }}
                                  />
                                  {demoFiles[doc.doc_key]
                                    ? (lang === 'mr' ? 'फाईल बदला' : 'Replace file')
                                    : (lang === 'mr' ? 'नमुना फाईल निवडा' : 'Choose sample file')}
                                </label>
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-navy hover:bg-blue-50">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(selectedSampleDocs[doc.doc_key]) && !demoFiles[doc.doc_key]}
                                    onChange={() => {
                                      const next = !(selectedSampleDocs[doc.doc_key] && !demoFiles[doc.doc_key]);
                                      setSelectedSampleDocs((p) => ({ ...p, [doc.doc_key]: next }));
                                      if (next) setDemoFiles((p) => ({ ...p, [doc.doc_key]: undefined }));
                                    }}
                                    className="accent-navy"
                                  />
                                  {lang === 'mr' ? 'तयार नमुना' : 'Generated sample'}
                                </label>
                              </div>
                              {demoFiles[doc.doc_key] && (
                                <div className="flex items-center gap-2 text-[10px] text-welfare-green font-semibold">
                                  <span>{demoFiles[doc.doc_key].name} ({Math.max(1, Math.round(demoFiles[doc.doc_key].size / 1024))} KB)</span>
                                  <button
                                    type="button"
                                    onClick={() => setDemoFiles((p) => ({ ...p, [doc.doc_key]: undefined }))}
                                    className="text-red-600 hover:underline"
                                  >
                                    {lang === 'mr' ? 'काढा' : 'Remove'}
                                  </button>
                                </div>
                              )}
                              {demoFileErrors[doc.doc_key] && (
                                <div className="text-[10px] font-semibold text-red-600">{demoFileErrors[doc.doc_key]}</div>
                              )}
                            </div>
                          ) : (
                            <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSavedChecklist(doc.doc_key)}
                                className="accent-welfare-green"
                              />
                              {lang === 'mr' ? 'तयार आहे' : 'Ready'}
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Routing Action Sidebar */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="rounded-md border border-welfare-line bg-white p-5 shadow-card space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'mr' ? 'पुढील पायरी' : 'Where to Apply'}
              </h2>

              {eligibility && (
                <div className="space-y-1.5">
                  <EligibilityBadge status={eligibility.status} />
                  <p className="text-xs text-slate-600">{eligibility.summary}</p>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>{lang === 'mr' ? 'कागदपत्र तयारी' : 'Checklist Readiness'}</span>
                  <span>{readinessPct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full rounded-full bg-welfare-green transition-all" style={{ width: `${readinessPct}%` }} />
                </div>
              </div>

              {/* CASE A: EXTERNAL OFFICIAL PORTAL */}
              {method === 'EXTERNAL' && (
                <div className="space-y-3 border-t border-slate-100 pt-4">
                  {scheme.enrolment_status === 'CLOSED' ? (
                    <div className="rounded border border-red-200 bg-red-50 p-3 text-xs text-red-800 font-semibold">
                      {lang === 'mr' ? 'सध्या नोंदणी बंद आहे. अधिकृत स्रोतावर अद्यतन तपासा.' : 'Enrolment is currently marked closed. Check the official source for updates.'}
                    </div>
                  ) : scheme.application_url ? (
                    <>
                      <a
                        href={scheme.application_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if (user?.role === 'CITIZEN' && !extTracker) {
                            handleUpdateTracker('PORTAL_OPENED');
                          }
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded bg-saffron px-4 py-2.5 text-xs font-bold text-white hover:bg-saffron-hover transition"
                      >
                        {t('applyOnOfficialPortal')} ↗
                      </a>
                      <p className="text-[11px] text-slate-600 text-center">
                        {lang === 'mr' ? 'अधिकृत वेबसाइट:' : 'Destination:'}{' '}
                        <span className="font-mono font-semibold text-navy">{getDomain(scheme.application_url)}</span>
                        <br />
                        {lang === 'mr'
                          ? 'अर्ज तुम्ही संबंधित अधिकृत पोर्टलवरच पूर्ण कराल.'
                          : 'You complete and submit the application on the official portal.'}
                      </p>
                    </>
                  ) : null}

                  {scheme.tracking_url && (
                    <a
                      href={scheme.tracking_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-center gap-2 rounded border border-navy/30 bg-blue-50 px-4 py-2 text-xs font-bold text-navy hover:bg-blue-100 transition"
                    >
                      {t('trackOnOfficialPortal')} ↗
                    </a>
                  )}

                  {hasSecondaryOffline && scheme.offline_office_type && (
                    <div className="rounded border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-900">
                      <strong>{lang === 'mr' ? 'किंवा प्रत्यक्ष कार्यालय:' : 'Also available offline:'}</strong> {scheme.offline_office_type}
                    </div>
                  )}

                  {/* Optional Private Self-Reported External Tracker */}
                  {user?.role === 'CITIZEN' && (
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-navy">
                          <BookmarkCheck className="h-3.5 w-3.5" />
                          {lang === 'mr' ? 'वैयक्तिक नोंद (स्वयं-नोंदणी)' : 'Personal Tracker (Self-reported)'}
                        </div>
                        {extTracker && (
                          <button type="button" onClick={handleDeleteTracker} disabled={trackerBusy} className="text-red-600 hover:text-red-800" title="Remove tracker">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500">
                        {lang === 'mr'
                          ? 'ही नोंद फक्त तुम्हाला दिसेल. ती सरकारी विभागाकडे जात नाही किंवा प्रशासक रांगेत दिसत नाही.'
                          : 'Private to you only. Never sent to the government or admin review queue.'}
                      </p>
                      <div className="grid grid-cols-1 gap-1.5">
                        {['PREPARING', 'PORTAL_OPENED', 'SUBMITTED_EXTERNALLY'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={trackerBusy}
                            onClick={() => handleUpdateTracker(st)}
                            className={`rounded border px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                              extTracker?.tracker_status === st
                                ? 'border-welfare-green bg-welfare-greenSoft text-welfare-green'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {t(`ext_${st}`)}
                          </button>
                        ))}
                      </div>
                      <div className="space-y-1.5 pt-1">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase">
                          {lang === 'mr' ? 'अधिकृत संदर्भ क्रमांक (पर्यायी व खाजगी)' : 'Optional External Reference (private)'}
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type={showExtRef ? 'text' : 'password'}
                            value={extRefInput}
                            onChange={(e) => setExtRefInput(e.target.value)}
                            placeholder="Optional ref..."
                            className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => setShowExtRef((v) => !v)}
                            className="rounded border border-slate-300 bg-white px-2 text-slate-600"
                            aria-label="Toggle reference visibility"
                          >
                            {showExtRef ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={trackerBusy}
                          onClick={() => handleUpdateTracker(extTracker?.tracker_status || 'PREPARING')}
                          className="rounded bg-navy px-3 py-1 text-[11px] font-bold text-white hover:bg-navy-light"
                        >
                          {t('save')}
                        </button>
                      </div>
                      {trackerMsg && <div className="text-[10px] font-medium text-welfare-green">{trackerMsg}</div>}
                    </div>
                  )}
                </div>
              )}

              {/* CASE B: OFFLINE IN-PERSON */}
              {method === 'OFFLINE' && (
                <div className="space-y-3 border-t border-slate-100 pt-4">
                  <div className="rounded-md border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-amber-700" />
                      {t('viewWhereHow')}
                    </div>
                    <div className="font-semibold">{scheme.offline_office_type}</div>
                    <p className="leading-relaxed">{scheme.offline_instructions}</p>
                    {scheme.office_contact && (
                      <p className="text-[11px] font-medium text-amber-900">
                        <strong>{lang === 'mr' ? 'संपर्क:' : 'Contact:'}</strong> {scheme.office_contact}
                      </p>
                    )}
                  </div>
                  {scheme.locator_url && (
                    <a
                      href={scheme.locator_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-center gap-2 rounded bg-navy px-4 py-2.5 text-xs font-bold text-white hover:bg-navy-light"
                    >
                      {lang === 'mr' ? 'अधिकृत कार्यालय माहिती ↗' : 'Official Office Locator ↗'}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setTab('documents')}
                    className="w-full rounded border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-bold text-navy hover:bg-slate-100"
                  >
                    {lang === 'mr' ? 'कागदपत्र यादी जतन करा' : 'Review & Save Document Checklist'}
                  </button>

                  {user?.role === 'CITIZEN' && (
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-navy">
                          <BookmarkCheck className="h-3.5 w-3.5" />
                          {lang === 'mr' ? 'कार्यालय अर्ज नोंद (स्वयं-नोंदणी)' : 'In-Person Tracker (Self-reported)'}
                        </div>
                        {extTracker && (
                          <button type="button" onClick={handleDeleteTracker} disabled={trackerBusy} className="text-red-600 hover:text-red-800" title="Remove tracker">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500">
                        {lang === 'mr'
                          ? 'ही नोंद फक्त तुम्हाला दिसेल. ती सरकारी विभागाकडे जात नाही किंवा प्रशासक रांगेत दिसत नाही.'
                          : 'Private to you only. Never sent to the government or admin review queue.'}
                      </p>
                      <div className="grid grid-cols-1 gap-1.5">
                        {['PREPARING', 'SUBMITTED_EXTERNALLY'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={trackerBusy}
                            onClick={() => handleUpdateTracker(st)}
                            className={`rounded border px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                              extTracker?.tracker_status === st
                                ? 'border-welfare-green bg-welfare-greenSoft text-welfare-green'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {st === 'SUBMITTED_EXTERNALLY'
                              ? (lang === 'mr' ? 'कार्यालयात अर्ज दिला (स्वयं-नोंद)' : 'Submitted at office (self-reported)')
                              : t(`ext_${st}`)}
                          </button>
                        ))}
                      </div>
                      <div className="space-y-1.5 pt-1">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase">
                          {lang === 'mr' ? 'पावती क्रमांक (पर्यायी व खाजगी)' : 'Optional Receipt Number (private)'}
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type={showExtRef ? 'text' : 'password'}
                            value={extRefInput}
                            onChange={(e) => setExtRefInput(e.target.value)}
                            placeholder="Optional receipt..."
                            className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => setShowExtRef((v) => !v)}
                            className="rounded border border-slate-300 bg-white px-2 text-slate-600"
                            aria-label="Toggle reference visibility"
                          >
                            {showExtRef ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={trackerBusy}
                          onClick={() => handleUpdateTracker(extTracker?.tracker_status || 'PREPARING')}
                          className="rounded bg-navy px-3 py-1 text-[11px] font-bold text-white hover:bg-navy-light"
                        >
                          {t('save')}
                        </button>
                      </div>
                      {trackerMsg && <div className="text-[10px] font-medium text-welfare-green">{trackerMsg}</div>}
                    </div>
                  )}
                </div>
              )}

              {/* CASE C: INTERNAL DIRECT WORKFLOW */}
              {method === 'INTERNAL' && (
                <div className="border-t border-slate-100 pt-4 space-y-3">
                  {existingApplication ? (
                    <div className="space-y-2.5">
                      <div className="rounded border border-welfare-greenBorder bg-welfare-greenSoft p-3 text-xs text-welfare-green font-semibold">
                        {lang === 'mr' ? 'अर्ज सादर केला आहे' : 'Application submitted'}{' '}
                        (Ref: <span className="font-mono">{existingApplication.reference_number}</span>)
                      </div>
                      <Link
                        to={`/applications/${existingApplication.id}`}
                        className="flex w-full items-center justify-center rounded bg-navy px-4 py-2.5 text-xs font-bold text-white hover:bg-navy-light"
                      >
                        {t('tileTrackTitle')} →
                      </Link>
                    </div>
                  ) : (
                    <>
                      <div className="rounded border border-welfare-greenBorder bg-welfare-greenSoft px-3 py-2.5 text-[11px] font-medium text-green-950 leading-relaxed">
                        {t('demoNotice')}
                      </div>

                      {previousFinalApplication && (
                        <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-700 space-y-1">
                          <div>
                            <strong>{lang === 'mr' ? 'मागील अंतिम अर्ज:' : 'Previous finalized attempt:'}</strong>{' '}
                            <span className="font-mono">{previousFinalApplication.reference_number}</span> ({t(`app_${previousFinalApplication.status}`, previousFinalApplication.status)})
                          </div>
                          <Link to={`/applications/${previousFinalApplication.id}`} className="font-bold text-navy hover:underline">
                            {lang === 'mr' ? 'मागील निकाल पहा →' : 'View previous decision →'}
                          </Link>
                        </div>
                      )}

                      {user?.role === 'CITIZEN' && (
                        <>
                          {/* Short demo-only fictional profile inputs (does NOT copy saved personal profile!) */}
                          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-navy">
                                {lang === 'mr' ? 'अर्जदार तपशील' : 'Applicant Details'}
                              </span>
                              <button
                                type="button"
                                onClick={() => applyFictionalDemoSample(scheme)}
                                className="text-[10px] font-bold text-welfare-green hover:underline"
                              >
                                {lang === 'mr' ? 'नमुना तपशील भरा' : 'Fill sample details'}
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <label className="text-[10px] font-semibold text-slate-600 col-span-2">
                                {lang === 'mr' ? 'प्रदर्शन नाव (पर्यायी)' : 'Display Name (optional)'}
                                <input
                                  type="text"
                                  value={demoProfile.display_name}
                                  onChange={(e) => setDemoProfile((p) => ({ ...p, display_name: e.target.value }))}
                                  placeholder={lang === 'mr' ? 'उदा. नमुना विद्यार्थी' : 'e.g., Sample Student'}
                                  className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal"
                                />
                              </label>
                              <label className="text-[10px] font-semibold text-slate-600">
                                {lang === 'mr' ? 'वय' : 'Age'}
                                <input
                                  type="number"
                                  min="0"
                                  max="120"
                                  value={demoProfile.age}
                                  onChange={(e) => setDemoProfile((p) => ({ ...p, age: e.target.value }))}
                                  placeholder="e.g., 20"
                                  className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal"
                                />
                              </label>
                              {(scheme.rules || []).some((r) => r.field === 'annual_income') && (
                                <label className="text-[10px] font-semibold text-slate-600">
                                  {lang === 'mr' ? 'वार्षिक उत्पन्न (₹)' : 'Annual Income (₹)'}
                                  <input
                                    type="number"
                                    min="0"
                                    value={demoProfile.annual_income}
                                    onChange={(e) => setDemoProfile((p) => ({ ...p, annual_income: e.target.value }))}
                                    placeholder="e.g., 240000"
                                    className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal"
                                  />
                                </label>
                              )}
                              {(scheme.rules || []).some((r) => r.field === 'gender') && (
                                <label className="text-[10px] font-semibold text-slate-600 col-span-2">
                                  {lang === 'mr' ? 'लिंग' : 'Gender'}
                                  <select
                                    value={demoProfile.gender}
                                    onChange={(e) => setDemoProfile((p) => ({ ...p, gender: e.target.value }))}
                                    className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal"
                                  >
                                    <option value="">{t('unselected')}</option>
                                    <option value="FEMALE">{lang === 'mr' ? 'महिला' : 'Female'}</option>
                                    <option value="MALE">{lang === 'mr' ? 'पुरुष' : 'Male'}</option>
                                    <option value="OTHER">{lang === 'mr' ? 'इतर' : 'Other'}</option>
                                  </select>
                                </label>
                              )}
                              {(scheme.rules || []).some((r) => r.field === 'is_farmer') && (
                                <label className="text-[10px] font-semibold text-slate-600 col-span-2">
                                  {t('farmerLabel')}
                                  <select
                                    value={demoProfile.is_farmer}
                                    onChange={(e) => setDemoProfile((p) => ({ ...p, is_farmer: e.target.value }))}
                                    className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal"
                                  >
                                    <option value="">{t('unselected')}</option>
                                    <option value="true">{t('yes')}</option>
                                    <option value="false">{t('no')}</option>
                                  </select>
                                </label>
                              )}
                            </div>
                          </div>

                          {/* Inline document attachment quick summary + jump to Documents tab */}
                          <div className="rounded-md border border-slate-200 bg-white p-3 space-y-2">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-navy">
                                {lang === 'mr' ? 'नमुना कागदपत्रे' : 'Sample Documents'} ({checklistCheckedCount}/{requiredDocs.length})
                              </span>
                              <button
                                type="button"
                                onClick={() => setTab('documents')}
                                className="font-bold text-welfare-green hover:underline"
                              >
                                {lang === 'mr' ? 'फाईल निवडा / व्यवस्थापित करा' : 'Select / Manage Files'}
                              </button>
                            </div>
                            <div className="space-y-1.5">
                              {requiredDocs.map((d) => {
                                const fileObj = demoFiles[d.doc_key];
                                const usePlaceholder = Boolean(selectedSampleDocs[d.doc_key]) && !fileObj;
                                return (
                                  <div key={d.doc_key} className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] border-t border-slate-100 pt-1.5 first:border-t-0 first:pt-0">
                                    <span className="font-medium text-slate-700 truncate max-w-[160px]" title={d.name}>{d.name}</span>
                                    <div className="flex items-center gap-1.5">
                                      <label className="cursor-pointer rounded border border-welfare-greenBorder px-1.5 py-0.5 font-bold text-welfare-green hover:bg-welfare-greenSoft">
                                        <input
                                          type="file"
                                          accept=".pdf,.png,.jpg,.jpeg,.txt"
                                          className="hidden"
                                          onChange={(e) => {
                                            handleSelectDemoFile(d.doc_key, e.target.files?.[0]);
                                            e.target.value = '';
                                          }}
                                        />
                                        {fileObj ? '✓ File' : (lang === 'mr' ? '+ फाईल' : '+ File')}
                                      </label>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const next = !usePlaceholder;
                                          setSelectedSampleDocs((p) => ({ ...p, [d.doc_key]: next }));
                                          if (next) setDemoFiles((p) => ({ ...p, [d.doc_key]: undefined }));
                                        }}
                                        className={`rounded border px-1.5 py-0.5 font-bold ${
                                          usePlaceholder
                                            ? 'border-navy bg-blue-50 text-navy'
                                            : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                                        }`}
                                      >
                                        {usePlaceholder ? '✓ Sample' : (lang === 'mr' ? '+ नमुना' : '+ Sample')}
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          <textarea
                            rows={2}
                            value={applicantNote}
                            onChange={(e) => setApplicantNote(e.target.value)}
                            placeholder={lang === 'mr' ? 'पुनरावलोकनकर्त्यासाठी पर्यायी टीप...' : 'Optional note for reviewer...'}
                            className="w-full rounded border border-slate-300 px-3 py-2 text-xs focus:border-navy focus:outline-none"
                          />
                        </>
                      )}

                      {applyError && (
                        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700 space-y-1">
                          <div>{applyError}</div>
                          {existingLink?.id && (
                            <Link to={`/applications/${existingLink.id}`} className="inline-block font-bold text-navy underline">
                              {t('tileTrackTitle')} ({existingLink.reference_number}) →
                            </Link>
                          )}
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleApplyInternal}
                        className="flex w-full items-center justify-center gap-2 rounded bg-welfare-green px-4 py-2.5 text-xs font-bold text-white hover:bg-welfare-greenHover disabled:opacity-50"
                      >
                        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                        {user ? t('submitDemoApplication') : t('citizenLoginTitle')}
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Show independent Source link on ALL 3 routes when present */}
              {scheme.source_url && scheme.source_url.startsWith('https://') ? (
                <a
                  href={scheme.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {scheme.source_label ? `${scheme.source_label}` : t('viewOfficialSource')}
                </a>
              ) : scheme.source_label ? (
                <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-center text-[11px] text-slate-600">
                  <strong>{lang === 'mr' ? 'स्रोत:' : 'Source:'}</strong> {scheme.source_label}
                </div>
              ) : null}
            </div>
          </aside>
        </div>
      </div>

      <ExplainModal
        open={explainOpen}
        onClose={() => setExplainOpen(false)}
        scheme={scheme}
        explanation={explainData}
        loading={explainLoading}
        error={explainError}
        onRetry={handleOpenExplain}
      />
    </PublicLayout>
  );
}
