import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  deleteCategory,
  initializeDefaultCategories,
  saveCategory,
} from '../../services/marketplaceService';
import type { CategoryRecord } from '../../types/marketplace';
import { sanitizeSlugId } from '../../utils/marketplace';

interface AdminCategoriesPanelProps {
  categories: CategoryRecord[];
}

export function AdminCategoriesPanel({ categories }: AdminCategoriesPanelProps) {
  const { language } = useLanguage();
  const [slug, setSlug] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [sortOrder, setSortOrder] = useState('1');
  const [busy, setBusy] = useState(false);

  const handleInitDefaults = async () => {
    setBusy(true);
    try {
      await initializeDefaultCategories();
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = sanitizeSlugId(slug || nameEn, 'cat');
    setBusy(true);
    try {
      await saveCategory(
        {
          id: cleanSlug,
          slug: cleanSlug,
          nameEn: nameEn.trim(),
          nameAr: nameAr.trim(),
          descriptionEn: descriptionEn.trim(),
          descriptionAr: descriptionAr.trim(),
          imageUrl: '',
          sortOrder: Number(sortOrder) || 1,
          active: true,
        },
        true,
      );
      setSlug('');
      setNameEn('');
      setNameAr('');
      setDescriptionEn('');
      setDescriptionAr('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
          {language === 'ar' ? 'إدارة التصنيفات المعمارية' : 'Manage Architectural Categories'}
        </h2>
        <button
          type="button"
          disabled={busy}
          onClick={handleInitDefaults}
          className="px-4 py-2 text-xs font-semibold border border-[#D4AF37]/50 text-[#D4AF37] rounded-md hover:bg-[#D4AF37]/10"
        >
          {language === 'ar'
            ? 'تهيئة التصنيفات الخمسة الأساسية'
            : 'Initialize 5 Default Egyptian Categories'}
        </button>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-[#121212] border border-white/10 rounded-lg p-6 grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        <input
          type="text"
          required
          placeholder={language === 'ar' ? 'الاسم بالعربية' : 'Arabic Name'}
          value={nameAr}
          onChange={(e) => setNameAr(e.target.value)}
          className="bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F5F2EB]"
        />
        <input
          type="text"
          required
          placeholder={language === 'ar' ? 'الاسم بالإنجليزية' : 'English Name'}
          value={nameEn}
          onChange={(e) => setNameEn(e.target.value)}
          className="bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F5F2EB]"
        />
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="slug (e.g. hospitality)"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="flex-1 bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm font-mono text-[#F5F2EB]"
          />
          <input
            type="number"
            min={0}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="w-20 bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm font-mono text-[#F5F2EB]"
          />
        </div>
        <input
          type="text"
          placeholder={language === 'ar' ? 'وصف عربي مختصر' : 'Arabic Description'}
          value={descriptionAr}
          onChange={(e) => setDescriptionAr(e.target.value)}
          className="bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F5F2EB]"
        />
        <input
          type="text"
          placeholder={language === 'ar' ? 'وصف إنجليزي مختصر' : 'English Description'}
          value={descriptionEn}
          onChange={(e) => setDescriptionEn(e.target.value)}
          className="bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F5F2EB]"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766]"
        >
          <Plus className="w-4 h-4" />
          <span>{language === 'ar' ? 'إضافة تصنيف' : 'Add Category'}</span>
        </button>
      </form>

      <div className="bg-[#121212] border border-white/10 rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-white/10 text-xs text-[#A39F96]">
            <tr>
              <th className="p-4 text-start">Slug</th>
              <th className="p-4 text-start">{language === 'ar' ? 'الاسم العربي' : 'Arabic'}</th>
              <th className="p-4 text-start">{language === 'ar' ? 'الاسم الإنجليزي' : 'English'}</th>
              <th className="p-4 text-start">{language === 'ar' ? 'الترتيب' : 'Order'}</th>
              <th className="p-4 text-end">{language === 'ar' ? 'حذف' : 'Delete'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {categories.map((c) => (
              <tr key={c.id}>
                <td className="p-4 font-mono text-xs text-[#D4AF37]">{c.slug}</td>
                <td className="p-4 text-[#F5F2EB]">{c.nameAr}</td>
                <td className="p-4 text-[#F5F2EB]">{c.nameEn}</td>
                <td className="p-4 font-mono tabular-nums text-[#A39F96]">{c.sortOrder}</td>
                <td className="p-4 text-end">
                  <button
                    type="button"
                    onClick={() => deleteCategory(c.id)}
                    aria-label={`Delete ${c.slug}`}
                    className="p-1.5 text-[#A39F96] hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
