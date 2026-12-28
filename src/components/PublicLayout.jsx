import React, { useState, useEffect, useCallback } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bell, LogIn, LogOut, Menu, X, User, ShieldCheck, CheckCheck } from 'lucide-react';
import BrandMark from './BrandMark.jsx';
import HelpWidget from './HelpWidget.jsx';
import LanguageToggle from './LanguageToggle.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';
import { api } from '../services/api.js';

export default function PublicLayout({ children }) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.getNotifications();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Quietly ignore bell poll errors
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleMarkOneRead = async (n) => {
    if (!n.is_read) {
      try {
        await api.markNotificationRead(n.id);
        setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // ignore
      }
    }
    setNotifOpen(false);
    if (n.application_id) {
      navigate(`/applications/${n.application_id}`);
    } else if (n.scheme_id) {
      navigate(`/schemes/${n.scheme_id}`);
    }
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    setMobileOpen(false);
    await logout();
    navigate('/');
  };

  const guestLinks = [
    { to: '/', label: t('navHome') },
    { to: '/schemes', label: t('navSchemes') },
    { to: '/eligibility', label: t('navEligibility') },
    { to: '/help', label: t('navHelp') },
  ];

  const authLinks = [
    { to: '/', label: t('navHome') },
    { to: '/schemes', label: t('navSchemes') },
    {
      to: user?.role === 'ADMIN' ? '/admin' : '/dashboard',
      label: user?.role === 'ADMIN' ? t('navAdmin') : t('navDashboard'),
    },
    {
      to: user?.role === 'ADMIN' ? '/admin/applications' : '/applications',
      label: t('navApplications'),
    },
  ];

  const navLinks = user ? authLinks : guestLinks;

  return (
    <div className="flex min-h-screen flex-col bg-welfare-bg">
      <header className="sticky top-0 z-30 border-b border-welfare-line bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0 focus:outline-none">
            <BrandMark />
          </Link>

          <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
            {navLinks.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `text-xs font-bold tracking-wide transition ${
                    isActive
                      ? 'text-navy underline underline-offset-8 decoration-2 decoration-saffron'
                      : 'text-slate-700 hover:text-navy'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <LanguageToggle />
            {user ? (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen((v) => !v);
                      setMenuOpen(false);
                      loadNotifications();
                    }}
                    className="relative flex h-9 w-9 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-navy"
                    aria-label="Notifications"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-saffron ring-2 ring-white" />
                    )}
                  </button>
                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 rounded-md border border-welfare-line bg-white shadow-elevated z-40 overflow-hidden">
                      <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
                        <span className="text-xs font-bold text-navy">
                          Notifications ({unreadCount} new)
                        </span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-navy hover:underline"
                          >
                            <CheckCheck className="h-3 w-3" /> Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                        {notifications.length === 0 ? (
                          <div className="px-4 py-6 text-center text-xs text-slate-500">
                            No notifications yet.
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => handleMarkOneRead(n)}
                              className={`w-full px-3.5 py-2.5 text-left hover:bg-slate-50 ${
                                !n.is_read ? 'bg-blue-50/50' : ''
                              }`}
                            >
                              <div className="text-xs font-semibold text-slate-800">{n.title}</div>
                              <div className="mt-0.5 text-[11px] text-slate-600 line-clamp-2">
                                {n.message}
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen((v) => !v);
                      setNotifOpen(false);
                    }}
                    className="inline-flex items-center gap-2 rounded border border-welfare-line bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    {user.role === 'ADMIN' ? (
                      <ShieldCheck className="h-4 w-4 text-saffron" />
                    ) : (
                      <User className="h-4 w-4 text-navy" />
                    )}
                    <span className="max-w-[130px] truncate">{user.name}</span>
                  </button>
                  {menuOpen && (
                    <div className="absolute right-0 mt-2 w-48 rounded-md border border-welfare-line bg-white py-1 shadow-elevated z-40">
                      <div className="border-b border-slate-100 px-3.5 py-2">
                        <div className="text-xs font-bold text-slate-800 truncate">{user.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
                      </div>
                      {user.role === 'ADMIN' ? (
                        <Link
                          to="/admin"
                          onClick={() => setMenuOpen(false)}
                          className="block px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Admin Dashboard
                        </Link>
                      ) : (
                        <>
                          <Link
                            to="/dashboard"
                            onClick={() => setMenuOpen(false)}
                            className="block px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            My Dashboard
                          </Link>
                          <Link
                            to="/profile"
                            onClick={() => setMenuOpen(false)}
                            className="block px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            My Profile
                          </Link>
                          <Link
                            to="/applications"
                            onClick={() => setMenuOpen(false)}
                            className="block px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            My Applications
                          </Link>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 border-t border-slate-100 px-3.5 py-2 text-left text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <LogOut className="h-3.5 w-3.5" /> Sign Out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded bg-saffron px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-saffron-hover transition"
              >
                <LogIn className="h-3.5 w-3.5" />
                {t('loginRegister')}
              </Link>
            )}
          </div>

          <div className="flex md:hidden items-center gap-2">
            <LanguageToggle />
            <button
              type="button"
              className="rounded p-2 text-slate-700 hover:bg-slate-100"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-welfare-line bg-white px-4 py-3 space-y-2">
            {navLinks.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block rounded px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {item.label}
              </Link>
            ))}
            {user ? (
              <div className="border-t border-slate-100 pt-2 space-y-1">
                {user.role === 'CITIZEN' && (
                  <Link
                    to="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="block rounded px-3 py-2 text-xs font-semibold text-navy hover:bg-slate-50"
                  >
                    My Profile
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="block w-full rounded px-3 py-2 text-left text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  Sign Out ({user.name})
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="block rounded bg-saffron px-3 py-2 text-center text-xs font-bold text-white"
              >
                Login / Register
              </Link>
            )}
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-welfare-line bg-white">
        <div className="mx-auto max-w-7xl px-4 py-7 pb-20 sm:pb-10 sm:pr-48 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-sm font-extrabold text-navy">{t('brand')}</div>
            <div className="text-xs text-slate-500">{t('sloganFull')}</div>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-slate-600"
          >
            <Link to="/" className="hover:text-navy hover:underline">{t('navHome')}</Link>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <Link to="/schemes" className="hover:text-navy hover:underline">{t('footerExplore')}</Link>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <Link to="/eligibility" className="hover:text-navy hover:underline">{t('checkEligibility')}</Link>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <Link to="/help" className="hover:text-navy hover:underline">{t('navHelp')}</Link>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <Link to="/about" className="hover:text-navy hover:underline">{t('footerAbout')}</Link>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <Link to="/privacy" className="hover:text-navy hover:underline">{t('footerPrivacy')}</Link>
          </nav>

          <div className="text-xs text-slate-500 shrink-0">© 2026 {t('brand')}</div>
        </div>
      </footer>

      <HelpWidget />
    </div>
  );
}
