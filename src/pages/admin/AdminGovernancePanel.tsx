import React, { useState } from 'react';
import { Activity, KeyRound, ShieldAlert, UserPlus, Users } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  createAssistantAdminAccount,
  updateSecuritySettingsSuperAdmin,
  updateUserRoleSuperAdmin,
  updateUserStatusStaff,
} from '../../services/marketplaceService';
import type {
  AccountStatus,
  ActivityLogEntry,
  RbacUser,
  SecuritySettings,
  UserRole,
} from '../../types/marketplace';

interface AdminGovernancePanelProps {
  mode: 'users' | 'security' | 'logs';
  currentUserId: string | null;
  users: RbacUser[];
  securitySettings: SecuritySettings | null;
  activityLogs: ActivityLogEntry[];
  onRefresh: () => void;
}

export function AdminGovernancePanel({
  mode,
  currentUserId,
  users,
  securitySettings,
  activityLogs,
  onRefresh,
}: AdminGovernancePanelProps) {
  const { language } = useLanguage();

  // New Assistant Admin creation state
  const [asstName, setAsstName] = useState('');
  const [asstUsername, setAsstUsername] = useState('');
  const [asstEmail, setAsstEmail] = useState('');
  const [asstPassword, setAsstPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Security settings form state
  const [maxFailedAttempts, setMaxFailedAttempts] = useState(
    String(securitySettings?.maxFailedAttempts ?? 5),
  );
  const [lockoutMinutes, setLockoutMinutes] = useState(
    String(securitySettings?.lockoutMinutes ?? 15),
  );
  const [rateLimitMax, setRateLimitMax] = useState(
    String(securitySettings?.rateLimitMaxPer5Min ?? 20),
  );
  const [adminSessionHours, setAdminSessionHours] = useState(
    String(securitySettings?.adminSessionHours ?? 8),
  );
  const [customerSessionDays, setCustomerSessionDays] = useState(
    String(securitySettings?.customerSessionDays ?? 14),
  );
  const [requireAdminPin, setRequireAdminPin] = useState(
    Boolean(securitySettings?.requireAdminPin),
  );

  // Logs filter
  const [logFilter, setLogFilter] = useState<'all' | 'security' | 'warning' | 'info'>('all');

  const handleCreateAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      await createAssistantAdminAccount({
        displayName: asstName,
        username: asstUsername,
        email: asstEmail || undefined,
        password: asstPassword,
      });
      setAsstName('');
      setAsstUsername('');
      setAsstEmail('');
      setAsstPassword('');
      setMsg(
        language === 'ar'
          ? 'تم إنشاء حساب مساعد المدير العام بنجاح.'
          : 'Assistant Administrator account created successfully.',
      );
      onRefresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to create assistant admin.');
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (userId: string, nextRole: UserRole) => {
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      await updateUserRoleSuperAdmin(userId, nextRole);
      onRefresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to update role.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (userId: string, status: AccountStatus) => {
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      await updateUserStatusStaff(userId, status);
      onRefresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to update user status.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSecurity = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      await updateSecuritySettingsSuperAdmin({
        maxFailedAttempts: Math.max(3, Number(maxFailedAttempts) || 5),
        lockoutMinutes: Math.max(1, Number(lockoutMinutes) || 15),
        rateLimitMaxPer5Min: Math.max(5, Number(rateLimitMax) || 20),
        adminSessionHours: Math.max(1, Number(adminSessionHours) || 8),
        customerSessionDays: Math.max(1, Number(customerSessionDays) || 14),
        requireAdminPin,
      });
      setMsg(
        language === 'ar'
          ? 'تم تحديث سياسات الأمان على الخادم بنجاح.'
          : 'Server security policy updated successfully.',
      );
      onRefresh();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save security settings.');
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'users') {
    return (
      <div className="space-y-8">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
            {language === 'ar'
              ? 'إدارة جميع المستخدمين ومساعدي الإدارة'
              : 'All Accounts & Assistant Administrators'}
          </h2>
        </div>

        {/* Create Assistant Administrator Form */}
        <form
          onSubmit={handleCreateAssistant}
          className="bg-[#121212] border border-[#D4AF37]/30 rounded-lg p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-[#D4AF37]">
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            <span>
              {language === 'ar'
                ? 'إضافة مساعد جديد للمدير العام'
                : 'Provision New Assistant Administrator'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder={language === 'ar' ? 'الاسم المعروض' : 'Display Name'}
              value={asstName}
              onChange={(e) => setAsstName(e.target.value)}
              className="bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-xs text-[#F5F2EB]"
            />
            <input
              type="text"
              required
              placeholder={language === 'ar' ? 'اسم المستخدم' : 'Username (min 3 chars)'}
              value={asstUsername}
              onChange={(e) => setAsstUsername(e.target.value)}
              className="bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-xs font-mono text-[#F5F2EB]"
            />
            <input
              type="email"
              placeholder={language === 'ar' ? 'البريد (اختياري)' : 'Email (optional)'}
              value={asstEmail}
              onChange={(e) => setAsstEmail(e.target.value)}
              className="bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-xs text-[#F5F2EB]"
            />
            <input
              type="password"
              required
              minLength={10}
              placeholder={language === 'ar' ? 'كلمة مرور (10 أحرف فأكثر)' : 'Password (min 10 chars)'}
              value={asstPassword}
              onChange={(e) => setAsstPassword(e.target.value)}
              className="bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-xs text-[#F5F2EB]"
            />
          </div>

          {msg && <p className="text-xs text-emerald-400">{msg}</p>}
          {err && <p className="text-xs text-red-400">{err}</p>}

          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] disabled:opacity-50"
          >
            {language === 'ar' ? 'إنشاء حساب مساعد' : 'Create Assistant Admin'}
          </button>
        </form>

        {/* Full User Directory */}
        <div className="bg-[#121212] border border-white/10 rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-white/10 text-xs text-[#A39F96]">
              <tr>
                <th className="p-4 text-start">{language === 'ar' ? 'الاسم' : 'Display Name'}</th>
                <th className="p-4 text-start">{language === 'ar' ? 'المعرّف' : 'Identifier'}</th>
                <th className="p-4 text-start">{language === 'ar' ? 'الدور' : 'Role'}</th>
                <th className="p-4 text-start">{language === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="p-4 text-end">{language === 'ar' ? 'التحكم' : 'Controls'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                const isProtectedSuper = u.role === 'super_admin';
                return (
                  <tr key={u.id}>
                    <td className="p-4 text-[#F5F2EB] font-medium">{u.display_name}</td>
                    <td className="p-4 font-mono text-xs text-[#A39F96]">
                      {u.email || u.username || u.phone}
                    </td>
                    <td className="p-4 font-mono text-xs text-[#D4AF37] uppercase">{u.role}</td>
                    <td className="p-4 text-xs">{u.account_status}</td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-2">
                        <select
                          disabled={busy || isSelf || isProtectedSuper}
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                          aria-label={`Role for ${u.display_name}`}
                          className="bg-[#080808] border border-white/15 rounded px-2 py-1 text-xs text-[#F5F2EB] disabled:opacity-40"
                        >
                          <option value="customer">customer</option>
                          <option value="assistant_admin">assistant_admin</option>
                          {u.role === 'super_admin' && <option value="super_admin">super_admin</option>}
                        </select>
                        <button
                          type="button"
                          disabled={busy || isSelf || isProtectedSuper}
                          onClick={() =>
                            handleStatusChange(
                              u.id,
                              u.account_status === 'active' ? 'suspended' : 'active',
                            )
                          }
                          className="px-2.5 py-1 text-xs border border-white/20 rounded hover:border-[#D4AF37] disabled:opacity-40"
                        >
                          {u.account_status === 'active'
                            ? language === 'ar'
                              ? 'تعليق'
                              : 'Suspend'
                            : language === 'ar'
                            ? 'تفعيل'
                            : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'security') {
    return (
      <div className="space-y-6 max-w-2xl">
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
            {language === 'ar'
              ? 'إعدادات الأمان وسياسات الجلسات (المدير العام فقط)'
              : 'Restricted Security Settings (Super Admin Only)'}
          </h2>
        </div>

        <form
          onSubmit={handleSaveSecurity}
          className="bg-[#121212] border border-white/10 rounded-lg p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#A39F96] mb-1">
                {language === 'ar' ? 'الحد الأقصى لمحاولات الدخول الفاشلة' : 'Max Failed Login Attempts'}
              </label>
              <input
                type="number"
                min={3}
                max={20}
                value={maxFailedAttempts}
                onChange={(e) => setMaxFailedAttempts(e.target.value)}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm font-mono text-[#F5F2EB]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A39F96] mb-1">
                {language === 'ar' ? 'مدة القفل المؤقت (بالدقائق)' : 'Temporary Lockout (Minutes)'}
              </label>
              <input
                type="number"
                min={1}
                max={120}
                value={lockoutMinutes}
                onChange={(e) => setLockoutMinutes(e.target.value)}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm font-mono text-[#F5F2EB]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A39F96] mb-1">
                {language === 'ar' ? 'حد الطلبات كل 5 دقائق' : 'Rate Limit (Attempts / 5 min)'}
              </label>
              <input
                type="number"
                min={5}
                max={200}
                value={rateLimitMax}
                onChange={(e) => setRateLimitMax(e.target.value)}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm font-mono text-[#F5F2EB]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A39F96] mb-1">
                {language === 'ar' ? 'مدة جلسة الإدارة (بالساعات)' : 'Admin Session TTL (Hours)'}
              </label>
              <input
                type="number"
                min={1}
                max={72}
                value={adminSessionHours}
                onChange={(e) => setAdminSessionHours(e.target.value)}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm font-mono text-[#F5F2EB]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A39F96] mb-1">
                {language === 'ar' ? 'مدة تذكر العميل (بالأيام)' : 'Customer Remember-Me TTL (Days)'}
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={customerSessionDays}
                onChange={(e) => setCustomerSessionDays(e.target.value)}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3 py-2 text-sm font-mono text-[#F5F2EB]"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#F5F2EB] cursor-pointer">
            <input
              type="checkbox"
              checked={requireAdminPin}
              onChange={(e) => setRequireAdminPin(e.target.checked)}
              className="accent-[#D4AF37]"
            />
            <span>
              {language === 'ar'
                ? 'فرض رمز الحماية الثانوي للإدارة (ADMIN_SECURITY_PIN)'
                : 'Require Secondary Admin Security PIN (when ADMIN_SECURITY_PIN env var is set)'}
            </span>
          </label>

          {msg && <p className="text-xs text-emerald-400">{msg}</p>}
          {err && <p className="text-xs text-red-400">{err}</p>}

          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766]"
          >
            {language === 'ar' ? 'حفظ سياسات الأمان' : 'Save Security Policy'}
          </button>
        </form>
      </div>
    );
  }

  // Activity Logs mode
  const filteredLogs =
    logFilter === 'all'
      ? activityLogs
      : activityLogs.filter((l) => l.severity === logFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-[#F5F2EB]">
            {language === 'ar'
              ? 'سجل النشاطات والأمان (المدير العام فقط)'
              : 'Privileged Activity & Security Audit Logs'}
          </h2>
        </div>

        <div className="flex gap-2">
          {(['all', 'security', 'warning', 'info'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setLogFilter(sev)}
              className={`px-3 py-1.5 text-xs font-mono uppercase rounded border ${
                logFilter === sev
                  ? 'bg-[#D4AF37] text-[#080808] border-[#D4AF37]'
                  : 'bg-[#121212] text-[#A39F96] border-white/10'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        <div className="bg-[#121212] border border-white/10 rounded-lg p-8 text-center text-sm text-[#A39F96]">
          {language === 'ar' ? 'لا توجد سجلات مطابقة.' : 'No matching audit entries.'}
        </div>
      ) : (
        <div className="bg-[#121212] border border-white/10 rounded-lg overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-white/10 text-[#A39F96]">
              <tr>
                <th className="p-3.5 text-start">Time</th>
                <th className="p-3.5 text-start">Severity</th>
                <th className="p-3.5 text-start">Action</th>
                <th className="p-3.5 text-start">Actor</th>
                <th className="p-3.5 text-start">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredLogs.map((log) => (
                <tr key={log.id}>
                  <td className="p-3.5 font-mono text-[#A39F96] whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="p-3.5 font-mono">
                    <span
                      className={
                        log.severity === 'security'
                          ? 'text-red-400 inline-flex items-center gap-1'
                          : log.severity === 'warning'
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                      }
                    >
                      {log.severity === 'security' && (
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {log.severity}
                    </span>
                  </td>
                  <td className="p-3.5 font-mono text-[#D4AF37]">{log.action}</td>
                  <td className="p-3.5 text-[#F5F2EB]">
                    {log.actorName}{' '}
                    <span className="font-mono text-[#A39F96]">({log.actorRole})</span>
                  </td>
                  <td className="p-3.5 text-[#A39F96]">{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
