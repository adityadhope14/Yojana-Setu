import React, { useEffect, useRef } from 'react';
import { Sparkles, X, FileText, ExternalLink, Loader2 } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext.jsx';

export default function ExplainModal({ open, onClose, scheme, explanation, loading, error, onRetry }) {
  const { lang, t } = useLanguage();
  const closeRef = useRef(null);
  const openerRef = useRef(null);

  useEffect(() => {
    if (open) {
      openerRef.current = document.activeElement;
      setTimeout(() => closeRef.current?.focus(), 0);
      const onKey = (e) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', onKey);
      return () => {
        window.removeEventListener('keydown', onKey);
        if (openerRef.current && typeof openerRef.current.focus === 'function') {
          openerRef.current.focus();
        }
      };
    }
  }, [open, onClose]);

  if (!open || !scheme) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="explain-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[86vh] w-full max-w-xl flex-col overflow-hidden rounded-lg bg-white shadow-elevated">
        <div className="ai-header-gradient flex items-start justify-between px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-white/15">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 id="explain-modal-title" className="text-base font-bold leading-tight text-white">
                {lang === 'mr' ? 'सोप्या भाषेत स्पष्टीकरण' : 'Scheme Explanation'}
              </h2>
              <p className="text-xs text-purple-100">
                {lang === 'mr' ? 'सहज समजण्यासाठी सारांश' : 'Simplified for easy understanding'}
              </p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="rounded p-1 text-white/80 hover:bg-white/15 hover:text-white focus:outline-none focus:ring-2 focus:ring-white"
            aria-label={t('close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 flex items-start gap-2.5">
            <FileText className="h-4 w-4 mt-0.5 text-navy shrink-0" />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {lang === 'mr' ? 'योजना' : 'Scheme'}
              </div>
              <div className="text-sm font-bold text-navy">{scheme.title}</div>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 text-slate-500 gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-purple-600" />
              <span className="text-sm">{t('loading')}</span>
            </div>
          ) : error ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 space-y-2">
              <p>{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
              >
                {t('retry')}
              </button>
            </div>
          ) : explanation ? (
            <>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-purple-50 border border-purple-200 px-2.5 py-0.5 text-[11px] font-semibold text-purple-800">
                <Sparkles className="h-3 w-3" />
                {explanation.modelLabel}
              </div>
              <div className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                {explanation.explanation}
              </div>
              <p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {explanation.disclaimer}
              </p>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <a
            href={scheme.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {t('viewOfficialSource')}
          </a>
          <button
            type="button"
            onClick={onClose}
            className="rounded bg-navy px-4 py-2 text-xs font-bold text-white hover:bg-navy-light focus:outline-none focus:ring-2 focus:ring-navy focus:ring-offset-1"
          >
            {t('gotIt')}
          </button>
        </div>
      </div>
    </div>
  );
}
