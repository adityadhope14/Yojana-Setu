import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ListChecks,
  PlusCircle,
  FileText,
  Users,
  LogOut,
  Bell,
  Menu,
  X,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useLanguage } from '../contexts/LanguageContext.jsx';
import LanguageToggle from './LanguageToggle.jsx';

export default function AdminLayout({ children, title = 'Department of Social Welfare' }) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const initials = (user?.name || 'AD')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const menuMain = [
    { to: '/admin', label: t('navAdmin') === 'प्रशासन' ? 'आढावा' : 'Overview', Icon: LayoutDashboard, end: true },
    { to: '/admin/schemes', label: t('navAdmin') === 'प्रशासन' ? 'योजना व्यवस्थापन' : 'Manage Schemes', Icon: ListChecks, end: true },
    { to: '/admin/schemes/new', label: t('navAdmin') === 'प्रशासन' ? 'नवीन योजना जोडा' : 'Add New Scheme', Icon: PlusCircle },
  ];

  const menuOps = [
    { to: '/admin/applications', label: t('navAdmin') === 'प्रशासन' ? 'अर्ज तपासणी' : 'Applications', Icon: FileText },
    { to: '/admin/issues', label: t('navAdmin') === 'प्रशासन' ? 'तक्रारी व समस्या' : 'Reported Issues', Icon: Bell },
    { to: '/admin/users', label: t('navAdmin') === 'प्रशासन' ? 'नागरिक यादी' : 'User Registry', Icon: Users },
  ];

  const NavItems = ({ onNavigate }) => (
    <div className="flex h-full flex-col justify-between bg-navy-deep text-white">
      <div>
        <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
          <Link to="/admin" className="flex items-baseline gap-1.5" onClick={onNavigate}>
            <span className="text-lg font-extrabold tracking-tight">{t('brand')}</span>
            <span className="text-[11px] font-bold text-saffron uppercase">{t('navAdmin')}</span>
          </Link>
          <button
            type="button"
            className="lg:hidden rounded p-1 text-blue-200 hover:bg-white/10"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-3 pt-5 space-y-5">
          <div>
            <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-blue-200/60">
              Main Menu
            </div>
            <div className="space-y-1">
              {menuMain.map((item) => {
                const NavIcon = item.Icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded px-3 py-2.5 text-sm font-medium transition ${
                        isActive ? 'bg-white/15 text-white' : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <NavIcon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </NavLink>
                );
              })}
            </div>
          </div>

          <div>
            <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-blue-200/60">
              Operations
            </div>
            <div className="space-y-1">
              {menuOps.map((item) => {
                const NavIcon = item.Icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded px-3 py-2.5 text-sm font-medium transition ${
                        isActive ? 'bg-white/15 text-white' : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <NavIcon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </NavLink>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-white/10">
            <Link
              to="/"
              onClick={onNavigate}
              className="flex items-center gap-2 rounded px-3 py-2 text-xs font-medium text-blue-200 hover:bg-white/10 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> View Citizen Portal
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded px-3 py-2.5 text-sm font-medium text-red-200 hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-welfare-bg">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        <NavItems />
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-60 h-full">
            <NavItems onNavigate={() => setSidebarOpen(false)} />
          </div>
          <div className="flex-1 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-welfare-line bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="lg:hidden rounded p-1.5 text-slate-700 hover:bg-slate-100"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900">{title}</h1>
              <p className="text-[11px] text-slate-500">Administration &amp; Application Review</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <LanguageToggle />
            <Link
              to="/admin/applications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
              aria-label="Review Queue"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <div
              className="flex h-9 w-9 items-center justify-center rounded-full bg-navy text-xs font-bold text-white"
              title={user?.username || user?.email}
            >
              {initials}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
