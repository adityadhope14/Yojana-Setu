import React from 'react';
import { useLanguage } from '../contexts/LanguageContext.jsx';

export default function BrandMark({ dark = false }) {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
          dark ? 'bg-white/10 ring-1 ring-white/20' : 'bg-navy shadow-sm'
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
          <path
            d="M3 16c2.5-4.2 5.7-6.3 9-6.3S18.5 11.8 21 16"
            stroke="#f37021"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M5 18h14"
            stroke="#ffffff"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="12" cy="6.2" r="2.2" fill="#22c55e" />
        </svg>
      </div>
      <div className="leading-tight">
        <div
          className={`text-base font-extrabold tracking-tight ${
            dark ? 'text-white' : 'text-navy'
          }`}
        >
          {t('brand')}
        </div>
        <div
          className={`text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.04em] sm:tracking-[0.1em] ${
            dark ? 'text-blue-200/80' : 'text-slate-500'
          }`}
        >
          {t('descriptor')}
        </div>
      </div>
    </div>
  );
}
