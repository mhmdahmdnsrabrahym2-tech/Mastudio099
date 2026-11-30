import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail, MapPin } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { submitContactInquiry } from '../services/marketplaceService';
import { STUDIO_IMAGE_PATH } from '../utils/marketplace';
import { SafeImage } from '../components/SafeImage';

export function AboutPage() {
  const { language } = useLanguage();

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 space-y-6 flex flex-col justify-center">
          <p className="text-xs font-mono tracking-widest text-[#D4AF37]">
            MA BUILDING · A MA STUDIO PROJECT
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#F5F2EB] text-balance">
            {language === 'ar'
              ? 'الهندسة الرقمية للعمارة المصرية الفاخرة'
              : 'Digital Craftsmanship for Egyptian Architecture'}
          </h1>
          <p className="text-base text-[#A39F96] leading-relaxed">
            {language === 'ar'
              ? 'أسس محمد أحمد منصة MA BUILDING التابعة لاستوديو MA STUDIO لتكون المرجع الرقمي المتخصص في توفير نماذج وأصول المباني المصرية ثلاثية الأبعاد بمستوى إنتاجي احترافي للمعماريين، شركات التطوير العقاري، واستوديوهات الإظهار المعماري.'
              : 'Founded by Mohamed Ahmed, MA BUILDING is a specialized digital marketplace developed by MA STUDIO to deliver production-ready Egyptian architectural 3D models and building assets for architects, real estate developers, and visualization studios.'}
          </p>
          <div className="pt-2 flex flex-wrap gap-4">
            <Link
              to="/shop"
              className="px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766]"
            >
              {language === 'ar' ? 'تصفح المتجر' : 'Explore Marketplace'}
            </Link>
            <Link
              to="/contact"
              className="px-5 py-2.5 text-xs font-medium text-[#F5F2EB] border border-white/20 rounded-md hover:border-[#D4AF37]"
            >
              {language === 'ar' ? 'تواصل مع الاستوديو' : 'Contact Studio'}
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-lg overflow-hidden border border-white/10 bg-[#121212] min-h-[320px]">
          <SafeImage
            src={STUDIO_IMAGE_PATH}
            alt="MA STUDIO Cairo Architectural Workspace"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-white/10 pt-12">
        <div className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-2">
          <p className="text-xs font-mono text-[#D4AF37]">01. STUDIO</p>
          <h2 className="text-lg font-semibold text-[#F5F2EB]">MA STUDIO</h2>
          <p className="text-sm text-[#A39F96] leading-relaxed">
            {language === 'ar'
              ? 'استوديو معماري رقمي يركز على دقة الكتل والتفاصيل الحجرية والزجاجية والمشربية المصرية.'
              : 'A digital architectural studio focused on structural fidelity, limestone textures, and contemporary Egyptian facade systems.'}
          </p>
        </div>

        <div className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-2">
          <p className="text-xs font-mono text-[#D4AF37]">02. FOUNDER</p>
          <h2 className="text-lg font-semibold text-[#F5F2EB]">
            {language === 'ar' ? 'محمد أحمد' : 'Mohamed Ahmed'}
          </h2>
          <p className="text-sm text-[#A39F96] leading-relaxed">
            {language === 'ar'
              ? 'مؤسس مشروع MA BUILDING والمشرف على معايير الجودة والترخيص الرقمي لجميع الأصول.'
              : 'Founder of MA BUILDING, overseeing modeling standards, format integrity, and digital asset licensing.'}
          </p>
        </div>

        <div className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-2">
          <p className="text-xs font-mono text-[#D4AF37]">03. FORMATS</p>
          <h2 className="text-lg font-semibold text-[#F5F2EB]">SKP · FBX · GLB · BLEND</h2>
          <p className="text-sm text-[#A39F96] leading-relaxed">
            {language === 'ar'
              ? 'توافق كامل مع برامج SketchUp و Blender و 3ds Max و Unreal Engine و Revit و Rhino.'
              : 'Cross-pipeline compatibility across SketchUp, Blender, 3ds Max, Unreal Engine, Revit, and Rhino.'}
          </p>
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { language, t } = useLanguage();
  const { user, activeDisplayName, activeIdentifier, activeUserId } = useAuth();
  const [name, setName] = useState(activeDisplayName || '');
  const [email, setEmail] = useState(activeIdentifier.includes('@') ? activeIdentifier : '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentId, setSentId] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      const id = await submitContactInquiry({
        name,
        email,
        subject,
        message,
        userId: activeUserId || undefined,
        emailVerified: user?.emailVerified,
      });
      setSentId(id);
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="border-b border-white/10 pb-6 space-y-2">
        <p className="text-xs font-mono text-[#D4AF37]">MA STUDIO · SUPPORT</p>
        <h1 className="font-display text-3xl font-semibold text-[#F5F2EB]">{t.nav.contact}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#F5F2EB]">
              {language === 'ar' ? 'معلومات الاستوديو' : 'Studio Inquiries'}
            </h2>
            <p className="text-sm text-[#A39F96] leading-relaxed">
              {language === 'ar'
                ? 'لطلبات النماذج المعمارية المخصصة أو الاستفسار عن التراخيص التجارية والدعم الفني.'
                : 'Reach out to MA STUDIO for bespoke architectural 3D commissions, enterprise licensing, or technical asset support.'}
            </p>
            <div className="space-y-3 pt-2 text-sm text-[#F5F2EB]">
              <div className="flex items-center gap-3">
                <MapPin className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                <span>{language === 'ar' ? 'القاهرة، جمهورية مصر العربية' : 'Cairo, Egypt'}</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                <span className="font-mono text-xs">MA BUILDING · MA STUDIO</span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          {sentId ? (
            <div className="bg-[#121212] border border-[#D4AF37]/40 rounded-lg p-8 space-y-4">
              <CheckCircle2 className="w-8 h-8 text-[#D4AF37]" aria-hidden="true" />
              <h2 className="text-xl font-semibold text-[#F5F2EB]">
                {language === 'ar' ? 'تم استلام رسالتك بنجاح' : 'Inquiry Received'}
              </h2>
              <p className="text-sm text-[#A39F96]">
                {language === 'ar'
                  ? `مرجع الرسالة: ${sentId}`
                  : `Reference ID: ${sentId}`}
              </p>
              <button
                type="button"
                onClick={() => setSentId('')}
                className="px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
              >
                {language === 'ar' ? 'إرسال رسالة أخرى' : 'Send Another Inquiry'}
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="bg-[#121212] border border-white/10 rounded-lg p-6 sm:p-8 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="c-name" className="block text-xs text-[#A39F96] mb-1.5">
                    {t.auth.nameLabel}
                  </label>
                  <input
                    id="c-name"
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label htmlFor="c-email" className="block text-xs text-[#A39F96] mb-1.5">
                    {t.auth.emailLabel}
                  </label>
                  <input
                    id="c-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="c-subject" className="block text-xs text-[#A39F96] mb-1.5">
                  {language === 'ar' ? 'الموضوع' : 'Subject'}
                </label>
                <input
                  id="c-subject"
                  type="text"
                  required
                  minLength={2}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label htmlFor="c-msg" className="block text-xs text-[#A39F96] mb-1.5">
                  {language === 'ar' ? 'الرسالة' : 'Message'}
                </label>
                <textarea
                  id="c-msg"
                  rows={5}
                  required
                  minLength={10}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {error && <p className="text-xs text-red-400">{error}</p>}

              <button
                type="submit"
                disabled={sending}
                className="px-6 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] disabled:opacity-50"
              >
                {sending
                  ? language === 'ar'
                    ? 'جاري الإرسال...'
                    : 'Sending...'
                  : language === 'ar'
                  ? 'إرسال الرسالة'
                  : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  const { language, t } = useLanguage();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <p className="text-xs font-mono text-[#D4AF37]">MA BUILDING · LEGAL</p>
      <h1 className="font-display text-3xl font-semibold text-[#F5F2EB]">{t.footer.privacy}</h1>
      <div className="bg-[#121212] border border-white/10 rounded-lg p-6 sm:p-8 space-y-5 text-sm text-[#A39F96] leading-relaxed">
        <p>
          {language === 'ar'
            ? 'تحترم منصة MA BUILDING (التابعة لاستوديو MA STUDIO والمؤسسة من قبل محمد أحمد) خصوصية جميع العملاء والزوار وتلتزم بحماية بيانات الحسابات والمشتريات.'
            : 'MA BUILDING (a MA STUDIO project founded by Mohamed Ahmed) respects your privacy and isolates customer account information using role-based Firestore security rules.'}
        </p>
        <h2 className="text-base font-semibold text-[#F5F2EB]">
          {language === 'ar' ? '1. البيانات التي نجمعها' : '1. Information We Collect'}
        </h2>
        <p>
          {language === 'ar'
            ? 'نجمع بيانات المصادقة الأساسية (الاسم، البريد الإلكتروني الموثق، واسم الشركة اختيارياً) وسجلات الطلبات وصلاحيات التحميل الخاصة بك.'
            : 'We store verified authentication profile data, customer studio details you choose to provide, order history, and active download permissions.'}
        </p>
        <h2 className="text-base font-semibold text-[#F5F2EB]">
          {language === 'ar' ? '2. أمان البيانات والملفات' : '2. Data & Asset Security'}
        </h2>
        <p>
          {language === 'ar'
            ? 'يتم فصل بيانات الاتصال الشخصية في مسارات محمية لا يطلع عليها سوى صاحب الحساب ومسؤول النظام المصرح له، كما تخضع ملفات التحميل للتحقق من الصلاحيات.'
            : 'Personally identifiable contact fields are isolated in private user subcollections accessible only to the account owner and authorized administrators. Downloadable ZIP URLs are never publicly exposed.'}
        </p>
      </div>
    </div>
  );
}

export function TermsPage() {
  const { language, t } = useLanguage();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <p className="text-xs font-mono text-[#D4AF37]">MA BUILDING · LEGAL</p>
      <h1 className="font-display text-3xl font-semibold text-[#F5F2EB]">{t.footer.terms}</h1>
      <div className="bg-[#121212] border border-white/10 rounded-lg p-6 sm:p-8 space-y-5 text-sm text-[#A39F96] leading-relaxed">
        <p>
          {language === 'ar'
            ? 'باستخدامك لمنصة MA BUILDING فإنك توافق على شروط الترخيص الرقمي للأصول المعمارية ثلاثية الأبعاد المقدمة من MA STUDIO.'
            : 'By accessing and licensing architectural 3D assets from MA BUILDING (MA STUDIO, founded by Mohamed Ahmed), you agree to the following terms.'}
        </p>
        <h2 className="text-base font-semibold text-[#F5F2EB]">
          {language === 'ar' ? '1. نطاق الترخيص' : '1. Digital Asset License'}
        </h2>
        <p>
          {language === 'ar'
            ? 'تمنح التراخيص المعتمدة حق استخدام النماذج في المشاريع المعمارية والإظهار الثلاثي الأبعاد والعروض التجارية الخاصة بك، ويُحظر إعادة بيع الأصول الخام أو توزيعها كمنتجات مستقلة.'
            : 'Approved licenses grant non-exclusive rights to incorporate the 3D building models into architectural visualizations, client presentations, and studio productions. Redistribution or resale of raw source archives is prohibited.'}
        </p>
        <h2 className="text-base font-semibold text-[#F5F2EB]">
          {language === 'ar' ? '2. الطلبات والدفع' : '2. Orders & Test Mode'}
        </h2>
        <p>
          {language === 'ar'
            ? 'في حال عدم تفعيل بوابة دفع حية، تُسجل الطلبات في وضع الاختبار للمراجعة الإدارية ولا تُعتبر مدفوعة إلا بعد التأكيد الرسمي وتفعيل صلاحية التحميل.'
            : 'When live payment gateways are not configured, orders are recorded in Test Mode pending administrative verification and do not represent processed financial transactions.'}
        </p>
      </div>
    </div>
  );
}
