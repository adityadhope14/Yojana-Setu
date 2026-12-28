import React from 'react';
import { CheckCircle2, Clock, XCircle, AlertCircle, FileSearch, Building2, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext.jsx';

export function ApplicationStatusBadge({ status }) {
  const { t } = useLanguage();
  const map = {
    SUBMITTED: { cls: 'bg-blue-50 text-navy border-blue-200', Icon: Clock },
    DOCUMENT_VERIFICATION: { cls: 'bg-amber-50 text-amber-800 border-amber-200', Icon: FileSearch },
    CORRECTION_REQUIRED: { cls: 'bg-orange-50 text-orange-900 border-orange-300', Icon: AlertCircle },
    DEPARTMENT_REVIEW: { cls: 'bg-indigo-50 text-indigo-800 border-indigo-200', Icon: Building2 },
    APPROVED: { cls: 'bg-welfare-greenSoft text-welfare-green border-welfare-greenBorder', Icon: CheckCircle2 },
    REJECTED: { cls: 'bg-red-50 text-red-700 border-red-200', Icon: XCircle },
  };
  const cfg = map[status] || map.SUBMITTED;
  const Icon = cfg.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}>
      <Icon className="h-3.5 w-3.5" />
      {t(`app_${status}`, status)}
    </span>
  );
}

export function EligibilityBadge({ status }) {
  const { t } = useLanguage();
  const map = {
    LIKELY_ELIGIBLE: {
      cls: 'bg-welfare-greenSoft text-welfare-green border-welfare-greenBorder',
      Icon: CheckCircle2,
    },
    NEEDS_CONFIRMATION: {
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
      Icon: AlertCircle,
    },
    NOT_ELIGIBLE: {
      cls: 'bg-slate-100 text-slate-600 border-slate-200',
      Icon: XCircle,
    },
  };
  const cfg = map[status];
  if (!cfg) return null;
  const Icon = cfg.Icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}>
      <Icon className="h-3.5 w-3.5" />
      {t(`elig_${status}`, status)}
    </span>
  );
}

export function MethodBadge({ method, secondaryMethod }) {
  const { t, lang } = useLanguage();
  if (method === 'INTERNAL') {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-welfare-greenSoft border border-welfare-greenBorder px-2 py-0.5 text-[10px] font-bold text-welfare-green">
        <ShieldCheck className="h-3 w-3" /> {t('method_INTERNAL')}
      </span>
    );
  }
  if (method === 'OFFLINE') {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-orange-50 border border-orange-300 px-2 py-0.5 text-[10px] font-bold text-orange-900">
        <MapPin className="h-3 w-3" /> {t('method_OFFLINE')}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className="inline-flex items-center gap-1 rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-navy">
        <ExternalLink className="h-3 w-3" />
        {t('method_EXTERNAL')}
      </span>
      {secondaryMethod === 'OFFLINE' && (
        <span className="inline-flex items-center gap-1 rounded bg-orange-50 border border-orange-300 px-2 py-0.5 text-[10px] font-bold text-orange-900">
          <MapPin className="h-3 w-3" /> {lang === 'mr' ? 'प्रत्यक्ष कार्यालय' : 'In Person'}
        </span>
      )}
    </span>
  );
}

export function CategoryChip({ category }) {
  const { t } = useLanguage();
  return (
    <span className="inline-flex items-center rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-navy">
      {t(`cat_${category}`, category)}
    </span>
  );
}

export function TopicChip({ topic }) {
  const { t } = useLanguage();
  if (!topic) return null;
  return (
    <span className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
      {t(`topic_${topic}`, topic)}
    </span>
  );
}

export function SourceStatusBadge({ status }) {
  const { t } = useLanguage();
  if (!status) return null;
  const map = {
    OFFICIAL_SOURCE: 'bg-blue-50 text-navy border-blue-200',
    PROVIDER_LISTING: 'bg-amber-50 text-amber-900 border-amber-300',
    UNVERIFIED: 'bg-slate-100 text-slate-700 border-slate-300',
  };
  const cls = map[status] || map.UNVERIFIED;
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-semibold ${cls}`}>
      {t(`src_${status}`, status)}
    </span>
  );
}
