import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, MessageSquare, CheckCircle2, FileText, Users, ExternalLink } from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import { openSetuAssistant } from '../components/HelpWidget.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';

const FAQS = {
  en: [
    {
      q: 'How does the smart eligibility check work?',
      a: 'Both guests and signed-in citizens run the exact same deterministic rules against each active scheme. Results show Likely Eligible, Needs Confirmation (when a required fact is missing), or Not Eligible with criterion-level reasons.',
    },
    {
      q: 'Where do I actually submit my application for a government scheme?',
      a: 'Each scheme shows its verified official application path: Official Government Portal (opens the real department site in a new tab), In-Person / Offline Office (shows the exact office and saveable document checklist), or both. Optional private trackers let you remember your own reference number without submitting to the government.',
    },
    {
      q: 'What is "Apply on Yojana Setu"?',
      a: 'It marks Yojana Setu prototype programmes and direct-intake schemes where citizens can submit sample documents inside the portal, track status updates, respond to correction requests, and view review decisions. Prototype submissions are reviewed by the Yojana Setu team and never create a government application or payment.',
    },
    {
      q: 'What is the difference between scholarships and education loans?',
      a: 'Scholarships (such as CSSS, AICTE Pragati, AICTE Saksham, and RCSM EBC) are non-repayable grants or fee concessions. PM-Vidyalaxmi is a repayable education loan portal with interest subvention for eligible families.',
    },
    {
      q: 'Which account login should I use?',
      a: 'Citizens use Citizen Login (or Create Citizen Account) to manage profiles, save checklists, and track applications. Authorised administrators use Administrator Login with their Admin Username to manage schemes and review submitted applications.',
    },
  ],
  mr: [
    {
      q: 'स्मार्ट पात्रता तपासणी कशी काम करते?',
      a: 'पाहुणे व लॉगिन केलेले नागरिक दोघांसाठीही समान नियम लागू केले जातात. आवश्यक माहिती उपलब्ध असल्यास पात्र असण्याची शक्यता किंवा अपात्र, आणि माहिती अपूर्ण असल्यास आणखी माहिती हवी आहे असा स्पष्ट निकाल कारणांसह दिसतो.',
    },
    {
      q: 'सरकारी योजनेचा खरा अर्ज कुठे सादर करायचा?',
      a: 'प्रत्येक योजनेच्या पानावर अधिकृत मार्ग दिला आहे: अधिकृत सरकारी पोर्टल (नवीन टॅबमध्ये उघडते), प्रत्यक्ष कार्यालय / ऑफलाइन अर्ज (कार्यालयाची माहिती व सेव्ह करता येणारी कागदपत्र यादी), किंवा दोन्ही. तुम्ही स्वतःच्या संदर्भासाठी खाजगी ट्रॅकरमध्ये अर्ज क्रमांक जतन करू शकता.',
    },
    {
      q: '"योजना सेतूवर अर्ज करा" म्हणजे काय?',
      a: 'या कार्यक्रमांमध्ये नागरिक थेट पोर्टलवर नमुना कागदपत्रे अपलोड करू शकतात, स्थिती पाहू शकतात, दुरुस्तीच्या सूचनांना प्रतिसाद देऊ शकतात आणि पुनरावलोकन निर्णय पाहू शकतात. नमुना अर्ज योजना सेतू संघाकडून तपासले जातात व कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.',
    },
    {
      q: 'शिष्यवृत्ती आणि शैक्षणिक कर्ज यात काय फरक आहे?',
      a: 'शिष्यवृत्ती (CSSS, AICTE प्रगती, AICTE सक्षम, RCSM EBC) ही परत न करावी लागणारी मदत किंवा शुल्क सवलत असते. पीएम-विद्यालक्ष्मी हे परतफेड करावे लागणारे शैक्षणिक कर्ज पोर्टल आहे.',
    },
    {
      q: 'मी कोणता लॉगिन पर्याय वापरावा?',
      a: 'नागरिकांनी माहिती जतन करण्यासाठी व अर्ज ट्रॅक करण्यासाठी नागरिक लॉगिन वापरावे. अधिकृत प्रशासकांनी प्रशासक युझरनेमसह प्रशासक लॉगिन वापरावे.',
    },
  ],
};

