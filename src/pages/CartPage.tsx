import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShoppingBag, Trash2 } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useCart } from '../contexts/CartContext';
import { formatEgp } from '../utils/marketplace';
import { SafeImage } from '../components/SafeImage';

export function CartPage() {
  const { language, dir, t } = useLanguage();
  const { items, itemCount, subtotalEgp, removeItem, clearCart } = useCart();

  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="border-b border-white/10 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-[#D4AF37]">MA BUILDING · BAG</p>
          <h1 className="font-display text-3xl font-semibold text-[#F5F2EB]">
            {t.cart.title}
          </h1>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="text-xs text-[#A39F96] hover:text-red-400 transition-colors"
          >
            {t.cart.clearCart}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="bg-[#121212] border border-white/10 rounded-lg p-12 text-center space-y-5">
          <ShoppingBag className="w-10 h-10 text-[#D4AF37] mx-auto" strokeWidth={1.25} />
          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="text-xl font-semibold text-[#F5F2EB]">{t.cart.emptyTitle}</h2>
            <p className="text-sm text-[#A39F96]">{t.cart.emptyDesc}</p>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766]"
          >
            <span>{t.cart.continueShopping}</span>
            <ArrowIcon className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Itemized List */}
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => {
              const title = language === 'ar' ? item.nameAr : item.nameEn;
              return (
                <div
                  key={item.productId}
                  className="bg-[#121212] border border-white/10 rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <Link
                      to={`/product/${item.productId}`}
                      className="w-24 aspect-[4/3] rounded-md overflow-hidden bg-[#080808] shrink-0"
                    >
                      <SafeImage
                        src={item.previewImage}
                        alt={title}
                        className="w-full h-full object-cover"
                      />
                    </Link>
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-[#A39F96]">
                        {item.productCode} · {item.fileFormats.join('/')} · {item.fileSize}
                      </p>
                      <Link
                        to={`/product/${item.productId}`}
                        className="text-base font-semibold text-[#F5F2EB] hover:text-[#D4AF37] transition-colors block"
                      >
                        {title}
                      </Link>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/10">
                    <span className="text-sm font-semibold text-[#D4AF37] font-mono tabular-nums">
                      {formatEgp(item.priceEgp, language)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeItem(item.productId)}
                      aria-label={`${t.cart.remove} ${title}`}
                      className="inline-flex items-center gap-1.5 text-xs text-[#A39F96] hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>{t.cart.remove}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary Sidebar */}
          <aside className="lg:col-span-4 bg-[#121212] border border-white/10 rounded-lg p-6 space-y-5">
            <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
              {t.checkout.orderSummary}
            </h2>
            <dl className="space-y-3 text-sm border-y border-white/10 py-4">
              <div className="flex items-center justify-between">
                <dt className="text-[#A39F96]">{t.cart.itemsCount}</dt>
                <dd className="font-mono text-[#F5F2EB] tabular-nums">{itemCount}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#A39F96]">{t.cart.subtotal}</dt>
                <dd className="text-base font-semibold text-[#D4AF37] font-mono tabular-nums">
                  {formatEgp(subtotalEgp, language)}
                </dd>
              </div>
            </dl>
            <div className="space-y-3">
              <Link
                to="/checkout"
                className="block w-full text-center py-3 px-4 text-sm font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] transition-colors"
              >
                {t.cart.proceedCheckout}
              </Link>
              <Link
                to="/shop"
                className="block w-full text-center py-2.5 px-4 text-xs font-medium text-[#F5F2EB]/80 border border-white/15 rounded-md hover:border-[#D4AF37] transition-colors"
              >
                {t.cart.continueShopping}
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
