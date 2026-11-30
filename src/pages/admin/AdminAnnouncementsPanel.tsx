import React, { useState } from 'react';
import { Megaphone, Plus, Trash2 } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  createStaffAnnouncement,
  deleteStaffAnnouncement,
} from '../../services/marketplaceService';
import type { AnnouncementRecord } from '../../types/marketplace';

interface AdminAnnouncementsPanelProps {
  announcements: AnnouncementRecord[];
  onRefresh: () => void;
}

export function AdminAnnouncementsPanel({
  announcements,
  onRefresh,
}: AdminAnnouncementsPanelProps) {
  const { language } = useLanguage();
  const [titleEn, setTitleEn] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [bodyAr, setBodyAr] = useState('');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await createStaffAnnouncement({ titleEn, titleAr, bodyEn, bodyAr, active });
      setTitleEn('');
      setTitleAr('');
      setBodyEn('');
      setBodyAr('');
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish announcement.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      await deleteStaffAnnouncement(id);
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Megaphone className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />
        <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
          {language === 'ar'
            ? 'إعلانات الموقع والمحتوى التحريري'
            : 'Website Content & Announcements'}
        </h2>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#A39F96] mb-1">
              {language === 'ar' ? 'العنوان (عربي)' : 'Announcement Title (Arabic)'}
            </label>
            <input
              type="text"
              required
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F5F2EB]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#A39F96] mb-1">
              {language === 'ar' ? 'العنوان (إنجليزي)' : 'Announcement Title (English)'}
            </label>
            <input
              type="text"
              required
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F5F2EB]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#A39F96] mb-1">
              {language === 'ar' ? 'النص (عربي)' : 'Announcement Body (Arabic)'}
            </label>
            <textarea
              rows={2}
              required
              value={bodyAr}
              onChange={(e) => setBodyAr(e.target.value)}
              className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F5F2EB]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#A39F96] mb-1">
              {language === 'ar' ? 'النص (إنجليزي)' : 'Announcement Body (English)'}
            </label>
            <textarea
              rows={2}
              required
              value={bodyEn}
              onChange={(e) => setBodyEn(e.target.value)}
              className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm text-[#F5F2EB]"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#F5F2EB] cursor-pointer">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="accent-[#D4AF37]"
          />
          <span>
            {language === 'ar'
              ? 'عرض الإعلان حالياً على الواجهة الرئيسية'
              : 'Display actively on storefront'}
          </span>
        </label>

        {error && <p className="text-xs text-red-400">{error}</p>}

        <div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] disabled:opacity-50"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{language === 'ar' ? 'نشر الإعلان' : 'Publish Announcement'}</span>
          </button>
        </div>
      </form>

      {announcements.length === 0 ? (
        <div className="bg-[#121212] border border-white/10 rounded-lg p-8 text-center text-sm text-[#A39F96]">
          {language === 'ar' ? 'لا توجد إعلانات منشورة حالياً.' : 'No announcements published yet.'}
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((ann) => (
            <div
              key={ann.id}
              className="bg-[#121212] border border-white/10 rounded-lg p-5 flex items-start justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-[#D4AF37]">
                    {ann.active ? 'ACTIVE' : 'HIDDEN'}
                  </span>
                  <h3 className="text-sm font-semibold text-[#F5F2EB]">
                    {language === 'ar' ? ann.titleAr : ann.titleEn}
                  </h3>
                </div>
                <p className="text-xs text-[#A39F96] leading-relaxed">
                  {language === 'ar' ? ann.bodyAr : ann.bodyEn}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDelete(ann.id)}
                aria-label={`Delete announcement ${ann.titleEn}`}
                className="p-2 text-[#A39F96] hover:text-red-400"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
