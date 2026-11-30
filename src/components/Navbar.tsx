import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Globe, Menu, ShoppingBag, Shield, User, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';

export function Navbar() {
  const { language, toggleLanguage, t } = useLanguage();
  const { itemCount } = useCart();
  const { isAuthenticated, isStaff, isSuperAdmin } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const staffRoute = isSuperAdmin ? '/admin/dashboard' : '/assistant/dashboard';
  const accountRoute = isAuthenticated ? '/account' : '/login';

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-200 pb-0.5 border-b ${
      isActive
        ? 'text-[#D4AF37] border-[#D4AF37]'
        : 'text-[#F5F2EB]/80 border-transparent hover:text-[#F5F2EB] hover:border-[#D4AF37]/50'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#080808]/95 backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element wordmark */}
        <Link
          to="/"
          className="font-display text-xl sm:text-2xl font-semibold tracking-wider text-[#F5F2EB] whitespace-nowrap shrink-0 hover:text-[#D4AF37] transition-colors"
        >
          MA BUILDING
        </Link>

        {/* Zone 2: 5 concise single-line text links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-6 lg:gap-7"
        >
          <NavLink to="/" end className={navLinkClass}>
            {t.nav.home}
          </NavLink>
          <NavLink to="/shop" className={navLinkClass}>
            {t.nav.shop}
          </NavLink>
          <NavLink to="/downloads" className={navLinkClass}>
            {t.nav.downloads}
          </NavLink>
          <NavLink to="/about" className={navLinkClass}>
            {t.nav.about}
          </NavLink>
          <NavLink to="/contact" className={navLinkClass}>
            {t.nav.contact}
          </NavLink>
        </nav>

        {/* Zone 3: Compact functional actions */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={language === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F5F2EB]/80 hover:text-[#D4AF37] border border-white/15 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{language === 'ar' ? 'EN' : 'العربية'}</span>
          </button>

          <Link
            to="/cart"
            aria-label={`${t.nav.cart} (${itemCount})`}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#F5F2EB] border border-white/15 rounded-md hover:border-[#D4AF37]/60 transition-colors whitespace-nowrap shrink-0 tabular-nums"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
            <span>{t.nav.cart}</span>
            <span className="font-mono text-[#D4AF37]">({itemCount})</span>
          </Link>

          {isStaff && (
            <Link
              to={staffRoute}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#D4AF37] border border-[#D4AF37]/40 rounded-md hover:bg-[#D4AF37]/10 transition-colors whitespace-nowrap shrink-0"
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.nav.admin}</span>
            </Link>
          )}

          <Link
            to={accountRoute}
            className="inline-flex items-center gap-2 px-4 py-1.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] transition-colors whitespace-nowrap shrink-0"
          >
            <User className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isAuthenticated ? t.nav.account : t.nav.login}</span>
          </Link>
        </div>

        {/* Mobile menu trigger */}
        <div className="flex md:hidden items-center gap-2 shrink-0">
          <Link
            to="/cart"
            aria-label={`${t.nav.cart} (${itemCount})`}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs text-[#F5F2EB] border border-white/15 rounded-md tabular-nums"
          >
            <ShoppingBag className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
            <span className="font-mono">{itemCount}</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="p-2 text-[#F5F2EB] border border-white/15 rounded-md"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#121212] border-t border-white/10 px-4 py-4 space-y-3">
          <nav className="flex flex-col gap-2">
            {[
              { to: '/', label: t.nav.home },
              { to: '/shop', label: t.nav.shop },
              { to: '/downloads', label: t.nav.downloads },
              { to: '/purchases', label: t.account.purchasesTitle },
              { to: '/about', label: t.nav.about },
              { to: '/contact', label: t.nav.contact },
              ...(isStaff ? [{ to: staffRoute, label: t.nav.admin }] : []),
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2.5 text-sm font-medium text-[#F5F2EB] hover:text-[#D4AF37] border-b border-white/5"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                toggleLanguage();
                setMobileOpen(false);
              }}
              className="flex-1 py-2.5 px-3 text-xs font-medium text-[#F5F2EB] border border-white/15 rounded-md"
            >
              {language === 'ar' ? 'English (LTR)' : 'العربية (RTL)'}
            </button>
            <Link
              to={accountRoute}
              onClick={() => setMobileOpen(false)}
              className="flex-1 text-center py-2.5 px-3 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
            >
              {isAuthenticated ? t.nav.account : t.nav.login}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
