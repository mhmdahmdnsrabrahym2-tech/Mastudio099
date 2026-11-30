import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  setDownloadPermissionAdmin,
  updateOrderStatusAdmin,
} from '../../services/marketplaceService';
import type {
  DownloadPermission,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  Product,
} from '../../types/marketplace';
import { formatEgp } from '../../utils/marketplace';

interface AdminOrdersPanelProps {
  orders: OrderRecord[];
  permissions: DownloadPermission[];
  products: Product[];
  mode: 'orders' | 'permissions';
}

export function AdminOrdersPanel({
  orders,
  permissions,
  products,
  mode,
}: AdminOrdersPanelProps) {
  const { language } = useLanguage();
  const { activeUserId } = useAuth();
  const [grantUserId, setGrantUserId] = useState('');
  const [grantProductId, setGrantProductId] = useState(products[0]?.id || '');
  const [busy, setBusy] = useState(false);

  const handleGrantOrderAccess = async (order: OrderRecord) => {
    if (!activeUserId) return;
    setBusy(true);
    try {
      for (const item of order.items) {
        await setDownloadPermissionAdmin({
          userId: order.userId,
          productId: item.productId,
          productCode: item.productCode,
          productNameEn: item.nameEn,
          productNameAr: item.nameAr,
          orderId: order.id,
          enabled: true,
          grantedBy: activeUserId,
        });
      }
      await updateOrderStatusAdmin({
        orderId: order.id,
        paymentStatus: 'paid',
        orderStatus: 'completed',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleManualGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUserId || !grantUserId.trim() || !grantProductId) return;
    const prod = products.find((p) => p.id === grantProductId);
    setBusy(true);
    try {
      await setDownloadPermissionAdmin({
        userId: grantUserId.trim(),
        productId: grantProductId,
        productCode: prod?.productCode,
        productNameEn: prod?.nameEn,
        productNameAr: prod?.nameAr,
        enabled: true,
        grantedBy: activeUserId,
      });
      setGrantUserId('');
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'permissions') {
    return (
      <div className="space-y-6">
        <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
          {language === 'ar' ? 'إدارة صلاحيات التحميل' : 'Download Permissions'}
        </h2>

        <form
          onSubmit={handleManualGrant}
          className="bg-[#121212] border border-white/10 rounded-lg p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-[#A39F96] mb-1">
              {language === 'ar' ? 'معرف العميل (User UID)' : 'Customer UID'}
            </label>
            <input
              type="text"
              required
              value={grantUserId}
              onChange={(e) => setGrantUserId(e.target.value)}
              placeholder="Firebase UID"
              className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-xs font-mono text-[#F5F2EB]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#A39F96] mb-1">
              {language === 'ar' ? 'المنتج' : 'Product'}
            </label>
            <select
              value={grantProductId}
              onChange={(e) => setGrantProductId(e.target.value)}
              className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-xs text-[#F5F2EB]"
            >
              <option value="">{language === 'ar' ? 'اختر منتجاً' : 'Select Product'}</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.productCode} — {language === 'ar' ? p.nameAr : p.nameEn}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={busy || !grantProductId}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'منح صلاحية التحميل' : 'Grant Download Access'}</span>
          </button>
        </form>

        <div className="bg-[#121212] border border-white/10 rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-white/10 text-xs text-[#A39F96]">
              <tr>
                <th className="p-4 text-start">UID</th>
                <th className="p-4 text-start">{language === 'ar' ? 'المنتج' : 'Product'}</th>
                <th className="p-4 text-start">{language === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="p-4 text-end">{language === 'ar' ? 'تحكم' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {permissions.map((perm) => (
                <tr key={perm.id}>
                  <td className="p-4 font-mono text-xs text-[#A39F96]">{perm.userId}</td>
                  <td className="p-4 text-[#F5F2EB]">
                    {perm.productCode} ·{' '}
                    {language === 'ar' ? perm.productNameAr : perm.productNameEn}
                  </td>
                  <td className="p-4 text-xs">
                    {perm.enabled
                      ? language === 'ar'
                        ? 'مفعلة'
                        : 'Enabled'
                      : language === 'ar'
                      ? 'موقوفة'
                      : 'Revoked'}
                  </td>
                  <td className="p-4 text-end">
                    <button
                      type="button"
                      onClick={() =>
                        activeUserId &&
                        setDownloadPermissionAdmin({
                          userId: perm.userId,
                          productId: perm.productId,
                          orderId: perm.orderId,
                          enabled: !perm.enabled,
                          grantedBy: activeUserId,
                        })
                      }
                      className="px-3 py-1 text-xs border border-white/20 rounded hover:border-[#D4AF37]"
                    >
                      {perm.enabled
                        ? language === 'ar'
                          ? 'إيقاف'
                          : 'Revoke'
                        : language === 'ar'
                        ? 'تفعيل'
                        : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
        {language === 'ar' ? 'الطلبات والمشتريات' : 'Orders & Purchases'}
      </h2>

      {orders.length === 0 ? (
        <div className="bg-[#121212] border border-white/10 rounded-lg p-8 text-center text-sm text-[#A39F96]">
          {language === 'ar' ? 'لا توجد طلبات مسجلة بعد.' : 'No orders recorded yet.'}
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="bg-[#121212] border border-white/10 rounded-lg p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3">
                <div>
                  <p className="font-mono text-sm font-semibold text-[#D4AF37]">
                    {order.orderNumber}
                  </p>
                  <p className="text-xs text-[#A39F96]">
                    {order.customerName} · <span className="font-mono">{order.userId}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-sm text-[#F5F2EB] tabular-nums">
                    {formatEgp(order.totalEgp, language)}
                  </span>
                  <select
                    value={order.paymentStatus}
                    onChange={(e) =>
                      updateOrderStatusAdmin({
                        orderId: order.id,
                        paymentStatus: e.target.value as PaymentStatus,
                        orderStatus: order.orderStatus,
                      })
                    }
                    className="bg-[#080808] border border-white/15 rounded px-2.5 py-1 text-xs text-[#F5F2EB]"
                  >
                    <option value="pending_test">pending_test</option>
                    <option value="awaiting_payment">awaiting_payment</option>
                    <option value="paid">paid</option>
                    <option value="cancelled">cancelled</option>
                  </select>
                  <select
                    value={order.orderStatus}
                    onChange={(e) =>
                      updateOrderStatusAdmin({
                        orderId: order.id,
                        paymentStatus: order.paymentStatus,
                        orderStatus: e.target.value as OrderStatus,
                      })
                    }
                    className="bg-[#080808] border border-white/15 rounded px-2.5 py-1 text-xs text-[#F5F2EB]"
                  >
                    <option value="pending">pending</option>
                    <option value="processing">processing</option>
                    <option value="completed">completed</option>
                    <option value="cancelled">cancelled</option>
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleGrantOrderAccess(order)}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded hover:bg-[#E6C766]"
                  >
                    {language === 'ar' ? 'تأكيد ومنح التحميل' : 'Approve & Grant Downloads'}
                  </button>
                </div>
              </div>

              <div className="text-xs text-[#A39F96] space-y-1">
                {order.items.map((item) => (
                  <p key={item.productId}>
                    {item.productCode} — {language === 'ar' ? item.nameAr : item.nameEn} (
                    {formatEgp(item.priceEgp, language)})
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
