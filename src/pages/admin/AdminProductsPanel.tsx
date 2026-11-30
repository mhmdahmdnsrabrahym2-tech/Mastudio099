import React, { useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  deleteProduct,
  fetchProtectedProductAsset,
  saveProduct,
  saveProductAsset,
  uploadMarketplaceFile,
} from '../../services/marketplaceService';
import type { CategoryRecord, FileFormat, Product } from '../../types/marketplace';
import {
  formatEgp,
  sanitizeSlugId,
  SUPPORTED_FORMATS,
  SUPPORTED_SOFTWARE,
  validateProductInput,
} from '../../utils/marketplace';

interface AdminProductsPanelProps {
  products: Product[];
  categories: CategoryRecord[];
}

interface ProductFormState {
  id: string;
  productCode: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  category: string;
  softwareCompatibility: string[];
  fileFormats: FileFormat[];
  fileSize: string;
  priceEgp: string;
  available: boolean;
  published: boolean;
  featured: boolean;
  previewImages: string[];
  screenshots: string[];
  downloadInfoEn: string;
  downloadInfoAr: string;
}

const emptyForm = (defaultCat: string): ProductFormState => ({
  id: '',
  productCode: '',
  nameEn: '',
  nameAr: '',
  descriptionEn: '',
  descriptionAr: '',
  category: defaultCat || 'residential',
  softwareCompatibility: ['SketchUp', 'Blender'],
  fileFormats: ['SKP', 'FBX', 'ZIP'],
  fileSize: '500 MB',
  priceEgp: '2500',
  available: true,
  published: true,
  featured: false,
  previewImages: [],
  screenshots: [],
  downloadInfoEn: 'Includes clean 3D geometry, PBR materials, and texture maps in ZIP archive.',
  downloadInfoAr: 'يتضمن النموذج الهندسي النظيف والخامات والإكساءات داخل ملف ZIP منظم.',
});

