import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Save, Plus, Trash2, ArrowLeft, Loader2, ExternalLink, MapPin, ShieldCheck, FileEdit } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { CategoryChip, MethodBadge, SourceStatusBadge } from '../../components/StatusBadge.jsx';
import { api } from '../../services/api.js';
import { INDIA_STATES, INDIA_UTS } from '../../data/locations.js';

const RULE_FIELDS = [
  { value: 'age', label: 'Age' },
  { value: 'annual_income', label: 'Annual Family Income' },
  { value: 'highest_monthly_earnings', label: 'Highest Monthly Individual Earnings' },
  { value: 'category', label: 'Social Category' },
  { value: 'gender', label: 'Gender' },
  { value: 'state', label: 'State / UT' },
  { value: 'residence_area', label: 'Area (RURAL / URBAN)' },
  { value: 'education_level', label: 'Education Level' },
  { value: 'is_farmer', label: 'Is Farmer' },
  { value: 'has_landholding', label: 'Cultivable Landholding' },
  { value: 'is_bpl', label: 'Is BPL Household' },
  { value: 'is_tax_payer', label: 'Income Tax Payer' },
  { value: 'apy_ever_taxpayer', label: 'Ever Income Tax Payer (APY)' },
  { value: 'has_savings_account', label: 'Savings Bank / Post Office Account' },
  { value: 'has_disability', label: 'Disability (40%+)' },
  { value: 'course_level', label: 'Course Level' },
  { value: 'study_mode', label: 'Mode of Study (REGULAR / DISTANCE)' },
  { value: 'study_year', label: 'Study Year' },
  { value: 'board_percentile', label: 'Class XII Board Percentile' },
  { value: 'admission_route', label: 'Admission Route (MERIT / CAP / MANAGEMENT)' },
  { value: 'is_qhei', label: 'Listed QHEI Institution' },
  { value: 'institution_eligible', label: 'Recognised / AICTE Institution' },
  { value: 'other_scholarship', label: 'Receiving Other Scholarship' },
  { value: 'enterprise_stage', label: 'Enterprise Stage (NEW / EXISTING)' },
  { value: 'enterprise_activity', label: 'Business Activity' },
  { value: 'project_cost', label: 'Estimated Project Cost' },
  { value: 'prior_gov_subsidy', label: 'Prior Govt. Enterprise Subsidy' },
  { value: 'repaid_tarun_loan', label: 'Repaid Previous Tarun Loan' },
  { value: 'maternity_status', label: 'Maternity Status' },
  { value: 'child_order', label: 'Child Order (FIRST / SECOND / OTHER)' },
  { value: 'second_child_is_girl', label: 'Second Child is Girl' },
  { value: 'pmmvy_target_group', label: 'PMMVY Qualifying Group' },
  { value: 'regular_gov_employee', label: 'Regular Govt / PSU Employee' },
  { value: 'girl_child_age', label: 'Girl Child Beneficiary Age (SSY)' },
];

const EMPTY_SCHEME = {
  title: '',
  short_title: '',
  category: 'Education',
  topic_label: '',
  ministry: '',
  responsible_org: '',
  jurisdiction: 'All India',
  summary: '',
  benefits: '',
  apply_steps: '',
  // Independent source fields — new listings always start UNVERIFIED!
  source_url: '',
  source_label: '',
  source_status: 'UNVERIFIED',
  source_notes: '',
  last_checked_at: '',
  // Three primary application routes
  application_method: 'EXTERNAL',
  secondary_method: '',
  application_url: '',
  tracking_url: '',
  offline_office_type: '',
  offline_instructions: '',
  office_contact: '',
  locator_url: '',
  application_cycle: '',
  enrolment_status: 'VERIFY_PORTAL',
  window_start_date: '',
  deadline: '',
  is_draft: false,
  is_active: true,
  is_practice: false,
  verified_status: 'VERIFIED',
  mr_title: '',
  mr_summary: '',
  mr_benefits: '',
  mr_apply_steps: '',
  mr_offline_instructions: '',
  rules: [{ id: '', field: 'age', operator: '>=', value_json: '18', label: 'Age must be at least 18 years', explanation: '', benefit_scope: 'PRIMARY', rule_group: '' }],
  documents: [
    { doc_key: 'identity_proof', name: 'Identity Proof (Sample Only)', how_to_obtain: 'Attach a fictional sample file in this portal.', is_required: true },
  ],
};

function isValidHttps(url) {
  if (!url) return true;
  try {
    const u = new URL(url.trim());
    return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.');
  } catch {
    return false;
  }
}

