import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Download, Lock, LogOut, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchActivityLogsSuperAdmin,
  fetchAllCustomersAdmin,
  fetchAllUsersSuperAdmin,
  fetchSecuritySettingsSuperAdmin,
  fetchStaffAnnouncements,
  fetchStaffOverviewStats,
  subscribeAllOrdersAdmin,
  subscribeAllPermissionsAdmin,
  subscribeAllProductsAdmin,
  subscribeCategories,
  subscribeContactMessagesAdmin,
} from '../services/marketplaceService';
import type {
  ActivityLogEntry,
  AnnouncementRecord,
  CategoryRecord,
  ContactMessage,
  CustomerPrivate,
  CustomerPublic,
  DownloadPermission,
  OrderRecord,
  Product,
  RbacUser,
  SecuritySettings,
  StaffOverviewStats,
} from '../types/marketplace';
import { formatEgp } from '../utils/marketplace';
import { AdminProductsPanel } from './admin/AdminProductsPanel';
import { AdminCategoriesPanel } from './admin/AdminCategoriesPanel';
import { AdminOrdersPanel } from './admin/AdminOrdersPanel';
import { AdminCustomersPanel } from './admin/AdminCustomersPanel';
import { AdminAnnouncementsPanel } from './admin/AdminAnnouncementsPanel';
import { AdminGovernancePanel } from './admin/AdminGovernancePanel';

type SuperAdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'permissions'
  | 'announcements'
  | 'customers'
  | 'users'
  | 'messages'
  | 'security'
  | 'logs';

