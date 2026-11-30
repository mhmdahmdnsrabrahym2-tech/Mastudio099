import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, LogOut, Package, Shield, UserCheck } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import {
  subscribeCustomerOrders,
  subscribeCustomerPermissions,
  updateCustomerProfile,
} from '../services/marketplaceService';
import type { DownloadPermission, OrderRecord } from '../types/marketplace';

export function CustomerDashboardPage() {
  const { language, t } = useLanguage();
  const {
    user,
    rbacUser,
    authReady,
    isAuthenticated,
    isVerifiedAccount,
    isSuperAdmin,
    isAssistantAdmin,
    activeUserId,
    activeDisplayName,
    activeIdentifier,
    customerPublic,
    customerPrivate,
    logout,
    resendVerification,
    refreshProfile,
  } = useAuth();

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [permissions, setPermissions] = useState<DownloadPermission[]>([]);
  const [displayName, setDisplayName] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setDisplayName(customerPublic?.displayName || activeDisplayName || '');
    setCompany(customerPublic?.company || rbacUser?.company || '');
    setPhone(customerPrivate?.phone || rbacUser?.phone || '');
    setCity(customerPrivate?.city || '');
    setCountry(customerPrivate?.country || '');
  }, [customerPublic, customerPrivate, activeDisplayName, rbacUser]);

  useEffect(() => {
    if (!authReady || !activeUserId || !isVerifiedAccount) return;
    const unsubOrders = subscribeCustomerOrders(activeUserId, setOrders);
    const unsubPerms = subscribeCustomerPermissions(activeUserId, setPermissions);
    return () => {
      unsubOrders();
      unsubPerms();
    };
  }, [authReady, activeUserId, isVerifiedAccount]);

  if (!authReady) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="h-64 bg-[#121212] border border-white/10 rounded-lg animate-pulse" />
      </div>
    );
  }

  if (!isAuthenticated || !activeUserId) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-5">
        <h1 className="font-display text-2xl font-semibold text-[#F5F2EB]">
          {t.account.dashboardTitle}
        </h1>
        <p className="text-sm text-[#A39F96]">{t.auth.loginSubtitle}</p>
        <div className="flex justify-center gap-3">
          <Link
            to="/login"
            className="px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
          >
            {t.nav.login}
          </Link>
          <Link
            to="/register"
            className="px-5 py-2.5 text-xs font-medium text-[#F5F2EB] border border-white/20 rounded-md"
          >
            {t.nav.register}
          </Link>
        </div>
      </div>
    );
  }

  const activeDownloads = permissions.filter((p) => p.enabled).length;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isVerifiedAccount || !activeUserId) return;
    setSaving(true);
    setSavedMsg('');
    setErrorMsg('');
    try {
      await updateCustomerProfile({
        uid: activeUserId,
        displayName: displayName || 'Customer',
        company,
        phone,
        city,
        country,
        preferredLanguage: language,
      });
      await refreshProfile();
      setSavedMsg(t.account.profileSaved);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="border-b border-white/10 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-[#D4AF37]">
            MA BUILDING ·{' '}
            {isSuperAdmin
              ? t.admin.roleSuperAdmin
              : isAssistantAdmin
              ? t.admin.roleAssistantAdmin
              : t.admin.roleCustomer}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#F5F2EB]">
            {activeDisplayName || t.account.dashboardTitle}
          </h1>
          <p className="text-xs text-[#A39F96] font-mono">{activeIdentifier}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isSuperAdmin && (
            <Link
              to="/admin/dashboard"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.nav.admin}</span>
            </Link>
          )}
          {isAssistantAdmin && (
            <Link
              to="/assistant/dashboard"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'ar' ? 'لوحة المساعد' : 'Assistant Console'}</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => logout()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#F5F2EB] border border-white/20 rounded-md hover:border-red-400 hover:text-red-300 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.auth.logout}</span>
          </button>
        </div>
      </div>

      {user && !user.emailVerified && !rbacUser && (
        <div className="bg-[#121212] border border-amber-500/40 rounded-lg p-5 space-y-3">
          <p className="text-sm text-amber-300">{t.auth.verifyEmailWarning}</p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => resendVerification()}
              className="px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
            >
              {t.auth.resendVerification}
            </button>
            <button
              type="button"
              onClick={() => refreshProfile()}
              className="px-4 py-2 text-xs font-medium text-[#F5F2EB] border border-white/20 rounded-md"
            >
              {language === 'ar' ? 'تحديث حالة التفعيل' : 'Refresh Verification Status'}
            </button>
          </div>
        </div>
      )}

      {/* Account Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <Link
          to="/purchases"
          className="bg-[#121212] border border-white/10 rounded-lg p-6 hover:border-[#D4AF37]/50 transition-colors space-y-2"
        >
          <Package className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />
          <p className="text-xs text-[#A39F96]">{t.account.purchasesTitle}</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#F5F2EB]">
            {orders.length}
          </p>
        </Link>

        <Link
          to="/downloads"
          className="bg-[#121212] border border-white/10 rounded-lg p-6 hover:border-[#D4AF37]/50 transition-colors space-y-2"
        >
          <Download className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />
          <p className="text-xs text-[#A39F96]">{t.account.downloadsTitle}</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#F5F2EB]">
            {activeDownloads}
          </p>
        </Link>

        <div className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-2">
          <UserCheck className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />
          <p className="text-xs text-[#A39F96]">
            {language === 'ar' ? 'حالة الحساب' : 'Account Status'}
          </p>
          <p className="text-sm font-semibold text-[#F5F2EB]">
            {customerPublic?.status === 'suspended' || rbacUser?.account_status === 'suspended'
              ? language === 'ar'
                ? 'موقوف'
                : 'Suspended'
              : language === 'ar'
              ? 'نشط وموثق'
              : 'Active & Verified'}
          </p>
        </div>
      </div>

      {/* Profile Settings Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-[#121212] border border-white/10 rounded-lg p-6 sm:p-8 space-y-6 max-w-2xl"
      >
        <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
          {language === 'ar' ? 'بيانات الحساب والملف المعماري' : 'Account & Studio Details'}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs text-[#A39F96] mb-1.5">
              {t.auth.nameLabel}
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <div>
            <label htmlFor="prof-company" className="block text-xs text-[#A39F96] mb-1.5">
              {t.auth.companyLabel}
            </label>
            <input
              id="prof-company"
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-xs text-[#A39F96] mb-1.5">
              {language === 'ar' ? 'رقم الهاتف' : 'Phone Number'}
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <div>
            <label htmlFor="prof-city" className="block text-xs text-[#A39F96] mb-1.5">
              {language === 'ar' ? 'المدينة' : 'City'}
            </label>
            <input
              id="prof-city"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="prof-country" className="block text-xs text-[#A39F96] mb-1.5">
              {language === 'ar' ? 'الدولة' : 'Country'}
            </label>
            <input
              id="prof-country"
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        {savedMsg && <p className="text-xs text-emerald-400">{savedMsg}</p>}
        {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}

        <button
          type="submit"
          disabled={saving || !isVerifiedAccount}
          className="px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] disabled:opacity-50"
        >
          {saving
            ? language === 'ar'
              ? 'جاري الحفظ...'
              : 'Saving...'
            : language === 'ar'
            ? 'حفظ التغييرات'
            : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}
