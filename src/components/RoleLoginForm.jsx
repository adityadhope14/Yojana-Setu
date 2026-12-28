import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Loader2, LogIn, User, ShieldCheck, ArrowLeft } from 'lucide-react';
import PublicLayout from './PublicLayout.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';

function sanitizeRedirect(path, role) {
  if (!path || typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) {
    return role === 'ADMIN' ? '/admin' : '/dashboard';
  }
  const blockedAuthPaths = ['/login', '/citizen/login', '/admin/login', '/register'];
  if (blockedAuthPaths.some((p) => path.startsWith(p))) {
    return role === 'ADMIN' ? '/admin' : '/dashboard';
  }
  if (role === 'ADMIN') {
    return path.startsWith('/admin') || path.startsWith('/applications/') || path.startsWith('/schemes/')
      ? path
      : '/admin';
  }
  if (path.startsWith('/admin')) return '/dashboard';
  return path;
}

export default function RoleLoginForm({ portal }) {
  const isAdmin = portal === 'ADMIN';
  const { login } = useAuth();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expectedPortal, setExpectedPortal] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setExpectedPortal('');
    setLoading(true);
    try {
      const payload = isAdmin
        ? { username: identifier.trim(), password, portal: 'ADMIN' }
        : { email: identifier.trim(), password, portal: 'CITIZEN' };
      const user = await login(payload);
      const target = sanitizeRedirect(location.state?.from, user.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || (lang === 'mr' ? 'लॉगिन अयशस्वी झाले. माहिती तपासा.' : 'Sign in failed. Please check your credentials.'));
      if (err.payload?.expectedPortal) {
        setExpectedPortal(err.payload.expectedPortal);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="flex min-h-[calc(100vh-12rem)] items-center justify-center px-4 py-12">
        <div
          className={`w-full max-w-md rounded-md border border-welfare-line border-t-4 bg-white p-7 shadow-card ${
            isAdmin ? 'border-t-navy' : 'border-t-welfare-green'
          }`}
        >
          <Link
            to="/login"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-navy mb-5"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {lang === 'mr' ? 'लॉगिन पर्याय निवडा' : 'Choose sign-in option'}
          </Link>

          <div className="text-center mb-6 space-y-1.5">
            <div
              className={`mx-auto flex h-11 w-11 items-center justify-center rounded-full ${
                isAdmin ? 'bg-blue-50 text-navy' : 'bg-welfare-greenSoft text-welfare-green'
              }`}
            >
              {isAdmin ? <ShieldCheck className="h-5 w-5" /> : <User className="h-5 w-5" />}
            </div>
            <h1 className="text-2xl font-extrabold text-navy">
              {isAdmin ? t('adminLoginTitle') : t('citizenLoginTitle')}
            </h1>
            <p className="text-xs text-slate-600">
              {isAdmin
                ? t('adminOnlyNote')
                : lang === 'mr'
                ? 'माहिती अद्ययावत करण्यासाठी, अर्ज करण्यासाठी आणि स्थिती पाहण्यासाठी लॉगिन करा.'
                : 'Sign in to manage your profile, apply, and track status.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-identifier" className="block text-xs font-semibold text-slate-700 mb-1">
                {isAdmin ? t('adminUsernameLabel') : t('emailLabel')}
              </label>
              <input
                id="login-identifier"
                type={isAdmin ? 'text' : 'email'}
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={isAdmin ? (lang === 'mr' ? 'प्रशासकाचे वापरकर्तानाव' : 'Admin username') : 'you@example.com'}
                className="w-full rounded border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 mb-1">
                {t('passwordLabel')}
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={lang === 'mr' ? 'तुमचा पासवर्ड लिहा' : 'Enter your password'}
                className="w-full rounded border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 space-y-1.5">
                <p>{error}</p>
                {expectedPortal === 'ADMIN' && (
                  <Link to="/admin/login" className="inline-block font-bold text-navy underline">
                    {t('adminLoginTitle')} →
                  </Link>
                )}
                {expectedPortal === 'CITIZEN' && (
                  <Link to="/citizen/login" className="inline-block font-bold text-navy underline">
                    {t('citizenLoginTitle')} →
                  </Link>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`flex w-full items-center justify-center gap-2 rounded px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 transition ${
                isAdmin ? 'bg-navy hover:bg-navy-light' : 'bg-welfare-green hover:bg-welfare-greenHover'
              }`}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              {isAdmin ? t('adminLoginBtn') : t('citizenLoginTitle')}
            </button>
          </form>

          {!isAdmin ? (
            <p className="mt-5 text-center text-xs text-slate-600">
              {lang === 'mr' ? 'नवीन नागरिक आहात? ' : 'New citizen? '}
              <Link to="/register" className="font-bold text-navy hover:underline">
                {t('createCitizenAccount')}
              </Link>
            </p>
          ) : (
            <p className="mt-5 rounded bg-slate-50 border border-slate-200 px-3 py-2 text-center text-[11px] text-slate-500">
              {lang === 'mr'
                ? 'सार्वजनिक नोंदणीद्वारे प्रशासक खाते तयार करता येत नाही.'
                : 'Administrator accounts cannot be created through public registration.'}
            </p>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
