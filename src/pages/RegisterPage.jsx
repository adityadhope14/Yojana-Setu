import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, ArrowLeft } from 'lucide-react';
import PublicLayout from '../components/PublicLayout.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const { lang, t } = useLanguage();
  const isMr = lang === 'mr';
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError(isMr ? 'कृपया तुमचे पूर्ण नाव लिहा.' : 'Please enter your full name.');
      return;
    }
    if (password.length < 8) {
      setError(isMr ? 'पासवर्ड किमान ८ अक्षरांचा असावा.' : 'Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError(isMr ? 'दोन्ही पासवर्ड जुळत नाहीत.' : 'Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || (isMr ? 'नोंदणी अयशस्वी. कृपया पुन्हा प्रयत्न करा.' : 'Registration failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="flex min-h-[calc(100vh-12rem)] items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-md border border-welfare-line border-t-4 border-t-welfare-green bg-white p-7 shadow-card">
          <Link
            to="/login"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-navy mb-5"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {isMr ? 'लॉगिन पर्यायांवर परत जा' : 'Back to sign-in options'}
          </Link>

          <div className="text-center mb-6">
            <h1 className="text-2xl font-extrabold text-navy">{t('createCitizenAccount')}</h1>
            <p className="mt-1 text-xs text-slate-600">
              {isMr
                ? 'माहिती जतन करण्यासाठी, योजना शोधण्यासाठी व अर्ज ट्रॅक करण्यासाठी नोंदणी करा'
                : 'Register to save your profile, match schemes, and track applications'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 mb-1">
                {isMr ? 'पूर्ण नाव' : 'Full Name'}
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isMr ? 'पूर्ण नाव' : 'Full name'}
                className="w-full rounded border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1">
                {t('emailLabel')}
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 mb-1">
                {isMr ? 'पासवर्ड तयार करा' : 'Create Password'}
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isMr ? 'किमान ८ अक्षरे' : 'Minimum 8 characters'}
                className="w-full rounded border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700 mb-1">
                {isMr ? 'पासवर्डची खात्री करा' : 'Confirm Password'}
              </label>
              <input
                id="reg-confirm"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={isMr ? 'पासवर्ड पुन्हा लिहा' : 'Re-enter your password'}
                className="w-full rounded border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded bg-welfare-green px-4 py-2.5 text-sm font-bold text-white hover:bg-welfare-greenHover disabled:opacity-50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {isMr ? 'खाते तयार करा' : 'Create Account'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            {isMr ? 'आधीच नोंदणी केली आहे? ' : 'Already registered? '}
            <Link to="/citizen/login" className="font-bold text-navy hover:underline">
              {t('citizenLoginTitle')}
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
