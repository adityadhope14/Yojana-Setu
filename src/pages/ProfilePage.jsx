import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  IndianRupee,
  CheckCircle2,
  Loader2,
  Save,
  RefreshCw,
  GraduationCap,
} from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import AadhaarAutofillCard from '../components/AadhaarAutofillCard.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';
import { api } from '../services/api.js';
import { INDIA_STATES, INDIA_UTS } from '../data/locations.js';

function computeAgeDisplay(dob) {
  if (!dob) return null;
  const m = String(dob).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const now = new Date();
  let age = now.getUTCFullYear() - y;
  if (now.getUTCMonth() + 1 < mo || (now.getUTCMonth() + 1 === mo && now.getUTCDate() < d)) age -= 1;
  return age >= 0 && age <= 130 ? age : null;
}

const toBoolSel = (v) => (v === true ? 'true' : v === false ? 'false' : '');
const fromBoolSel = (v) => (v === 'true' ? true : v === 'false' ? false : null);

const EMPTY_FORM = {
  dob: '',
  gender: '',
  category: '',
  education_level: '',
  annual_income: '',
  employment_type: '',
  state: '',
  district: '',
  residence_area: '',
  is_farmer: '',
  is_bpl: '',
  is_tax_payer: '',
  has_disability: '',
  // Preserved scheme-specific fields (never wiped on profile save!)
  course_level: '',
  study_mode: '',
  study_year: '',
  board_percentile: '',
  admission_route: '',
  institution_eligible: '',
  is_qhei: '',
  other_scholarship: '',
  has_landholding: '',
  apy_ever_taxpayer: '',
  has_savings_account: '',
  highest_monthly_earnings: '',
  enterprise_stage: '',
  enterprise_activity: '',
  project_cost: '',
  prior_gov_subsidy: '',
  repaid_tarun_loan: '',
  maternity_status: '',
  child_order: '',
  second_child_is_girl: '',
  pmmvy_target_group: '',
  regular_gov_employee: '',
  girl_child_age: '',
  is_sample_filled: false,
};

const AUTOFILL_FIELD_LABELS = {
  dob: { en: 'date of birth', mr: 'जन्मतारीख' },
  gender: { en: 'gender', mr: 'लिंग' },
  state: { en: 'state', mr: 'राज्य' },
  district: { en: 'district', mr: 'जिल्हा' },
};

