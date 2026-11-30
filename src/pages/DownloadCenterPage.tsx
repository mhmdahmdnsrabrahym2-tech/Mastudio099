import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Lock } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import {
  subscribeCustomerPermissions,
  triggerProtectedDownload,
} from '../services/marketplaceService';
import type { DownloadPermission } from '../types/marketplace';

export function DownloadCenterPage() {
  const { language, t } = useLanguage();
  const { activeUserId, isAuthenticated, authReady } = useAuth();
  const [permissions, setPermissions] = useState<DownloadPermission[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authReady) return;
    if (!activeUserId) {
      setLoading(false);
      return;
    }
    const unsub = subscribeCustomerPermissions(activeUserId, (list) => {
      setPermissions(list);
      setLoading(false);
    });
    return () => unsub();
  }, [authReady, activeUserId]);

  const handleDownload = async (productId: string) => {
    setError('');
    setDownloadingId(productId);
    try {
      await triggerProtectedDownload(productId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download asset.');
    } finally {
      setDownloadingId(null);
    }
  };

  if (!authReady || loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="h-56 bg-[#121212] border border-white/10 rounded-lg animate-pulse" />
      </div>
    );
  }

  if (!isAuthenticated || !activeUserId) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-5">
        <Lock className="w-9 h-9 text-[#D4AF37] mx-auto" strokeWidth={1.25} />
        <h1 className="font-display text-2xl font-semibold text-[#F5F2EB]">
          {t.account.downloadsTitle}
        </h1>
        <p className="text-sm text-[#A39F96]">{t.auth.loginSubtitle}</p>
        <Link
          to="/login"
          className="inline-block px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
        >
          {t.nav.login}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="border-b border-white/10 pb-6 space-y-1.5">
        <p className="text-xs font-mono text-[#D4AF37]">MA BUILDING · SECURE VAULT</p>
        <h1 className="font-display text-3xl font-semibold text-[#F5F2EB]">
          {t.account.downloadsTitle}
        </h1>
      </div>

      {error && (
        <p role="alert" className="text-xs text-red-400 bg-red-950/30 border border-red-500/30 rounded-md p-4">
          {error}
        </p>
      )}

      {permissions.length === 0 ? (
        <div className="bg-[#121212] border border-white/10 rounded-lg p-12 text-center space-y-4">
          <Download className="w-10 h-10 text-[#D4AF37] mx-auto" strokeWidth={1.25} />
          <p className="text-sm text-[#A39F96] max-w-lg mx-auto leading-relaxed">
            {t.account.noDownloads}
          </p>
          <Link
            to="/purchases"
            className="inline-block px-5 py-2.5 text-xs font-medium text-[#D4AF37] border border-[#D4AF37]/40 rounded-md"
          >
            {t.account.purchasesTitle}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {permissions.map((perm) => {
            const title =
              language === 'ar'
                ? perm.productNameAr || perm.productId
                : perm.productNameEn || perm.productId;
            return (
              <div
                key={perm.id}
                className="bg-[#121212] border border-white/10 rounded-lg p-6 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-xs font-mono text-[#A39F96]">
                    {perm.productCode || perm.productId} ·{' '}
                    {perm.enabled ? t.account.permissionActive : t.account.permissionDisabled}
                  </p>
                  <h2 className="text-base font-semibold text-[#F5F2EB]">{title}</h2>
                </div>

                <button
                  type="button"
                  disabled={!perm.enabled || downloadingId === perm.productId}
                  onClick={() => handleDownload(perm.productId)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {downloadingId === perm.productId
                      ? language === 'ar'
                        ? 'جاري التحميل...'
                        : 'Preparing...'
                      : t.account.downloadFile}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
