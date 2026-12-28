import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../i18n/translations.js';

const STORAGE_KEY = 'yojana_setu_lang';
const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'mr' ? 'mr' : 'en';
    } catch {
      return 'en';
    }
  });

  const setLang = useCallback((nextLang) => {
    const normalized = nextLang === 'mr' ? 'mr' : 'en';
    setLangState(normalized);
    try {
      localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      // ignore storage restrictions
    }
  }, []);

  useEffect(() => {
    const meta = SUPPORTED_LANGUAGES.find((l) => l.code === lang) || SUPPORTED_LANGUAGES[0];
    document.documentElement.lang = meta.htmlLang;
  }, [lang]);

  const t = useCallback(
    (key, fallback) => {
      return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en?.[key] ?? fallback ?? key;
    },
    [lang]
  );

  const formatDate = useCallback(
    (value) => {
      if (!value) return '—';
      const d = new Date(value);
      if (Number.isNaN(d.getTime())) return String(value);
      return d.toLocaleDateString(lang === 'mr' ? 'mr-IN' : 'en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    },
    [lang]
  );

  const formatCurrency = useCallback((amount) => {
    if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return '—';
    return `₹${Number(amount).toLocaleString('en-IN')}`;
  }, []);

  return (
    <LanguageContext.Provider
      value={{ lang, setLang, t, formatDate, formatCurrency, languages: SUPPORTED_LANGUAGES }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
