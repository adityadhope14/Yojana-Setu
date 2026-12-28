import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Loader2,
  ArrowRight,
  RotateCcw,
  ChevronDown,
  GraduationCap,
  Sprout,
  ShieldCheck,
} from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import { CategoryChip, EligibilityBadge, MethodBadge } from '../components/StatusBadge.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';
import { api } from '../services/api.js';
import { INDIA_STATES, INDIA_UTS } from '../data/locations.js';

const toLatinDigits = (val) =>
  String(val ?? '').replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d)));
const parseNumericInput = (val) => {
  const cleaned = toLatinDigits(val).replace(/,/g, '').trim();
  return cleaned === '' ? null : Number(cleaned);
};

const EMPTY_FORM = {
  state: '',
  age: '',
  category: '',
  annual_income: '',
  highest_monthly_earnings: '',
  residence_area: '',
  is_tax_payer: '',
  is_farmer: '',
  is_bpl: '',
  gender: '',
  has_disability: '',
  // Conditional student fields
  education_level: '',
  course_level: '',
  study_mode: '',
  study_year: '',
  board_percentile: '',
  admission_route: '',
  institution_eligible: '',
  is_qhei: '',
  other_scholarship: '',
  // Conditional farmer & retirement fields
  has_landholding: '',
  apy_ever_taxpayer: '',
  has_savings_account: '',
  // Enterprise (PMEGP / MUDRA)
  enterprise_stage: '',
  enterprise_activity: '',
  project_cost: '',
  prior_gov_subsidy: '',
  repaid_tarun_loan: '',
  // Maternity (PMMVY) & girl-child beneficiary (SSY)
  maternity_status: '',
  child_order: '',
  second_child_is_girl: '',
  pmmvy_target_group: '',
  regular_gov_employee: '',
  girl_child_age: '',
};

// Temporary prefilled guest inputs (never saved to storage, profile, or database)
const GUEST_DEFAULT_FORM = {
  ...EMPTY_FORM,
  state: 'Maharashtra',
  age: '21',
  category: 'OBC',
  annual_income: '100000',
  residence_area: 'RURAL',
  is_tax_payer: 'false',
  is_farmer: 'false',
  is_bpl: 'false',
  gender: 'MALE',
};

const toSelectVal = (v) => (v === true ? 'true' : v === false ? 'false' : v || '');
const fromBoolSelect = (v) => (v === 'true' ? true : v === 'false' ? false : null);

