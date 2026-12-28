import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';
import { api } from '../services/api.js';
import { useLanguage } from '../contexts/LanguageContext.jsx';

export default function SearchAutocomplete({
  value,
  onChange,
  onSubmit,
  placeholder,
  buttonLabel,
  compact = false,
}) {
  const navigate = useNavigate();
  const { lang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [activeIdx, setActiveIdx] = useState(-1);
  const containerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.getSearchSuggestions(value || '', lang);
        if (!cancelled) {
          setSuggestions(res.suggestions || []);
          setActiveIdx(-1);
        }
      } catch {
        if (!cancelled) setSuggestions([]);
      }
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, lang]);

  useEffect(() => {
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
    };
  }, []);

  const chooseSuggestion = (item) => {
    setOpen(false);
    if (item.type === 'scheme' && item.slug) {
      navigate(`/schemes/${item.slug}`);
    } else {
      const q = item.query || item.label;
      onChange(q);
      navigate(`/schemes?search=${encodeURIComponent(q)}`);
    }
  };

  const handleKeyDown = (e) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (e.key === 'Escape') {
      setOpen(false);
      setActiveIdx(-1);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (suggestions.length ? (i + 1) % suggestions.length : -1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (suggestions.length ? (i - 1 + suggestions.length) % suggestions.length : -1));
    } else if (e.key === 'Enter' && open && activeIdx >= 0 && suggestions[activeIdx]) {
      e.preventDefault();
      chooseSuggestion(suggestions[activeIdx]);
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${compact ? '' : 'max-w-xl'}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setOpen(false);
          onSubmit(value);
        }}
        className="flex shadow-sm"
      >
        <input
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || t('searchPlaceholder')}
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-autocomplete="list"
          aria-label="Search welfare schemes"
          className={`flex-1 rounded-l border border-slate-300 bg-white focus:border-navy focus:outline-none ${
            compact ? 'px-3 py-2 text-xs' : 'px-4 py-3 text-sm'
          }`}
        />
        <button
          type="submit"
          className={`inline-flex items-center gap-1.5 rounded-r bg-navy font-bold text-white hover:bg-navy-light transition ${
            compact ? 'px-3 py-2 text-xs' : 'px-5 py-3 text-sm'
          }`}
        >
          {!compact && <Search className="h-4 w-4" />}
          {buttonLabel || t('searchBtn')}
        </button>
      </form>

      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-md border border-welfare-line bg-white py-1 shadow-elevated"
        >
          {suggestions.map((item, idx) => (
            <li key={`${item.type}-${item.slug || item.query}-${idx}`} role="option" aria-selected={idx === activeIdx}>
              <button
                type="button"
                onClick={() => chooseSuggestion(item)}
                onMouseEnter={() => setActiveIdx(idx)}
                className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition ${
                  idx === activeIdx ? 'bg-blue-50 text-navy' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{item.label}</div>
                  <div className="text-[11px] text-slate-500">
                    {item.type === 'scheme' ? `${item.category}${item.short_title ? ` · ${item.short_title}` : ''}` : `Search topic · ${item.category}`}
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </button>
            </li>
          ))}
          <li className="border-t border-slate-100 px-3.5 py-2">
            <Link
              to="/schemes"
              onClick={() => setOpen(false)}
              className="text-[11px] font-bold text-navy hover:underline"
            >
              Browse full scheme directory →
            </Link>
          </li>
        </ul>
      )}
    </div>
  );
}