function joinLabels(keys, isMr) {
  const names = keys.map((k) => AUTOFILL_FIELD_LABELS[k]?.[isMr ? 'mr' : 'en'] || k);
  if (names.length <= 1) return names[0] || '';
  if (names.length === 2) return isMr ? `${names[0]} आणि ${names[1]}` : `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}${isMr ? ' आणि ' : ', and '}${names[names.length - 1]}`;
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { lang } = useLanguage();
  const isMr = lang === 'mr';
  const [form, setForm] = useState(EMPTY_FORM);
  const [completionPercent, setCompletionPercent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Local Aadhaar autofill state (strictly transient — never stored or sent!)
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrStatus, setOcrStatus] = useState(null); // { tone, text, canUndo }
  const [conflicts, setConflicts] = useState({}); // { [field]: suggestedValue }
  const [undoSnapshot, setUndoSnapshot] = useState(null); // { applied: { [field]: value } }
  const [pdfPasswordState, setPdfPasswordState] = useState({ open: false, wrong: false, value: '' });
  const activeJobRef = useRef(0);
  const abortRef = useRef(null);
  const pendingPdfRef = useRef(null);
  const profileLoadedRef = useRef(false);
  const formRef = useRef(form);
  formRef.current = form;

  const cancelActiveScan = useCallback(() => {
    activeJobRef.current += 1;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setOcrBusy(false);
  }, []);

  const clearTransientAutofill = useCallback(() => {
    cancelActiveScan();
    pendingPdfRef.current = null;
    setOcrStatus(null);
    setConflicts({});
    setUndoSnapshot(null);
    setPdfPasswordState({ open: false, wrong: false, value: '' });
  }, [cancelActiveScan]);

  // Clear transient suggestions and cancel scans on logout/account switch or unmount
  useEffect(() => {
    clearTransientAutofill();
    return () => {
      cancelActiveScan();
      pendingPdfRef.current = null;
    };
  }, [user?.id, clearTransientAutofill, cancelActiveScan]);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const p = await api.getProfile();
      setForm({
        dob: p.dob || '',
        gender: p.gender || '',
        category: p.category || '',
        education_level: p.education_level || '',
        annual_income: p.annual_income !== null && p.annual_income !== undefined ? String(p.annual_income) : '',
        employment_type: p.employment_type || '',
        state: p.state || '',
        district: p.district || '',
        residence_area: p.residence_area || '',
        is_farmer: toBoolSel(p.is_farmer),
        is_bpl: toBoolSel(p.is_bpl),
        is_tax_payer: toBoolSel(p.is_tax_payer),
        has_disability: toBoolSel(p.has_disability),
        course_level: p.course_level || '',
        study_mode: p.study_mode || '',
        study_year: p.study_year || '',
        board_percentile: p.board_percentile !== null && p.board_percentile !== undefined ? String(p.board_percentile) : '',
        admission_route: p.admission_route || '',
        institution_eligible: toBoolSel(p.institution_eligible),
        is_qhei: toBoolSel(p.is_qhei),
        other_scholarship: toBoolSel(p.other_scholarship),
        has_landholding: toBoolSel(p.has_landholding),
        apy_ever_taxpayer: toBoolSel(p.apy_ever_taxpayer),
        has_savings_account: toBoolSel(p.has_savings_account),
        highest_monthly_earnings: p.highest_monthly_earnings !== null && p.highest_monthly_earnings !== undefined ? String(p.highest_monthly_earnings) : '',
        enterprise_stage: p.enterprise_stage || '',
        enterprise_activity: p.enterprise_activity || '',
        project_cost: p.project_cost !== null && p.project_cost !== undefined ? String(p.project_cost) : '',
        prior_gov_subsidy: toBoolSel(p.prior_gov_subsidy),
        repaid_tarun_loan: toBoolSel(p.repaid_tarun_loan),
        maternity_status: p.maternity_status || '',
        child_order: p.child_order || '',
        second_child_is_girl: toBoolSel(p.second_child_is_girl),
        pmmvy_target_group: toBoolSel(p.pmmvy_target_group),
        regular_gov_employee: toBoolSel(p.regular_gov_employee),
        girl_child_age: p.girl_child_age !== null && p.girl_child_age !== undefined ? String(p.girl_child_age) : '',
        is_sample_filled: Boolean(p.is_sample_filled),
      });
      setCompletionPercent(p.completion?.percent || 0);
      profileLoadedRef.current = true;
    } catch (err) {
      setError(err.message || 'Failed to load profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const applyOcrResult = useCallback((result) => {
    const cur = formRef.current;
    const candidates = result.fields || {};
    const toFill = {};
    const nextConflicts = {};
    let matchedCount = 0;

    for (const key of ['dob', 'gender', 'state', 'district']) {
      const val = candidates[key];
      if (!val) continue;
      const existing = String(cur[key] || '').trim();
      if (!existing) {
        toFill[key] = val;
      } else if (existing.toLowerCase() === String(val).trim().toLowerCase()) {
        matchedCount += 1;
      } else {
        // Keep existing saved or typed value untouched; offer inline choice beside that field!
        nextConflicts[key] = val;
      }
    }

    const filledKeys = Object.keys(toFill);
    if (filledKeys.length > 0) {
      setForm((prev) => {
        const patch = {};
        for (const k of filledKeys) {
          // Guard against edits typed during OCR right before applying
          if (!String(prev[k] || '').trim()) patch[k] = toFill[k];
        }
        return Object.keys(patch).length > 0 ? { ...prev, ...patch } : prev;
      });
      setUndoSnapshot({ applied: toFill });
    } else {
      setUndoSnapshot(null);
    }
    setConflicts(nextConflicts);

    const hasConflict = Object.keys(nextConflicts).length > 0;
    const notes = [];
    if (result.yearOnlyDob && !cur.dob && !toFill.dob) {
      notes.push(
        isMr
          ? `फक्त जन्म वर्ष (${result.yearOnlyDob}) आढळले — कृपया पूर्ण जन्मतारीख स्वतः भरा.`
          : `Only the birth year (${result.yearOnlyDob}) was found — please enter your full date of birth.`
      );
    }
    if (result.warnings?.includes('multiple_dates')) {
      notes.push(
        isMr
          ? 'एकापेक्षा अधिक तारखा आढळल्याने जन्मतारीख स्वतः तपासा.'
          : 'Multiple dates appeared — please enter your date of birth manually.'
      );
    }
    if (result.warnings?.includes('conflicting_gender')) {
      notes.push(
        isMr
          ? 'लिंग स्पष्ट न झाल्याने स्वतः निवडा.'
          : 'Gender was unclear — please select it manually.'
      );
    }

    if (filledKeys.length > 0) {
      const base = isMr
        ? `${joinLabels(filledKeys, true)} भरले आहे. जतन करण्यापूर्वी तपासा.`
        : `Filled ${joinLabels(filledKeys, false)}. Review before saving.`;
      setOcrStatus({
        tone: 'success',
        text: notes.length > 0 ? `${base} ${notes.join(' ')}` : base,
        canUndo: true,
      });
    } else if (hasConflict) {
      setOcrStatus({
        tone: 'info',
        text: isMr
          ? 'काही माहिती तुमच्या सध्याच्या माहितीपेक्षा वेगळी आहे. खालील पर्याय तपासा.'
          : 'Some details differ from your form. Review the suggestion beside each field.',
        canUndo: false,
      });
    } else if (matchedCount > 0 && notes.length === 0) {
      setOcrStatus({
        tone: 'info',
        text: isMr ? 'तुमची माहिती आधीच जुळते.' : 'Your details already match.',
        canUndo: false,
      });
    } else if (notes.length > 0) {
      setOcrStatus({ tone: 'warn', text: notes.join(' '), canUndo: false });
    } else {
      setOcrStatus({
        tone: 'warn',
        text: isMr
          ? 'स्पष्ट फोटो निवडा किंवा माहिती स्वतः भरा.'
          : 'Try a clearer photo or enter your details below.',
        canUndo: false,
      });
    }
  }, [isMr]);

  const runAadhaarScan = useCallback(async (file, password) => {
    cancelActiveScan();
    const myJobId = activeJobRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    setOcrBusy(true);
    setOcrStatus(null);
    setConflicts({});
    setUndoSnapshot(null);
    setPdfPasswordState({ open: false, wrong: false, value: '' });

    try {
      const { scanAadhaarFile } = await import('../utils/aadhaarOcrEngine.js');
      const result = await scanAadhaarFile(file, {
        password: password || undefined,
        signal: controller.signal,
      });

      // Ignore late results if replaced, cancelled, logged out, or unmounted
      if (myJobId !== activeJobRef.current || controller.signal.aborted) return;

      if (result.status === 'password_required') {
        pendingPdfRef.current = file;
        setOcrBusy(false);
        setPdfPasswordState({ open: true, wrong: Boolean(result.wrongPassword), value: '' });
        return;
      }

      pendingPdfRef.current = null;
      setOcrBusy(false);

      if (result.status === 'ok') {
        if (!profileLoadedRef.current) return;
        applyOcrResult(result);
        return;
      }
      if (result.status === 'cancelled') return;

      const msgMap = {
        empty: isMr ? 'निवडलेली फाईल रिकामी आहे. कृपया स्पष्ट फोटो निवडा.' : 'That file is empty. Please choose a clear photo or enter your details below.',
        too_large: isMr ? 'फाईल खूप मोठी आहे (कमाल 15 MB). लहान फोटो निवडा.' : 'This file is too large (15 MB max). Choose a smaller photo or enter your details below.',
        unsupported_heic: isMr ? 'HEIC फोटो थेट वाचता येत नाही. कृपया JPG किंवा PNG मध्ये सेव्ह करून निवडा.' : 'HEIC photos are not supported here. Save as JPG or PNG and try again.',
        unsupported_type: isMr ? 'कृपया JPG, PNG, WebP किंवा PDF फाईल निवडा.' : 'Choose a JPG, PNG, WebP, or PDF file, or enter your details below.',
        corrupt: isMr ? 'ही फाईल उघडता आली नाही. स्पष्ट फोटो निवडा किंवा माहिती स्वतः भरा.' : 'This file could not be opened. Try a clearer photo or enter your details below.',
        timeout: isMr ? 'फाईल वाचायला खूप वेळ लागला. स्पष्ट फोटो निवडा किंवा माहिती स्वतः भरा.' : 'Reading took too long. Try a clearer photo or enter your details below.',
        engine_error: isMr ? 'सध्या कार्ड वाचता येत नाही. कृपया माहिती स्वतः भरा.' : 'Card reading is unavailable right now. Please enter your details below.',
        no_fields_found: isMr ? 'स्पष्ट फोटो निवडा किंवा माहिती स्वतः भरा.' : 'Try a clearer photo or enter your details below.',
      };
      setOcrStatus({
        tone: 'warn',
        text: msgMap[result.status] || msgMap.no_fields_found,
        canUndo: false,
      });
    } catch {
      if (myJobId !== activeJobRef.current) return;
      pendingPdfRef.current = null;
      setOcrBusy(false);
      setOcrStatus({
        tone: 'error',
        text: isMr ? 'सध्या कार्ड वाचता येत नाही. कृपया माहिती स्वतः भरा.' : 'Card reading is unavailable right now. Please enter your details below.',
        canUndo: false,
      });
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }, [cancelActiveScan, applyOcrResult, isMr]);

  const handleUndoAutofill = () => {
    if (!undoSnapshot?.applied) return;
    const applied = undoSnapshot.applied;
    setForm((prev) => {
      const next = { ...prev };
      // Restore ONLY fields that still hold the exact value applied by that scan (preserve subsequent manual edits!)
      for (const [k, appliedVal] of Object.entries(applied)) {
        if (next[k] === appliedVal) {
          next[k] = '';
        }
      }
      return next;
    });
    setUndoSnapshot(null);
    setOcrStatus({
      tone: 'info',
      text: isMr ? 'अलीकडील बदल पूर्ववत केले आहेत.' : 'Recent autofill undone.',
      canUndo: false,
    });
  };

  const applyConflictChoice = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setConflicts((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const dismissConflictChoice = (field) => {
    setConflicts((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      const payload = {
        dob: form.dob || null,
        gender: form.gender || null,
        category: form.category || null,
        education_level: form.education_level || null,
        annual_income: form.annual_income === '' ? null : Number(form.annual_income),
        employment_type: form.employment_type || null,
        state: form.state || null,
        district: form.district || null,
        residence_area: form.residence_area || null,
        is_farmer: fromBoolSel(form.is_farmer),
        is_bpl: fromBoolSel(form.is_bpl),
        is_tax_payer: fromBoolSel(form.is_tax_payer),
        has_disability: fromBoolSel(form.has_disability),
        course_level: form.course_level || null,
        study_mode: form.study_mode || null,
        study_year: form.study_year || null,
        board_percentile: form.board_percentile === '' ? null : Number(form.board_percentile),
        admission_route: form.admission_route || null,
        institution_eligible: fromBoolSel(form.institution_eligible),
        is_qhei: fromBoolSel(form.is_qhei),
        other_scholarship: fromBoolSel(form.other_scholarship),
        has_landholding: fromBoolSel(form.has_landholding),
        apy_ever_taxpayer: fromBoolSel(form.apy_ever_taxpayer),
        has_savings_account: fromBoolSel(form.has_savings_account),
        highest_monthly_earnings: form.highest_monthly_earnings === '' ? null : Number(form.highest_monthly_earnings),
        enterprise_stage: form.enterprise_stage || null,
        enterprise_activity: form.enterprise_activity || null,
        project_cost: form.project_cost === '' ? null : Number(form.project_cost),
        prior_gov_subsidy: fromBoolSel(form.prior_gov_subsidy),
        repaid_tarun_loan: fromBoolSel(form.repaid_tarun_loan),
        maternity_status: form.maternity_status || null,
        child_order: form.child_order || null,
        second_child_is_girl: fromBoolSel(form.second_child_is_girl),
        pmmvy_target_group: fromBoolSel(form.pmmvy_target_group),
        regular_gov_employee: fromBoolSel(form.regular_gov_employee),
        girl_child_age: form.girl_child_age === '' ? null : Number(form.girl_child_age),
        is_sample_filled: Boolean(form.is_sample_filled),
      };
      const updated = await api.saveProfile(payload);
      setCompletionPercent(updated.completion?.percent || 0);
      setSuccessMsg(
        isMr
          ? `माहिती जतन झाली (${updated.completion?.percent || 0}% पूर्ण). पात्रता निकाल अद्यतनित झाले!`
          : `Profile saved (${updated.completion?.percent || 0}% basic profile complete). Matches updated!`
      );
    } catch (err) {
      setError(err.message || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  const age = computeAgeDisplay(form.dob);
  const isStudent = /student|विद्यार्थी/i.test(form.employment_type || '') || Boolean(form.course_level || form.board_percentile);

  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold text-navy">{isMr ? 'माझी माहिती' : 'My Profile'}</h1>
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold border ${
              completionPercent === 100
                ? 'bg-welfare-greenSoft text-welfare-green border-welfare-greenBorder'
                : 'bg-saffron-soft text-saffron-hover border-saffron-border'
            }`}
          >
            {isMr ? `मूलभूत माहिती पूर्ण: ${completionPercent}%` : `Basic Profile: ${completionPercent}%`}
          </span>
        </div>

        {loading ? (
          <div className="h-80 rounded-md border border-welfare-line bg-white animate-pulse" />
        ) : (
          <>
            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-red-700" role="alert">
                <span>{error}</span>
                <button type="button" onClick={loadProfile} className="inline-flex items-center gap-1 rounded bg-red-700 px-3 py-1 font-semibold text-white">
                  <RefreshCw className="h-3 w-3" /> Retry
                </button>
              </div>
            )}

            {successMsg && (
              <div className="rounded-md border border-welfare-greenBorder bg-welfare-greenSoft px-4 py-3 text-xs font-semibold text-welfare-green flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {successMsg}
                </span>
                <button type="button" onClick={() => navigate('/dashboard')} className="font-bold text-navy hover:underline">
                  {isMr ? 'डॅशबोर्ड पहा →' : 'View Dashboard →'}
                </button>
              </div>
            )}

            <AadhaarAutofillCard
              lang={lang}
              busy={ocrBusy}
              status={ocrStatus}
              passwordPrompt={pdfPasswordState.open}
              wrongPassword={pdfPasswordState.wrong}
              passwordValue={pdfPasswordState.value}
              onPasswordChange={(val) => setPdfPasswordState((p) => ({ ...p, value: val }))}
              onPasswordSubmit={() => {
                if (pendingPdfRef.current && pdfPasswordState.value) {
                  runAadhaarScan(pendingPdfRef.current, pdfPasswordState.value);
                }
              }}
              onPasswordCancel={() => {
                pendingPdfRef.current = null;
                setPdfPasswordState({ open: false, wrong: false, value: '' });
                setOcrStatus({
                  tone: 'info',
                  text: isMr
                    ? 'तुम्ही स्पष्ट फोटो निवडू शकता किंवा माहिती स्वतः भरू शकता.'
                    : 'You can choose a clear image or enter your details below.',
                  canUndo: false,
                });
              }}
              onFileSelected={(file) => runAadhaarScan(file)}
              onCancel={() => {
                cancelActiveScan();
                setOcrStatus({
                  tone: 'info',
                  text: isMr ? 'प्रक्रिया रद्द केली.' : 'Reading cancelled.',
                  canUndo: false,
                });
              }}
              onUndo={handleUndoAutofill}
            />

            <form
              onSubmit={handleSave}
              className="rounded-md border border-welfare-line border-t-4 border-t-navy bg-white p-6 sm:p-8 shadow-card space-y-8"
            >
              {/* Section 1: Personal Details */}
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-sm font-bold text-navy border-b border-slate-100 pb-2">
                  <User className="h-4 w-4" /> {isMr ? 'वैयक्तिक माहिती' : 'Personal Details'}
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="profile-dob-input" className="block text-xs font-semibold text-slate-700 mb-1">
                      {isMr ? 'जन्मतारीख' : 'Date of Birth'}{' '}
                      {age !== null && <span className="text-welfare-green font-bold">({age} yrs)</span>}
                    </label>
                    <input
                      id="profile-dob-input"
                      type="date"
                      value={form.dob}
                      onChange={(e) => setForm({ ...form, dob: e.target.value })}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    />
                    {conflicts.dob && (
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                        <span>{isMr ? `कार्डवर: ${conflicts.dob}` : `Card shows ${conflicts.dob}`}</span>
                        <button type="button" onClick={() => applyConflictChoice('dob', conflicts.dob)} className="font-bold text-navy hover:underline">
                          {isMr ? 'वापरा' : 'Use'}
                        </button>
                        <button type="button" onClick={() => dismissConflictChoice('dob')} className="text-slate-500 hover:underline">
                          {isMr ? 'राहू द्या' : 'Keep current'}
                        </button>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'लिंग' : 'Gender'}</label>
                    <select
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    >
                      <option value="">{isMr ? 'निवडा' : 'Select gender'}</option>
                      <option value="MALE">{isMr ? 'पुरुष' : 'Male'}</option>
                      <option value="FEMALE">{isMr ? 'महिला' : 'Female'}</option>
                      <option value="OTHER">{isMr ? 'इतर' : 'Other'}</option>
                    </select>
                    {conflicts.gender && (
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                        <span>{isMr ? `कार्डवर: ${conflicts.gender === 'FEMALE' ? 'महिला' : conflicts.gender === 'MALE' ? 'पुरुष' : 'इतर'}` : `Card shows ${conflicts.gender === 'FEMALE' ? 'Female' : conflicts.gender === 'MALE' ? 'Male' : 'Other'}`}</span>
                        <button type="button" onClick={() => applyConflictChoice('gender', conflicts.gender)} className="font-bold text-navy hover:underline">
                          {isMr ? 'वापरा' : 'Use'}
                        </button>
                        <button type="button" onClick={() => dismissConflictChoice('gender')} className="text-slate-500 hover:underline">
                          {isMr ? 'राहू द्या' : 'Keep current'}
                        </button>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'सामाजिक प्रवर्ग' : 'Category / Caste'}</label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    >
                      <option value="">{isMr ? 'निवडा' : 'Select category'}</option>
                      <option value="GENERAL">General</option>
                      <option value="OBC">OBC</option>
                      <option value="SC">SC</option>
                      <option value="ST">ST</option>
                      <option value="EWS">EWS</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'पूर्ण झालेले शिक्षण' : 'Completed Education Level'}</label>
                    <input
                      type="text"
                      value={form.education_level}
                      onChange={(e) => setForm({ ...form, education_level: e.target.value })}
                      placeholder="e.g., 12th Pass, Graduate"
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'राज्य / केंद्रशासित प्रदेश' : 'State / UT'}</label>
                    <select
                      value={form.state}
                      onChange={(e) => setForm({ ...form, state: e.target.value })}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    >
                      <option value="">{isMr ? 'निवडा' : 'Select state / UT'}</option>
                      <optgroup label={isMr ? 'राज्ये (28)' : 'States (28)'}>
                        {INDIA_STATES.map((s) => (
                          <option key={s.code} value={s.name}>{isMr ? s.mr : s.name}</option>
                        ))}
                      </optgroup>
                      <optgroup label={isMr ? 'केंद्रशासित प्रदेश (8)' : 'Union Territories (8)'}>
                        {INDIA_UTS.map((u) => (
                          <option key={u.code} value={u.name}>{isMr ? u.mr : u.name}</option>
                        ))}
                      </optgroup>
                    </select>
                    {conflicts.state && (
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                        <span>{isMr ? `कार्डवर: ${conflicts.state}` : `Card shows ${conflicts.state}`}</span>
                        <button type="button" onClick={() => applyConflictChoice('state', conflicts.state)} className="font-bold text-navy hover:underline">
                          {isMr ? 'वापरा' : 'Use'}
                        </button>
                        <button type="button" onClick={() => dismissConflictChoice('state')} className="text-slate-500 hover:underline">
                          {isMr ? 'राहू द्या' : 'Keep current'}
                        </button>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'जिल्हा' : 'District'}</label>
                    <input
                      type="text"
                      value={form.district}
                      onChange={(e) => setForm({ ...form, district: e.target.value })}
                      placeholder="e.g., Sangli"
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    />
                    {conflicts.district && (
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                        <span>{isMr ? `कार्डवर: ${conflicts.district}` : `Card shows ${conflicts.district}`}</span>
                        <button type="button" onClick={() => applyConflictChoice('district', conflicts.district)} className="font-bold text-navy hover:underline">
                          {isMr ? 'वापरा' : 'Use'}
                        </button>
                        <button type="button" onClick={() => dismissConflictChoice('district')} className="text-slate-500 hover:underline">
                          {isMr ? 'राहू द्या' : 'Keep current'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 2: Economic & General Status */}
              <div className="space-y-4">
                <h2 className="flex items-center gap-2 text-sm font-bold text-navy border-b border-slate-100 pb-2">
                  <IndianRupee className="h-4 w-4" /> {isMr ? 'आर्थिक स्थिती व मूलभूत पात्रता' : 'Economic Status & Core Flags'}
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'वार्षिक कौटुंबिक उत्पन्न (₹)' : 'Annual Family Income (₹)'}</label>
                    <input
                      type="number"
                      min="0"
                      value={form.annual_income}
                      onChange={(e) => setForm({ ...form, annual_income: e.target.value })}
                      placeholder="e.g., 100000"
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'रोजगार / सध्याची स्थिती' : 'Employment / Occupation'}</label>
                    <input
                      type="text"
                      value={form.employment_type}
                      onChange={(e) => setForm({ ...form, employment_type: e.target.value })}
                      placeholder="e.g., Student, Farmer, Self-Employed"
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'निवास क्षेत्र' : 'Area of Residence'}</label>
                    <select
                      value={form.residence_area}
                      onChange={(e) => setForm({ ...form, residence_area: e.target.value })}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    >
                      <option value="">{isMr ? 'निवडा' : 'Select area'}</option>
                      <option value="RURAL">{isMr ? 'ग्रामीण' : 'Rural'}</option>
                      <option value="URBAN">{isMr ? 'शहरी' : 'Urban'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'आयकरदाता आहात का?' : 'Income Tax Payer?'}</label>
                    <select
                      value={form.is_tax_payer}
                      onChange={(e) => setForm({ ...form, is_tax_payer: e.target.value })}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    >
                      <option value="">{isMr ? 'निश्चित नाही' : 'Unknown / prefer not to say'}</option>
                      <option value="false">{isMr ? 'नाही' : 'No'}</option>
                      <option value="true">{isMr ? 'होय' : 'Yes'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'जमीनधारक शेतकरी कुटुंब?' : 'Landholding Farmer Family?'}</label>
                    <select
                      value={form.is_farmer}
                      onChange={(e) => setForm({ ...form, is_farmer: e.target.value })}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    >
                      <option value="">{isMr ? 'निश्चित नाही' : 'Unknown'}</option>
                      <option value="false">{isMr ? 'नाही' : 'No'}</option>
                      <option value="true">{isMr ? 'होय' : 'Yes'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'BPL कुटुंब?' : 'Below Poverty Line (BPL)?'}</label>
                    <select
                      value={form.is_bpl}
                      onChange={(e) => setForm({ ...form, is_bpl: e.target.value })}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    >
                      <option value="">{isMr ? 'निश्चित नाही' : 'Unknown'}</option>
                      <option value="false">{isMr ? 'नाही' : 'No'}</option>
                      <option value="true">{isMr ? 'होय' : 'Yes'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'दिव्यांगत्व (40%+)?' : 'Benchmark Disability (40%+)?'}</label>
                    <select
                      value={form.has_disability}
                      onChange={(e) => setForm({ ...form, has_disability: e.target.value })}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    >
                      <option value="">{isMr ? 'निश्चित नाही' : 'Unknown'}</option>
                      <option value="false">{isMr ? 'नाही' : 'No'}</option>
                      <option value="true">{isMr ? 'होय' : 'Yes'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'सक्रिय बचत बँक / पोस्ट खाते?' : 'Active Savings Bank / Post Office Account?'}</label>
                    <select
                      value={form.has_savings_account}
                      onChange={(e) => setForm({ ...form, has_savings_account: e.target.value })}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    >
                      <option value="">{isMr ? 'निश्चित नाही' : 'Unknown'}</option>
                      <option value="true">{isMr ? 'होय' : 'Yes'}</option>
                      <option value="false">{isMr ? 'नाही' : 'No'}</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 3: Student / Current Course Details (highlighted for students & preserved across saves!) */}
              <div className={`space-y-4 rounded-md border p-4 ${isStudent ? 'border-navy/30 bg-blue-50/40' : 'border-slate-200 bg-slate-50/50'}`}>
                <h2 className="flex items-center gap-2 text-sm font-bold text-navy">
                  <GraduationCap className="h-4 w-4" />{' '}
                  {isMr ? 'सध्याचे शिक्षण व शिष्यवृत्ती तपशील (पर्यायी)' : 'Current Course & Scholarship Details (optional — separate from completed education)'}
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'सध्याचा अभ्यासक्रम' : 'Current Course Level'}</label>
                    <select value={form.course_level} onChange={(e) => setForm({ ...form, course_level: e.target.value })} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                      <option value="">{isMr ? 'निश्चित नाही' : 'Not selected'}</option>
                      <option value="DIPLOMA">Diploma</option>
                      <option value="UG">Undergraduate (Degree)</option>
                      <option value="PG">Postgraduate</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'शिक्षणाचा प्रकार' : 'Mode of Study'}</label>
                    <select value={form.study_mode} onChange={(e) => setForm({ ...form, study_mode: e.target.value })} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                      <option value="">{isMr ? 'निश्चित नाही' : 'Not selected'}</option>
                      <option value="REGULAR">Regular (Full-time)</option>
                      <option value="DISTANCE">Distance / Correspondence</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'प्रवेशाचे वर्ष' : 'Year of Admission'}</label>
                    <select value={form.study_year} onChange={(e) => setForm({ ...form, study_year: e.target.value })} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                      <option value="">{isMr ? 'निश्चित नाही' : 'Not selected'}</option>
                      <option value="FIRST_YEAR">1st Year</option>
                      <option value="LATERAL_2ND">2nd Year (Lateral Entry)</option>
                      <option value="OTHER">Other Year</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'इयत्ता १२ वी बोर्ड पर्सेंटाइल (०–१००)' : 'Class XII Board Percentile (0–100)'}</label>
                    <input type="number" step="0.01" min="0" max="100" value={form.board_percentile} onChange={(e) => setForm({ ...form, board_percentile: e.target.value })} placeholder="e.g., 85" className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'प्रवेश मार्ग' : 'Admission Route'}</label>
                    <select value={form.admission_route} onChange={(e) => setForm({ ...form, admission_route: e.target.value })} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                      <option value="">{isMr ? 'निश्चित नाही' : 'Not selected'}</option>
                      <option value="CAP">CAP (Centralized Admission)</option>
                      <option value="MERIT">Merit / Entrance Exam</option>
                      <option value="MANAGEMENT">Management Quota</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'इतर सरकारी शिष्यवृत्ती मिळते का?' : 'Receiving other scholarship / fee reimbursement?'}</label>
                    <select value={form.other_scholarship} onChange={(e) => setForm({ ...form, other_scholarship: e.target.value })} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                      <option value="">{isMr ? 'निश्चित नाही' : 'Not selected'}</option>
                      <option value="false">{isMr ? 'नाही' : 'No'}</option>
                      <option value="true">{isMr ? 'होय' : 'Yes'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'मान्यताप्राप्त / AICTE संस्था?' : 'Recognised / AICTE Institution?'}</label>
                    <select value={form.institution_eligible} onChange={(e) => setForm({ ...form, institution_eligible: e.target.value })} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                      <option value="">{isMr ? 'निश्चित नाही' : 'Not selected'}</option>
                      <option value="true">{isMr ? 'होय' : 'Yes'}</option>
                      <option value="false">{isMr ? 'नाही' : 'No'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{isMr ? 'QHEI यादीतील संस्था? (PM-Vidyalaxmi)' : 'Listed QHEI Institution? (PM-Vidyalaxmi)'}</label>
                    <select value={form.is_qhei} onChange={(e) => setForm({ ...form, is_qhei: e.target.value })} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                      <option value="">{isMr ? 'निश्चित नाही' : 'Not selected'}</option>
                      <option value="true">{isMr ? 'होय' : 'Yes'}</option>
                      <option value="false">{isMr ? 'नाही' : 'No'}</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="rounded border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {isMr ? 'रद्द करा' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded bg-navy px-6 py-2.5 text-xs font-bold text-white hover:bg-navy-light disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {isMr ? 'माहिती जतन करा व योजना पहा' : 'Save Profile & Match Schemes'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </PublicLayout>
  );
}
