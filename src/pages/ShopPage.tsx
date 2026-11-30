import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Building2, Search } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { subscribeCategories, subscribePublishedProducts } from '../services/marketplaceService';
import type { CategoryRecord, Product, ProductSortOption } from '../types/marketplace';
import {
  DEFAULT_CATEGORIES,
  filterAndSortProducts,
  SUPPORTED_FORMATS,
} from '../utils/marketplace';
import { ProductCard } from '../components/ProductCard';

export function ShopPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { language, t } = useLanguage();
  const { isStaff, isSuperAdmin } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>(DEFAULT_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(slug || 'all');
  const [selectedFormat, setSelectedFormat] = useState<string>('all');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sortBy, setSortBy] = useState<ProductSortOption>('newest');

  useEffect(() => {
    setSelectedCategory(slug || 'all');
  }, [slug]);

  useEffect(() => {
    const unsubProd = subscribePublishedProducts((list) => {
      setProducts(list);
      setLoading(false);
    });
    const unsubCat = subscribeCategories(false, setCategories);
    return () => {
      unsubProd();
      unsubCat();
    };
  }, []);

  const activeCategoryObj = useMemo(
    () => categories.find((c) => c.slug === selectedCategory),
    [categories, selectedCategory],
  );

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        search,
        category: selectedCategory,
        format: selectedFormat,
        onlyAvailable,
        sortBy,
        language,
      }),
    [products, search, selectedCategory, selectedFormat, onlyAvailable, sortBy, language],
  );

  const pageTitle = activeCategoryObj
    ? language === 'ar'
      ? activeCategoryObj.nameAr
      : activeCategoryObj.nameEn
    : t.marketplace.allProducts;

  const pageDescription = activeCategoryObj
    ? language === 'ar'
      ? activeCategoryObj.descriptionAr
      : activeCategoryObj.descriptionEn
    : t.sections.categoriesDesc;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-10">
      {/* Page Header */}
      <div className="border-b border-white/10 pb-8 space-y-3">
        <p className="text-xs font-mono text-[#D4AF37]">MA BUILDING · CATALOG</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5F2EB]">
          {pageTitle}
        </h1>
        <p className="text-sm text-[#A39F96] max-w-2xl leading-relaxed">{pageDescription}</p>
      </div>

      {/* Category Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <Link
          to="/shop"
          onClick={() => setSelectedCategory('all')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
            selectedCategory === 'all'
              ? 'bg-[#D4AF37] text-[#080808] border-[#D4AF37]'
              : 'bg-[#121212] text-[#F5F2EB]/80 border-white/10 hover:border-[#D4AF37]/50'
          }`}
        >
          {t.marketplace.allCategories}
        </Link>
        {categories.map((cat) => (
          <Link
            key={cat.slug}
            to={`/category/${cat.slug}`}
            onClick={() => setSelectedCategory(cat.slug)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === cat.slug
                ? 'bg-[#D4AF37] text-[#080808] border-[#D4AF37]'
                : 'bg-[#121212] text-[#F5F2EB]/80 border-white/10 hover:border-[#D4AF37]/50'
            }`}
          >
            {language === 'ar' ? cat.nameAr : cat.nameEn}
          </Link>
        ))}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-[#121212] border border-white/10 rounded-lg p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-5 relative">
          <Search
            className={`w-4 h-4 text-[#A39F96] absolute top-1/2 -translate-y-1/2 ${
              language === 'ar' ? 'right-3' : 'left-3'
            }`}
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.marketplace.searchPlaceholder}
            aria-label={t.marketplace.searchPlaceholder}
            className={`w-full bg-[#080808] border border-white/15 rounded-md py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#A39F96] focus:outline-none focus:border-[#D4AF37] ${
              language === 'ar' ? 'pr-10 pl-3' : 'pl-10 pr-3'
            }`}
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={selectedFormat}
            onChange={(e) => setSelectedFormat(e.target.value)}
            aria-label={t.marketplace.formats}
            className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2.5 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
          >
            <option value="all">{t.marketplace.allFormats}</option>
            {SUPPORTED_FORMATS.map((fmt) => (
              <option key={fmt} value={fmt}>
                {fmt}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ProductSortOption)}
            aria-label="Sort products"
            className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2.5 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
          >
            <option value="newest">{t.marketplace.sortNewest}</option>
            <option value="price_asc">{t.marketplace.sortPriceAsc}</option>
            <option value="price_desc">{t.marketplace.sortPriceDesc}</option>
            <option value="title">{t.marketplace.sortTitle}</option>
          </select>
        </div>

        <label className="md:col-span-2 inline-flex items-center gap-2 text-xs text-[#F5F2EB]/90 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyAvailable}
            onChange={(e) => setOnlyAvailable(e.target.checked)}
            className="accent-[#D4AF37] w-4 h-4"
          />
          <span>{t.marketplace.onlyAvailable}</span>
        </label>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-[#121212] border border-white/10 rounded-lg h-80 animate-pulse" />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-[#121212] border border-white/10 rounded-lg p-12 text-center space-y-4">
          <Building2 className="w-10 h-10 text-[#D4AF37] mx-auto" strokeWidth={1.25} />
          <h2 className="text-xl font-semibold text-[#F5F2EB]">
            {products.length === 0
              ? t.sections.emptyCatalogTitle
              : language === 'ar'
              ? 'لا توجد نتائج مطابقة لبحثك'
              : 'No matching assets found'}
          </h2>
          <p className="text-sm text-[#A39F96] max-w-md mx-auto">
            {products.length === 0
              ? t.sections.emptyCatalogDesc
              : language === 'ar'
              ? 'جرّب تغيير كلمات البحث أو إزالة فلاتر الصيغ والتصنيف.'
              : 'Try adjusting your search keywords or clearing the format and category filters.'}
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            {products.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedFormat('all');
                  setOnlyAvailable(false);
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
              >
                {language === 'ar' ? 'إعادة ضبط الفلاتر' : 'Reset Filters'}
              </button>
            )}
            {isStaff && (
              <Link
                to={isSuperAdmin ? '/admin/dashboard' : '/assistant/dashboard'}
                className="px-4 py-2 text-xs font-medium text-[#F5F2EB] border border-white/20 rounded-md hover:border-[#D4AF37]"
              >
                {t.sections.goToAdmin}
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
