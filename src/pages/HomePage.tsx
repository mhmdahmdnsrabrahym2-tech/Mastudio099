import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Building2, Layers, ShieldCheck, Sparkles } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchActiveAnnouncements,
  subscribeCategories,
  subscribePublishedProducts,
} from '../services/marketplaceService';
import type { AnnouncementRecord, CategoryRecord, Product } from '../types/marketplace';
import { DEFAULT_CATEGORIES, extractTimestampMs, HERO_IMAGE_PATH } from '../utils/marketplace';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';

export function HomePage() {
  const { language, dir, t } = useLanguage();
  const { isStaff, isSuperAdmin } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>(DEFAULT_CATEGORIES);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchActiveAnnouncements().then(setAnnouncements).catch(() => {});
    const unsubProd = subscribePublishedProducts((list) => {
      setProducts(list);
      setLoading(false);
    });
    const unsubCat = subscribeCategories(false, (list) => {
      setCategories(list);
    });
    return () => {
      unsubProd();
      unsubCat();
    };
  }, []);

  const featuredProducts = products.filter((p) => p.featured).slice(0, 6);
  const latestProducts = [...products]
    .sort((a, b) => extractTimestampMs(b.createdAt) - extractTimestampMs(a.createdAt))
    .slice(0, 6);

  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div className="bg-[#080808] text-[#F5F2EB]">
      {/* 1. Cinematic Architectural Hero */}
      <section className="relative min-h-[76vh] flex items-end overflow-hidden border-b border-white/10">
        <SafeImage
          src={HERO_IMAGE_PATH}
          alt="Contemporary Egyptian architectural skyline at twilight"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/75 to-[#080808]/40"
        />

        <div className="relative z-10 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="max-w-2xl space-y-6">
            <p
              className={`text-xs text-[#D4AF37] ${
                language === 'en' ? 'font-mono tracking-[0.2em]' : 'font-semibold'
              }`}
            >
              {t.hero.kicker}
            </p>
            <h1
              className={`font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-[#F5F2EB] text-balance leading-[1.1] ${
                language === 'en' ? 'tracking-tight' : ''
              }`}
            >
              {language === 'ar' ? (
                <>
                  <span>{t.hero.headlineAr}</span>
                  <span
                    dir="ltr"
                    className="block text-right text-2xl sm:text-3xl font-normal text-[#D4AF37] mt-2 tracking-wider"
                  >
                    {t.hero.headline}
                  </span>
                </>
              ) : (
                t.hero.headline
              )}
            </h1>
            <p className="text-base sm:text-lg text-[#F5F2EB]/85 leading-relaxed max-w-xl">
              {t.hero.subtitle}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] transition-colors whitespace-nowrap"
              >
                <span>{t.hero.ctaExplore}</span>
                <ArrowIcon className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-[#F5F2EB] border border-white/25 rounded-md hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors whitespace-nowrap"
              >
                <span>{t.hero.ctaStudio}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Optional Studio Announcement Strip */}
      {announcements.length > 0 && (
        <section className="bg-[#121212] border-b border-[#D4AF37]/30 px-4 sm:px-6 py-3">
          <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-mono text-[#D4AF37] uppercase shrink-0">
                {language === 'ar' ? 'إعلان الاستوديو' : 'STUDIO NOTICE'}
              </span>
              <span className="font-semibold text-[#F5F2EB]">
                {language === 'ar' ? announcements[0].titleAr : announcements[0].titleEn}
              </span>
              <span className="text-[#A39F96]">
                {language === 'ar' ? announcements[0].bodyAr : announcements[0].bodyEn}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* 2. Product Categories */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 sm:py-20 border-b border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5F2EB]">
              {t.sections.categoriesTitle}
            </h2>
            <p className="text-sm text-[#A39F96] max-w-xl">
              {t.sections.categoriesDesc}
            </p>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#D4AF37] hover:text-[#E6C766] whitespace-nowrap shrink-0"
          >
            <span>{t.marketplace.allProducts}</span>
            <ArrowIcon className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              to={`/category/${cat.slug}`}
              className="group bg-[#121212] border border-white/10 rounded-lg overflow-hidden hover:border-[#D4AF37]/50 transition-all duration-200 hover:-translate-y-0.5 flex flex-col"
            >
              <div className="aspect-[4/3] bg-[#080808] overflow-hidden">
                <SafeImage
                  src={cat.imageUrl}
                  alt={language === 'ar' ? cat.nameAr : cat.nameEn}
                  fallbackLabel={language === 'ar' ? cat.nameAr : cat.nameEn}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F5F2EB] group-hover:text-[#D4AF37] transition-colors">
                  {language === 'ar' ? cat.nameAr : cat.nameEn}
                </h3>
                <p className="text-xs text-[#A39F96] line-clamp-2 leading-relaxed">
                  {language === 'ar' ? cat.descriptionAr : cat.descriptionEn}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Featured & Latest Releases (Live Firestore Catalog) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 sm:py-20 border-b border-white/10">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-[#121212] border border-white/10 rounded-lg h-80 animate-pulse"
              />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-[#121212] border border-white/10 rounded-lg p-10 sm:p-14 text-center space-y-5">
            <Building2 className="w-10 h-10 text-[#D4AF37] mx-auto" strokeWidth={1.25} />
            <div className="max-w-lg mx-auto space-y-2">
              <h2 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                {t.sections.emptyCatalogTitle}
              </h2>
              <p className="text-sm text-[#A39F96] leading-relaxed">
                {t.sections.emptyCatalogDesc}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/shop"
                className="px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] transition-colors"
              >
                {t.sections.browseAllCategories}
              </Link>
              {isStaff && (
                <Link
                  to={isSuperAdmin ? '/admin/dashboard' : '/assistant/dashboard'}
                  className="px-5 py-2.5 text-xs font-medium text-[#F5F2EB] border border-white/20 rounded-md hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors"
                >
                  {t.sections.goToAdmin}
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-16">
            {featuredProducts.length > 0 && (
              <div>
                <div className="flex items-end justify-between gap-4 mb-8">
                  <div className="space-y-1.5">
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5F2EB]">
                      {t.sections.featuredTitle}
                    </h2>
                    <p className="text-sm text-[#A39F96]">{t.sections.featuredDesc}</p>
                  </div>
                  <Link
                    to="/shop"
                    className="text-xs font-medium text-[#D4AF37] hover:text-[#E6C766] whitespace-nowrap"
                  >
                    {t.marketplace.allProducts}
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {featuredProducts.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="flex items-end justify-between gap-4 mb-8">
                <div className="space-y-1.5">
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5F2EB]">
                    {t.sections.latestTitle}
                  </h2>
                  <p className="text-sm text-[#A39F96]">{t.sections.latestDesc}</p>
                </div>
                <Link
                  to="/shop"
                  className="text-xs font-medium text-[#D4AF37] hover:text-[#E6C766] whitespace-nowrap"
                >
                  {t.marketplace.allProducts}
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {latestProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 4. Why Choose MA BUILDING + Verified Client Reviews */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 sm:py-20 space-y-16">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5F2EB] mb-10">
            {t.sections.whyTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {t.sections.whyPoints.map((item, idx) => {
              const Icon = [Building2, Layers, ShieldCheck, Sparkles][idx % 4];
              return (
                <div
                  key={item.title}
                  className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-3"
                >
                  <Icon className="w-6 h-6 text-[#D4AF37]" strokeWidth={1.5} aria-hidden="true" />
                  <h3 className="text-base font-semibold text-[#F5F2EB]">{item.title}</h3>
                  <p className="text-sm text-[#A39F96] leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Honest Verified Reviews Section (Zero fabricated reviews) */}
        <div className="bg-[#121212] border border-white/10 rounded-lg p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#F5F2EB]">
              {t.sections.reviewsTitle}
            </h2>
            <p className="text-sm text-[#A39F96] leading-relaxed">
              {t.sections.reviewsEmpty}
            </p>
          </div>
          <Link
            to="/contact"
            className="px-5 py-2.5 text-xs font-semibold border border-[#D4AF37]/50 text-[#D4AF37] rounded-md hover:bg-[#D4AF37]/10 transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            {t.nav.contact}
          </Link>
        </div>
      </section>
    </div>
  );
}
