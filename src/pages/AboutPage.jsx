import React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';

export default function AboutPage() {
  const { lang, t } = useLanguage();
  const isMr = lang === 'mr';

  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-extrabold text-navy">
            {isMr ? 'योजना सेतू बद्दल' : 'About Yojana Setu'}
          </h1>
          <p className="text-sm text-slate-600">{t('sloganFull')}</p>
        </div>

        <div className="rounded-md border border-welfare-line bg-white p-6 shadow-card space-y-4 text-sm text-slate-700 leading-relaxed">
          <p>
            {isMr ? (
              <>
                <strong>योजना सेतू</strong> हे नागरिकांना सोप्या इंग्रजी व मराठी भाषेत शासकीय योजना शोधण्यासाठी, पात्रता तपासण्यासाठी, लागणारी कागदपत्रे समजून घेण्यासाठी आणि अधिकृत अर्ज पोर्टल किंवा जवळच्या कार्यालयापर्यंत पोहोचण्यासाठी तयार केलेले स्वतंत्र मार्गदर्शक पोर्टल आहे.
              </>
            ) : (
              <>
                <strong>Yojana Setu</strong> is an independent scheme discovery and eligibility guide designed to help citizens explore public welfare programmes in plain English and Marathi, understand required documents, and navigate directly to the right official portal or local office.
              </>
            )}
          </p>
          <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0 text-amber-700" />
            <div>
              {isMr ? (
                <>
                  <strong>स्वतंत्र मार्गदर्शक सूचना:</strong> योजना सेतू कोणत्याही सरकारी मंत्रालयाशी किंवा विभागाशी संलग्न नाही. अधिकृत योजनांचे अर्ज संबंधित सरकारी पोर्टलवर किंवा अधिकृत कार्यालयातच सादर करावे लागतात. "योजना सेतूवर अर्ज करा" अंतर्गत सादर केलेले नमुना अर्ज कोणत्याही सरकारी कार्यालयाकडे पाठवले जात नाहीत.
                </>
              ) : (
                <>
                  <strong>Independent Guide Notice:</strong> Yojana Setu is not affiliated with, endorsed by, or operated by any government ministry or department. Official scheme applications are submitted directly on the responsible government portal or at the designated offline office. Submissions marked "Apply on Yojana Setu" are reviewed by the Yojana Setu team and are never sent to a government department.
                </>
              )}
            </div>
          </div>
          <p className="text-xs text-slate-600">
            {isMr
              ? 'प्रत्येक योजनेच्या तपशील पृष्ठावर दिलेल्या अधिकृत सरकारी पोर्टलवर अंतिम पात्रता अटी, लाभाची रक्कम व मुदत नेहमी तपासून घ्या.'
              : 'Always verify eligibility conditions, benefit amounts, deadlines, and submit final applications directly on the responsible official government portal linked from each scheme detail page.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/schemes" className="rounded bg-navy px-4 py-2 text-xs font-bold text-white hover:bg-navy-light">
              {t('footerExplore')}
            </Link>
            <a
              href="https://www.myscheme.gov.in/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-4 py-2 text-xs font-semibold text-navy hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" /> {isMr ? 'myScheme.gov.in ला भेट द्या' : 'Visit myScheme.gov.in'}
            </a>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
