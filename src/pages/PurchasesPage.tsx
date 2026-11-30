import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { cancelPendingOrder, subscribeCustomerOrders } from '../services/marketplaceService';
import type { OrderRecord } from '../types/marketplace';
import { extractTimestampMs, formatEgp } from '../utils/marketplace';

export function PurchasesPage() {
  const { language, t } = useLanguage();
  const { activeUserId, isAuthenticated, authReady } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady) return;
    if (!activeUserId) {
      setLoading(false);
      return;
    }
    const unsub = subscribeCustomerOrders(activeUserId, (list) => {
      const sorted = [...list].sort(
        (a, b) => extractTimestampMs(b.createdAt) - extractTimestampMs(a.createdAt),
      );
      setOrders(sorted);
      setLoading(false);
    });
    return () => unsub();
  }, [authReady, activeUserId]);

  if (!authReady || loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="h-56 bg-[#121212] border border-white/10 rounded-lg animate-pulse" />
      </div>
    );
  }

  if (!isAuthenticated || !activeUserId) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-5">
        <h1 className="font-display text-2xl font-semibold text-[#F5F2EB]">
          {t.account.purchasesTitle}
        </h1>
        <p className="text-sm text-[#A39F96]">{t.auth.loginSubtitle}</p>
        <Link
          to="/login"
          className="inline-block px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
        >
          {t.nav.login}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="border-b border-white/10 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-[#D4AF37]">MA BUILDING · ORDERS</p>
          <h1 className="font-display text-3xl font-semibold text-[#F5F2EB]">
            {t.account.purchasesTitle}
          </h1>
        </div>
        <Link
          to="/downloads"
          className="px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
        >
          {t.account.downloadsTitle}
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="bg-[#121212] border border-white/10 rounded-lg p-12 text-center space-y-4">
          <Package className="w-10 h-10 text-[#D4AF37] mx-auto" strokeWidth={1.25} />
          <p className="text-sm text-[#A39F96]">{t.account.noOrders}</p>
          <Link
            to="/shop"
            className="inline-block px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
          >
            {t.hero.ctaExplore}
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => (
            <div
              key={order.id}
              className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div className="space-y-1">
                  <p className="font-mono text-sm font-semibold text-[#D4AF37]">
                    {order.orderNumber}
                  </p>
                  <p className="text-xs text-[#A39F96] font-mono">
                    {order.paymentMode === 'test_mode'
                      ? language === 'ar'
                        ? 'وضع الاختبار · '
                        : 'Test Mode · '
                      : ''}
                    {order.paymentStatus} · {order.orderStatus}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-base font-semibold text-[#F5F2EB] font-mono tabular-nums">
                    {formatEgp(order.totalEgp, language)}
                  </span>
                  {order.orderStatus === 'pending' && (
                    <button
                      type="button"
                      onClick={() => cancelPendingOrder(order.id)}
                      className="px-3 py-1.5 text-xs text-red-300 border border-red-500/30 rounded-md hover:bg-red-950/30"
                    >
                      {t.account.cancelOrder}
                    </button>
                  )}
                </div>
              </div>

              <ul className="divide-y divide-white/5 text-sm">
                {order.items.map((item) => (
                  <li key={item.productId} className="py-2 flex items-center justify-between gap-4">
                    <div>
                      <Link
                        to={`/product/${item.productId}`}
                        className="text-[#F5F2EB] hover:text-[#D4AF37]"
                      >
                        {language === 'ar' ? item.nameAr : item.nameEn}
                      </Link>
                      <span className="mx-2 text-xs font-mono text-[#A39F96]">
                        {item.productCode}
                      </span>
                    </div>
                    <span className="font-mono text-[#A39F96] tabular-nums">
                      {formatEgp(item.priceEgp, language)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
