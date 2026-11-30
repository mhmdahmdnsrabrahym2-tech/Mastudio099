import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { createTestModeOrder } from '../services/marketplaceService';
import type { OrderRecord } from '../types/marketplace';
import { formatEgp } from '../utils/marketplace';

interface PaymentConfigResponse {
  configured: boolean;
  provider: string | null;
  testMode: boolean;
}

export function CheckoutPage() {
  const { language, t } = useLanguage();
  const { items, subtotalEgp, clearCart } = useCart();
  const {
    user,
    rbacUser,
    isAuthenticated,
    isVerifiedAccount,
    activeUserId,
    activeDisplayName,
    activeIdentifier,
    customerPublic,
    signInWithGoogle,
    resendVerification,
  } = useAuth();

  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigResponse>({
    configured: false,
    provider: null,
    testMode: true,
  });
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdOrder, setCreatedOrder] = useState<OrderRecord | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  useEffect(() => {
    fetch('/api/payment-config')
      .then((res) => res.json())
      .then((data: PaymentConfigResponse) => setPaymentConfig(data))
      .catch(() => {
        setPaymentConfig({ configured: false, provider: null, testMode: true });
      });
  }, []);

  useEffect(() => {
    if (customerPublic?.displayName) {
      setCustomerName(customerPublic.displayName);
    } else if (activeDisplayName) {
      setCustomerName(activeDisplayName);
    }
  }, [customerPublic, activeDisplayName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isAuthenticated || !activeUserId) {
      setError(t.checkout.signInRequired);
      return;
    }
    if (!isVerifiedAccount) {
      setError(t.auth.verifyEmailWarning);
      return;
    }
    if (items.length === 0) {
      setError(t.cart.emptyTitle);
      return;
    }
    if (customerName.trim().length < 2) {
      setError(
        language === 'ar'
          ? 'يرجى إدخال الاسم الكامل (حرفان على الأقل).'
          : 'Please enter your full name (at least 2 characters).',
      );
      return;
    }

    setSubmitting(true);
    try {
      const order = await createTestModeOrder({
        userId: activeUserId,
        customerName: customerName.trim(),
        items: items.map((item) => ({
          productId: item.productId,
          productCode: item.productCode,
          nameEn: item.nameEn,
          nameAr: item.nameAr,
          priceEgp: item.priceEgp,
        })),
        notes,
      });
      clearCart();
      setCreatedOrder(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-[#121212] border border-[#D4AF37]/40 rounded-lg p-8 space-y-6">
          <div className="flex items-center gap-3 text-[#D4AF37]">
            <CheckCircle2 className="w-7 h-7 shrink-0" aria-hidden="true" />
            <h1 className="font-display text-2xl font-semibold text-[#F5F2EB]">
              {t.checkout.orderSuccessTitle}
            </h1>
          </div>

          <p className="text-sm text-[#A39F96] leading-relaxed">
            {t.checkout.orderSuccessDesc}
          </p>

          <dl className="bg-[#080808] border border-white/10 rounded-md p-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#A39F96]">{language === 'ar' ? 'رقم الطلب' : 'Order Reference'}</dt>
              <dd className="font-mono text-[#D4AF37]">{createdOrder.orderNumber}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#A39F96]">{language === 'ar' ? 'حالة الدفع' : 'Payment Status'}</dt>
              <dd className="font-mono text-[#F5F2EB]">
                {language === 'ar' ? 'وضع الاختبار (لم يتم الدفع)' : 'Test Mode — Pending Verification'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#A39F96]">{language === 'ar' ? 'الإجمالي' : 'Total'}</dt>
              <dd className="font-mono text-[#F5F2EB] tabular-nums">
                {formatEgp(createdOrder.totalEgp, language)}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/purchases"
              className="px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766]"
            >
              {t.account.purchasesTitle}
            </Link>
            <Link
              to="/shop"
              className="px-5 py-2.5 text-xs font-medium text-[#F5F2EB] border border-white/15 rounded-md hover:border-[#D4AF37]"
            >
              {t.cart.continueShopping}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="border-b border-white/10 pb-6 space-y-1.5">
        <p className="text-xs font-mono text-[#D4AF37]">MA BUILDING · CHECKOUT</p>
        <h1 className="font-display text-3xl font-semibold text-[#F5F2EB]">
          {t.checkout.title}
        </h1>
      </div>

      {/* Mandatory Honest Payment Status Banner */}
      <div
        role="status"
        className="bg-[#121212] border border-[#D4AF37]/50 rounded-lg p-5 flex items-start gap-4"
      >
        <AlertTriangle className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[#D4AF37]">
            {paymentConfig.configured
              ? `${t.checkout.liveModeBannerTitle}: ${paymentConfig.provider}`
              : t.checkout.testModeBannerTitle}
          </p>
          <p className="text-xs text-[#A39F96] leading-relaxed">
            {t.checkout.testModeBannerDesc}
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="bg-[#121212] border border-white/10 rounded-lg p-10 text-center space-y-4">
          <p className="text-base text-[#F5F2EB]">{t.cart.emptyTitle}</p>
          <Link
            to="/shop"
            className="inline-block px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
          >
            {t.cart.continueShopping}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-[#121212] border border-white/10 rounded-lg p-6 sm:p-8 space-y-5"
          >
            {!isAuthenticated && (
              <div className="bg-[#080808] border border-white/15 rounded-md p-4 space-y-3">
                <p className="text-xs text-[#F5F2EB]">{t.checkout.signInRequired}</p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => signInWithGoogle()}
                    className="px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
                  >
                    {t.auth.googleBtn}
                  </button>
                  <Link
                    to="/login"
                    className="px-4 py-2 text-xs font-medium text-[#F5F2EB] border border-white/20 rounded-md"
                  >
                    {t.nav.login}
                  </Link>
                </div>
              </div>
            )}

            {user && !user.emailVerified && !rbacUser && (
              <div className="bg-[#080808] border border-amber-500/40 rounded-md p-4 space-y-2">
                <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold">
                  <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                  <span>{t.auth.verifyEmailWarning}</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await resendVerification();
                    setVerificationSent(true);
                  }}
                  className="text-xs text-[#D4AF37] underline"
                >
                  {t.auth.resendVerification}
                </button>
                {verificationSent && (
                  <p className="text-xs text-emerald-400">{t.auth.verificationSent}</p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="checkout-name" className="block text-xs font-medium text-[#F5F2EB] mb-2">
                {t.checkout.customerName}
              </label>
              <input
                id="checkout-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label htmlFor="checkout-email" className="block text-xs font-medium text-[#F5F2EB] mb-2">
                {t.checkout.customerEmail}
              </label>
              <input
                id="checkout-email"
                type="text"
                disabled
                value={activeIdentifier}
                className="w-full bg-[#080808]/60 border border-white/10 rounded-md px-3.5 py-2.5 text-sm text-[#A39F96]"
              />
            </div>

            <div>
              <label htmlFor="checkout-notes" className="block text-xs font-medium text-[#F5F2EB] mb-2">
                {t.checkout.notes}
              </label>
              <textarea
                id="checkout-notes"
                rows={3}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs text-red-400 bg-red-950/30 border border-red-500/30 rounded-md p-3">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !isAuthenticated || !isVerifiedAccount}
              className="w-full py-3 px-5 text-sm font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              {submitting
                ? language === 'ar'
                  ? 'جاري تسجيل الطلب...'
                  : 'Recording Order...'
                : t.checkout.submitOrder}
            </button>
          </form>

          {/* Order Summary */}
          <aside className="lg:col-span-5 bg-[#121212] border border-white/10 rounded-lg p-6 space-y-5">
            <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
              {t.checkout.orderSummary}
            </h2>
            <ul className="divide-y divide-white/10">
              {items.map((item) => (
                <li key={item.productId} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="text-[#F5F2EB] font-medium">
                      {language === 'ar' ? item.nameAr : item.nameEn}
                    </p>
                    <p className="text-xs font-mono text-[#A39F96]">{item.productCode}</p>
                  </div>
                  <span className="font-mono text-[#D4AF37] tabular-nums shrink-0">
                    {formatEgp(item.priceEgp, language)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="pt-4 border-t border-white/10 flex items-center justify-between">
              <span className="text-sm text-[#A39F96]">{t.cart.subtotal}</span>
              <span className="text-lg font-semibold text-[#D4AF37] font-mono tabular-nums">
                {formatEgp(subtotalEgp, language)}
              </span>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
