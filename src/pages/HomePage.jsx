import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  FileText,
  Users,
  ArrowRight,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  AlertTriangle,
  RefreshCw,
  Copy,
  Check,
  MessageSquare,
} from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import SearchAutocomplete from '../components/SearchAutocomplete.jsx';
import { CategoryChip } from '../components/StatusBadge.jsx';
import { openSetuAssistant } from '../components/HelpWidget.jsx';
import { api } from '../services/api.js';
import { useLanguage } from '../contexts/LanguageContext.jsx';

const HELP_ITEMS_BY_LANG = {
  en: [
    {
      key: 'faq',
      title: 'Frequently Asked Questions',
      body: 'Use Check Eligibility to see schemes that match your age, income, state, and category. Results show Likely Eligible, Needs Confirmation (when a detail is missing), or Not Eligible with clear reasons.',
    },
    {
      key: 'guidelines',
      title: 'Application Guidelines',
      body: 'Every scheme clearly shows whether you apply on Yojana Setu, on an Official Portal, or in Person at a local office. Source links and application destinations are kept separate.',
    },
    {
      key: 'docs',
      title: 'Document Assistance',
      body: 'Each scheme page lists required documents and how to obtain them. You can save a private checklist before visiting an official portal or office. Never upload real identity cards here.',
    },
    {
      key: 'issue',
      title: 'Report an Issue',
      isIssue: true,
      body: 'Prepare a clean issue summary below to copy and share with your reviewer or support team. Do not include personal details, passwords, or identity numbers.',
    },
  ],
  mr: [
    {
      key: 'faq',
      title: 'वारंवार विचारले जाणारे प्रश्न',
      body: 'तुमचे वय, उत्पन्न, राज्य आणि प्रवर्गानुसार योजना पाहण्यासाठी "पात्रता तपासा" वापरा. अपूर्ण माहितीसाठी "आणखी माहिती हवी आहे" असा स्पष्ट निकाल कारणांसह दिसतो.',
    },
    {
      key: 'guidelines',
      title: 'अर्ज मार्गदर्शक सूचना',
      body: 'प्रत्येक योजनेवर योजना सेतूवर अर्ज, अधिकृत पोर्टल किंवा प्रत्यक्ष कार्यालय हे स्पष्टपणे दाखवले आहे. माहितीचा स्रोत आणि अर्ज लिंक वेगळी ठेवली आहे.',
    },
    {
      key: 'docs',
      title: 'कागदपत्र सहाय्य',
      body: 'प्रत्येक योजनेसाठी आवश्यक कागदपत्रे आणि ती कशी मिळवावी याची माहिती दिली आहे. अधिकृत पोर्टलवर जाण्यापूर्वी तुम्ही खाजगी कागदपत्र यादी जतन करू शकता.',
    },
    {
      key: 'issue',
      title: 'समस्या नोंदवा',
      isIssue: true,
      body: 'तुमची समस्या खाली संक्षिप्तपणे लिहा आणि कॉपी करून शेअर करा. कृपया वैयक्तिक माहिती, पासवर्ड किंवा ओळखपत्र क्रमांक टाकू नका.',
    },
  ],
};

