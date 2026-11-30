import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ShoppingBag } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useCart } from '../contexts/CartContext';
import { fetchProductById } from '../services/marketplaceService';
import type { Product } from '../types/marketplace';
import { DEFAULT_CATEGORIES, formatEgp } from '../utils/marketplace';
import { SafeImage } from '../components/SafeImage';

export function ProductDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { language, dir, t } = useLanguage();
  const { addItem, isInCart } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeImage, setActiveImage] = useState<string>('');

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchProductById(id)
      .then((item) => {
        setProduct(item);
        const firstImg = item?.previewImages?.[0] || item?.screenshots?.[0] || '';
        setActiveImage(firstImg);
      })
      .catch(() => {
        setError(t.marketplace.notFound);
      })
      .finally(() => setLoading(false));
  }, [id, t.marketplace.notFound]);

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="h-96 bg-[#121212] border border-white/10 rounded-lg animate-pulse" />
      </div>
    );
  }

  if (!product || error) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-20 text-center space-y-5">
        <h1 className="font-display text-2xl font-semibold text-[#F5F2EB]">
          {error || t.marketplace.notFound}
        </h1>
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
        >
          <BackIcon className="w-4 h-4" />
          <span>{t.marketplace.backToShop}</span>
        </Link>
      </div>
    );
  }

  const title = language === 'ar' ? product.nameAr : product.nameEn;
  const description = language === 'ar' ? product.descriptionAr : product.descriptionEn;
  const downloadInfo = language === 'ar' ? product.downloadInfoAr : product.downloadInfoEn;
  const categoryMeta = DEFAULT_CATEGORIES.find((c) => c.slug === product.category);
  const categoryLabel = categoryMeta
    ? language === 'ar'
      ? categoryMeta.nameAr
      : categoryMeta.nameEn
    : product.category;

  const allMedia = [...product.previewImages, ...product.screenshots];
  const inCart = isInCart(product.id);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-12">
      <Link
        to="/shop"
        className="inline-flex items-center gap-2 text-xs font-medium text-[#A39F96] hover:text-[#D4AF37] transition-colors"
      >
        <BackIcon className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t.marketplace.backToShop}</span>
      </Link>

      {/* Contiguous Purchase Module (PDP): Gallery Left + Sticky Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Media Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[4/3] bg-[#121212] border border-white/10 rounded-lg overflow-hidden">
            <SafeImage
              src={activeImage || allMedia[0]}
              alt={title}
              fallbackLabel={title}
              className="w-full h-full object-cover"
            />
          </div>

          {allMedia.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
              {allMedia.map((url, idx) => (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(url)}
                  aria-label={`Preview ${idx + 1}`}
                  className={`aspect-[4/3] rounded-md overflow-hidden border transition-colors ${
                    activeImage === url
                      ? 'border-[#D4AF37]'
                      : 'border-white/10 hover:border-white/30'
                  }`}
                >
                  <SafeImage
                    src={url}
                    alt={`${title} screenshot ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Detailed Description */}
          <div className="pt-6 border-t border-white/10 space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
              {language === 'ar' ? 'الوصف المعماري والتفاصيل' : 'Architectural Specifications'}
            </h2>
            <p className="text-sm text-[#A39F96] leading-relaxed whitespace-pre-line">
              {description}
            </p>
          </div>
        </div>

        {/* Sticky Purchase Module */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-[#121212] border border-white/10 rounded-lg p-6 sm:p-8 space-y-6">
          <div className="space-y-2 border-b border-white/10 pb-5">
            <div className="flex items-center gap-2 text-xs text-[#A39F96] font-mono">
              <span>{product.productCode}</span>
              <span aria-hidden="true">·</span>
              <span>{categoryLabel}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5F2EB]">
              {title}
            </h1>
            <div className="pt-2 flex items-baseline justify-between gap-4">
              <span className="text-2xl font-semibold text-[#D4AF37] font-mono tabular-nums">
                {formatEgp(product.priceEgp, language)}
              </span>
              <span className="text-xs font-medium text-[#F5F2EB]/80">
                {product.available ? t.marketplace.available : t.marketplace.unavailable}
              </span>
            </div>
          </div>

          {/* Technical Metadata Table */}
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4 py-1.5 border-b border-white/5">
              <dt className="text-[#A39F96]">{t.marketplace.productCode}</dt>
              <dd className="font-mono text-[#F5F2EB]">{product.productCode}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-1.5 border-b border-white/5">
              <dt className="text-[#A39F96]">{t.marketplace.fileSize}</dt>
              <dd className="font-mono text-[#F5F2EB] tabular-nums">{product.fileSize}</dd>
            </div>
            <div className="flex items-start justify-between gap-4 py-1.5 border-b border-white/5">
              <dt className="text-[#A39F96] shrink-0">{t.marketplace.formats}</dt>
              <dd className="font-mono text-[#F5F2EB] text-end">
                {product.fileFormats.join(' · ')}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 py-1.5 border-b border-white/5">
              <dt className="text-[#A39F96] shrink-0">{t.marketplace.software}</dt>
              <dd className="text-[#F5F2EB] text-end">
                {product.softwareCompatibility.join(' · ')}
              </dd>
            </div>
          </dl>

          {downloadInfo && (
            <div className="bg-[#080808] border border-white/10 rounded-md p-4 space-y-1.5">
              <p className="text-xs font-semibold text-[#D4AF37]">{t.marketplace.downloadInfo}</p>
              <p className="text-xs text-[#A39F96] leading-relaxed">{downloadInfo}</p>
            </div>
          )}

          <div className="space-y-3 pt-2">
            <button
              type="button"
              disabled={!product.available || inCart}
              onClick={() => addItem(product)}
              className={`w-full py-3 px-5 text-sm font-semibold rounded-md inline-flex items-center justify-center gap-2 transition-colors ${
                !product.available
                  ? 'bg-white/10 text-[#A39F96] cursor-not-allowed'
                  : inCart
                  ? 'bg-white/10 text-[#F5F2EB] cursor-default'
                  : 'bg-[#D4AF37] text-[#080808] hover:bg-[#E6C766]'
              }`}
            >
              {inCart ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>{t.marketplace.inCart}</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  <span>{t.marketplace.addToCart}</span>
                </>
              )}
            </button>

            {inCart && (
              <Link
                to="/cart"
                className="block w-full text-center py-2.5 px-5 text-xs font-medium text-[#D4AF37] border border-[#D4AF37]/40 rounded-md hover:bg-[#D4AF37]/10 transition-colors"
              >
                {t.cart.proceedCheckout}
              </Link>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
