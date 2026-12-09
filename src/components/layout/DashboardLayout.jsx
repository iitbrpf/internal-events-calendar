import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ExternalLink, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_LABELS } from '../../utils/permissions';
import NotificationBell from '../common/NotificationBell';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'U';
}

export default function DashboardLayout({ title, subtitle, navItems = [], children }) {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const displayRole = ROLE_LABELS[profile?.role] || profile?.role || 'Dashboard';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-[#e7ebf2]">
      <div className="flex flex-col overflow-y-auto">
        {/* Brand Header */}
        <div className="px-5 py-4 border-b border-[#eef1f6] flex flex-col gap-2">
          <img
            src="https://marketingandbusinessdevelopment-iitbrp.s3.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/brand-logo/aspire-logo.png"
            alt="ASPIRE Logo"
            className="h-8 w-auto self-start object-contain"
          />
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold tracking-tight text-[#1b2e4b]">
              ASPIRE&apos;s Event Calendar
            </p>
            <p className="truncate text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#b85478]">
              {displayRole}
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Dashboard Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px] font-semibold transition-all ${
                    isActive
                      ? 'bg-[#1b2e4b] text-white shadow-xs'
                      : 'text-[#475569] hover:bg-[#f3f5fa] hover:text-[#1b2e4b]'
                  }`
                }
              >
                {Icon && <Icon className="h-4 w-4 shrink-0" />}
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* User Card & Footer Actions */}
      <div className="border-t border-[#eef1f6] p-3 space-y-2 bg-[#fafbfd]">
        {profile && (
          <div className="flex items-center gap-2.5 rounded-xl border border-[#e9edf4] bg-white px-3 py-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#fce7f0] text-xs font-extrabold text-[#b85478]">
              {getInitials(profile.full_name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#b85478]">
                Welcome
              </p>
              <p className="truncate text-xs font-bold text-[#1b2e4b]">{profile.full_name}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <Link
            to="/"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#e5e9f0] bg-white px-2.5 py-2 text-[11px] font-bold text-[#475569] hover:border-[#cfd7e3] hover:text-[#1b2e4b] transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Calendar</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-2.5 py-2 text-[11px] font-bold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f7fb] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#1b2e4b]/40 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-50 flex w-72 max-w-[85vw] flex-col shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-4 rounded-xl p-1.5 text-[#64748b] hover:bg-[#f3f5fa]"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top Mobile Bar */}
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#e7ebf2] bg-white/90 backdrop-blur-md px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#e5e9f0] bg-white text-[#1b2e4b]"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="text-sm font-extrabold text-[#1b2e4b]">{displayRole}</span>
          <div className="flex items-center gap-2">
            <NotificationBell align="right" direction="down" />
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Logout"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-700"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 max-w-7xl w-full mx-auto">
          {(title || subtitle) && (
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                {title && (
                  <h1 className="text-2xl font-extrabold tracking-tight text-[#1b2e4b]">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="mt-1 text-sm text-[#5f6c80]">{subtitle}</p>
                )}
              </div>
              <div className="hidden lg:block shrink-0">
                <NotificationBell align="right" direction="down" />
              </div>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