export default function HomePage() {
  const navigate = useNavigate();
  const { lang, t } = useLanguage();
  const [keyword, setKeyword] = useState('');
  const [stats, setStats] = useState(null);
  const [latestSchemes, setLatestSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openHelp, setOpenHelp] = useState('');
  const [issueText, setIssueText] = useState('');
  const [issueCategory, setIssueCategory] = useState('GENERAL');
  const [copiedIssue, setCopiedIssue] = useState(false);
  const [issueSubmitting, setIssueSubmitting] = useState(false);
  const [issueRef, setIssueRef] = useState('');
  const [issueError, setIssueError] = useState('');

  const handleSubmitIssue = async () => {
    const clean = issueText.trim();
    if (clean.length < 10) {
      setIssueError(lang === 'mr' ? 'कृपया समस्येचे किमान १० अक्षरांत वर्णन करा.' : 'Please describe the issue in at least 10 characters.');
      return;
    }
    setIssueSubmitting(true);
    setIssueError('');
    try {
      const res = await api.createSupportTicket({
        category: issueCategory,
        page_path: '/',
        description: clean,
      });
      setIssueRef(res.reference_number);
      setIssueText('');
    } catch (err) {
      setIssueError(err.message || 'Could not submit issue report.');
    } finally {
      setIssueSubmitting(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, schemesRes] = await Promise.all([
        api.getPublicStats(),
        api.getSchemes({ limit: 4, lang }),
      ]);
      setStats(statsRes);
      setLatestSchemes(schemesRes.schemes || []);
    } catch (err) {
      setError(err.message || 'Unable to load scheme directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const handleSearch = (val) => {
    const q = String(val || '').trim();
    navigate(q ? `/schemes?search=${encodeURIComponent(q)}` : '/schemes');
  };

  const handleCopyIssue = async () => {
    const summary = [
      'Yojana Setu — Issue Summary',
      `Page: ${window.location.href}`,
      `Date: ${new Date().toISOString().slice(0, 10)}`,
      `Description: ${issueText.trim() || '(describe what happened here)'}`,
      'Note: Prepared locally — no personal details included.',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedIssue(true);
      setTimeout(() => setCopiedIssue(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <PublicLayout>
      {/* Navy Announcement Strip */}
      <div className="bg-navy text-white">
        <div className="mx-auto max-w-7xl px-4 py-2 sm:px-6 lg:px-8 flex items-center gap-2.5 text-xs">
          <span className="rounded bg-saffron px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0">
            {t('announcementBadge')}
          </span>
          <span className="truncate">
            {t('announcementText')}
          </span>
        </div>
      </div>

      {/* Split Hero */}
      <section className="bg-gradient-to-b from-slate-100 to-welfare-bg border-b border-welfare-line">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight leading-[1.18]">
              <span className="block text-navy">{t('sloganLine1')}</span>
              <span className="block text-saffron">{t('sloganLine2')}</span>
            </h1>
            <p className="max-w-xl text-sm sm:text-base text-slate-600 leading-relaxed">
              {t('heroSubtitle')}
            </p>

            <SearchAutocomplete value={keyword} onChange={setKeyword} onSubmit={handleSearch} />
          </div>

          {/* 2-over-1 quick action cards */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              to="/eligibility"
              className="group rounded-md bg-welfare-green p-5 text-white shadow-card hover:bg-welfare-greenHover transition flex flex-col justify-between min-h-[126px]"
            >
              <CheckCircle2 className="h-6 w-6 text-green-100" />
              <div className="mt-4">
                <div className="text-base font-bold">{t('tileEligibilityTitle')}</div>
                <div className="mt-0.5 text-xs text-green-100">
                  {t('tileEligibilityDesc')}
                </div>
              </div>
            </Link>

            <Link
              to="/applications"
              className="group rounded-md bg-navy p-5 text-white shadow-card hover:bg-navy-light transition flex flex-col justify-between min-h-[126px]"
            >
              <FileText className="h-6 w-6 text-blue-200" />
              <div className="mt-4">
                <div className="text-base font-bold">{t('tileTrackTitle')}</div>
                <div className="mt-0.5 text-xs text-blue-100">
                  {t('tileTrackDesc')}
                </div>
              </div>
            </Link>

            <Link
              to="/schemes"
              className="group rounded-md bg-saffron p-5 text-white shadow-card hover:bg-saffron-hover transition flex flex-col justify-between min-h-[120px] sm:col-span-2"
            >
              <Users className="h-6 w-6 text-orange-100" />
              <div className="mt-3 flex items-end justify-between">
                <div>
                  <div className="text-base font-bold">{t('tileDirectoryTitle')}</div>
                  <div className="mt-0.5 text-xs text-orange-100">
                    {t('tileDirectoryDesc')}
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Live Database-Derived Statistics */}
      <section className="bg-white border-b border-welfare-line">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 gap-6 text-center">
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold text-navy">
              {stats ? (stats.totalActiveSchemes ?? stats.activeSchemes) : '—'}
            </div>
            <div className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t('statActiveSchemes')}
            </div>
            {stats && stats.officialSchemes !== undefined && (
              <div className="mt-0.5 text-[10px] text-slate-500">
                {stats.officialSchemes} official · {stats.directProgrammes} Yojana Setu
              </div>
            )}
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold text-navy">
              {stats ? (stats.officialPortalRoutes ?? stats.onlineAccessSchemes) : '—'}
            </div>
            <div className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t('statOnlineAccess')}
            </div>
            {stats && stats.onlineOptions !== undefined && (
              <div className="mt-0.5 text-[10px] text-slate-500">
                {stats.onlineOptions} {lang === 'mr' ? 'ऑनलाइन (थेटसह)' : 'online incl. direct'}
              </div>
            )}
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold text-navy">
              {stats ? (stats.inPersonOptions ?? 0) : '—'}
            </div>
            <div className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t('statInPersonOptions')}
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold text-navy">
              {stats ? stats.registeredCitizens : '—'}
            </div>
            <div className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t('statRegisteredCitizens')}
            </div>
          </div>
        </div>
      </section>

      {/* Latest Schemes — equal height, no verification badge clutter */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="flex items-center gap-2.5 text-xl font-bold text-slate-900">
            <span className="h-6 w-1 rounded bg-saffron" aria-hidden="true" />
            {t('latestSchemes')}
          </h2>
          <Link
            to="/schemes"
            className="inline-flex items-center gap-1 text-xs font-bold text-navy hover:underline"
          >
            {t('viewAll')} <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-60 rounded-md border border-welfare-line bg-white animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-red-800">Failed to load schemes</div>
                <div className="text-xs text-red-700 mt-0.5">{error}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 rounded bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : latestSchemes.length === 0 ? (
          <div className="rounded-md border border-welfare-line bg-white p-8 text-center text-sm text-slate-600">
            No active schemes are currently published.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {latestSchemes.map((scheme) => {
              const requiredDocs = (scheme.documents || []).filter((d) => d.is_required).length;
              return (
                <article
                  key={scheme.id}
                  className="flex h-full flex-col justify-between rounded-md border border-welfare-line bg-white p-5 shadow-card hover:border-navy/40 hover:shadow-md transition"
                >
                  <div className="space-y-2.5">
                    <CategoryChip category={scheme.canonical_category || scheme.category} />
                    <h3 className="text-sm font-bold text-navy leading-snug line-clamp-2">
                      <Link to={`/schemes/${scheme.slug}`} className="hover:underline">
                        {scheme.title}
                      </Link>
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                      {scheme.summary}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      <strong>{t('docsRequired')}</strong> {requiredDocs}
                    </p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                    <Link
                      to={`/eligibility?scheme=${encodeURIComponent(scheme.slug)}`}
                      className="font-semibold text-welfare-green hover:underline"
                    >
                      {t('checkEligibility')}
                    </Link>
                    <Link
                      to={`/schemes/${scheme.slug}`}
                      className="inline-flex items-center gap-1 font-bold text-navy hover:underline"
                    >
                      {t('viewDetails')} <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3-Column Contact & Help, Important Links, Quick Assistance */}
      <section id="contact" className="border-t border-welfare-line bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 grid md:grid-cols-3 gap-8">
          {/* Column 1: Contact & Help */}
          <div className="space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-navy">
              {t('contactHelp')}
            </h2>
            <div className="divide-y divide-slate-200 rounded-md border border-welfare-line bg-slate-50/70">
              {(HELP_ITEMS_BY_LANG[lang] || HELP_ITEMS_BY_LANG.en).map((item) => {
                const isOpen = openHelp === item.key;
                return (
                  <div key={item.key}>
                    <button
                      type="button"
                      onClick={() => setOpenHelp(isOpen ? '' : item.key)}
                      className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100 transition"
                    >
                      <span>{item.title}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-slate-500 transition ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-3.5 text-xs text-slate-600 leading-relaxed space-y-2.5">
                        <p>{item.body}</p>
                        {item.isIssue && (
                          <div className="space-y-2">
                            <select
                              value={issueCategory}
                              onChange={(e) => setIssueCategory(e.target.value)}
                              aria-label={lang === 'mr' ? 'समस्येचा प्रकार' : 'Issue Category'}
                              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-navy focus:outline-none"
                            >
                              <option value="GENERAL">{lang === 'mr' ? 'सामान्य समस्या' : 'General Issue'}</option>
                              <option value="LINK">{lang === 'mr' ? 'तुटलेली / चुकीची लिंक' : 'Broken / Wrong Link'}</option>
                              <option value="ELIGIBILITY">{lang === 'mr' ? 'पात्रता नियम' : 'Eligibility Rule'}</option>
                              <option value="DOCUMENT">{lang === 'mr' ? 'कागदपत्र यादी' : 'Document Checklist'}</option>
                              <option value="LANGUAGE">{lang === 'mr' ? 'भाषा / भाषांतर' : 'Language / Translation'}</option>
                            </select>
                            <textarea
                              rows={2}
                              value={issueText}
                              onChange={(e) => setIssueText(e.target.value)}
                              placeholder={lang === 'mr' ? 'समस्या संक्षिप्तपणे लिहा (वैयक्तिक माहिती टाकू नका)...' : 'Briefly describe the issue (no personal info)...'}
                              className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-navy focus:outline-none"
                            />
                            {issueError && <p className="text-[11px] font-semibold text-red-700">{issueError}</p>}
                            {issueRef && (
                              <p className="rounded border border-welfare-greenBorder bg-welfare-greenSoft px-2.5 py-1.5 text-[11px] font-semibold text-welfare-green">
                                {lang === 'mr' ? 'समस्या नोंदवली गेली! संदर्भ:' : 'Issue saved! Reference:'}{' '}
                                <span className="font-mono">{issueRef}</span>
                              </p>
                            )}
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={issueSubmitting}
                                onClick={handleSubmitIssue}
                                className="inline-flex items-center gap-1.5 rounded bg-welfare-green px-3 py-1.5 text-[11px] font-bold text-white hover:bg-welfare-greenHover disabled:opacity-50"
                              >
                                {issueSubmitting ? (lang === 'mr' ? 'पाठवत आहे...' : 'Submitting...') : (lang === 'mr' ? 'समस्या सादर करा' : 'Submit Report')}
                              </button>
                              <button
                                type="button"
                                onClick={handleCopyIssue}
                                className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-navy hover:bg-slate-100"
                              >
                                {copiedIssue ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                {copiedIssue ? (lang === 'mr' ? 'कॉपी झाले' : 'Copied') : (lang === 'mr' ? 'सारांश कॉपी करा' : 'Copy Summary')}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Column 2: Important Links */}
          <div className="space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-navy">
              {t('importantLinks')}
            </h2>
            <ul className="space-y-2.5 rounded-md border border-welfare-line bg-slate-50/70 p-4 text-xs font-medium text-slate-700">
              <li>
                <a href="https://www.myscheme.gov.in/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-navy hover:underline">
                  <ExternalLink className="h-3.5 w-3.5 text-navy shrink-0" /> myScheme Portal
                </a>
              </li>
              <li>
                <a href="https://mahadbt2.maharashtra.gov.in/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-navy hover:underline">
                  <ExternalLink className="h-3.5 w-3.5 text-navy shrink-0" /> {lang === 'mr' ? 'महाडीबीटी २.० (महाराष्ट्र)' : 'MahaDBT 2.0 (Maharashtra)'}
                </a>
              </li>
              <li>
                <a href="https://scholarships.gov.in/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-navy hover:underline">
                  <ExternalLink className="h-3.5 w-3.5 text-navy shrink-0" /> National Scholarship Portal (NSP)
                </a>
              </li>
              <li>
                <a href="https://pmvidyalaxmi.co.in/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-navy hover:underline">
                  <ExternalLink className="h-3.5 w-3.5 text-navy shrink-0" /> PM-Vidyalaxmi Portal
                </a>
              </li>
              <li>
                <a href="https://jansuraksha.gov.in/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-navy hover:underline">
                  <ExternalLink className="h-3.5 w-3.5 text-navy shrink-0" /> JanSuraksha (Insurance Schemes)
                </a>
              </li>
              <li>
                <a href="https://pmkisan.gov.in/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 hover:text-navy hover:underline">
                  <ExternalLink className="h-3.5 w-3.5 text-navy shrink-0" /> PM-KISAN Official Portal
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Quick Assistance */}
          <div className="space-y-3">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-navy">
              {t('quickAssistance')}
            </h2>
            <div className="grid grid-cols-1 gap-2.5">
              <Link
                to="/schemes"
                className="flex items-center justify-between rounded-md border border-navy/20 bg-blue-50/70 px-4 py-3 text-xs font-semibold text-navy hover:bg-blue-100 transition"
              >
                <span className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-navy" /> {t('browseSchemes')}
                </span>
                <ChevronRight className="h-4 w-4 text-navy" />
              </Link>
              <Link
                to="/eligibility"
                className="flex items-center justify-between rounded-md border border-welfare-line bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-800 hover:border-navy/40 hover:bg-blue-50/50 transition"
              >
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-welfare-green" /> {t('checkEligibility')}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </Link>
              <Link
                to="/applications"
                className="flex items-center justify-between rounded-md border border-welfare-line bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-800 hover:border-navy/40 hover:bg-blue-50/50 transition"
              >
                <span className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-navy" /> {t('tileTrackTitle')}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </Link>
              <button
                type="button"
                onClick={openSetuAssistant}
                className="flex w-full items-center justify-between rounded-md border border-welfare-line bg-slate-50/70 px-4 py-3 text-xs font-semibold text-slate-800 hover:border-saffron/60 hover:bg-saffron-soft transition"
              >
                <span className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-saffron" /> {t('askAssistant')}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
