import React from 'react';
import { useLanguage } from '../contexts/LanguageContext.jsx';

export default function LanguageToggle({ dark = false }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className={`inline-flex items-center rounded border p-0.5 text-[11px] font-bold ${
        dark
          ? 'border-white/20 bg-white/10 text-blue-100'
          : 'border-welfare-line bg-slate-100 text-slate-600'
      }`}
      role="group"
      aria-label="Language selector"
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`rounded px-2 py-1 transition ${
          lang === 'en'
            ? dark
              ? 'bg-white text-navy'
              : 'bg-white text-navy shadow-sm'
            : 'hover:text-navy'
        }`}
      >
        English
      </button>
      <button
        type="button"
        onClick={() => setLang('mr')}
        aria-pressed={lang === 'mr'}
        className={`rounded px-2 py-1 transition ${
          lang === 'mr'
            ? dark
              ? 'bg-white text-navy'
              : 'bg-white text-navy shadow-sm'
            : 'hover:text-navy'
        }`}
      >
        मराठी
      </button>
    </div>
  );
}