export function AdminDashboardPage() {
  const { language, t } = useLanguage();
  const {
    authReady,
    isAuthenticated,
    role,
    isSuperAdmin,
    activeUserId,
    activeDisplayName,
    logout,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<SuperAdminTab>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [permissions, setPermissions] = useState<DownloadPermission[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [customers, setCustomers] = useState<
    Array<{ publicProfile: CustomerPublic; privateProfile: CustomerPrivate | null }>
  >([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [allUsers, setAllUsers] = useState<RbacUser[]>([]);
  const [securitySettings, setSecuritySettings] = useState<SecuritySettings | null>(null);
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);
  const [overviewStats, setOverviewStats] = useState<StaffOverviewStats | null>(null);

  const loadGovernanceAndStats = useCallback(() => {
    if (!isSuperAdmin) return;
    fetchAllCustomersAdmin().then(setCustomers).catch(() => {});
    fetchStaffAnnouncements().then(setAnnouncements).catch(() => {});
    fetchAllUsersSuperAdmin().then(setAllUsers).catch(() => {});
    fetchSecuritySettingsSuperAdmin().then(setSecuritySettings).catch(() => {});
    fetchActivityLogsSuperAdmin().then(setActivityLogs).catch(() => {});
    fetchStaffOverviewStats().then(setOverviewStats).catch(() => {});
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!authReady || !isSuperAdmin) return;

    const bindAll = () => {
      const unsubProd = subscribeAllProductsAdmin(setProducts);
      const unsubCat = subscribeCategories(true, setCategories);
      const unsubOrd = subscribeAllOrdersAdmin(setOrders);
      const unsubPerm = subscribeAllPermissionsAdmin(setPermissions);
      const unsubMsg = subscribeContactMessagesAdmin(setMessages);
      loadGovernanceAndStats();
      return () => {
        unsubProd();
        unsubCat();
        unsubOrd();
        unsubPerm();
        unsubMsg();
      };
    };

    let cleanup = bindAll();
    const handleUpdated = () => {
      cleanup();
      cleanup = bindAll();
    };
    window.addEventListener('ma-marketplace-updated', handleUpdated);

    return () => {
      cleanup();
      window.removeEventListener('ma-marketplace-updated', handleUpdated);
    };
  }, [authReady, isSuperAdmin, loadGovernanceAndStats]);

  if (!authReady) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="h-72 bg-[#121212] border border-white/10 rounded-lg animate-pulse" />
      </div>
    );
  }

  // Strict RBAC routing guard: customers -> /account, assistant_admin -> /assistant/dashboard
  if (isAuthenticated && role === 'customer') {
    return <Navigate to="/account" replace />;
  }
  if (isAuthenticated && role === 'assistant_admin') {
    return <Navigate to="/assistant/dashboard" replace />;
  }

  if (!isAuthenticated || !isSuperAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-20 text-center">
        <div className="bg-[#121212] border border-white/10 rounded-lg p-8 space-y-5">
          <Lock className="w-10 h-10 text-[#D4AF37] mx-auto" strokeWidth={1.25} />
          <h1 className="font-display text-2xl font-semibold text-[#F5F2EB]">
            {t.admin.accessDeniedTitle}
          </h1>
          <p className="text-sm text-[#A39F96] leading-relaxed">{t.admin.accessDeniedDesc}</p>
          <Link
            to="/login"
            className="inline-block px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766]"
          >
            {t.nav.login}
          </Link>
        </div>
      </div>
    );
  }

  const publishedCount = Math.max(
    products.filter((p) => p.published).length,
    overviewStats?.publishedProducts ?? 0,
  );
  const totalProductsCount = Math.max(products.length, overviewStats?.totalProducts ?? 0);
  const paidRevenueEgp = Math.max(
    orders.filter((o) => o.paymentStatus === 'paid').reduce((sum, o) => sum + o.totalEgp, 0),
    overviewStats?.paidRevenueEgp ?? 0,
  );
  const pendingOrdersCount = Math.max(
    orders.filter((o) => o.orderStatus === 'pending').length,
    overviewStats?.pendingOrders ?? 0,
  );
  const activeLicensesCount = Math.max(
    permissions.filter((p) => p.enabled).length,
    overviewStats?.activeLicenses ?? 0,
  );

  const tabs: Array<{ id: SuperAdminTab; label: string }> = [
    { id: 'overview', label: t.admin.tabs.overview },
    { id: 'products', label: t.admin.tabs.products },
    { id: 'categories', label: t.admin.tabs.categories },
    { id: 'orders', label: t.admin.tabs.orders },
    { id: 'permissions', label: t.admin.tabs.permissions },
    { id: 'announcements', label: t.admin.tabs.announcements },
    { id: 'users', label: t.admin.tabs.users },
    { id: 'customers', label: t.admin.tabs.customers },
    { id: 'messages', label: t.admin.tabs.messages },
    { id: 'security', label: t.admin.tabs.security },
    { id: 'logs', label: t.admin.tabs.logs },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-white/10 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-mono text-[#D4AF37]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>{t.admin.roleSuperAdmin}</span>
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#F5F2EB]">
            {t.admin.welcomeSuperAdmin}
          </h1>
          <p className="text-xs text-[#A39F96]">
            {activeDisplayName || 'MOHAMMED AHMED'} · {t.admin.title}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="/api/export-project"
            download="MA-BUILDING-Marketplace-Source.zip"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.admin.exportZip}</span>
          </a>
          <button
            type="button"
            onClick={() => logout()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#F5F2EB] border border-white/20 rounded-md hover:border-red-400 hover:text-red-300"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.auth.logout}</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-4">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'bg-[#D4AF37] text-[#080808]'
                : 'bg-[#121212] text-[#F5F2EB]/80 border border-white/10 hover:border-[#D4AF37]/40'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-2">
              <p className="text-xs text-[#A39F96]">
                {language === 'ar' ? 'الإيرادات المؤكدة' : 'Confirmed Revenue'}
              </p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#D4AF37]">
                {formatEgp(paidRevenueEgp, language)}
              </p>
            </div>
            <div className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-2">
              <p className="text-xs text-[#A39F96]">
                {language === 'ar' ? 'المنتجات المنشورة / الإجمالي' : 'Published / Total Products'}
              </p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#F5F2EB]">
                {publishedCount} / {totalProductsCount}
              </p>
            </div>
            <div className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-2">
              <p className="text-xs text-[#A39F96]">
                {language === 'ar' ? 'طلبات قيد المراجعة' : 'Pending Orders'}
              </p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#F5F2EB]">
                {pendingOrdersCount} / {Math.max(orders.length, overviewStats?.totalOrders ?? 0)}
              </p>
            </div>
            <div className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-2">
              <p className="text-xs text-[#A39F96]">
                {language === 'ar' ? 'تراخيص التحميل المفعلة' : 'Active Download Licenses'}
              </p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#F5F2EB]">
                {activeLicensesCount}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="bg-[#121212] border border-white/10 rounded-lg p-5 space-y-1">
              <p className="text-xs text-[#A39F96]">
                {language === 'ar' ? 'إجمالي الحسابات بالنظام' : 'Registered Accounts (All Roles)'}
              </p>
              <p className="text-xl font-semibold font-mono tabular-nums text-[#F5F2EB]">
                {allUsers.length}
              </p>
            </div>
            <div className="bg-[#121212] border border-white/10 rounded-lg p-5 space-y-1">
              <p className="text-xs text-[#A39F96]">
                {language === 'ar' ? 'الإعلانات النشطة' : 'Active Storefront Announcements'}
              </p>
              <p className="text-xl font-semibold font-mono tabular-nums text-[#F5F2EB]">
                {announcements.filter((a) => a.active).length}
              </p>
            </div>
            <div className="bg-[#121212] border border-white/10 rounded-lg p-5 space-y-1">
              <p className="text-xs text-[#A39F96]">
                {language === 'ar' ? 'سجلات الأمان والنشاط' : 'Security & Audit Events'}
              </p>
              <p className="text-xl font-semibold font-mono tabular-nums text-[#F5F2EB]">
                {activityLogs.length}
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'products' && (
        <AdminProductsPanel products={products} categories={categories} />
      )}
      {activeTab === 'categories' && <AdminCategoriesPanel categories={categories} />}
      {activeTab === 'orders' && (
        <AdminOrdersPanel
          orders={orders}
          permissions={permissions}
          products={products}
          mode="orders"
        />
      )}
      {activeTab === 'permissions' && (
        <AdminOrdersPanel
          orders={orders}
          permissions={permissions}
          products={products}
          mode="permissions"
        />
      )}
      {activeTab === 'announcements' && (
        <AdminAnnouncementsPanel
          announcements={announcements}
          onRefresh={loadGovernanceAndStats}
        />
      )}
      {activeTab === 'users' && (
        <AdminGovernancePanel
          mode="users"
          currentUserId={activeUserId}
          users={allUsers}
          securitySettings={securitySettings}
          activityLogs={activityLogs}
          onRefresh={loadGovernanceAndStats}
        />
      )}
      {activeTab === 'customers' && (
        <AdminCustomersPanel
          customers={customers}
          messages={messages}
          mode="customers"
          onRefreshCustomers={loadGovernanceAndStats}
        />
      )}
      {activeTab === 'messages' && (
        <AdminCustomersPanel
          customers={customers}
          messages={messages}
          mode="messages"
          onRefreshCustomers={loadGovernanceAndStats}
        />
      )}
      {activeTab === 'security' && (
        <AdminGovernancePanel
          mode="security"
          currentUserId={activeUserId}
          users={allUsers}
          securitySettings={securitySettings}
          activityLogs={activityLogs}
          onRefresh={loadGovernanceAndStats}
        />
      )}
      {activeTab === 'logs' && (
        <AdminGovernancePanel
          mode="logs"
          currentUserId={activeUserId}
          users={allUsers}
          securitySettings={securitySettings}
          activityLogs={activityLogs}
          onRefresh={loadGovernanceAndStats}
        />
      )}
    </div>
  );
}
