import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { PinRequiredError, useAuth } from '../contexts/AuthContext';

export function LoginPage() {
  const { language, t } = useLanguage();
  const {
    isAuthenticated,
    role,
    authReady,
    activeDisplayName,
    activeIdentifier,
    loginWithCredentials,
    requestPasswordReset,
    signInWithGoogle,
  } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [needsAdminPin, setNeedsAdminPin] = useState(false);
  const [adminPin, setAdminPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Forgot password inline panel state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotMessage, setForgotMessage] = useState('');

  useEffect(() => {
    if (!authReady || !isAuthenticated || !role) return;
    if (role === 'super_admin') {
      navigate('/admin/dashboard', { replace: true });
    } else if (role === 'assistant_admin') {
      navigate('/assistant/dashboard', { replace: true });
    } else {
      navigate('/account', { replace: true });
    }
  }, [authReady, isAuthenticated, role, navigate]);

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

  const handleCredentialLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await loginWithCredentials({
        identifier,
        password,
        rememberMe,
        adminPin: needsAdminPin ? adminPin : undefined,
      });
      navigate(result.redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof PinRequiredError) {
        setNeedsAdminPin(true);
      }
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setForgotMessage('');
    setLoading(true);
    try {
      const msg = await requestPasswordReset(forgotIdentifier);
      setForgotMessage(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit reset request.');
    } finally {
      setLoading(false);
    }
  };

  if (authReady && isAuthenticated) {
    const dest =
      role === 'super_admin'
        ? '/admin/dashboard'
        : role === 'assistant_admin'
        ? '/assistant/dashboard'
        : '/account';
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-semibold text-[#F5F2EB]">
          {language === 'ar' ? 'أنت مسجل الدخول بالفعل' : 'You are already signed in'}
        </h1>
        <p className="text-sm text-[#A39F96]">
          {activeDisplayName} ({activeIdentifier})
        </p>
        <Link
          to={dest}
          className="inline-block px-5 py-2.5 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md"
        >
          {t.account.dashboardTitle}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-14">
      <div className="bg-[#121212] border border-white/10 rounded-lg p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono text-[#D4AF37]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>MA BUILDING · UNIFIED ACCESS</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5F2EB]">
            {t.auth.loginTitle}
          </h1>
          <p className="text-xs text-[#A39F96] leading-relaxed">{t.auth.loginSubtitle}</p>
        </div>

        {forgotOpen ? (
          <form onSubmit={handleForgotSubmit} className="space-y-4 border-t border-white/10 pt-5">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#F5F2EB]">{t.auth.forgotPasswordTitle}</h2>
              <p className="text-xs text-[#A39F96] leading-relaxed">{t.auth.forgotPasswordDesc}</p>
            </div>
            <div>
              <label htmlFor="forgot-id" className="block text-xs font-medium text-[#F5F2EB] mb-1.5">
                {t.auth.identifierLabel}
              </label>
              <input
                id="forgot-id"
                type="text"
                required
                value={forgotIdentifier}
                onChange={(e) => setForgotIdentifier(e.target.value)}
                placeholder={t.auth.identifierPlaceholder}
                className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2.5 text-sm text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            {forgotMessage && (
              <p className="text-xs text-emerald-400 bg-emerald-950/30 border border-emerald-500/30 rounded-md p-3">
                {forgotMessage}
              </p>
            )}
            {error && (
              <p role="alert" className="text-xs text-red-400 bg-red-950/30 border border-red-500/30 rounded-md p-3">
                {error}
              </p>
            )}
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 px-4 text-xs font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] disabled:opacity-50"
              >
                {t.auth.forgotPasswordSubmit}
              </button>
              <button
                type="button"
                onClick={() => {
                  setForgotOpen(false);
                  setError('');
                  setForgotMessage('');
                }}
                className="py-2.5 px-4 text-xs text-[#A39F96] border border-white/15 rounded-md hover:text-[#F5F2EB]"
              >
                {language === 'ar' ? 'رجوع' : 'Back'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <form onSubmit={handleCredentialLogin} className="space-y-4">
              <div>
                <label htmlFor="login-identifier" className="block text-xs font-medium text-[#F5F2EB] mb-1.5">
                  {t.auth.identifierLabel}
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t.auth.identifierPlaceholder}
                  className="w-full bg-[#080808] border border-white/15 rounded-md px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#A39F96]/60 focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-[#F5F2EB] mb-1.5">
                  {t.auth.passwordLabel}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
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

              {needsAdminPin && (
                <div>
                  <label htmlFor="login-admin-pin" className="block text-xs font-medium text-[#D4AF37] mb-1.5">
                    {t.auth.adminPinLabel}
                  </label>
                  <input
                    id="login-admin-pin"
                    type="password"
                    required
                    value={adminPin}
                    onChange={(e) => setAdminPin(e.target.value)}
                    className="w-full bg-[#080808] border border-[#D4AF37]/50 rounded-md px-3.5 py-2.5 text-sm font-mono text-[#F5F2EB] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-3 text-xs">
                <label className="inline-flex items-center gap-2 text-[#A39F96] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="accent-[#D4AF37] w-3.5 h-3.5"
                  />
                  <span>{t.auth.rememberMe}</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen(true);
                    setForgotIdentifier(identifier);
                    setError('');
                  }}
                  className="text-[#D4AF37] hover:underline"
                >
                  {t.auth.forgotPassword}
                </button>
              </div>

              {error && (
                <p role="alert" className="text-xs text-red-400 bg-red-950/30 border border-red-500/30 rounded-md p-3">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-semibold bg-[#D4AF37] text-[#080808] rounded-md hover:bg-[#E6C766] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>{loading ? '...' : t.auth.loginSubmit}</span>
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
          </>
        )}

        <p className="text-xs text-[#A39F96] text-center">
          {language === 'ar' ? 'ليس لديك حساب؟ ' : "Don't have an account? "}
          <Link to="/register" className="text-[#D4AF37] hover:underline">
            {t.nav.register}
          </Link>
        </p>
      </div>
    </div>
  );
}