export function AdminProductsPanel({ products, categories }: AdminProductsPanelProps) {
  const { language } = useLanguage();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<ProductFormState>(() =>
    emptyForm(categories[0]?.slug || 'residential'),
  );
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [screenshotUrlInput, setScreenshotUrlInput] = useState('');
  const [archiveInfo, setArchiveInfo] = useState<{
    fileName: string;
    fileSize: string;
    storagePath: string;
    downloadUrl: string;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const startCreate = () => {
    setEditingId(null);
    setForm(emptyForm(categories[0]?.slug || 'residential'));
    setArchiveInfo(null);
    setError('');
    setSuccess('');
    setShowForm(true);
  };

  const startEdit = async (product: Product) => {
    setEditingId(product.id);
    setForm({
      id: product.id,
      productCode: product.productCode,
      nameEn: product.nameEn,
      nameAr: product.nameAr,
      descriptionEn: product.descriptionEn,
      descriptionAr: product.descriptionAr,
      category: product.category,
      softwareCompatibility: product.softwareCompatibility,
      fileFormats: product.fileFormats,
      fileSize: product.fileSize,
      priceEgp: String(product.priceEgp),
      available: product.available,
      published: product.published,
      featured: product.featured,
      previewImages: product.previewImages,
      screenshots: product.screenshots,
      downloadInfoEn: product.downloadInfoEn || '',
      downloadInfoAr: product.downloadInfoAr || '',
    });
    setError('');
    setSuccess('');
    setShowForm(true);
    try {
      const asset = await fetchProtectedProductAsset(product.id);
      if (asset) {
        setArchiveInfo({
          fileName: asset.fileName,
          fileSize: asset.fileSize,
          storagePath: asset.storagePath || '',
          downloadUrl: asset.downloadUrl || '',
        });
      } else {
        setArchiveInfo(null);
      }
    } catch {
      setArchiveInfo(null);
    }
  };

  const toggleFormat = (fmt: FileFormat) => {
    setForm((prev) => ({
      ...prev,
      fileFormats: prev.fileFormats.includes(fmt)
        ? prev.fileFormats.filter((f) => f !== fmt)
        : [...prev.fileFormats, fmt],
    }));
  };

  const toggleSoftware = (sw: string) => {
    setForm((prev) => ({
      ...prev,
      softwareCompatibility: prev.softwareCompatibility.includes(sw)
        ? prev.softwareCompatibility.filter((s) => s !== sw)
        : [...prev.softwareCompatibility, sw],
    }));
  };

  const handleUploadPreview = async (
    files: FileList | null,
    target: 'previewImages' | 'screenshots',
  ) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError('');
    try {
      const targetProductId =
        editingId || sanitizeSlugId(form.productCode || form.nameEn || 'product', 'prod');
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const res = await uploadMarketplaceFile(file, 'preview', targetProductId);
        uploadedUrls.push(res.downloadUrl);
      }
      setForm((prev) => ({
        ...prev,
        [target]: [...prev[target], ...uploadedUrls].slice(0, 10),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleUploadZip = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setUploading(true);
    setError('');
    try {
      const targetProductId =
        editingId || sanitizeSlugId(form.productCode || form.nameEn || 'product', 'prod');
      const res = await uploadMarketplaceFile(file, 'archive', targetProductId);
      setArchiveInfo({
        fileName: res.fileName,
        fileSize: res.sizeText,
        storagePath: res.storagePath,
        downloadUrl: res.downloadUrl,
      });
      setForm((prev) => ({ ...prev, fileSize: res.sizeText }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ZIP upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const priceNum = Number(form.priceEgp);
    const validation = validateProductInput({
      productCode: form.productCode,
      nameEn: form.nameEn,
      nameAr: form.nameAr,
      descriptionEn: form.descriptionEn,
      descriptionAr: form.descriptionAr,
      category: form.category,
      softwareCompatibility: form.softwareCompatibility,
      fileFormats: form.fileFormats,
      fileSize: form.fileSize,
      priceEgp: priceNum,
    });

    if (!validation.valid) {
      setError(validation.errors.join(' '));
      return;
    }

    const productId =
      editingId || sanitizeSlugId(`${form.productCode}-${Date.now().toString(36)}`, 'prod');

    setSaving(true);
    try {
      await saveProduct(
        {
          id: productId,
          productCode: form.productCode.trim(),
          nameEn: form.nameEn.trim(),
          nameAr: form.nameAr.trim(),
          descriptionEn: form.descriptionEn.trim(),
          descriptionAr: form.descriptionAr.trim(),
          category: form.category,
          softwareCompatibility: form.softwareCompatibility,
          fileFormats: form.fileFormats,
          fileSize: form.fileSize.trim(),
          priceEgp: priceNum,
          available: form.available,
          published: form.published,
          featured: form.featured,
          previewImages: form.previewImages,
          screenshots: form.screenshots,
          downloadInfoEn: form.downloadInfoEn.trim(),
          downloadInfoAr: form.downloadInfoAr.trim(),
        },
        !editingId,
      );

      if (archiveInfo) {
        await saveProductAsset({
          productId,
          fileName: archiveInfo.fileName,
          fileSize: archiveInfo.fileSize,
          storagePath: archiveInfo.storagePath,
          downloadUrl: archiveInfo.downloadUrl,
        });
      }

      setSuccess(
        language === 'ar' ? 'تم حفظ المنتج في قاعدة البيانات.' : 'Product saved successfully.',
      );
      setShowForm(false);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (product: Product) => {
    await saveProduct({ ...product, published: !product.published }, false);
  };

  const handleDelete = async (productId: string) => {
    await deleteProduct(productId);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
          {language === 'ar' ? 'إدارة المنتجات والأصول ثلاثية الأبعاد' : 'Products & 3D Assets'}
        </h2>
        <button
          type="button"
          onClick={startCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766]"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{language === 'ar' ? 'إضافة منتج جديد' : 'Add New Product'}</span>
        </button>
      </div>

      {success && <p className="text-xs text-emerald-400">{success}</p>}

      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-[#121212] border border-[#D4AF37]/40 rounded-lg p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="text-base font-semibold text-[#F5F2EB]">
              {editingId
                ? language === 'ar'
                  ? 'تعديل المنتج'
                  : 'Edit Product'
                : language === 'ar'
                ? 'إضافة نموذج معماري جديد'
                : 'New Architectural 3D Product'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs text-[#A39F96] hover:text-[#F5F2EB]"
            >
              {language === 'ar' ? 'إغلاق' : 'Cancel'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#A39F96] mb-1">
                {language === 'ar' ? 'معرف المنتج (Code)' : 'Product ID / Code'}
              </label>
              <input
                type="text"
                required
                placeholder="MAB-RES-001"
                value={form.productCode}
                onChange={(e) => setForm({ ...form, productCode: e.target.value })}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm font-mono text-[#F5F2EB]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A39F96] mb-1">
                {language === 'ar' ? 'التصنيف' : 'Category'}
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F5F2EB]"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {language === 'ar' ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#A39F96] mb-1">
                {language === 'ar' ? 'السعر (ج.م EGP)' : 'Price (EGP)'}
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.priceEgp}
                onChange={(e) => setForm({ ...form, priceEgp: e.target.value })}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm font-mono text-[#F5F2EB]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#A39F96] mb-1">
                {language === 'ar' ? 'اسم المنتج (عربي)' : 'Product Name (Arabic)'}
              </label>
              <input
                type="text"
                required
                value={form.nameAr}
                onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F5F2EB]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A39F96] mb-1">
                {language === 'ar' ? 'اسم المنتج (إنجليزي)' : 'Product Name (English)'}
              </label>
              <input
                type="text"
                required
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F5F2EB]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A39F96] mb-1">
                {language === 'ar' ? 'الوصف التفصيلي (عربي)' : 'Description (Arabic)'}
              </label>
              <textarea
                rows={3}
                required
                minLength={10}
                value={form.descriptionAr}
                onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F5F2EB]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A39F96] mb-1">
                {language === 'ar' ? 'الوصف التفصيلي (إنجليزي)' : 'Description (English)'}
              </label>
              <textarea
                rows={3}
                required
                minLength={10}
                value={form.descriptionEn}
                onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F5F2EB]"
              />
            </div>
          </div>

          {/* Formats & Software */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <p className="text-xs text-[#A39F96] mb-2">
                {language === 'ar' ? 'صيغ الملفات المدعومة' : 'Supported File Formats'}
              </p>
              <div className="flex flex-wrap gap-2">
                {SUPPORTED_FORMATS.map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => toggleFormat(fmt)}
                    className={`px-2.5 py-1 text-xs font-mono rounded border ${
                      form.fileFormats.includes(fmt)
                        ? 'bg-[#D4AF37] text-[#080808] border-[#D4AF37]'
                        : 'bg-[#080808] text-[#A39F96] border-white/15'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs text-[#A39F96] mb-2">
                {language === 'ar' ? 'التوافق مع البرامج' : 'Software Compatibility'}
              </p>
              <div className="flex flex-wrap gap-2">
                {SUPPORTED_SOFTWARE.map((sw) => (
                  <button
                    key={sw}
                    type="button"
                    onClick={() => toggleSoftware(sw)}
                    className={`px-2.5 py-1 text-xs rounded border ${
                      form.softwareCompatibility.includes(sw)
                        ? 'bg-[#D4AF37] text-[#080808] border-[#D4AF37]'
                        : 'bg-[#080808] text-[#A39F96] border-white/15'
                    }`}
                  >
                    {sw}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Uploads: Preview Images, 3D Screenshots, Protected ZIP */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-white/10 pt-4">
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#F5F2EB]">
                {language === 'ar' ? 'صور المعاينة' : 'Preview Images'} ({form.previewImages.length})
              </label>
              <label className="inline-flex items-center gap-2 px-3 py-2 text-xs bg-[#080808] border border-white/20 rounded-md cursor-pointer hover:border-[#D4AF37]">
                <Upload className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{uploading ? '...' : language === 'ar' ? 'رفع صور' : 'Upload Images'}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => handleUploadPreview(e.target.files, 'previewImages')}
                />
              </label>
              <div className="flex gap-1">
                <input
                  type="url"
                  placeholder="https://..."
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  className="flex-1 bg-[#080808] border border-white/15 rounded px-2 py-1 text-xs text-[#F5F2EB]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (imageUrlInput.trim()) {
                      setForm((prev) => ({
                        ...prev,
                        previewImages: [...prev.previewImages, imageUrlInput.trim()].slice(0, 10),
                      }));
                      setImageUrlInput('');
                    }
                  }}
                  className="px-2 py-1 text-xs bg-white/10 rounded"
                >
                  +
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#F5F2EB]">
                {language === 'ar' ? 'لقطات النموذج 3D' : '3D Screenshots'} ({form.screenshots.length})
              </label>
              <label className="inline-flex items-center gap-2 px-3 py-2 text-xs bg-[#080808] border border-white/20 rounded-md cursor-pointer hover:border-[#D4AF37]">
                <Upload className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{uploading ? '...' : language === 'ar' ? 'رفع لقطات' : 'Upload Renders'}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => handleUploadPreview(e.target.files, 'screenshots')}
                />
              </label>
              <div className="flex gap-1">
                <input
                  type="url"
                  placeholder="https://..."
                  value={screenshotUrlInput}
                  onChange={(e) => setScreenshotUrlInput(e.target.value)}
                  className="flex-1 bg-[#080808] border border-white/15 rounded px-2 py-1 text-xs text-[#F5F2EB]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (screenshotUrlInput.trim()) {
                      setForm((prev) => ({
                        ...prev,
                        screenshots: [...prev.screenshots, screenshotUrlInput.trim()].slice(0, 10),
                      }));
                      setScreenshotUrlInput('');
                    }
                  }}
                  className="px-2 py-1 text-xs bg-white/10 rounded"
                >
                  +
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#F5F2EB]">
                {language === 'ar' ? 'ملف التحميل المحمي (ZIP)' : 'Protected Downloadable ZIP'}
              </label>
              <label className="inline-flex items-center gap-2 px-3 py-2 text-xs bg-[#080808] border border-[#D4AF37]/40 rounded-md cursor-pointer hover:bg-[#D4AF37]/10">
                <Upload className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{uploading ? '...' : language === 'ar' ? 'رفع ملف ZIP' : 'Upload ZIP Archive'}</span>
                <input
                  type="file"
                  accept=".zip,.rar,.7z,.blend,.fbx,.obj,.glb,.gltf,.skp"
                  className="sr-only"
                  onChange={(e) => handleUploadZip(e.target.files)}
                />
              </label>
              {archiveInfo && (
                <p className="text-xs font-mono text-emerald-400 truncate">
                  {archiveInfo.fileName} ({archiveInfo.fileSize})
                </p>
              )}
              <input
                type="text"
                value={form.fileSize}
                onChange={(e) => setForm({ ...form, fileSize: e.target.value })}
                placeholder="e.g. 1.2 GB"
                aria-label="File Size"
                className="w-full bg-[#080808] border border-white/15 rounded px-2.5 py-1 text-xs font-mono text-[#F5F2EB]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs text-[#F5F2EB]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) => setForm({ ...form, published: e.target.checked })}
                className="accent-[#D4AF37]"
              />
              <span>{language === 'ar' ? 'منشور في المتجر' : 'Published'}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.available}
                onChange={(e) => setForm({ ...form, available: e.target.checked })}
                className="accent-[#D4AF37]"
              />
              <span>{language === 'ar' ? 'متاح للشراء' : 'Available for Purchase'}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                className="accent-[#D4AF37]"
              />
              <span>{language === 'ar' ? 'منتج مميز بالرئيسية' : 'Featured on Homepage'}</span>
            </label>
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={saving || uploading}
            className="px-6 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] disabled:opacity-50"
          >
            {saving
              ? language === 'ar'
                ? 'جاري الحفظ...'
                : 'Saving...'
              : language === 'ar'
              ? 'حفظ المنتج'
              : 'Save Product'}
          </button>
        </form>
      )}

      {/* Products Table */}
      {products.length === 0 ? (
        <div className="bg-[#121212] border border-white/10 rounded-lg p-8 text-center text-sm text-[#A39F96]">
          {language === 'ar'
            ? 'لا توجد منتجات بعد. اضغط على "إضافة منتج جديد" لإدخال أول نموذج معماري.'
            : 'No products in database yet. Click "Add New Product" to create your first architectural 3D asset.'}
        </div>
      ) : (
        <div className="bg-[#121212] border border-white/10 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="border-b border-white/10 text-xs text-[#A39F96]">
              <tr>
                <th className="p-4 text-start font-medium">ID</th>
                <th className="p-4 text-start font-medium">{language === 'ar' ? 'الاسم' : 'Name'}</th>
                <th className="p-4 text-start font-medium">{language === 'ar' ? 'التصنيف' : 'Category'}</th>
                <th className="p-4 text-start font-medium">{language === 'ar' ? 'السعر' : 'Price'}</th>
                <th className="p-4 text-start font-medium">{language === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="p-4 text-end font-medium">{language === 'ar' ? 'إجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="p-4 font-mono text-xs text-[#D4AF37]">{p.productCode}</td>
                  <td className="p-4 text-[#F5F2EB]">{language === 'ar' ? p.nameAr : p.nameEn}</td>
                  <td className="p-4 text-xs text-[#A39F96] font-mono">{p.category}</td>
                  <td className="p-4 font-mono tabular-nums text-[#F5F2EB]">
                    {formatEgp(p.priceEgp, language)}
                  </td>
                  <td className="p-4 text-xs">
                    {p.published
                      ? language === 'ar'
                        ? 'منشور'
                        : 'Published'
                      : language === 'ar'
                      ? 'مسودة'
                      : 'Draft'}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(p)}
                        title={p.published ? 'Unpublish' : 'Publish'}
                        aria-label={`Toggle publish ${p.nameEn}`}
                        className="p-1.5 text-[#A39F96] hover:text-[#D4AF37]"
                      >
                        {p.published ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(p)}
                        aria-label={`Edit ${p.nameEn}`}
                        className="p-1.5 text-[#A39F96] hover:text-[#D4AF37]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id)}
                        aria-label={`Delete ${p.nameEn}`}
                        className="p-1.5 text-[#A39F96] hover:text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