export default function AdminSchemeFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY_SCHEME);
  const [originalAppCount, setOriginalAppCount] = useState(0);
  const [originalMethod, setOriginalMethod] = useState(null);
  const [originalTranslations, setOriginalTranslations] = useState(null);
  const [routeMemory, setRouteMemory] = useState({});
  const [showMarathi, setShowMarathi] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!isEdit) return;
    (async () => {
      try {
        const list = await api.adminSchemes({ includeArchived: true });
        const found = list.find((s) => s.id === id);
        if (!found) {
          setError('Scheme not found.');
          return;
        }
        setOriginalAppCount(Number(found.application_count || 0));
        setOriginalMethod(found.application_method || 'EXTERNAL');
        setOriginalTranslations(found.translations_json || null);
        const mr = found.translations_json?.mr || {};
        if (mr.title || mr.summary || mr.benefits) setShowMarathi(true);
        const derivedStatus =
          found.source_status ||
          (found.is_practice || found.verified_status === 'FICTIONAL_DEMO' ? 'PROVIDER_LISTING' : found.source_url?.startsWith('https://') && found.last_checked_at ? 'OFFICIAL_SOURCE' : 'UNVERIFIED');
        setForm({
          title: found.title || '',
          short_title: found.short_title || '',
          category: found.category || 'Education',
          topic_label: found.topic_label || '',
          ministry: found.ministry || '',
          responsible_org: found.responsible_org || '',
          jurisdiction: found.jurisdiction || 'All India',
          summary: found.summary || '',
          benefits: found.benefits || '',
          apply_steps: found.apply_steps || '',
          source_url: found.source_url || '',
          source_label: found.source_label || '',
          source_status: derivedStatus,
          source_notes: found.source_notes || '',
          last_checked_at: found.last_checked_at ? String(found.last_checked_at).slice(0, 10) : '',
          application_method: found.application_method || 'EXTERNAL',
          secondary_method: found.secondary_method || '',
          application_url: found.application_url || '',
          tracking_url: found.tracking_url || '',
          offline_office_type: found.offline_office_type || '',
          offline_instructions: found.offline_instructions || '',
          office_contact: found.office_contact || '',
          locator_url: found.locator_url || '',
          application_cycle: found.application_cycle || '',
          enrolment_status: found.enrolment_status || 'VERIFY_PORTAL',
          window_start_date: found.window_start_date ? String(found.window_start_date).slice(0, 10) : '',
          deadline: found.deadline ? String(found.deadline).slice(0, 10) : '',
          is_draft: Boolean(found.is_draft),
          is_active: found.is_active !== false,
          is_practice: Boolean(found.is_practice),
          verified_status: found.verified_status || 'VERIFIED',
          mr_title: mr.title || '',
          mr_summary: mr.summary || '',
          mr_benefits: mr.benefits || '',
          mr_apply_steps: mr.apply_steps || '',
          mr_offline_instructions: mr.offline_instructions || '',
          rules: (found.rules || []).map((r) => ({
            id: r.id || '',
            field: r.field,
            operator: r.operator,
            value_json: typeof r.value_json === 'string' ? r.value_json : JSON.stringify(r.value_json),
            label: r.label || '',
            explanation: r.explanation || '',
            benefit_scope: r.benefit_scope || 'PRIMARY',
            rule_group: r.rule_group || '',
          })),
          documents: (found.documents || []).map((d) => ({
            doc_key: d.doc_key,
            name: d.name,
            how_to_obtain: d.how_to_obtain,
            is_required: d.is_required !== false,
          })),
        });
      } catch (err) {
        setError(err.message || 'Could not load scheme.');
      } finally {
        setLoading(false);
      }
    })();
  }, [id, isEdit]);

  const parseRuleValue = (raw) => {
    const t = String(raw).trim();
    if (t === 'true') return true;
    if (t === 'false') return false;
    if (t !== '' && !Number.isNaN(Number(t))) return Number(t);
    try {
      return JSON.parse(t);
    } catch {
      return t;
    }
  };

  // Switch primary route while preserving ALL shared fields, source fields, and route-specific drafts!
  const handleSwitchMethod = (nextMethod) => {
    setRouteMemory((prev) => ({
      ...prev,
      [form.application_method]: {
        secondary_method: form.secondary_method,
        application_url: form.application_url,
        tracking_url: form.tracking_url,
        offline_office_type: form.offline_office_type,
        offline_instructions: form.offline_instructions,
        office_contact: form.office_contact,
        locator_url: form.locator_url,
      },
    }));
    const saved = routeMemory[nextMethod] || {};
    setForm((prev) => ({
      ...prev,
      application_method: nextMethod,
      secondary_method: nextMethod === 'EXTERNAL' ? (saved.secondary_method ?? prev.secondary_method ?? '') : '',
      application_url: saved.application_url !== undefined ? saved.application_url : prev.application_url,
      tracking_url: saved.tracking_url !== undefined ? saved.tracking_url : prev.tracking_url,
      offline_office_type: saved.offline_office_type !== undefined ? saved.offline_office_type : prev.offline_office_type,
      offline_instructions: saved.offline_instructions !== undefined ? saved.offline_instructions : prev.offline_instructions,
      office_contact: saved.office_contact !== undefined ? saved.office_contact : prev.office_contact,
      locator_url: saved.locator_url !== undefined ? saved.locator_url : prev.locator_url,
      // Explicitly DO NOT wipe source_url, source_label, source_status, ministry, or deadline!
    }));
    setFieldErrors({});
  };

  const validateClient = () => {
    const errs = {};
    if (form.title.trim().length < 3) errs.title = 'Scheme title must be at least 3 characters.';
    if (form.summary.trim().length < 10) errs.summary = 'Summary must be at least 10 characters.';
    if (form.benefits.trim().length < 5) errs.benefits = 'Benefits description is required.';
    if (form.apply_steps.trim().length < 5) errs.apply_steps = 'Application steps are required.';
    if (form.source_url.trim() && !(form.application_method === 'INTERNAL' && form.source_url.trim().startsWith('/')) && !isValidHttps(form.source_url)) {
      errs.source_url = 'Enter a valid HTTPS URL without embedded credentials.';
    }
    if (form.source_status === 'OFFICIAL_SOURCE') {
      if (!(form.responsible_org.trim() || form.ministry.trim())) errs.responsible_org = 'Required for Official Source.';
      if (form.source_label.trim().length < 3) errs.source_label = 'Meaningful Source Label is required for Official Source.';
      if (!isValidHttps(form.source_url) || !form.source_url.trim()) errs.source_url = 'Valid HTTPS Official Source URL is required.';
      if (!form.last_checked_at) errs.last_checked_at = 'Last Reviewed date is required for Official Source.';
      if (form.source_notes.trim().length < 8) errs.source_notes = 'Document reviewer verification notes (min 8 chars).';
    }
    if (form.application_method === 'EXTERNAL') {
      if (!form.application_url.trim() || !isValidHttps(form.application_url)) {
        errs.application_url = 'Valid HTTPS Official Application URL is required.';
      }
      if (form.tracking_url.trim() && !isValidHttps(form.tracking_url)) {
        errs.tracking_url = 'Tracking URL must use HTTPS.';
      }
      if (form.secondary_method === 'OFFLINE' && !form.offline_office_type.trim()) {
        errs.offline_office_type = 'Office type is required when "Also available in person" is enabled.';
      }
    }
    if (form.application_method === 'OFFLINE') {
      if (!form.offline_office_type.trim()) errs.offline_office_type = 'Office type / name is required.';
      if (!form.offline_instructions.trim()) errs.offline_instructions = 'In-person instructions are required.';
      if (form.locator_url.trim() && !isValidHttps(form.locator_url)) errs.locator_url = 'Locator URL must use HTTPS.';
    }
    if (form.window_start_date && form.deadline && form.window_start_date > form.deadline) {
      errs.deadline = 'Closing deadline cannot be earlier than opening date.';
    }
    return errs;
  };

  const submitWithPublishMode = async ({ saveAsDraft }) => {
    if (saving) return;
    setError('');
    const errs = validateClient();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError('Please fix the highlighted fields before saving. Your typed values are preserved.');
      return;
    }
    setFieldErrors({});
    setSaving(true);
    try {
      const hasMrInput =
        form.mr_title.trim() || form.mr_summary.trim() || form.mr_benefits.trim() || form.mr_apply_steps.trim() || form.mr_offline_instructions.trim();
      const translations_json = hasMrInput
        ? {
            ...(originalTranslations || {}),
            mr: {
              ...(originalTranslations?.mr || {}),
              ...(form.mr_title.trim() ? { title: form.mr_title.trim() } : {}),
              ...(form.mr_summary.trim() ? { summary: form.mr_summary.trim() } : {}),
              ...(form.mr_benefits.trim() ? { benefits: form.mr_benefits.trim() } : {}),
              ...(form.mr_apply_steps.trim() ? { apply_steps: form.mr_apply_steps.trim() } : {}),
              ...(form.mr_offline_instructions.trim() ? { offline_instructions: form.mr_offline_instructions.trim() } : {}),
            },
          }
        : originalTranslations || null;

      const payload = {
        title: form.title.trim(),
        short_title: form.short_title.trim() || null,
        category: form.category,
        topic_label: form.topic_label.trim() || null,
        ministry: form.ministry.trim() || null,
        responsible_org: form.responsible_org.trim() || null,
        jurisdiction: form.jurisdiction.trim() || 'All India',
        summary: form.summary.trim(),
        benefits: form.benefits.trim(),
        apply_steps: form.apply_steps.trim(),
        source_url: form.source_url.trim() || null,
        source_label: form.source_label.trim() || null,
        source_status: form.source_status,
        source_notes: form.source_notes.trim() || null,
        last_checked_at: form.last_checked_at || null,
        application_method: form.application_method,
        secondary_method: form.application_method === 'EXTERNAL' && form.secondary_method === 'OFFLINE' ? 'OFFLINE' : null,
        application_url: form.application_method === 'EXTERNAL' ? (form.application_url.trim() || null) : null,
        tracking_url: form.application_method !== 'INTERNAL' ? (form.tracking_url.trim() || null) : null,
        offline_office_type:
          form.application_method === 'OFFLINE' || (form.application_method === 'EXTERNAL' && form.secondary_method === 'OFFLINE')
            ? (form.offline_office_type.trim() || null)
            : null,
        offline_instructions:
          form.application_method === 'OFFLINE' || (form.application_method === 'EXTERNAL' && form.secondary_method === 'OFFLINE')
            ? (form.offline_instructions.trim() || null)
            : null,
        office_contact:
          form.application_method === 'OFFLINE' || (form.application_method === 'EXTERNAL' && form.secondary_method === 'OFFLINE')
            ? (form.office_contact.trim() || null)
            : null,
        locator_url:
          form.application_method === 'OFFLINE' || (form.application_method === 'EXTERNAL' && form.secondary_method === 'OFFLINE')
            ? (form.locator_url.trim() || null)
            : null,
        application_cycle: form.application_cycle.trim() || null,
        enrolment_status: form.enrolment_status,
        window_start_date: form.window_start_date || null,
        deadline: form.deadline || null,
        is_draft: Boolean(saveAsDraft),
        is_active: saveAsDraft ? false : true,
        is_practice: form.application_method === 'INTERNAL' ? true : false,
        verified_status:
          form.source_status === 'OFFICIAL_SOURCE' ? 'VERIFIED' : form.application_method === 'INTERNAL' ? 'FICTIONAL_DEMO' : 'VERIFIED',
        translations_json,
        rules: form.rules
          .filter((r) => r.field && r.label.trim())
          .map((r) => ({
            ...(r.id ? { id: r.id } : {}),
            field: r.field,
            operator: r.operator,
            value_json: parseRuleValue(r.value_json),
            label: r.label.trim(),
            explanation: r.explanation?.trim() || null,
            benefit_scope: r.benefit_scope || 'PRIMARY',
            rule_group: r.rule_group?.trim() || null,
          })),
        documents: form.documents
          .filter((d) => d.name.trim())
          .map((d, idx) => ({
            doc_key: d.doc_key.trim() || `doc_${idx + 1}`,
            name: d.name.trim(),
            how_to_obtain: d.how_to_obtain.trim() || 'Check issuer instructions.',
            is_required: Boolean(d.is_required),
          })),
      };

      if (isEdit) {
        await api.adminUpdateScheme(id, payload);
      } else {
        await api.adminCreateScheme(payload);
      }
      navigate('/admin/schemes');
    } catch (err) {
      setError(err.message || 'Failed to save scheme. Your typed values are preserved.');
    } finally {
      setSaving(false);
    }
  };

  const methodLockedByHistory = isEdit && originalAppCount > 0;

  return (
    <AdminLayout title={isEdit ? 'Edit Scheme' : 'Add New Scheme'}>
      <div className="space-y-5">
        <Link to="/admin/schemes" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-navy">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Scheme Management
        </Link>

        {loading ? (
          <div className="h-72 rounded-md border border-welfare-line bg-white animate-pulse" />
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitWithPublishMode({ saveAsDraft: form.is_draft });
            }}
            noValidate
            className="grid lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-8 space-y-5">
              {error && (
                <div className="rounded border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700" role="alert">
                  {error}
                </div>
              )}

              {/* Section 1: Basic Scheme Details */}
              <div className="rounded-md border border-welfare-line bg-white p-6 shadow-card space-y-4">
                <h2 className="text-base font-bold text-navy">1. Scheme Details</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Scheme Title *</label>
                    <input
                      type="text"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      className={`w-full rounded border px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.title ? 'border-red-400' : 'border-slate-300'}`}
                    />
                    {fieldErrors.title && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.title}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Short Title</label>
                    <input
                      type="text"
                      value={form.short_title}
                      onChange={(e) => setForm({ ...form, short_title: e.target.value })}
                      placeholder="e.g., PMEGP"
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    >
                      <option>Education</option>
                      <option>Employment</option>
                      <option>Healthcare</option>
                      <option>Women</option>
                      <option>Housing</option>
                      <option>Agriculture</option>
                      <option>Senior Citizens</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Administering Organisation / Provider</label>
                    <input
                      type="text"
                      value={form.responsible_org}
                      onChange={(e) => setForm({ ...form, responsible_org: e.target.value })}
                      placeholder="e.g., Ministry of Education / Yojana Setu"
                      className={`w-full rounded border px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.responsible_org ? 'border-red-400' : 'border-slate-300'}`}
                    />
                    {fieldErrors.responsible_org && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.responsible_org}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Ministry / Department (optional)</label>
                    <input
                      type="text"
                      value={form.ministry}
                      onChange={(e) => setForm({ ...form, ministry: e.target.value })}
                      placeholder="e.g., Department of Higher Education"
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Jurisdiction / Eligible Locations</label>
                    <select
                      value={form.jurisdiction}
                      onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    >
                      <option value="All India">All India</option>
                      <optgroup label="States (28)">
                        {INDIA_STATES.map((s) => (
                          <option key={s.code} value={s.name}>{s.name}</option>
                        ))}
                      </optgroup>
                      <optgroup label="Union Territories (8)">
                        {INDIA_UTS.map((u) => (
                          <option key={u.code} value={u.name}>{u.name}</option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Topic Label (optional)</label>
                    <input
                      type="text"
                      value={form.topic_label}
                      onChange={(e) => setForm({ ...form, topic_label: e.target.value })}
                      placeholder="e.g., Non-Repayable Scholarship"
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Summary / Description *</label>
                    <textarea
                      rows={3}
                      value={form.summary}
                      onChange={(e) => setForm({ ...form, summary: e.target.value })}
                      className={`w-full rounded border px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.summary ? 'border-red-400' : 'border-slate-300'}`}
                    />
                    {fieldErrors.summary && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.summary}</p>}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Benefits *</label>
                    <textarea
                      rows={2}
                      value={form.benefits}
                      onChange={(e) => setForm({ ...form, benefits: e.target.value })}
                      className={`w-full rounded border px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.benefits ? 'border-red-400' : 'border-slate-300'}`}
                    />
                    {fieldErrors.benefits && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.benefits}</p>}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Application Steps *</label>
                    <textarea
                      rows={3}
                      value={form.apply_steps}
                      onChange={(e) => setForm({ ...form, apply_steps: e.target.value })}
                      className={`w-full rounded border px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.apply_steps ? 'border-red-400' : 'border-slate-300'}`}
                    />
                    {fieldErrors.apply_steps && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.apply_steps}</p>}
                  </div>
                </div>
              </div>

              {/* Section 2: Application Method — exact three primary choices */}
              <div className="rounded-md border border-welfare-line bg-white p-6 shadow-card space-y-4">
                <h2 className="text-base font-bold text-navy">2. How to Apply &amp; Application Window</h2>
                <div className="grid sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Application method">
                  {[
                    { value: 'INTERNAL', title: 'Apply on Yojana Setu', desc: 'Collects application & sample files inside this app.', Icon: ShieldCheck },
                    { value: 'EXTERNAL', title: 'Apply on Official Portal', desc: 'Opens a validated HTTPS provider portal URL.', Icon: ExternalLink },
                    { value: 'OFFLINE', title: 'Apply in Person', desc: 'Office instructions, location & document checklist.', Icon: MapPin },
                  ].map((routeOpt) => {
                    const { value, title, desc } = routeOpt;
                    const RouteIcon = routeOpt.Icon;
                    const selected = form.application_method === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        disabled={methodLockedByHistory && value !== originalMethod}
                        onClick={() => handleSwitchMethod(value)}
                        className={`rounded-md border p-3.5 text-left transition disabled:opacity-50 disabled:cursor-not-allowed ${
                          selected
                            ? 'border-navy bg-blue-50 ring-2 ring-navy/20'
                            : 'border-slate-200 bg-slate-50 hover:border-navy/40'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-navy">
                          <RouteIcon className="h-4 w-4 shrink-0" /> {title}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600 leading-snug">{desc}</p>
                      </button>
                    );
                  })}
                </div>
                {methodLockedByHistory && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                    Application method is locked because {originalAppCount} historical application(s) reference this scheme.
                  </p>
                )}

                {form.application_method === 'INTERNAL' && (
                  <div className="rounded border border-welfare-greenBorder bg-welfare-greenSoft px-3.5 py-2.5 text-xs text-green-950">
                    Accepts submissions directly inside Yojana Setu and queues them for the Yojana Setu review team. No external application URL is required. Your Source fields in Section 3 remain fully preserved.
                  </div>
                )}

                {form.application_method === 'EXTERNAL' && (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Official Application URL (HTTPS) *</label>
                      <input
                        type="url"
                        value={form.application_url}
                        onChange={(e) => setForm({ ...form, application_url: e.target.value })}
                        placeholder="https://..."
                        className={`w-full rounded border px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.application_url ? 'border-red-400' : 'border-slate-300'}`}
                      />
                      {fieldErrors.application_url && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.application_url}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Application Tracking URL (optional HTTPS)</label>
                      <input
                        type="url"
                        value={form.tracking_url}
                        onChange={(e) => setForm({ ...form, tracking_url: e.target.value })}
                        placeholder="https://..."
                        className={`w-full rounded border px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.tracking_url ? 'border-red-400' : 'border-slate-300'}`}
                      />
                      {fieldErrors.tracking_url && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.tracking_url}</p>}
                    </div>
                    <div className="sm:col-span-2">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.secondary_method === 'OFFLINE'}
                          onChange={(e) => setForm({ ...form, secondary_method: e.target.checked ? 'OFFLINE' : '' })}
                          className="accent-navy"
                        />
                        Also available in person
                      </label>
                    </div>
                  </div>
                )}

                {(form.application_method === 'OFFLINE' || (form.application_method === 'EXTERNAL' && form.secondary_method === 'OFFLINE')) && (
                  <div className="grid sm:grid-cols-2 gap-4 rounded border border-orange-200 bg-orange-50/40 p-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Office Name / Type *</label>
                      <input
                        type="text"
                        value={form.offline_office_type}
                        onChange={(e) => setForm({ ...form, offline_office_type: e.target.value })}
                        placeholder="e.g., Post Office / Bank Branch / Gram Panchayat"
                        className={`w-full rounded border bg-white px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.offline_office_type ? 'border-red-400' : 'border-slate-300'}`}
                      />
                      {fieldErrors.offline_office_type && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.offline_office_type}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Office Contact / Helpline (optional)</label>
                      <input
                        type="text"
                        value={form.office_contact}
                        onChange={(e) => setForm({ ...form, office_contact: e.target.value })}
                        placeholder="e.g., Mon–Fri 10 AM – 5 PM"
                        className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm focus:border-navy focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">In-Person Instructions *</label>
                      <textarea
                        rows={2}
                        value={form.offline_instructions}
                        onChange={(e) => setForm({ ...form, offline_instructions: e.target.value })}
                        placeholder="Explain which office to visit, what documents to bring, and how to find the local office."
                        className={`w-full rounded border bg-white px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.offline_instructions ? 'border-red-400' : 'border-slate-300'}`}
                      />
                      {fieldErrors.offline_instructions && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.offline_instructions}</p>}
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Office Locator URL (optional HTTPS)</label>
                      <input
                        type="url"
                        value={form.locator_url}
                        onChange={(e) => setForm({ ...form, locator_url: e.target.value })}
                        placeholder="https://..."
                        className={`w-full rounded border bg-white px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.locator_url ? 'border-red-400' : 'border-slate-300'}`}
                      />
                      {fieldErrors.locator_url && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.locator_url}</p>}
                    </div>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Application Window</label>
                    <select
                      value={form.enrolment_status}
                      onChange={(e) => setForm({ ...form, enrolment_status: e.target.value })}
                      className="w-full rounded border border-slate-300 px-2.5 py-2 text-xs focus:border-navy focus:outline-none"
                    >
                      <option value="OPEN">Open / Rolling</option>
                      <option value="VERIFY_PORTAL">Check Official Portal</option>
                      <option value="CLOSED">Closed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Cycle Label</label>
                    <input
                      type="text"
                      value={form.application_cycle}
                      onChange={(e) => setForm({ ...form, application_cycle: e.target.value })}
                      placeholder="e.g., Rolling / 2026–27"
                      className="w-full rounded border border-slate-300 px-2.5 py-2 text-xs focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Opens On (optional)</label>
                    <input
                      type="date"
                      value={form.window_start_date}
                      onChange={(e) => setForm({ ...form, window_start_date: e.target.value })}
                      className="w-full rounded border border-slate-300 px-2.5 py-2 text-xs focus:border-navy focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Deadline (optional)</label>
                    <input
                      type="date"
                      value={form.deadline}
                      onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                      className={`w-full rounded border px-2.5 py-2 text-xs focus:border-navy focus:outline-none ${fieldErrors.deadline ? 'border-red-400' : 'border-slate-300'}`}
                    />
                    {fieldErrors.deadline && <p className="mt-1 text-[10px] text-red-600">{fieldErrors.deadline}</p>}
                  </div>
                </div>
              </div>

              {/* Section 3: Independent Source Provenance (visible on ALL 3 routes!) */}
              <div className="rounded-md border border-welfare-line bg-white p-6 shadow-card space-y-4">
                <div>
                  <h2 className="text-base font-bold text-navy">3. Source &amp; Verification Details</h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Kept completely independent of application method. A source link never converts a Yojana Setu listing into a government approval.
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Source Label</label>
                    <input
                      type="text"
                      value={form.source_label}
                      onChange={(e) => setForm({ ...form, source_label: e.target.value })}
                      placeholder="e.g., Ministry of Education / Yojana Setu"
                      className={`w-full rounded border px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.source_label ? 'border-red-400' : 'border-slate-300'}`}
                    />
                    {fieldErrors.source_label && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.source_label}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Official Source URL (separate from Apply URL)</label>
                    <input
                      type="url"
                      value={form.source_url}
                      onChange={(e) => setForm({ ...form, source_url: e.target.value })}
                      placeholder="https://..."
                      className={`w-full rounded border px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.source_url ? 'border-red-400' : 'border-slate-300'}`}
                    />
                    {fieldErrors.source_url && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.source_url}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Source Status</label>
                    <select
                      value={form.source_status}
                      onChange={(e) => setForm({ ...form, source_status: e.target.value })}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                    >
                      <option value="UNVERIFIED">Unverified Source</option>
                      <option value="PROVIDER_LISTING">Provider&apos;s Own Listing</option>
                      <option value="OFFICIAL_SOURCE">Official Source</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Last Reviewed Date</label>
                    <input
                      type="date"
                      value={form.last_checked_at}
                      onChange={(e) => setForm({ ...form, last_checked_at: e.target.value })}
                      className={`w-full rounded border px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.last_checked_at ? 'border-red-400' : 'border-slate-300'}`}
                    />
                    {fieldErrors.last_checked_at && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.last_checked_at}</p>}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Reviewer Verification Notes {form.source_status === 'OFFICIAL_SOURCE' && '*'}
                    </label>
                    <textarea
                      rows={2}
                      value={form.source_notes}
                      onChange={(e) => setForm({ ...form, source_notes: e.target.value })}
                      placeholder="Document the page, notification, or circular checked before marking Official Source."
                      className={`w-full rounded border px-3 py-2 text-sm focus:border-navy focus:outline-none ${fieldErrors.source_notes ? 'border-red-400' : 'border-slate-300'}`}
                    />
                    {fieldErrors.source_notes && <p className="mt-1 text-[11px] text-red-600">{fieldErrors.source_notes}</p>}
                  </div>
                </div>
              </div>

              {/* Section 4: Rules Builder */}
              <div className="rounded-md border border-welfare-line bg-white p-6 shadow-card space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-navy">4. Structured Eligibility Rules</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        rules: [...form.rules, { id: '', field: 'age', operator: '>=', value_json: '18', label: '', explanation: '', benefit_scope: 'PRIMARY', rule_group: '' }],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded border border-navy/30 px-2.5 py-1 text-xs font-bold text-navy hover:bg-blue-50"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Rule
                  </button>
                </div>
                <div className="space-y-3">
                  {form.rules.map((rule, idx) => (
                    <div key={idx} className="rounded border border-slate-200 bg-slate-50 p-3 space-y-2">
                      <div className="grid sm:grid-cols-12 gap-2 items-center">
                        <select
                          value={rule.field}
                          onChange={(e) => {
                            const next = [...form.rules];
                            next[idx] = { ...next[idx], field: e.target.value };
                            setForm({ ...form, rules: next });
                          }}
                          className="sm:col-span-4 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        >
                          {RULE_FIELDS.map((rf) => (
                            <option key={rf.value} value={rf.value}>{rf.label}</option>
                          ))}
                        </select>
                        <select
                          value={rule.operator}
                          onChange={(e) => {
                            const next = [...form.rules];
                            next[idx] = { ...next[idx], operator: e.target.value };
                            setForm({ ...form, rules: next });
                          }}
                          className="sm:col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        >
                          <option value=">=">&gt;=</option>
                          <option value=">">&gt;</option>
                          <option value="<=">&lt;=</option>
                          <option value="<">&lt;</option>
                          <option value="=">=</option>
                          <option value="!=">!=</option>
                          <option value="IN">IN</option>
                        </select>
                        <input
                          type="text"
                          value={rule.value_json}
                          onChange={(e) => {
                            const next = [...form.rules];
                            next[idx] = { ...next[idx], value_json: e.target.value };
                            setForm({ ...form, rules: next });
                          }}
                          placeholder="Value (e.g., 18, true, [&quot;MERIT&quot;])"
                          className="sm:col-span-5 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, rules: form.rules.filter((_, i) => i !== idx) })}
                          className="sm:col-span-1 flex justify-center text-red-500 hover:text-red-700"
                          aria-label="Remove rule"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={rule.label}
                          onChange={(e) => {
                            const next = [...form.rules];
                            next[idx] = { ...next[idx], label: e.target.value };
                            setForm({ ...form, rules: next });
                          }}
                          placeholder="Readable criterion label *"
                          className="sm:col-span-6 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        />
                        <select
                          value={rule.benefit_scope || 'PRIMARY'}
                          onChange={(e) => {
                            const next = [...form.rules];
                            next[idx] = { ...next[idx], benefit_scope: e.target.value };
                            setForm({ ...form, rules: next });
                          }}
                          className="sm:col-span-3 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        >
                          <option value="PRIMARY">Primary Benefit</option>
                          <option value="INTEREST_SUBVENTION">Interest Subvention</option>
                        </select>
                        <input
                          type="text"
                          value={rule.rule_group || ''}
                          onChange={(e) => {
                            const next = [...form.rules];
                            next[idx] = { ...next[idx], rule_group: e.target.value };
                            setForm({ ...form, rules: next });
                          }}
                          placeholder="OR group (opt.)"
                          className="sm:col-span-3 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 5: Required Documents */}
              <div className="rounded-md border border-welfare-line bg-white p-6 shadow-card space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-navy">5. Required Documents</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        documents: [
                          ...form.documents,
                          { doc_key: `doc_${form.documents.length + 1}`, name: '', how_to_obtain: '', is_required: true },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded border border-navy/30 px-2.5 py-1 text-xs font-bold text-navy hover:bg-blue-50"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Document
                  </button>
                </div>
                <div className="space-y-3">
                  {form.documents.map((doc, idx) => (
                    <div key={idx} className="grid sm:grid-cols-12 gap-2 rounded border border-slate-200 bg-slate-50 p-3 items-center">
                      <input
                        type="text"
                        value={doc.name}
                        onChange={(e) => {
                          const next = [...form.documents];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setForm({ ...form, documents: next });
                        }}
                        placeholder="Document name"
                        className="sm:col-span-4 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={doc.how_to_obtain}
                        onChange={(e) => {
                          const next = [...form.documents];
                          next[idx] = { ...next[idx], how_to_obtain: e.target.value };
                          setForm({ ...form, documents: next });
                        }}
                        placeholder="How to obtain"
                        className="sm:col-span-5 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      />
                      <label className="sm:col-span-2 flex items-center gap-1 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={doc.is_required}
                          onChange={(e) => {
                            const next = [...form.documents];
                            next[idx] = { ...next[idx], is_required: e.target.checked };
                            setForm({ ...form, documents: next });
                          }}
                        />
                        Required
                      </label>
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, documents: form.documents.filter((_, i) => i !== idx) })}
                        className="sm:col-span-1 flex justify-center text-red-500 hover:text-red-700"
                        aria-label="Remove document"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 6: Optional Marathi Content */}
              <div className="rounded-md border border-welfare-line bg-white p-6 shadow-card space-y-3">
                <button
                  type="button"
                  onClick={() => setShowMarathi((v) => !v)}
                  className="flex w-full items-center justify-between text-sm font-bold text-navy"
                >
                  <span>6. Marathi Translation (Optional — मराठी)</span>
                  <span className="text-xs text-slate-500">{showMarathi ? 'Hide' : 'Expand'}</span>
                </button>
                {showMarathi && (
                  <div className="grid gap-3 pt-2">
                    <input
                      type="text"
                      value={form.mr_title}
                      onChange={(e) => setForm({ ...form, mr_title: e.target.value })}
                      placeholder="योजनेचे मराठी नाव"
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={2}
                      value={form.mr_summary}
                      onChange={(e) => setForm({ ...form, mr_summary: e.target.value })}
                      placeholder="थोडक्यात माहिती (मराठी)"
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={2}
                      value={form.mr_benefits}
                      onChange={(e) => setForm({ ...form, mr_benefits: e.target.value })}
                      placeholder="मुख्य लाभ (मराठी)"
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={2}
                      value={form.mr_apply_steps}
                      onChange={(e) => setForm({ ...form, mr_apply_steps: e.target.value })}
                      placeholder="अर्ज प्रक्रिया (मराठी)"
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                    />
                    {(form.application_method === 'OFFLINE' || form.secondary_method === 'OFFLINE') && (
                      <textarea
                        rows={2}
                        value={form.mr_offline_instructions}
                        onChange={(e) => setForm({ ...form, mr_offline_instructions: e.target.value })}
                        placeholder="प्रत्यक्ष कार्यालयीन सूचना (मराठी)"
                        className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                      />
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right Sidebar: Live Citizen Preview & Publishing */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
              <div className="rounded-md border border-blue-200 bg-white p-5 shadow-card space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-navy">
                  Citizen Card Preview
                </div>
                <div className="rounded border border-welfare-line bg-slate-50/70 p-4 space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    <CategoryChip category={form.category} />
                    <MethodBadge method={form.application_method} secondaryMethod={form.secondary_method} />
                    <SourceStatusBadge status={form.source_status} />
                  </div>
                  <div className="text-sm font-bold text-navy leading-snug">
                    {form.title || 'Scheme Title Preview'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {form.responsible_org || form.ministry || 'Provider not specified'} · {form.jurisdiction || 'All India'}
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {form.summary || 'Short summary will appear here.'}
                  </p>
                  {form.application_method === 'INTERNAL' ? (
                    <div className="rounded bg-welfare-green px-3 py-2 text-center text-xs font-bold text-white">
                      Apply on Yojana Setu
                    </div>
                  ) : form.application_method === 'OFFLINE' ? (
                    <div className="rounded border border-orange-300 bg-orange-50 px-3 py-2 text-center text-xs font-bold text-orange-900">
                      Apply in Person ({form.offline_office_type || 'office TBD'})
                    </div>
                  ) : (
                    <div className="rounded bg-saffron px-3 py-2 text-center text-xs font-bold text-white">
                      Apply on Official Portal ↗
                    </div>
                  )}
                  {form.source_label && (
                    <div className="text-[10px] text-slate-500">
                      Source: {form.source_label}{form.source_url ? ` (${form.source_url})` : ''}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-md border border-welfare-line bg-white p-5 shadow-card space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Publishing</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Save as a draft to review later without showing it to citizens, or publish immediately to <strong>All Schemes</strong>.
                </p>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => submitWithPublishMode({ saveAsDraft: false })}
                  className="flex w-full items-center justify-center gap-2 rounded bg-navy px-4 py-2.5 text-xs font-bold text-white hover:bg-navy-light disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {isEdit && !form.is_draft ? 'Save Published Changes' : 'Publish Scheme'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => submitWithPublishMode({ saveAsDraft: true })}
                  className="flex w-full items-center justify-center gap-2 rounded border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <FileEdit className="h-3.5 w-3.5" />
                  Save as Draft
                </button>
              </div>
            </aside>
          </form>
        )}
      </div>
    </AdminLayout>
  );
}
