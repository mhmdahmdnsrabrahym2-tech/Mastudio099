import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';

export function RegisterPage() {
  const { language, t } = useLanguage();
  const { signInWithGoogle, registerWithCredentials } = useAuth();
  const navigate = useNavigate();

  const [method, setMethod] = useState<'email' | 'phone'>('email');
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      const { redirectTo } = await signInWithGoogle();
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await registerWithCredentials({
        displayName: name,
        email: method === 'email' ? email : undefined,
        phone: method === 'phone' ? phone : undefined,
        password,
        company,
      });
      navigate(result.redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-14">
      <div className="bg-[#121212] border border-white/10 rounded-lg p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-mono text-[#D4AF37]">MA BUILDING · CUSTOMER PORTAL</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5F2EB]">
            {t.auth.registerTitle}
          </h1>
          <p className="text-xs text-[#A39F96] leading-relaxed">{t.auth.registerSubtitle}</p>
        </div>

        {/* Email OR Phone registration toggle */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-[#080808] border border-white/10 rounded-md">
          <button
            type="button"
            onClick={() => {
              setMethod('email');
              setError('');
            }}
            className={`py-2 px-3 text-xs font-medium rounded transition-colors ${
              method === 'email'
                ? 'bg-[#D4AF37] text-[#080808] font-semibold'
                : 'text-[#A39F96] hover:text-[#F5F2EB]'
            }`}
          >
            {t.auth.regMethodEmail}
          </button>
          <button
            type="button"
            onClick={() => {
              setMethod('phone');
              setError('');
            }}
            className={`py-2 px-3 text-xs font-medium rounded transition-colors ${
              method === 'phone'
                ? 'bg-[#D4AF37] text-[#080808] font-semibold'
                : 'text-[#A39F96] hover:text-[#F5F2EB]'
            }`}
          >
            {t.auth.regMethodPhone}
          </button>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-xs font-medium text-[#F5F2EB] mb-1.5">
              {t.auth.nameLabel}
            </label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div>
            <label htmlFor="reg-company" className="block text-xs font-medium text-[#F5F2EB] mb-1.5">
              {t.auth.companyLabel}
            </label>
            <input
              id="reg-company"
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          {method === 'email' ? (
            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-[#F5F2EB] mb-1.5">
                {t.auth.emailLabel}
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="reg-phone" className="block text-xs font-medium text-[#F5F2EB] mb-1.5">
                {t.auth.phoneLabel}
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                placeholder={t.auth.phonePlaceholder}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2.5 text-sm font-mono text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}

          <div>
            <label htmlFor="reg-password" className="block text-xs font-medium text-[#F5F2EB] mb-1.5">
              {t.auth.passwordLabel}
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`w-full bg-[#080808] border border-white/15 rounded-md py-2.5 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37] ${
                  language === 'ar' ? 'pl-10 pr-3.5' : 'pr-10 pl-3.5'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                className={`absolute top-1/2 -translate-y-1/2 p-1 text-[#A39F96] hover:text-[#D4AF37] ${
                  language === 'ar' ? 'left-2.5' : 'right-2.5'
                }`}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-400 bg-red-950/30 border border-red-500/30 rounded-md p-3">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] transition-colors disabled:opacity-50"
          >
            {loading ? '...' : t.auth.registerSubmit}
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-white/10" />
          <span className="px-3 text-xs text-[#A39F96]">
            {language === 'ar' ? 'أو' : 'or'}
          </span>
          <div className="flex-grow border-t border-white/10" />
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="w-full py-2.5 px-4 text-sm font-medium text-[#F5F2EB] border border-white/20 rounded-md hover:border-[#D4AF37] transition-colors"
        >
          {t.auth.googleBtn}
        </button>

        <p className="text-xs text-[#A39F96] text-center">
          {language === 'ar' ? 'لديك حساب بالفعل؟ ' : 'Already registered? '}
          <Link to="/login" className="text-[#D4AF37] hover:underline">
            {t.nav.login}
          </Link>
        </p>
      </div>
    </div>
  );
}
