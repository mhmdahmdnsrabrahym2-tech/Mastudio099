import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Lock, LogOut, Shield } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchAllCustomersAdmin,
  fetchStaffAnnouncements,
  fetchStaffOverviewStats,
  subscribeAllOrdersAdmin,
  subscribeAllPermissionsAdmin,
  subscribeAllProductsAdmin,
  subscribeCategories,
  subscribeContactMessagesAdmin,
} from '../services/marketplaceService';
import type {
  AnnouncementRecord,
  CategoryRecord,
  ContactMessage,
  CustomerPrivate,
  CustomerPublic,
  DownloadPermission,
  OrderRecord,
  Product,
  StaffOverviewStats,
} from '../types/marketplace';
import { AdminProductsPanel } from './admin/AdminProductsPanel';
import { AdminOrdersPanel } from './admin/AdminOrdersPanel';
import { AdminCustomersPanel } from './admin/AdminCustomersPanel';
import { AdminAnnouncementsPanel } from './admin/AdminAnnouncementsPanel';

type AssistantTab =
  | 'overview'
  | 'products'
  | 'announcements'
  | 'orders'
  | 'permissions'
  | 'customers'
  | 'messages';

export function AssistantDashboardPage() {
  const { language, t } = useLanguage();
  const {
    authReady,
    isAuthenticated,
    role,
    isStaff,
    activeDisplayName,
    logout,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<AssistantTab>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [permissions, setPermissions] = useState<DownloadPermission[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [customers, setCustomers] = useState<
    Array<{ publicProfile: CustomerPublic; privateProfile: CustomerPrivate | null }>
  >([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [overviewStats, setOverviewStats] = useState<StaffOverviewStats | null>(null);

  const loadPermittedStatsAndCustomers = useCallback(() => {
    if (!isStaff) return;
    fetchAllCustomersAdmin().then(setCustomers).catch(() => {});
    fetchStaffAnnouncements().then(setAnnouncements).catch(() => {});
    fetchStaffOverviewStats().then(setOverviewStats).catch(() => {});
  }, [isStaff]);

  useEffect(() => {
    if (!authReady || !isStaff) return;

    const bindAll = () => {
      const unsubProd = subscribeAllProductsAdmin(setProducts);
      const unsubCat = subscribeCategories(true, setCategories);
      const unsubOrd = subscribeAllOrdersAdmin(setOrders);
      const unsubPerm = subscribeAllPermissionsAdmin(setPermissions);
      const unsubMsg = subscribeContactMessagesAdmin(setMessages);
      loadPermittedStatsAndCustomers();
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
  }, [authReady, isStaff, loadPermittedStatsAndCustomers]);

  if (!authReady) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="h-72 bg-[#121212] border border-white/10 rounded-lg animate-pulse" />
      </div>
    );
  }

  // Strict RBAC routing guard: customers -> /account
  if (isAuthenticated && role === 'customer') {
    return <Navigate to="/account" replace />;
  }

  if (!isAuthenticated || !isStaff) {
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

  const tabs: Array<{ id: AssistantTab; label: string }> = [
    { id: 'overview', label: t.admin.tabs.overview },
    { id: 'products', label: t.admin.tabs.products },
    { id: 'announcements', label: t.admin.tabs.announcements },
    { id: 'orders', label: t.admin.tabs.orders },
    { id: 'permissions', label: t.admin.tabs.permissions },
    { id: 'customers', label: t.admin.tabs.customers },
    { id: 'messages', label: t.admin.tabs.messages },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-white/10 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-mono text-[#D4AF37]">
            <Shield className="w-4 h-4" aria-hidden="true" />
            <span>{t.admin.roleAssistantAdmin}</span>
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#F5F2EB]">
            {t.admin.welcomeAssistant}
          </h1>
          <p className="text-xs text-[#A39F96]">
            {activeDisplayName || 'CEO ASSISTANT'} · {t.admin.assistantTitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => logout()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#F5F2EB] border border-white/20 rounded-md hover:border-red-400 hover:text-red-300"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.auth.logout}</span>
        </button>
      </div>

      {/* Navigation Tabs (Strictly Permitted Operations Only) */}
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
                {language === 'ar' ? 'المنتجات المنشورة' : 'Published Products'}
              </p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#D4AF37]">
                {Math.max(
                  products.filter((p) => p.published).length,
                  overviewStats?.publishedProducts ?? 0,
                )}
              </p>
            </div>
            <div className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-2">
              <p className="text-xs text-[#A39F96]">
                {language === 'ar' ? 'طلبات قيد المراجعة' : 'Pending Customer Orders'}
              </p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#F5F2EB]">
                {Math.max(
                  orders.filter((o) => o.orderStatus === 'pending').length,
                  overviewStats?.pendingOrders ?? 0,
                )}
              </p>
            </div>
            <div className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-2">
              <p className="text-xs text-[#A39F96]">
                {language === 'ar' ? 'طلبات دعم مفتوحة' : 'Open Support Inquiries'}
              </p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#F5F2EB]">
                {Math.max(
                  messages.filter((m) => m.status !== 'resolved').length,
                  overviewStats?.openInquiries ?? 0,
                )}
              </p>
            </div>
            <div className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-2">
              <p className="text-xs text-[#A39F96]">
                {language === 'ar' ? 'العملاء المسجلون' : 'Customer Accounts'}
              </p>
              <p className="text-2xl font-semibold font-mono tabular-nums text-[#F5F2EB]">
                {Math.max(customers.length, overviewStats?.totalCustomers ?? 0)}
              </p>
            </div>
          </div>

          <div className="bg-[#121212] border border-white/10 rounded-lg p-5 text-xs text-[#A39F96]">
            {language === 'ar'
              ? 'صلاحيات الحساب: مساعد المدير العام — مخصص لإدارة المنتجات والمحتوى والطلبات ودعم العملاء فقط. إعدادات الأمان وسجلات التدقيق وصلاحيات المدير العام محجوبة تلقائياً.'
              : 'Access Scope: Assistant Administrator — permitted for catalog products, announcements, order verification, and customer support. Super Admin security settings, user role governance, and audit logs are strictly restricted.'}
          </div>
        </div>
      )}

      {activeTab === 'products' && (
        <AdminProductsPanel products={products} categories={categories} />
      )}
      {activeTab === 'announcements' && (
        <AdminAnnouncementsPanel
          announcements={announcements}
          onRefresh={loadPermittedStatsAndCustomers}
        />
      )}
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
      {activeTab === 'customers' && (
        <AdminCustomersPanel
          customers={customers}
          messages={messages}
          mode="customers"
          onRefreshCustomers={loadPermittedStatsAndCustomers}
        />
      )}
      {activeTab === 'messages' && (
        <AdminCustomersPanel
          customers={customers}
          messages={messages}
          mode="messages"
          onRefreshCustomers={loadPermittedStatsAndCustomers}
        />
      )}
    </div>
  );
}
