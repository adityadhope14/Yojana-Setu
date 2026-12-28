import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Filter, ArrowRight, AlertTriangle, RefreshCw } from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import SearchAutocomplete from '../components/SearchAutocomplete.jsx';
import { CategoryChip, EligibilityBadge, MethodBadge, SourceStatusBadge } from '../components/StatusBadge.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';
import { api } from '../services/api.js';
import { INDIA_STATES, INDIA_UTS } from '../data/locations.js';

export default function SchemesPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  // Redirect legacy ?tab=demo bookmarks cleanly to the unified directory filtered by direct intake
  useEffect(() => {
    if (searchParams.get('tab') === 'demo') {
      const next = new URLSearchParams(searchParams);
      next.delete('tab');
      if (!next.get('method')) next.set('method', 'INTERNAL');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const methodParam = (searchParams.get('method') || 'ALL').toUpperCase();
  const searchParam = searchParams.get('search') || '';
  const categoryParam = searchParams.get('category') || 'All';
  const locationParam = searchParams.get('location') || 'ALL';
  const availabilityParam = (searchParams.get('availability') || 'ALL').toUpperCase();
  const sortParam = (searchParams.get('sort') || 'featured').toLowerCase();

  const [query, setQuery] = useState(searchParam);
  const [schemes, setSchemes] = useState([]);
  const [categories, setCategories] = useState(['All']);
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestSeq = useRef(0);

  const loadData = useCallback(async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError('');
    try {
      const res = await api.getSchemes({
        search: searchParam,
        category: categoryParam,
        method: methodParam,
        location: locationParam,
        availability: availabilityParam,
        sort: sortParam,
        lang,
      });
      if (seq !== requestSeq.current) return; // Drop stale out-of-order response
      setSchemes(res.schemes || []);
      setCategories(['All', ...(res.categories || [])]);
      setCounts(res.counts || null);
    } catch (err) {
      if (seq !== requestSeq.current) return;
      setError(err.message || 'Could not load schemes directory.');
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [availabilityParam, categoryParam, lang, locationParam, methodParam, searchParam, sortParam]);

  useEffect(() => {
    setQuery(searchParam);
    loadData();
  }, [searchParam, loadData]);

  const updateParams = (patch = {}) => {
    const next = new URLSearchParams(searchParams);
    next.delete('tab');
    const nextSearch = patch.search !== undefined ? patch.search : query;
    if (String(nextSearch || '').trim()) next.set('search', String(nextSearch).trim());
    else next.delete('search');

    const nextCat = patch.category !== undefined ? patch.category : categoryParam;
    if (nextCat && nextCat !== 'All') next.set('category', nextCat);
    else next.delete('category');

    const nextMethod = patch.method !== undefined ? patch.method : methodParam;
    if (nextMethod && nextMethod !== 'ALL') next.set('method', nextMethod);
    else next.delete('method');

    const nextLoc = patch.location !== undefined ? patch.location : locationParam;
    if (nextLoc && nextLoc !== 'ALL') next.set('location', nextLoc);
    else next.delete('location');

    const nextAvail = patch.availability !== undefined ? patch.availability : availabilityParam;
    if (nextAvail && nextAvail !== 'ALL') next.set('availability', nextAvail);
    else next.delete('availability');

    const nextSort = patch.sort !== undefined ? patch.sort : sortParam;
    if (nextSort && nextSort !== 'featured') next.set('sort', nextSort);
    else next.delete('sort');

    setSearchParams(next);
  };

  const hasFilters = Boolean(
    searchParam || categoryParam !== 'All' || methodParam !== 'ALL' || locationParam !== 'ALL' || availabilityParam !== 'ALL' || sortParam !== 'featured'
  );

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy">{t('allSchemes')}</h1>
            <p className="mt-1 text-xs text-slate-600">
              {lang === 'mr'
                ? 'अधिकृत शासकीय योजना व योजना सेतूवरील थेट अर्ज कार्यक्रम — सर्व एकाच यादीत.'
                : 'Official government listings and Yojana Setu direct-application programmes in one unified catalogue.'}
            </p>
          </div>
          {counts && (
            <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-slate-600">
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">
                {counts.all} {lang === 'mr' ? 'एकूण सक्रिय' : 'active'}
              </span>
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-navy">
                {counts.official} {lang === 'mr' ? 'अधिकृत' : 'official'}
              </span>
              <span className="rounded-full border border-welfare-greenBorder bg-welfare-greenSoft px-2.5 py-1 text-welfare-green">
                {counts.direct} {lang === 'mr' ? 'थेट अर्ज' : 'Yojana Setu'}
              </span>
            </div>
          )}
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Filter Sidebar */}
          <aside className="lg:col-span-3 rounded-md border border-welfare-line bg-white p-5 shadow-card space-y-5 lg:sticky lg:top-24">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-navy uppercase tracking-wide mb-2">
                <Search className="h-3.5 w-3.5" /> {t('searchBtn')}
              </label>
              <SearchAutocomplete
                value={query}
                onChange={setQuery}
                onSubmit={(val) => updateParams({ search: val })}
                placeholder={lang === 'mr' ? 'योजना शोधा...' : 'Search schemes...'}
                buttonLabel={lang === 'mr' ? 'शोधा' : 'Go'}
                compact
              />
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-navy uppercase tracking-wide mb-2">
                <Filter className="h-3.5 w-3.5" /> {lang === 'mr' ? 'वर्गवारी' : 'Category'}
              </div>
              <div className="space-y-1.5">
                {categories.map((cat) => (
                  <label
                    key={cat}
                    className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <input
                      type="radio"
                      name="category"
                      checked={categoryParam === cat}
                      onChange={() => updateParams({ category: cat })}
                      className="accent-navy"
                    />
                    {t(`cat_${cat}`, cat)}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="location-filter" className="block text-xs font-bold text-navy uppercase tracking-wide mb-1.5">
                {lang === 'mr' ? 'राज्य / केंद्रशासित प्रदेश' : 'Location'}
              </label>
              <select
                id="location-filter"
                value={locationParam}
                onChange={(e) => updateParams({ location: e.target.value })}
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-navy focus:outline-none"
              >
                <option value="ALL">{lang === 'mr' ? 'सर्व भारत / कोणतेही राज्य' : 'All India / Any State'}</option>
                <optgroup label={lang === 'mr' ? 'राज्ये (28)' : 'States (28)'}>
                  {INDIA_STATES.map((s) => (
                    <option key={s.code} value={s.name}>{lang === 'mr' ? s.mr : s.name}</option>
                  ))}
                </optgroup>
                <optgroup label={lang === 'mr' ? 'केंद्रशासित प्रदेश (8)' : 'Union Territories (8)'}>
                  {INDIA_UTS.map((u) => (
                    <option key={u.code} value={u.name}>{lang === 'mr' ? u.mr : u.name}</option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div>
              <label htmlFor="availability-filter" className="block text-xs font-bold text-navy uppercase tracking-wide mb-1.5">
                {lang === 'mr' ? 'अर्जाची उपलब्धता' : 'Availability'}
              </label>
              <select
                id="availability-filter"
                value={availabilityParam}
                onChange={(e) => updateParams({ availability: e.target.value })}
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-navy focus:outline-none"
              >
                <option value="ALL">{lang === 'mr' ? 'सर्व स्थिती' : 'All Statuses'}</option>
                <option value="OPEN">{lang === 'mr' ? 'खुले / सुरू' : 'Open / Rolling'}</option>
                <option value="VERIFY_PORTAL">{lang === 'mr' ? 'पोर्टलवर तपासा' : 'Check Official Portal'}</option>
                <option value="CLOSED">{lang === 'mr' ? 'बंद / आगामी' : 'Closed / Upcoming'}</option>
              </select>
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={() => updateParams({ search: '', category: 'All', method: 'ALL', location: 'ALL', availability: 'ALL', sort: 'featured' })}
                className="w-full rounded border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                {lang === 'mr' ? 'फिल्टर काढा' : 'Clear Filters'}
              </button>
            )}
          </aside>

          {/* Main Unified List */}
          <div className="lg:col-span-9 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by application method">
                {[
                  { key: 'ALL', label: t('filterAllMethods'), cls: 'bg-navy text-white' },
                  { key: 'INTERNAL', label: t('filterDirect'), cls: 'bg-welfare-green text-white' },
                  { key: 'EXTERNAL', label: t('filterOfficialPortal'), cls: 'bg-blue-700 text-white' },
                  { key: 'OFFLINE', label: t('filterInPerson'), cls: 'bg-orange-700 text-white' },
                ].map((opt) => {
                  const selected = methodParam === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => updateParams({ method: opt.key })}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
                        selected
                          ? `${opt.cls} border-transparent`
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Sort schemes"
                  value={sortParam}
                  onChange={(e) => updateParams({ sort: e.target.value })}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-navy focus:outline-none"
                >
                  <option value="featured">{lang === 'mr' ? 'निवडक क्रम' : 'Featured Order'}</option>
                  <option value="title">{lang === 'mr' ? 'नाव अ–ज्ञ' : 'Name A–Z'}</option>
                  {user?.role === 'CITIZEN' && (
                    <option value="eligible">{lang === 'mr' ? 'पात्र प्रथम' : 'Eligible First'}</option>
                  )}
                </select>
                <span className="text-xs font-semibold text-slate-500">
                  {loading
                    ? t('loading')
                    : error
                    ? 'Error'
                    : `${schemes.length} ${lang === 'mr' ? 'उपलब्ध' : `scheme${schemes.length === 1 ? '' : 's'} shown`}`}
                </span>
              </div>
            </div>

            {loading ? (
              <div className="grid md:grid-cols-2 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-56 rounded-md border border-welfare-line bg-white animate-pulse" />
                ))}
              </div>
            ) : error ? (
              <div className="rounded-md border border-red-200 bg-red-50 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm font-bold text-red-800">{lang === 'mr' ? 'यादी लोड झाली नाही' : 'Unable to load schemes'}</h2>
                    <p className="mt-0.5 text-xs text-red-700">{error}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={loadData}
                  className="inline-flex items-center gap-1.5 rounded bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> {t('retry')}
                </button>
              </div>
            ) : schemes.length === 0 ? (
              <div className="rounded-md border border-welfare-line bg-white p-10 text-center space-y-3">
                <div className="text-base font-bold text-slate-800">
                  {lang === 'mr' ? 'या शोधाशी जुळणाऱ्या योजना सापडल्या नाहीत' : 'No schemes match your filters'}
                </div>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={() => updateParams({ search: '', category: 'All', method: 'ALL', location: 'ALL', availability: 'ALL', sort: 'featured' })}
                    className="rounded bg-navy px-4 py-2 text-xs font-bold text-white hover:bg-navy-light"
                  >
                    {t('viewAll')}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4 items-stretch">
                {schemes.map((scheme) => {
                  const requiredDocs = (scheme.documents || []).filter((d) => d.is_required).length;
                  const isDirect = scheme.application_method === 'INTERNAL';
                  const provider = scheme.responsible_org || scheme.ministry || (isDirect ? 'Yojana Setu' : '');
                  return (
                    <article
                      key={scheme.id}
                      className="flex h-full flex-col justify-between rounded-md border border-welfare-line bg-white p-5 shadow-card hover:border-navy/40 transition"
                    >
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CategoryChip category={scheme.canonical_category || scheme.category} />
                          <MethodBadge method={scheme.application_method} secondaryMethod={scheme.secondary_method} />
                          {scheme.source_status && scheme.source_status !== 'UNVERIFIED' && (
                            <SourceStatusBadge status={scheme.source_status} />
                          )}
                          {scheme.eligibility && <EligibilityBadge status={scheme.eligibility.status} />}
                        </div>
                        <Link
                          to={`/schemes/${scheme.slug}`}
                          className="block text-base font-bold text-navy hover:underline leading-snug"
                        >
                          {scheme.title}
                        </Link>
                        {provider && (
                          <div className="text-[11px] font-medium text-slate-500">
                            {provider}
                            {scheme.jurisdiction && scheme.jurisdiction !== 'All India' ? ` · ${scheme.jurisdiction}` : ''}
                          </div>
                        )}
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                          {scheme.summary}
                        </p>
                        <p className="text-xs text-slate-700 leading-relaxed line-clamp-2">
                          <strong>{t('keyBenefit')}</strong> {scheme.benefits}
                        </p>
                      </div>

                      <div className="mt-5 pt-3 border-t border-slate-100 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span><strong>{t('docsRequired')}</strong> {requiredDocs}</span>
                          {scheme.enrolmentWindow?.label && (
                            <span className="truncate max-w-[60%]">
                              {lang === 'mr' ? scheme.enrolmentWindow.labelMr : scheme.enrolmentWindow.label}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            to={`/eligibility?scheme=${encodeURIComponent(scheme.slug)}`}
                            className="inline-flex items-center justify-center rounded border border-welfare-greenBorder bg-welfare-greenSoft px-3 py-2 text-xs font-bold text-welfare-green hover:bg-green-100 transition"
                          >
                            {t('checkEligibility')}
                          </Link>
                          <Link
                            to={`/schemes/${scheme.slug}`}
                            className={`inline-flex items-center justify-center gap-1 rounded px-3.5 py-2 text-xs font-bold text-white transition ${
                              isDirect ? 'bg-welfare-green hover:bg-welfare-greenHover' : 'bg-navy hover:bg-navy-light'
                            }`}
                          >
                            {isDirect ? t('applyOnYojanaSetu') : t('viewDetails')} <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
