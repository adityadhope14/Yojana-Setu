import React from 'react';
import { Link } from 'react-router-dom';
import { User, ShieldCheck, ArrowRight, UserPlus } from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';

export default function LoginPage() {
  const { t } = useLanguage();
  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-extrabold text-navy">{t('signInHeading')}</h1>
          <p className="text-sm text-slate-600">{t('signInSub')}</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 items-stretch">
          <section className="flex h-full flex-col justify-between rounded-md border border-welfare-line border-t-4 border-t-welfare-green bg-white p-7 shadow-card">
            <div className="space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-welfare-greenSoft text-welfare-green">
                <User className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-extrabold text-navy">{t('citizenLoginTitle')}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{t('citizenLoginDesc')}</p>
              </div>
            </div>

            <div className="mt-8 space-y-2.5">
              <Link
                to="/citizen/login"
                className="flex w-full items-center justify-center gap-2 rounded bg-welfare-green px-4 py-2.5 text-sm font-bold text-white hover:bg-welfare-greenHover transition"
              >
                {t('citizenLoginTitle')} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/register"
                className="flex w-full items-center justify-center gap-2 rounded border border-welfare-greenBorder bg-welfare-greenSoft px-4 py-2.5 text-sm font-bold text-welfare-green hover:bg-green-100 transition"
              >
                <UserPlus className="h-4 w-4" /> {t('createCitizenAccount')}
              </Link>
            </div>
          </section>

          <section className="flex h-full flex-col justify-between rounded-md border border-welfare-line border-t-4 border-t-navy bg-white p-7 shadow-card">
            <div className="space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-navy">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-extrabold text-navy">{t('adminLoginTitle')}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{t('adminLoginDesc')}</p>
              </div>
              <p className="inline-block rounded bg-slate-100 border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                {t('adminOnlyNote')}
              </p>
            </div>

            <div className="mt-8">
              <Link
                to="/admin/login"
                className="flex w-full items-center justify-center gap-2 rounded bg-navy px-4 py-2.5 text-sm font-bold text-white hover:bg-navy-light transition"
              >
                {t('adminLoginBtn')} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </PublicLayout>
  );
}
