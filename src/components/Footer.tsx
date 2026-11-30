import React from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { DEFAULT_CATEGORIES } from '../utils/marketplace';

export function Footer() {
  const { language, t } = useLanguage();
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#080808] border-t border-white/10 mt-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand Signature */}
          <div className="space-y-4">
            <Link to="/" className="font-display text-2xl font-semibold tracking-wider text-[#F5F2EB] block">
              MA BUILDING
            </Link>
            <p className={`text-xs text-[#D4AF37] ${language === 'en' ? 'tracking-wider' : ''}`}>
              {t.brandSignature}
            </p>
            <p className="text-sm text-[#A39F96] leading-relaxed">
              {language === 'ar'
                ? 'منصة رقمية متخصصة في الأصول والنماذج المعمارية المصرية ثلاثية الأبعاد فائقة الجودة.'
                : 'A dedicated digital marketplace for high-precision Egyptian architectural 3D models and building assets.'}
            </p>
            <a
              href="/api/export-project"
              download="MA-BUILDING-Marketplace-Source.zip"
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#F5F2EB] border border-white/15 rounded-md hover:border-[#D4AF37] hover:text-[#D4AF37] transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.footer.exportProject}</span>
            </a>
          </div>

          {/* Categories */}
          <div>
            <h3 className="text-sm font-semibold text-[#F5F2EB] mb-4">
              {t.footer.categoriesCol}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#A39F96]">
              {DEFAULT_CATEGORIES.map((cat) => (
                <li key={cat.slug}>
                  <Link
                    to={`/category/${cat.slug}`}
                    className="hover:text-[#D4AF37] transition-colors"
                  >
                    {language === 'ar' ? cat.nameAr : cat.nameEn}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Portal */}
          <div>
            <h3 className="text-sm font-semibold text-[#F5F2EB] mb-4">
              {t.footer.accountCol}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#A39F96]">
              <li>
                <Link to="/shop" className="hover:text-[#D4AF37] transition-colors">
                  {t.nav.shop}
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-[#D4AF37] transition-colors">
                  {t.nav.cart}
                </Link>
              </li>
              <li>
                <Link to="/account" className="hover:text-[#D4AF37] transition-colors">
                  {t.account.dashboardTitle}
                </Link>
              </li>
              <li>
                <Link to="/purchases" className="hover:text-[#D4AF37] transition-colors">
                  {t.account.purchasesTitle}
                </Link>
              </li>
              <li>
                <Link to="/downloads" className="hover:text-[#D4AF37] transition-colors">
                  {t.account.downloadsTitle}
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#D4AF37] transition-colors">
                  {t.nav.login}
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-[#D4AF37] transition-colors">
                  {t.nav.register}
                </Link>
              </li>
            </ul>
          </div>

          {/* Studio & Legal */}
          <div>
            <h3 className="text-sm font-semibold text-[#F5F2EB] mb-4">
              {t.footer.legalCol}
            </h3>
            <ul className="space-y-2.5 text-sm text-[#A39F96]">
              <li>
                <Link to="/about" className="hover:text-[#D4AF37] transition-colors">
                  {t.nav.about}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#D4AF37] transition-colors">
                  {t.nav.contact}
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[#D4AF37] transition-colors">
                  {t.footer.privacy}
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#D4AF37] transition-colors">
                  {t.footer.terms}
                </Link>
              </li>
              <li>
                <Link to="/admin/dashboard" className="hover:text-[#D4AF37] transition-colors">
                  {t.nav.admin}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A39F96]">
          <p>
            © {year} MA BUILDING · MA STUDIO · {language === 'ar' ? 'تأسيس محمد أحمد' : 'Founded by Mohamed Ahmed'}. {t.footer.rights}.
          </p>
          <p className="font-mono">EGP · SKP / FBX / OBJ / GLB / GLTF / BLEND / ZIP</p>
        </div>
      </div>
    </footer>
  );
}