export default function HelpCentrePage() {
  const { lang, t } = useLanguage();
  const isMr = lang === 'mr';
  const [openIdx, setOpenIdx] = useState(0);
  const faqList = FAQS[lang] || FAQS.en;

  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-extrabold text-navy">{isMr ? 'मदत केंद्र' : 'Help Centre'}</h1>
          <p className="text-sm text-slate-600">
            {isMr
              ? 'योजना शोधणे, पात्रता तपासणे, कागदपत्रे तयार करणे आणि अर्ज स्थिती पाहण्यासाठी मार्गदर्शन.'
              : 'Guidance on discovering schemes, checking eligibility, preparing documents, and tracking applications.'}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link to="/eligibility" className="rounded-md border border-welfare-line bg-white p-4 shadow-card hover:border-navy/40 flex items-center gap-2.5 text-xs font-bold text-navy">
            <CheckCircle2 className="h-4 w-4 text-welfare-green shrink-0" /> {t('tileEligibilityTitle')}
          </Link>
          <Link to="/applications" className="rounded-md border border-welfare-line bg-white p-4 shadow-card hover:border-navy/40 flex items-center gap-2.5 text-xs font-bold text-navy">
            <FileText className="h-4 w-4 text-navy shrink-0" /> {t('tileTrackTitle')}
          </Link>
          <button
            type="button"
            onClick={openSetuAssistant}
            className="rounded-md border border-welfare-line bg-white p-4 shadow-card hover:border-saffron/60 flex items-center gap-2.5 text-xs font-bold text-navy text-left"
          >
            <MessageSquare className="h-4 w-4 text-saffron shrink-0" /> {t('askAssistant')}
          </button>
          <Link to="/schemes" className="rounded-md border border-welfare-line bg-white p-4 shadow-card hover:border-navy/40 flex items-center gap-2.5 text-xs font-bold text-navy">
            <Users className="h-4 w-4 text-navy shrink-0" /> {t('viewSchemes')}
          </Link>
        </div>

        <section className="rounded-md border border-welfare-line bg-white shadow-card divide-y divide-slate-100">
          {faqList.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-bold text-slate-900 hover:bg-slate-50"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`h-4 w-4 text-slate-500 transition ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs text-slate-600 leading-relaxed">{item.a}</div>
                )}
              </div>
            );
          })}
        </section>

        <section className="rounded-md border border-welfare-line bg-white p-6 shadow-card space-y-3">
          <h2 className="text-sm font-bold text-navy uppercase tracking-wider">
            {isMr ? 'अधिकृत शासकीय पोर्टल' : 'Official Government Portals'}
          </h2>
          <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
            <a href="https://www.myscheme.gov.in/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-navy hover:underline">
              <ExternalLink className="h-3.5 w-3.5" /> myScheme.gov.in
            </a>
            <a href="https://scholarships.gov.in/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-navy hover:underline">
              <ExternalLink className="h-3.5 w-3.5" /> {isMr ? 'राष्ट्रीय शिष्यवृत्ती पोर्टल (scholarships.gov.in)' : 'National Scholarship Portal (scholarships.gov.in)'}
            </a>
            <a href="https://mahadbt2.maharashtra.gov.in/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-navy hover:underline">
              <ExternalLink className="h-3.5 w-3.5" /> {isMr ? 'महाडीबीटी २.० महाराष्ट्र (mahadbt2.maharashtra.gov.in)' : 'MahaDBT 2.0 Maharashtra (mahadbt2.maharashtra.gov.in)'}
            </a>
            <a href="https://pmvidyalaxmi.co.in/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-navy hover:underline">
              <ExternalLink className="h-3.5 w-3.5" /> {isMr ? 'पीएम-विद्यालक्ष्मी पोर्टल' : 'PM-Vidyalaxmi Portal'}
            </a>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