export default function EligibilityPage() {
  const { user, loading: authLoading } = useAuth();
  const { lang, t } = useLanguage();
  const [searchParams] = useSearchParams();
  const demoSlug = searchParams.get('demo') || '';
  const focusedSlug = searchParams.get('scheme') || demoSlug || '';

  const [form, setForm] = useState(EMPTY_FORM);
  const [dirty, setDirty] = useState(false);
  const [loadedFromProfile, setLoadedFromProfile] = useState(false);
  const [showStudentQ, setShowStudentQ] = useState(
    /csss|vidyalaxmi|pragati|saksham|rcsm|ebc/i.test(focusedSlug)
  );
  const [showFarmerQ, setShowFarmerQ] = useState(/kisan/i.test(focusedSlug));
  const [showRetirementQ, setShowRetirementQ] = useState(/apy|pension|pmsby|pmjjby/i.test(focusedSlug));
  const [showHousingQ, setShowHousingQ] = useState(/pmay/i.test(focusedSlug));
  const [showEnterpriseQ, setShowEnterpriseQ] = useState(/pmegp|mudra|pmmy/i.test(focusedSlug));
  const [showWomenQ, setShowWomenQ] = useState(/pmmvy|sukanya|ssy/i.test(focusedSlug));
  const [showOtherMatches, setShowOtherMatches] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const guestDefaultsAppliedRef = useRef(false);
  const loadedUserIdRef = useRef(null);
  const prevAuthKeyRef = useRef(undefined);

  // Reset transient state on login, logout, or account switch so no previous answers leak
  useEffect(() => {
    if (authLoading) return;
    const authKey = user ? `${user.role}:${user.id}` : 'GUEST';
    if (prevAuthKeyRef.current !== undefined && prevAuthKeyRef.current !== authKey) {
      guestDefaultsAppliedRef.current = false;
      loadedUserIdRef.current = null;
      setDirty(false);
      setLoadedFromProfile(false);
      setResult(null);
      setError('');
      setForm(EMPTY_FORM);
    }
    prevAuthKeyRef.current = authKey;
  }, [authLoading, user]);

  // Apply temporary guest defaults ONCE per fresh signed-out visit (never for signed-in users!)
  useEffect(() => {
    if (authLoading || user) return;
    if (guestDefaultsAppliedRef.current || dirty) return;
    guestDefaultsAppliedRef.current = true;
    setForm(GUEST_DEFAULT_FORM);
  }, [authLoading, user, dirty]);

  // Automatically load saved citizen profile once WITHOUT overwriting any user edits
  useEffect(() => {
    if (authLoading || !user || user.role !== 'CITIZEN') return;
    if (loadedUserIdRef.current === user.id) return;
    let cancelled = false;
    loadedUserIdRef.current = user.id;
    (async () => {
      try {
        const p = await api.getProfile();
        if (cancelled || dirty) return;
        const hasAnySaved =
          p.dob ||
          p.age !== null ||
          p.annual_income !== null ||
          p.state ||
          p.category ||
          p.residence_area ||
          p.gender ||
          p.is_tax_payer !== null ||
          p.is_farmer !== null ||
          p.is_bpl !== null;
        if (!hasAnySaved) return;
        setForm({
          state: p.state || '',
          age: p.age !== null && p.age !== undefined ? String(p.age) : '',
          category: p.category || '',
          annual_income:
            p.annual_income !== null && p.annual_income !== undefined ? String(p.annual_income) : '',
          residence_area: p.residence_area || '',
          is_tax_payer: toSelectVal(p.is_tax_payer),
          is_farmer: toSelectVal(p.is_farmer),
          is_bpl: toSelectVal(p.is_bpl),
          gender: p.gender || '',
          has_disability: toSelectVal(p.has_disability),
          education_level: p.education_level || '',
          course_level: p.course_level || '',
          study_mode: p.study_mode || '',
          study_year: p.study_year || '',
          board_percentile:
            p.board_percentile !== null && p.board_percentile !== undefined
              ? String(p.board_percentile)
              : '',
          admission_route: p.admission_route || '',
          institution_eligible: toSelectVal(p.institution_eligible),
          is_qhei: toSelectVal(p.is_qhei),
          other_scholarship: toSelectVal(p.other_scholarship),
          has_landholding: toSelectVal(p.has_landholding),
          apy_ever_taxpayer: toSelectVal(p.apy_ever_taxpayer),
          has_savings_account: toSelectVal(p.has_savings_account),
          highest_monthly_earnings:
            p.highest_monthly_earnings !== null && p.highest_monthly_earnings !== undefined
              ? String(p.highest_monthly_earnings)
              : '',
          enterprise_stage: p.enterprise_stage || '',
          enterprise_activity: p.enterprise_activity || '',
          project_cost:
            p.project_cost !== null && p.project_cost !== undefined ? String(p.project_cost) : '',
          prior_gov_subsidy: toSelectVal(p.prior_gov_subsidy),
          repaid_tarun_loan: toSelectVal(p.repaid_tarun_loan),
          maternity_status: p.maternity_status || '',
          child_order: p.child_order || '',
          second_child_is_girl: toSelectVal(p.second_child_is_girl),
          pmmvy_target_group: toSelectVal(p.pmmvy_target_group),
          regular_gov_employee: toSelectVal(p.regular_gov_employee),
          girl_child_age:
            p.girl_child_age !== null && p.girl_child_age !== undefined ? String(p.girl_child_age) : '',
        });
        if (/student|विद्यार्थी/i.test(p.employment_type || '') || p.course_level || p.board_percentile !== null) {
          setShowStudentQ(true);
        }
        setLoadedFromProfile(true);
      } catch {
        // Never apply guest defaults when a signed-in profile fetch fails
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, dirty]);

  const updateField = (key, value) => {
    setDirty(true);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const evaluate = async () => {
    if (loading || authLoading) return;
    setError('');
    const parsedAge = parseNumericInput(form.age);
    const parsedIncome = parseNumericInput(form.annual_income);
    const parsedMonthly = parseNumericInput(form.highest_monthly_earnings);
    const parsedPct = parseNumericInput(form.board_percentile);
    const parsedProj = parseNumericInput(form.project_cost);
    const parsedGirlAge = parseNumericInput(form.girl_child_age);
    if (parsedAge !== null && (!Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 120)) {
      setError(lang === 'mr' ? 'कृपया वैध वय प्रविष्ट करा.' : 'Please enter a valid age between 0 and 120.');
      return;
    }
    if (parsedPct !== null && (!Number.isFinite(parsedPct) || parsedPct < 0 || parsedPct > 100)) {
      setError(lang === 'mr' ? 'पर्सेंटाइल ० ते १०० दरम्यान असावा.' : 'Board percentile must be between 0 and 100.');
      return;
    }
    if (parsedIncome !== null && (!Number.isFinite(parsedIncome) || parsedIncome < 0)) {
      setError(lang === 'mr' ? 'वार्षिक उत्पन्न शून्य किंवा अधिक असावे.' : 'Annual income must be 0 or higher.');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        lang,
        ...(demoSlug ? { demoSlug } : {}),
        profile: {
          state: form.state || null,
          age: parsedAge,
          category: form.category || null,
          annual_income: parsedIncome,
          highest_monthly_earnings: parsedMonthly,
          residence_area: form.residence_area || null,
          is_tax_payer: fromBoolSelect(form.is_tax_payer),
          is_farmer: fromBoolSelect(form.is_farmer),
          is_bpl: fromBoolSelect(form.is_bpl),
          gender: form.gender || null,
          has_disability: fromBoolSelect(form.has_disability),
          education_level: form.education_level || null,
          course_level: form.course_level || null,
          study_mode: form.study_mode || null,
          study_year: form.study_year || null,
          board_percentile: parsedPct,
          admission_route: form.admission_route || null,
          institution_eligible: fromBoolSelect(form.institution_eligible),
          is_qhei: fromBoolSelect(form.is_qhei),
          other_scholarship: fromBoolSelect(form.other_scholarship),
          has_landholding: fromBoolSelect(form.has_landholding),
          apy_ever_taxpayer: fromBoolSelect(form.apy_ever_taxpayer),
          has_savings_account: fromBoolSelect(form.has_savings_account),
          enterprise_stage: form.enterprise_stage || null,
          enterprise_activity: form.enterprise_activity || null,
          project_cost: parsedProj,
          prior_gov_subsidy: fromBoolSelect(form.prior_gov_subsidy),
          repaid_tarun_loan: fromBoolSelect(form.repaid_tarun_loan),
          maternity_status: form.maternity_status || null,
          child_order: form.child_order || null,
          second_child_is_girl: fromBoolSelect(form.second_child_is_girl),
          pmmvy_target_group: fromBoolSelect(form.pmmvy_target_group),
          regular_gov_employee: fromBoolSelect(form.regular_gov_employee),
          girl_child_age: parsedGirlAge,
        },
      };
      const data = await api.evaluateEligibility(payload);
      setResult(data);
      setShowOtherMatches(!focusedSlug);
    } catch (err) {
      setError(err.message || (lang === 'mr' ? 'पात्रता तपासणी अयशस्वी झाली.' : 'Eligibility check failed. Please retry.'));
    } finally {
      setLoading(false);
    }
  };

  const renderResultCard = ({ scheme, eligibility }, highlighted = false) => (
    <div
      key={scheme.id}
      className={`rounded-md border p-4 space-y-2.5 ${
        highlighted
          ? 'ring-2 ring-navy/30 border-navy bg-white'
          : eligibility.status === 'LIKELY_ELIGIBLE'
          ? 'border-welfare-greenBorder bg-welfare-greenSoft/50'
          : eligibility.status === 'NEEDS_CONFIRMATION'
          ? 'border-amber-200 bg-amber-50/40'
          : 'border-slate-200 bg-slate-50/60'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryChip category={scheme.category} />
          <EligibilityBadge status={eligibility.status} />
          <MethodBadge method={scheme.application_method} secondaryMethod={scheme.secondary_method} />
        </div>
        <Link
          to={`/schemes/${scheme.slug}`}
          className="inline-flex items-center gap-1 text-xs font-bold text-navy hover:underline"
        >
          {t('viewDetails')} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="font-bold text-slate-900">{scheme.title}</div>
      <div className="text-xs text-slate-600">{eligibility.summary}</div>
      <ul className="space-y-1 pt-1">
        {eligibility.reasons.map((r, i) => (
          <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
            {r.outcome === 'PASS' ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-welfare-green shrink-0 mt-0.5" />
            ) : r.outcome === 'UNKNOWN' ? (
              <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-3.5 w-3.5 text-red-500 shrink-0 mt-0.5" />
            )}
            <span>
              <strong>{r.fieldLabel}:</strong> {r.reason}
            </span>
          </li>
        ))}
      </ul>
      {eligibility.secondaryBenefit && (
        <div className="mt-2 rounded border border-blue-200 bg-blue-50/70 p-2.5 text-xs space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-navy">{eligibility.secondaryBenefit.label}</strong>
            <EligibilityBadge status={eligibility.secondaryBenefit.status} />
          </div>
          <div className="text-[11px] text-slate-600">{eligibility.secondaryBenefit.summary}</div>
        </div>
      )}
    </div>
  );

  const ordered = result?.results
    ? [...result.results].sort((a, b) => {
        if (focusedSlug) {
          if (a.scheme.slug === focusedSlug) return -1;
          if (b.scheme.slug === focusedSlug) return 1;
        }
        const rank = { LIKELY_ELIGIBLE: 0, NEEDS_CONFIRMATION: 1, NOT_ELIGIBLE: 2 };
        return (rank[a.eligibility.status] ?? 3) - (rank[b.eligibility.status] ?? 3);
      })
    : [];

  const focusedItem = focusedSlug ? ordered.find((x) => x.scheme.slug === focusedSlug) : null;
  const otherItems = focusedItem ? ordered.filter((x) => x.scheme.slug !== focusedSlug) : ordered;

  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-extrabold text-navy">{t('eligibilityHeading')}</h1>
          {user && <p className="mt-2 text-sm text-slate-600">{t('eligibilitySub')}</p>}
          {focusedSlug && (
            <p className="mt-2 inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-semibold text-navy">
              {lang === 'mr' ? 'निवडलेली योजना प्रथम दाखवली जाईल:' : 'Selected scheme checked first:'}{' '}
              <span className="font-mono">{focusedSlug}</span>
            </p>
          )}
        </div>

        <div className="rounded-md border border-welfare-line border-t-4 border-t-saffron bg-white shadow-card overflow-hidden">
          {!result ? (
            <div className="p-6 sm:p-8 space-y-6">
              {user && loadedFromProfile && (
                <div className="rounded border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-navy">
                  {lang === 'mr'
                    ? 'तुमच्या जतन केलेल्या प्रोफाइलमधील माहिती लोड केली आहे. खालील बदल थेट तपासले जातील (प्रोफाइल आपोआप बदलणार नाही).'
                    : 'Loaded values from your saved profile. Edits below are evaluated immediately without changing your saved profile.'}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('stateLabel')}</label>
                  <select
                    value={form.state}
                    onChange={(e) => updateField('state', e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                  >
                    <option value="">{t('unselected')}</option>
                    <optgroup label={lang === 'mr' ? 'राज्ये (२८)' : 'States (28)'}>
                      {INDIA_STATES.map((s) => (
                        <option key={s.code} value={s.name}>{lang === 'mr' ? s.mr : s.name}</option>
                      ))}
                    </optgroup>
                    <optgroup label={lang === 'mr' ? 'केंद्रशासित प्रदेश (८)' : 'Union Territories (8)'}>
                      {INDIA_UTS.map((u) => (
                        <option key={u.code} value={u.name}>{lang === 'mr' ? u.mr : u.name}</option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('ageLabel')}</label>
                  <input
                    type="number"
                    min="0"
                    max="120"
                    value={form.age}
                    onChange={(e) => updateField('age', e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('categoryLabel')}</label>
                  <select
                    value={form.category}
                    onChange={(e) => updateField('category', e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                  >
                    <option value="">{t('unselected')}</option>
                    <option value="GENERAL">General / Open</option>
                    <option value="OBC">OBC</option>
                    <option value="SC">SC</option>
                    <option value="ST">ST</option>
                    <option value="EWS">EWS</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('incomeLabel')}</label>
                  <input
                    type="number"
                    min="0"
                    value={form.annual_income}
                    onChange={(e) => updateField('annual_income', e.target.value)}
                    placeholder={lang === 'mr' ? 'उदा. 240000 (रिकामे = माहित नाही)' : 'e.g., 240000 (blank = unknown)'}
                    className="w-full rounded border border-slate-300 px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('areaLabel')}</label>
                  <select
                    value={form.residence_area}
                    onChange={(e) => updateField('residence_area', e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                  >
                    <option value="">{t('unselected')}</option>
                    <option value="RURAL">{t('rural')}</option>
                    <option value="URBAN">{t('urban')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('taxpayerLabel')}</label>
                  <select
                    value={form.is_tax_payer}
                    onChange={(e) => updateField('is_tax_payer', e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                  >
                    <option value="">{t('unselected')}</option>
                    <option value="false">{t('no')}</option>
                    <option value="true">{t('yes')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('farmerLabel')}</label>
                  <select
                    value={form.is_farmer}
                    onChange={(e) => updateField('is_farmer', e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                  >
                    <option value="">{t('unselected')}</option>
                    <option value="false">{t('no')}</option>
                    <option value="true">{t('yes')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('bplLabel')}</label>
                  <select
                    value={form.is_bpl}
                    onChange={(e) => updateField('is_bpl', e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                  >
                    <option value="">{t('unselected')}</option>
                    <option value="false">{t('no')}</option>
                    <option value="true">{t('yes')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {lang === 'mr' ? 'लिंग' : 'Gender'}
                  </label>
                  <select
                    value={form.gender}
                    onChange={(e) => updateField('gender', e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-2.5 text-sm focus:border-navy focus:outline-none"
                  >
                    <option value="">{t('unselected')}</option>
                    <option value="FEMALE">{lang === 'mr' ? 'स्त्री / मुलगी' : 'Female'}</option>
                    <option value="MALE">{lang === 'mr' ? 'पुरुष / मुलगा' : 'Male'}</option>
                    <option value="OTHER">{lang === 'mr' ? 'इतर' : 'Other'}</option>
                  </select>
                </div>
              </div>

              {/* Conditional Expandable Sections */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                {/* Student details */}
                <div className="rounded-md border border-slate-200 bg-slate-50/70">
                  <button
                    type="button"
                    onClick={() => setShowStudentQ((v) => !v)}
                    className="flex w-full items-center justify-between px-4 py-3 text-xs font-bold text-navy"
                  >
                    <span className="flex items-center gap-2">
                      <GraduationCap className="h-4 w-4 text-saffron" />
                      {lang === 'mr' ? 'विद्यार्थी / शिष्यवृत्ती प्रश्न (पर्यायी)' : 'Student & Scholarship Details (optional)'}
                    </span>
                    <ChevronDown className={`h-4 w-4 transition ${showStudentQ ? 'rotate-180' : ''}`} />
                  </button>
                  {showStudentQ && (
                    <div className="grid sm:grid-cols-2 gap-4 px-4 pb-4">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'सध्याच्या अभ्यासक्रमाची पातळी' : 'Current Course Level'}
                        </label>
                        <select value={form.course_level} onChange={(e) => updateField('course_level', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="DEGREE">{lang === 'mr' ? 'पदवी (UG / Degree)' : 'Degree / Undergraduate'}</option>
                          <option value="DIPLOMA">{lang === 'mr' ? 'डिप्लोमा (Diploma)' : 'Diploma'}</option>
                          <option value="POSTGRADUATE">{lang === 'mr' ? 'पदव्युत्तर (PG)' : 'Postgraduate'}</option>
                          <option value="HIGHER_SECONDARY">{lang === 'mr' ? 'उच्च माध्यमिक (11वी-12वी)' : 'Higher Secondary (11th-12th)'}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'पूर्ण झालेले शिक्षण' : 'Completed Education Level'}
                        </label>
                        <select value={form.education_level} onChange={(e) => updateField('education_level', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="Below 8th">{lang === 'mr' ? '८ वी पेक्षा कमी' : 'Below 8th'}</option>
                          <option value="8th Pass">{lang === 'mr' ? '८ वी उत्तीर्ण' : '8th Pass'}</option>
                          <option value="10th Pass">{lang === 'mr' ? '१० वी उत्तीर्ण' : '10th Pass'}</option>
                          <option value="12th Pass">{lang === 'mr' ? '१२ वी उत्तीर्ण' : '12th Pass'}</option>
                          <option value="Graduate">{lang === 'mr' ? 'पदवीधर' : 'Graduate'}</option>
                          <option value="Postgraduate">{lang === 'mr' ? 'पदव्युत्तर' : 'Postgraduate'}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'अभ्यासक्रमाची पद्धत' : 'Mode of Study'}
                        </label>
                        <select value={form.study_mode} onChange={(e) => updateField('study_mode', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="REGULAR">{lang === 'mr' ? 'नियमित (Full-time)' : 'Regular (Full-time)'}</option>
                          <option value="DISTANCE">{lang === 'mr' ? 'दूरस्थ / डिप्लोमा' : 'Distance / Correspondence'}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'प्रवेश वर्ष' : 'Year of Admission'}
                        </label>
                        <select value={form.study_year} onChange={(e) => updateField('study_year', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="FIRST_YEAR">{lang === 'mr' ? 'प्रथम वर्ष (1st Year)' : '1st Year'}</option>
                          <option value="LATERAL_SECOND">{lang === 'mr' ? 'द्वितीय वर्ष लेटरल एंट्री' : '2nd Year Lateral Entry'}</option>
                          <option value="CONTINUING">{lang === 'mr' ? 'पुढील वर्षे / नूतनीकरण' : 'Continuing / Renewal'}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'इयत्ता 12 वी पर्सेंटाइल' : 'Class XII Board Percentile'}
                        </label>
                        <input type="number" min="0" max="100" step="0.1" value={form.board_percentile} onChange={(e) => updateField('board_percentile', e.target.value)} placeholder="e.g., 85" className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'प्रवेश मार्ग (CAP / गुणवत्ता)' : 'Admission Route'}
                        </label>
                        <select value={form.admission_route} onChange={(e) => updateField('admission_route', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="CAP">CAP (Centralized Admission)</option>
                          <option value="MERIT">Merit / Entrance Exam</option>
                          <option value="MANAGEMENT">Management Quota</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'मान्यताप्राप्त / AICTE संस्था?' : 'Approved / AICTE Institution?'}
                        </label>
                        <select value={form.institution_eligible} onChange={(e) => updateField('institution_eligible', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="true">{t('yes')}</option>
                          <option value="false">{t('no')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'PM-Vidyalaxmi QHEI यादीतील संस्था? (AICTE पेक्षा वेगळी)' : 'Listed QHEI Institution? (PM-Vidyalaxmi — distinct from AICTE)'}
                        </label>
                        <select value={form.is_qhei} onChange={(e) => updateField('is_qhei', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="true">{t('yes')}</option>
                          <option value="false">{t('no')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'इतर कोणती सरकारी शिष्यवृत्ती मिळते का?' : 'Receiving another govt. scholarship?'}
                        </label>
                        <select value={form.other_scholarship} onChange={(e) => updateField('other_scholarship', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="false">{t('no')}</option>
                          <option value="true">{t('yes')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'दिव्यांगत्व (40%+)?' : 'Disability status (40%+)?'}
                        </label>
                        <select value={form.has_disability} onChange={(e) => updateField('has_disability', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="false">{t('no')}</option>
                          <option value="true">{t('yes')}</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Farmer details */}
                <div className="rounded-md border border-slate-200 bg-slate-50/70">
                  <button
                    type="button"
                    onClick={() => setShowFarmerQ((v) => !v)}
                    className="flex w-full items-center justify-between px-4 py-3 text-xs font-bold text-navy"
                  >
                    <span className="flex items-center gap-2">
                      <Sprout className="h-4 w-4 text-welfare-green" />
                      {lang === 'mr' ? 'शेतकरी व जमीन प्रश्न (पर्यायी)' : 'Farmer & Landholding Details (optional)'}
                    </span>
                    <ChevronDown className={`h-4 w-4 transition ${showFarmerQ ? 'rotate-180' : ''}`} />
                  </button>
                  {showFarmerQ && (
                    <div className="px-4 pb-4">
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {lang === 'mr' ? 'कुटुंबाच्या नावावर लागवडीयोग्य जमीन आहे का?' : 'Cultivable agricultural land in family name?'}
                      </label>
                      <select value={form.has_landholding} onChange={(e) => updateField('has_landholding', e.target.value)} className="w-full sm:w-1/2 rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                        <option value="">{t('unselected')}</option>
                        <option value="true">{t('yes')}</option>
                        <option value="false">{t('no')}</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* APY / Insurance / Bank details */}
                <div className="rounded-md border border-slate-200 bg-slate-50/70">
                  <button
                    type="button"
                    onClick={() => setShowRetirementQ((v) => !v)}
                    className="flex w-full items-center justify-between px-4 py-3 text-xs font-bold text-navy"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-navy" />
                      {lang === 'mr' ? 'निवृत्ती नियोजन (APY) व बँक खाते (पर्यायी)' : 'Retirement Planning (APY) & Insurance (optional)'}
                    </span>
                    <ChevronDown className={`h-4 w-4 transition ${showRetirementQ ? 'rotate-180' : ''}`} />
                  </button>
                  {showRetirementQ && (
                    <div className="grid sm:grid-cols-2 gap-4 px-4 pb-4">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'सध्याचे किंवा मागील आयकरदाता आहात का? (APY साठी)' : 'Current or previous income tax payer? (for APY)'}
                        </label>
                        <select value={form.apy_ever_taxpayer} onChange={(e) => updateField('apy_ever_taxpayer', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="false">{t('no')}</option>
                          <option value="true">{t('yes')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'सक्रिय बचत बँक किंवा पोस्ट ऑफिस खाते आहे का?' : 'Active savings bank or post office account?'}
                        </label>
                        <select value={form.has_savings_account} onChange={(e) => updateField('has_savings_account', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="true">{t('yes')}</option>
                          <option value="false">{t('no')}</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Housing (PMAY-G) individual monthly earnings */}
                <div className="rounded-md border border-slate-200 bg-slate-50/70">
                  <button
                    type="button"
                    onClick={() => setShowHousingQ((v) => !v)}
                    className="flex w-full items-center justify-between px-4 py-3 text-xs font-bold text-navy"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-orange-600" />
                      {lang === 'mr' ? 'ग्रामीण आवास (PMAY-G) मासिक उत्पन्न (पर्यायी)' : 'Housing (PMAY-G) Individual Monthly Earnings (optional)'}
                    </span>
                    <ChevronDown className={`h-4 w-4 transition ${showHousingQ ? 'rotate-180' : ''}`} />
                  </button>
                  {showHousingQ && (
                    <div className="px-4 pb-4 space-y-1.5">
                      <label className="block text-[11px] font-semibold text-slate-700">
                        {lang === 'mr'
                          ? 'कुटुंबातील एका सदस्याचे सर्वाधिक मासिक उत्पन्न (₹/महिना)'
                          : 'Highest monthly income earned by any single household member (₹/month)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={form.highest_monthly_earnings}
                        onChange={(e) => updateField('highest_monthly_earnings', e.target.value)}
                        placeholder={lang === 'mr' ? 'उदा. 10000 (मर्यादा ₹15,000/महिना प्रति सदस्य)' : 'e.g., 10000 (limit ₹15,000/month per member)'}
                        className="w-full sm:w-1/2 rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                    </div>
                  )}
                </div>

                {/* Enterprise (PMEGP / MUDRA) */}
                <div className="rounded-md border border-slate-200 bg-slate-50/70">
                  <button
                    type="button"
                    onClick={() => setShowEnterpriseQ((v) => !v)}
                    className="flex w-full items-center justify-between px-4 py-3 text-xs font-bold text-navy"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-navy" />
                      {lang === 'mr' ? 'व्यवसाय व स्वयंरोजगार (PMEGP / MUDRA) (पर्यायी)' : 'Enterprise & Self-Employment (PMEGP / MUDRA) (optional)'}
                    </span>
                    <ChevronDown className={`h-4 w-4 transition ${showEnterpriseQ ? 'rotate-180' : ''}`} />
                  </button>
                  {showEnterpriseQ && (
                    <div className="grid sm:grid-cols-2 gap-4 px-4 pb-4">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'उद्योगाची स्थिती (नवीन / विद्यमान)' : 'Enterprise Stage'}
                        </label>
                        <select value={form.enterprise_stage} onChange={(e) => updateField('enterprise_stage', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="NEW">{lang === 'mr' ? 'नवीन उद्योग (New Unit)' : 'Brand-new enterprise'}</option>
                          <option value="EXISTING">{lang === 'mr' ? 'आधीपासून सुरू (Existing)' : 'Existing business'}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'व्यवसायाचा प्रकार' : 'Business Activity'}
                        </label>
                        <select value={form.enterprise_activity} onChange={(e) => updateField('enterprise_activity', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="MANUFACTURING">{lang === 'mr' ? 'उत्पादन (Manufacturing)' : 'Manufacturing'}</option>
                          <option value="SERVICE">{lang === 'mr' ? 'सेवा (Service)' : 'Service'}</option>
                          <option value="TRADING">{lang === 'mr' ? 'व्यापार (Trading)' : 'Trading'}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'पूर्वी सरकारी उद्योग अनुदान घेतले का?' : 'Prior government enterprise subsidy received?'}
                        </label>
                        <select value={form.prior_gov_subsidy} onChange={(e) => updateField('prior_gov_subsidy', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="false">{t('no')}</option>
                          <option value="true">{t('yes')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'अंदाजित प्रकल्प / कर्ज रक्कम (₹)' : 'Estimated Project / Loan Cost (₹)'}
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={form.project_cost}
                          onChange={(e) => updateField('project_cost', e.target.value)}
                          placeholder={lang === 'mr' ? 'उदा. 1200000 (PMEGP / Tarun Plus)' : 'e.g., 1200000 (PMEGP / Tarun Plus)'}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'मागील मुद्रा तरुण कर्ज फेडले का? (Tarun Plus)' : 'Repaid previous MUDRA Tarun loan? (for Tarun Plus)'}
                        </label>
                        <select value={form.repaid_tarun_loan} onChange={(e) => updateField('repaid_tarun_loan', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="false">{t('no')}</option>
                          <option value="true">{t('yes')}</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Women, Maternity (PMMVY) & Girl Child (SSY) */}
                <div className="rounded-md border border-slate-200 bg-slate-50/70">
                  <button
                    type="button"
                    onClick={() => setShowWomenQ((v) => !v)}
                    className="flex w-full items-center justify-between px-4 py-3 text-xs font-bold text-navy"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-pink-600" />
                      {lang === 'mr' ? 'मातृत्व लाभ (PMMVY) व मुलगी बचत (SSY) (पर्यायी)' : 'Maternity (PMMVY) & Girl Child Beneficiary (SSY) (optional)'}
                    </span>
                    <ChevronDown className={`h-4 w-4 transition ${showWomenQ ? 'rotate-180' : ''}`} />
                  </button>
                  {showWomenQ && (
                    <div className="grid sm:grid-cols-2 gap-4 px-4 pb-4">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'गरोदर / स्तनदा माता स्थिती (PMMVY)' : 'Pregnancy / Lactating Status (PMMVY)'}
                        </label>
                        <select value={form.maternity_status} onChange={(e) => updateField('maternity_status', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="PREGNANT">{lang === 'mr' ? 'गरोदर माता' : 'Pregnant'}</option>
                          <option value="LACTATING">{lang === 'mr' ? 'स्तनदा माता' : 'Lactating mother'}</option>
                          <option value="NONE">{lang === 'mr' ? 'लागू नाही' : 'Not applicable'}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'अपत्य क्रम (पहिले / दुसरे)' : 'Child Order (PMMVY)'}
                        </label>
                        <select value={form.child_order} onChange={(e) => updateField('child_order', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="FIRST">{lang === 'mr' ? 'पहिले अपत्य' : 'First living child'}</option>
                          <option value="SECOND">{lang === 'mr' ? 'दुसरे अपत्य' : 'Second living child'}</option>
                          <option value="OTHER">{lang === 'mr' ? 'इतर' : 'Other'}</option>
                        </select>
                      </div>
                      {form.child_order === 'SECOND' && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            {lang === 'mr' ? 'दुसरे अपत्य मुलगी आहे का?' : 'Is the second child a girl?'}
                          </label>
                          <select value={form.second_child_is_girl} onChange={(e) => updateField('second_child_is_girl', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                            <option value="">{t('unselected')}</option>
                            <option value="true">{t('yes')}</option>
                            <option value="false">{t('no')}</option>
                          </select>
                        </div>
                      )}
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'PMMVY पात्र गटात मोडता का? (SC/ST/BPL/e-Shram इ.)' : 'Belong to a qualifying PMMVY group? (SC/ST, BPL, e-Shram, PM-JAY, etc.)'}
                        </label>
                        <select value={form.pmmvy_target_group} onChange={(e) => updateField('pmmvy_target_group', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="true">{t('yes')}</option>
                          <option value="false">{t('no')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'नियमित सरकारी किंवा PSU कर्मचारी आहात का?' : 'Regular Central/State Govt. or PSU employee?'}
                        </label>
                        <select value={form.regular_gov_employee} onChange={(e) => updateField('regular_gov_employee', e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs">
                          <option value="">{t('unselected')}</option>
                          <option value="false">{t('no')}</option>
                          <option value="true">{t('yes')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {lang === 'mr' ? 'लाभार्थी मुलीचे वय (SSY — पालकाचे नाही)' : 'Girl child beneficiary age (SSY — not guardian age)'}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="25"
                          value={form.girl_child_age}
                          onChange={(e) => updateField('girl_child_age', e.target.value)}
                          placeholder={lang === 'mr' ? 'उदा. 6 (वय 10 पेक्षा कमी)' : 'e.g., 6 (must be below 10)'}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {error && (
                <div className="rounded border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="flex justify-end border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={evaluate}
                  disabled={loading || authLoading}
                  className="inline-flex items-center gap-2 rounded bg-navy px-7 py-2.5 text-sm font-bold text-white hover:bg-navy-light disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> {t('loading')}
                    </>
                  ) : (
                    <>
                      {t('checkNow')} <Search className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div>
                  <h2 className="text-xl font-extrabold text-navy">
                    {result.counts.likelyEligible} {t('elig_LIKELY_ELIGIBLE')} · {result.counts.needsConfirmation} {t('elig_NEEDS_CONFIRMATION')} · {result.counts.notEligible} {t('elig_NOT_ELIGIBLE')}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> {t('checkAgain')}
                </button>
              </div>

              {focusedItem && (
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-navy">
                    {lang === 'mr' ? 'निवडलेली योजना' : 'Selected Scheme Result'}
                  </div>
                  {renderResultCard(focusedItem, true)}
                </div>
              )}

              {focusedItem ? (
                <div className="border-t border-slate-100 pt-4 space-y-3">
                  <button
                    type="button"
                    onClick={() => setShowOtherMatches((v) => !v)}
                    className="inline-flex items-center gap-2 text-sm font-bold text-navy hover:underline"
                  >
                    {t('exploreOtherSchemes')} ({otherItems.length})
                    <ChevronDown className={`h-4 w-4 transition ${showOtherMatches ? 'rotate-180' : ''}`} />
                  </button>
                  {showOtherMatches && (
                    <div className="space-y-3">{otherItems.map((item) => renderResultCard(item))}</div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">{otherItems.map((item) => renderResultCard(item))}</div>
              )}
            </div>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
