import React from 'react';
import { Link } from 'react-router-dom';
import { Check, ShoppingBag } from 'lucide-react';
import type { Product } from '../types/marketplace';
import { useLanguage } from '../contexts/LanguageContext';
import { useCart } from '../contexts/CartContext';
import { formatEgp } from '../utils/marketplace';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { language, t } = useLanguage();
  const { addItem, isInCart } = useCart();
  const inCart = isInCart(product.id);
  const title = language === 'ar' ? product.nameAr : product.nameEn;
  const coverImage = product.previewImages[0] || product.screenshots[0];

  return (
    <article className="group bg-[#121212] border border-white/10 rounded-lg overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#D4AF37]/40 flex flex-col">
      <Link to={`/product/${product.id}`} className="block relative aspect-[4/3] bg-[#080808] overflow-hidden">
        <SafeImage
          src={coverImage}
          alt={title}
          fallbackLabel={title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </Link>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          {/* Unboxed clean metadata with typographic separators (no pills) */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#A39F96] font-mono">
            <span>{product.productCode}</span>
            <span aria-hidden="true">·</span>
            <span>{product.fileFormats.slice(0, 3).join('/')}</span>
            <span aria-hidden="true">·</span>
            <span>{product.fileSize}</span>
          </div>

          <Link to={`/product/${product.id}`} className="block">
            <h3 className="text-base font-semibold text-[#F5F2EB] group-hover:text-[#D4AF37] transition-colors line-clamp-1">
              {title}
            </h3>
          </Link>

          <p className="text-xs text-[#A39F96]">
            {product.available ? t.marketplace.available : t.marketplace.unavailable}
          </p>
        </div>

        <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-[#D4AF37] tabular-nums font-mono whitespace-nowrap">
            {formatEgp(product.priceEgp, language)}
          </span>

          {product.available ? (
            <button
              type="button"
              onClick={() => addItem(product)}
              disabled={inCart}
              aria-label={`${inCart ? t.marketplace.inCart : t.marketplace.addToCart} ${title}`}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                inCart
                  ? 'bg-white/10 text-[#F5F2EB] cursor-default'
                  : 'bg-[#D4AF37] text-[#080808] hover:bg-[#E6C766]'
              }`}
            >
              {inCart ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.marketplace.inCart}</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.marketplace.addToCart}</span>
                </>
              )}
            </button>
          ) : (
            <Link
              to={`/product/${product.id}`}
              className="px-3 py-1.5 text-xs font-medium text-[#A39F96] border border-white/15 rounded-md hover:text-[#F5F2EB] whitespace-nowrap shrink-0"
            >
              {t.marketplace.viewDetails}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
