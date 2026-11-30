import React from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  toggleCustomerStatusAdmin,
  updateContactMessageStatusAdmin,
} from '../../services/marketplaceService';
import type { ContactMessage, CustomerPrivate, CustomerPublic } from '../../types/marketplace';

interface AdminCustomersPanelProps {
  customers: Array<{ publicProfile: CustomerPublic; privateProfile: CustomerPrivate | null }>;
  messages: ContactMessage[];
  mode: 'customers' | 'messages';
  onRefreshCustomers: () => void;
}

export function AdminCustomersPanel({
  customers,
  messages,
  mode,
  onRefreshCustomers,
}: AdminCustomersPanelProps) {
  const { language } = useLanguage();

  if (mode === 'messages') {
    return (
      <div className="space-y-6">
        <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
          {language === 'ar' ? 'رسائل التواصل والاستفسارات' : 'Contact Inquiries'}
        </h2>
        {messages.length === 0 ? (
          <div className="bg-[#121212] border border-white/10 rounded-lg p-8 text-center text-sm text-[#A39F96]">
            {language === 'ar' ? 'لا توجد رسائل بعد.' : 'No messages yet.'}
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className="bg-[#121212] border border-white/10 rounded-lg p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-2">
                  <div>
                    <p className="text-sm font-semibold text-[#F5F2EB]">{m.subject}</p>
                    <p className="text-xs text-[#A39F96]">
                      {m.name} · <span className="font-mono">{m.email}</span>
                    </p>
                  </div>
                  <select
                    value={m.status}
                    onChange={(e) =>
                      updateContactMessageStatusAdmin(
                        m.id,
                        e.target.value as 'new' | 'reviewed' | 'resolved',
                      )
                    }
                    className="bg-[#080808] border border-white/15 rounded px-2.5 py-1 text-xs text-[#F5F2EB]"
                  >
                    <option value="new">new</option>
                    <option value="reviewed">reviewed</option>
                    <option value="resolved">resolved</option>
                  </select>
                </div>
                <p className="text-sm text-[#A39F96] whitespace-pre-line">{m.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
          {language === 'ar' ? 'العملاء المسجلون' : 'Registered Customers'}
        </h2>
        <button
          type="button"
          onClick={onRefreshCustomers}
          className="px-3 py-1.5 text-xs border border-white/20 rounded hover:border-[#D4AF37]"
        >
          {language === 'ar' ? 'تحديث القائمة' : 'Refresh'}
        </button>
      </div>

      {customers.length === 0 ? (
        <div className="bg-[#121212] border border-white/10 rounded-lg p-8 text-center text-sm text-[#A39F96]">
          {language === 'ar' ? 'لا يوجد عملاء مسجلون بعد.' : 'No registered customers yet.'}
        </div>
      ) : (
        <div className="bg-[#121212] border border-white/10 rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-white/10 text-xs text-[#A39F96]">
              <tr>
                <th className="p-4 text-start">UID</th>
                <th className="p-4 text-start">{language === 'ar' ? 'الاسم' : 'Name'}</th>
                <th className="p-4 text-start">{language === 'ar' ? 'البريد' : 'Email'}</th>
                <th className="p-4 text-start">{language === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="p-4 text-end">{language === 'ar' ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {customers.map(({ publicProfile, privateProfile }) => (
                <tr key={publicProfile.uid}>
                  <td className="p-4 font-mono text-xs text-[#A39F96]">{publicProfile.uid}</td>
                  <td className="p-4 text-[#F5F2EB]">{publicProfile.displayName}</td>
                  <td className="p-4 font-mono text-xs text-[#A39F96]">
                    {privateProfile?.email || '—'}
                  </td>
                  <td className="p-4 text-xs">{publicProfile.status}</td>
                  <td className="p-4 text-end">
                    <button
                      type="button"
                      onClick={async () => {
                        await toggleCustomerStatusAdmin(
                          publicProfile.uid,
                          publicProfile.status === 'active' ? 'suspended' : 'active',
                        );
                        onRefreshCustomers();
                      }}
                      className="px-3 py-1 text-xs border border-white/20 rounded hover:border-[#D4AF37]"
                    >
                      {publicProfile.status === 'active'
                        ? language === 'ar'
                          ? 'تعليق'
                          : 'Suspend'
                        : language === 'ar'
                        ? 'تفعيل'
                        : 'Activate'}
                    </button>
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
