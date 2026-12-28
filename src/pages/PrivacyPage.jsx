import React from 'react';
import { Lock } from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';

export default function PrivacyPage() {
  const { lang } = useLanguage();
  const isMr = lang === 'mr';

  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center gap-2.5">
          <Lock className="h-6 w-6 text-navy" />
          <h1 className="text-3xl font-extrabold text-navy">
            {isMr ? 'गोपनीयता आणि सुरक्षितता' : 'Privacy & Safety'}
          </h1>
        </div>

        <div className="rounded-md border border-welfare-line bg-white p-6 shadow-card space-y-4 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-1">
            <h2 className="text-base font-bold text-navy">
              {isMr ? '१. ऐच्छिक आधार ऑटोफिल (फक्त तुमच्या डिव्हाइसवर)' : '1. Optional Aadhaar Autofill (On This Device Only)'}
            </h2>
            <p className="text-xs text-slate-600">
              {isMr
                ? 'प्रोफाइलवरील "आधार कार्डवरून माहिती भरा" ही सुविधा पूर्णपणे ऐच्छिक आहे. तुम्ही निवडलेला फोटो किंवा PDF तुमच्या ब्राउझरमध्येच वाचला जातो — कोणतीही फाईल, आधार क्रमांक, QR कोड, नाव किंवा पूर्ण पत्ता सर्व्हरवर पाठवला जात नाही किंवा जतन केला जात नाही. फक्त तुम्ही तपासलेली व "Save" केलेली सामान्य प्रोफाइल माहिती (जन्मतारीख, लिंग, राज्य, जिल्हा इ.) जतन होते. ही सुविधा ओळख पडताळणी किंवा UIDAI प्रमाणीकरण नाही; तुम्ही सर्व तपशील नेहमी स्वतः भरू शकता.'
                : 'Autofill from Aadhaar on My Profile is completely optional. Any card image or PDF you choose is read locally inside your browser to suggest editable values for date of birth, gender, state, and district. Neither the file nor your Aadhaar number, VID, QR code, portrait, filename, or full address is transmitted, logged, or stored. Only the ordinary profile fields you review and click "Save Profile & Match Schemes" to save are stored. This is form assistance only — not UIDAI verification, authentication, or eligibility proof. Manual entry is always available.'}
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="text-base font-bold text-navy">
              {isMr ? '२. थेट अर्जांसाठी नमुना कागदपत्रेच वापरा' : '2. Direct Applications Use Sample Files Only'}
            </h2>
            <p className="text-xs text-slate-600">
              {isMr
                ? 'योजना सेतूवरील थेट नमुना अर्जांमध्ये खरी ओळखपत्रे, पॅन क्रमांक किंवा बँक तपशील कधीही अपलोड करू नका; फक्त नमुना फाईल्स वापरा.'
                : 'For Yojana Setu direct-application submissions, never upload real government ID scans, PAN numbers, or bank details — use fictional sample files only.'}
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="text-base font-bold text-navy">
              {isMr ? '३. प्रवेश नियंत्रण आणि खाजगी ट्रॅकर्स' : '3. Access Controls & Private Trackers'}
            </h2>
            <p className="text-xs text-slate-600">
              {isMr
                ? 'पासवर्ड सुरक्षित हॅश स्वरूपात जतन केले जातात. तुमची वैयक्तिक माहिती, जतन केलेल्या कागदपत्र याद्या आणि अधिकृत पोर्टलवरील स्वतःच्या नोंदी (Masked Reference ID सह) केवळ तुमच्या खात्यापुरत्याच मर्यादित राहतात.'
                : 'Passwords are stored as salted cryptographic hashes. Citizen profiles, saved document checklists, and self-reported external application trackers (with masked reference IDs) are strictly private to your owning account and excluded from public statistics and the administrator review queue.'}
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="text-base font-bold text-navy">
              {isMr ? '४. सेतू सहाय्यक गोपनीयता' : '4. Setu Assistant Privacy'}
            </h2>
            <p className="text-xs text-slate-600">
              {isMr
                ? 'योजनांची माहिती देताना सेतू सहाय्यक केवळ सार्वजनिक योजना तपशील वापरतो. वैयक्तिक माहिती किंवा अपलोड केलेल्या फाईल्स कोणत्याही AI सेवेकडे पाठवल्या जात नाहीत.'
                : 'When explaining schemes or answering questions, Setu Assistant uses only public scheme information from the directory. Personal profiles, submitted notes, and uploaded files are never sent to any AI service.'}
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="text-base font-bold text-navy">
              {isMr ? '५. थेट अर्ज प्रक्रिया (नमुना कार्यक्रम)' : '5. Direct Applications (Prototype Programmes)'}
            </h2>
            <p className="text-xs text-slate-600">
              {isMr
                ? '"योजना सेतूवर अर्ज करा" अंतर्गत सादर केलेले अर्ज केवळ या पोर्टलपुरतेच राहतात. योजना सेतू संघ त्यांचे पुनरावलोकन करतो व कोणताही सरकारी अर्ज किंवा पेमेंट तयार होत नाही.'
                : 'Submissions marked "Apply on Yojana Setu" stay inside this portal and are reviewed by the Yojana Setu team. No government application or payment is created.'}
            </p>
          </section>
        </div>
      </div>
    </PublicLayout>
  );
}
