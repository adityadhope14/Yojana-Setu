import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowRight, FileCheck2, RefreshCw, AlertTriangle } from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import { CategoryChip } from '../components/StatusBadge.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';
import { api } from '../services/api.js';

export default function PracticePage() {
  const { lang, t } = useLanguage();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDemos = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getPracticeSchemes({ lang });
      setItems(res || []);
    } catch (err) {
      setError(err.message || 'Unable to load direct demo programmes.');
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    loadDemos();
  }, [loadDemos]);

  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        <div className="rounded-md border border-welfare-greenBorder bg-welfare-greenSoft p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-welfare-green shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h1 className="text-xl font-extrabold text-navy">{t('demoSchemesTab')}</h1>
              <p className="text-xs text-slate-700 leading-relaxed">
                {t('demoNotice')}
              </p>
            </div>
          </div>
          <Link
            to="/schemes"
            className="inline-flex shrink-0 items-center justify-center rounded border border-navy/30 bg-white px-4 py-2 text-xs font-bold text-navy hover:bg-blue-50"
          >
            {t('govSchemesTab')}
          </Link>
        </div>

        {loading ? (
          <div className="grid md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-44 rounded-md border border-welfare-line bg-white animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-2.5 text-xs text-red-700">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadDemos}
              className="inline-flex items-center gap-1.5 rounded bg-red-700 px-3.5 py-2 text-xs font-bold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" /> {t('retry')}
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-md border border-welfare-line bg-white p-8 text-center text-sm text-slate-600">
            {lang === 'mr'
              ? 'सध्या कोणताही थेट डेमो कार्यक्रम सक्रिय नाही.'
              : 'No direct demo programmes are active right now.'}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4 items-stretch">
            {items.map((scheme) => {
              const requiredDocs = (scheme.documents || []).filter((d) => d.is_required).length;
              return (
                <article
                  key={scheme.id}
                  className="flex h-full flex-col justify-between rounded-md border border-welfare-line bg-white p-5 shadow-card hover:border-welfare-green/60 transition"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <CategoryChip category={scheme.canonical_category || scheme.category} />
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        <FileCheck2 className="h-3 w-3" /> {t('demoBadge')}
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-navy leading-snug">{scheme.title}</h2>
                    <p className="text-xs text-slate-600 leading-relaxed">{scheme.summary}</p>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      <strong>{t('keyBenefit')}</strong> {scheme.benefits}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      <strong>{t('docsRequired')}</strong> {requiredDocs}
                    </span>
                    <Link
                      to={`/schemes/${scheme.slug}`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded bg-welfare-green px-4 py-2 text-xs font-bold text-white hover:bg-welfare-greenHover"
                    >
                      {t('applyOnYojanaSetu')} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
