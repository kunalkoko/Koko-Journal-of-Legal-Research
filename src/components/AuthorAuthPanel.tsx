import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useJournal, type OtpRequestResult } from '../context/JournalContext';
import {
  formatAuthError,
  isValidEmail,
  validateEmailSignInInput,
  validateRegistrationInput,
} from '../utils/journalLogic';

/**
 * Non-blocking email verification banner shown inside Portal for password-registered
 * accounts that have not yet verified their email address with a 6-digit code.
 */
export function EmailVerificationNotice() {
  const { user, requestEmailOtp, verifyEmailOtp } = useJournal();
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<'idle' | 'code'>('idle');
  const [code, setCode] = useState('');
  const [otpMeta, setOtpMeta] = useState<OtpRequestResult | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  if (!user || user.emailVerified || user.role === 'owner') return null;

  return (
    <div className="bg-[#F4F3EE] border border-[#C5A34E] px-5 py-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-[#0B1F3A]">
          <Mail className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Verify Your Email Address:</strong> Your JNLR Author Account ({user.email}) is
            active. Confirm your email address with a 6-digit code to ensure smooth editorial
            correspondence.
          </p>
        </div>
        {step === 'idle' && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setError('');
              setNotice('');
              setBusy(true);
              try {
                const res = await requestEmailOtp({ email: user.email });
                setOtpMeta(res);
                setStep('code');
                setNotice(
                  res.smtpConfigured
                    ? `A 6-digit verification code was sent to ${user.email}.`
                    : `Verification code generated for ${user.email}.`
                );
              } catch (err) {
                setError(formatAuthError(err));
              } finally {
                setBusy(false);
              }
            }}
            className="px-3.5 py-1.5 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50] disabled:opacity-60 shrink-0"
          >
            {busy ? 'Sending...' : 'Send Verification Code'}
          </button>
        )}
      </div>

      {step === 'code' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setError('');
            setBusy(true);
            try {
              await verifyEmailOtp({ email: user.email, code });
              setNotice('Email verified successfully.');
              setStep('idle');
            } catch (err) {
              setError(formatAuthError(err));
            } finally {
              setBusy(false);
            }
          }}
          className="flex flex-wrap items-center gap-2.5 pt-1"
        >
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="6-digit code"
            className="w-36 px-3 py-1.5 bg-white border border-[#D9D5C9] text-xs font-mono tracking-widest focus:outline-none focus:border-[#0B1F3A]"
            required
          />
          <button
            type="submit"
            disabled={busy || code.length !== 6}
            className="px-3.5 py-1.5 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50] disabled:opacity-60"
          >
            {busy ? 'Verifying...' : 'Confirm Code'}
          </button>
          {otpMeta && !otpMeta.smtpConfigured && otpMeta.previewCode && (
            <span className="text-xs text-[#8B6914] font-mono">
              SMTP not configured — Preview code: <strong>{otpMeta.previewCode}</strong>
            </span>
          )}
        </form>
      )}

      {notice && <p className="text-xs text-emerald-800">{notice}</p>}
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}

type AuthTabMode = 'otp' | 'signin' | 'register';

interface AuthorAuthPanelProps {
  heading?: string;
  description?: string;
  defaultTab?: 'otp' | 'register' | 'signin';
  initialName?: string;
  initialEmail?: string;
  initialBio?: string;
  compact?: boolean;
  onAuthenticated?: () => void;
}

export function AuthorAuthPanel({
  heading = 'Sign In or Register with Email',
  description = 'Use your email address to sign in or register a free JurisNova Law Review (JNLR) Author Account. Every registered author receives private access to their personal Author Dashboard.',
  defaultTab = 'otp',
  initialName = '',
  initialEmail = '',
  initialBio = '',
  onAuthenticated,
}: AuthorAuthPanelProps) {
  const {
    requestEmailOtp,
    verifyEmailOtp,
    signInEmail,
    registerEmailAccount,
    requestPasswordReset,
    confirmPasswordReset,
  } = useJournal();

  const [tab, setTab] = useState<AuthTabMode>(defaultTab);

  // Shared fields
  const [fullName, setFullName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [publisherBio, setPublisherBio] = useState(initialBio);

  // OTP state
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpMeta, setOtpMeta] = useState<OtpRequestResult | null>(null);

  // Password reset state
  const [showResetFlow, setShowResetFlow] = useState(false);
  const [resetRequested, setResetRequested] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [resetMeta, setResetMeta] = useState<OtpRequestResult | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [authError, setAuthError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const resetFeedback = () => {
    setAuthError('');
    setStatusMessage('');
    setFieldErrors({});
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();

    const cleanEmail = email.trim();
    if (!isValidEmail(cleanEmail)) {
      setFieldErrors({ email: 'Enter a valid email address.' });
      return;
    }

    setBusy(true);
    try {
      const res = await requestEmailOtp({
        email: cleanEmail,
        fullName: fullName.trim() || undefined,
        publisherBio: publisherBio.trim() || undefined,
      });
      setOtpMeta(res);
      setOtpRequested(true);
      setOtpCode('');
      setStatusMessage(
        res.smtpConfigured
          ? `A 6-digit verification code has been emailed to ${cleanEmail}. Enter it below within ${res.expiresInMinutes} minutes.`
          : `Verification code generated for ${cleanEmail}. Enter the 6-digit code below to ${res.isNewAccount ? 'create your Author Account' : 'sign in'}.`
      );
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();

    if (!/^\d{6}$/.test(otpCode.trim())) {
      setFieldErrors({ otpCode: 'Enter the 6-digit verification code.' });
      return;
    }

    setBusy(true);
    try {
      await verifyEmailOtp({ email: email.trim(), code: otpCode.trim() });
      setStatusMessage('Signed in successfully! Opening your Author Dashboard...');
      onAuthenticated?.();
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();

    const validation = validateRegistrationInput({
      fullName,
      email,
      password,
      confirmPassword,
      publisherBio,
    });
    setFieldErrors(validation.errors);
    if (!validation.valid) return;

    setBusy(true);
    try {
      await registerEmailAccount({
        fullName,
        email,
        password,
        publisherBio,
      });
      setStatusMessage(
        'Author account registered and signed in! You now have full access to your personal Author Dashboard.'
      );
      onAuthenticated?.();
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();

    const validation = validateEmailSignInInput({ email, password });
    setFieldErrors(validation.errors);
    if (!validation.valid) return;

    setBusy(true);
    try {
      await signInEmail(email, password);
      setStatusMessage('Signed in successfully.');
      onAuthenticated?.();
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRequestReset = async () => {
    resetFeedback();
    const cleanEmail = email.trim();
    if (!isValidEmail(cleanEmail)) {
      setFieldErrors({ email: 'Enter your registered email address first.' });
      return;
    }

    setBusy(true);
    try {
      const res = await requestPasswordReset(cleanEmail);
      setResetMeta(res);
      setResetRequested(true);
      setResetCode('');
      setNewResetPassword('');
      setStatusMessage(
        res.smtpConfigured
          ? `A 6-digit password reset code was sent to ${cleanEmail}.`
          : `Password reset code generated for ${cleanEmail}.`
      );
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();

    if (!/^\d{6}$/.test(resetCode.trim())) {
      setFieldErrors({ resetCode: 'Enter the 6-digit reset code.' });
      return;
    }
    if (newResetPassword.length < 6) {
      setFieldErrors({ newResetPassword: 'New password must be at least 6 characters.' });
      return;
    }

    setBusy(true);
    try {
      await confirmPasswordReset({
        email: email.trim(),
        code: resetCode.trim(),
        newPassword: newResetPassword,
      });
      setStatusMessage('Password updated and signed in successfully.');
      setShowResetFlow(false);
      setResetRequested(false);
      onAuthenticated?.();
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white border border-[#0B1F3A]/25 shadow-sm overflow-hidden">
      {/* Institutional Navy Header Strip */}
      <div className="bg-[#0B1F3A] text-white px-6 py-5 space-y-1.5">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#C5A34E] font-semibold">
          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          JNLR Email Author Authentication
        </div>
        <h2 className="font-serif text-xl sm:text-2xl font-semibold text-white leading-snug">
          {heading}
        </h2>
        <p className="text-xs text-[#CBD5E1] leading-relaxed">{description}</p>
      </div>

      <div className="p-6 space-y-5 bg-[#FBFBF9]">
        {/* Mode Switcher */}
        <div
          role="tablist"
          aria-label="Email authentication method"
          className="grid grid-cols-3 border border-[#D9D5C9] bg-white p-1 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'otp'}
            onClick={() => {
              setTab('otp');
              setShowResetFlow(false);
              resetFeedback();
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold transition-colors ${
              tab === 'otp'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-[#475569] hover:text-[#0B1F3A]'
            }`}
          >
            <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Email Code</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'signin'}
            onClick={() => {
              setTab('signin');
              setShowResetFlow(false);
              resetFeedback();
            }}
            className={`py-2 px-2 text-xs font-semibold transition-colors ${
              tab === 'signin'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-[#475569] hover:text-[#0B1F3A]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'register'}
            onClick={() => {
              setTab('register');
              setShowResetFlow(false);
              resetFeedback();
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold transition-colors ${
              tab === 'register'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-[#475569] hover:text-[#0B1F3A]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Register</span>
          </button>
        </div>

        {authError && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-xs text-red-900 leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{authError}</span>
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="bg-[#F4F3EE] border border-[#C5A34E] p-3.5 flex items-start gap-2.5 text-xs text-[#0B1F3A] leading-relaxed"
          >
            <CheckCircle2 className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* TAB 1: Passwordless Email OTP (Login or Register with Email only) */}
        {tab === 'otp' && (
          <div className="space-y-4">
            {!otpRequested ? (
              <form onSubmit={handleRequestOtp} className="space-y-3.5" noValidate>
                <p className="text-xs text-[#475569] leading-relaxed">
                  Enter your email address to receive a one-time 6-digit verification code. Works
                  seamlessly for both new author registration and returning authors — no external
                  account required.
                </p>

                <div>
                  <label
                    htmlFor="auth-otp-email"
                    className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                  >
                    Email Address *
                  </label>
                  <input
                    id="auth-otp-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="author@university.edu"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                  {fieldErrors.email && (
                    <p className="text-xs text-red-700 mt-1">{fieldErrors.email}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="auth-otp-name"
                    className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                  >
                    Author Full Name (Optional for new accounts)
                  </label>
                  <input
                    id="auth-otp-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Adv. Priya Nair"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 px-5 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50] disabled:opacity-60 transition-colors"
                >
                  {busy ? 'Sending Verification Code...' : 'Send 6-Digit Email Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4" noValidate>
                {otpMeta && !otpMeta.smtpConfigured && otpMeta.previewCode && (
                  <div className="bg-[#FFFBEB] border border-[#C5A34E] p-3.5 space-y-1 text-xs text-[#0B1F3A]">
                    <p className="font-semibold text-[#8B6914]">
                      Preview Verification Code (SMTP Not Configured)
                    </p>
                    <p className="leading-relaxed">
                      Live outbound email delivery requires SMTP environment settings (
                      <span className="font-mono">SMTP_HOST</span>,{' '}
                      <span className="font-mono">SMTP_USER</span>,{' '}
                      <span className="font-mono">SMTP_PASS</span>). Use this temporary verification
                      code to complete sign-in now:
                    </p>
                    <p className="font-mono text-lg font-bold tracking-[0.25em] text-[#0B1F3A] pt-1">
                      {otpMeta.previewCode}
                    </p>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-otp-code"
                    className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                  >
                    Enter 6-Digit Code Sent to {email.trim()} *
                  </label>
                  <input
                    id="auth-otp-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#D9D5C9] text-base font-mono tracking-[0.3em] text-center focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                  {fieldErrors.otpCode && (
                    <p className="text-xs text-red-700 mt-1">{fieldErrors.otpCode}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpRequested(false);
                      setOtpCode('');
                      setOtpMeta(null);
                      resetFeedback();
                    }}
                    className="text-[#475569] hover:text-[#0B1F3A] underline underline-offset-4"
                  >
                    Change email address
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRequestOtp}
                    className="text-[#0B1F3A] hover:text-[#8B6914] font-medium underline underline-offset-4"
                  >
                    Resend 6-digit code
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 px-5 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50] disabled:opacity-60 transition-colors"
                >
                  {busy ? 'Verifying Code...' : 'Verify & Open Author Dashboard'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* TAB 2: Email + Password Sign In & Reset */}
        {tab === 'signin' && (
          <div className="space-y-4">
            <form onSubmit={handleEmailSignInSubmit} className="space-y-3.5" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="auth-login-email"
                    className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                  >
                    Email Address *
                  </label>
                  <input
                    id="auth-login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="author@university.edu"
                    className="w-full px-3 py-2 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                  {fieldErrors.email && (
                    <p className="text-xs text-red-700 mt-1">{fieldErrors.email}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="auth-login-password"
                    className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                  >
                    Password *
                  </label>
                  <input
                    id="auth-login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3 py-2 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                  {fieldErrors.password && (
                    <p className="text-xs text-red-700 mt-1">{fieldErrors.password}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowResetFlow((v) => !v);
                    setResetRequested(false);
                    setAuthError('');
                  }}
                  className="inline-flex items-center gap-1.5 text-[#0B1F3A] hover:text-[#8B6914] underline underline-offset-4 font-medium"
                >
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                  Forgot Password?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('otp');
                    resetFeedback();
                  }}
                  className="text-[#475569] hover:text-[#0B1F3A]"
                >
                  Prefer passwordless Email Code &rarr;
                </button>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-5 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50] disabled:opacity-60 transition-colors"
              >
                {busy ? 'Signing In...' : 'Sign In with Email'}
              </button>
            </form>

            {showResetFlow && (
              <div className="bg-[#F4F3EE] border border-[#D9D5C9] p-4 space-y-3">
                <p className="text-xs font-semibold text-[#0B1F3A]">
                  Reset Password via Email Code
                </p>
                {!resetRequested ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-[#334155]">
                      Send a 6-digit password reset code to{' '}
                      <strong className="text-[#0B1F3A]">
                        {email.trim() || 'your email address above'}
                      </strong>
                      .
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRequestReset}
                      className="px-3.5 py-2 bg-[#8B6914] text-white text-xs font-semibold hover:bg-[#755710] disabled:opacity-60 whitespace-nowrap"
                    >
                      Send Reset Code
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleConfirmReset} className="space-y-3" noValidate>
                    {resetMeta && !resetMeta.smtpConfigured && resetMeta.previewCode && (
                      <p className="text-xs text-[#8B6914] font-mono bg-white border border-[#C5A34E] px-3 py-2">
                        SMTP not configured — Preview reset code:{' '}
                        <strong>{resetMeta.previewCode}</strong>
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="auth-reset-code"
                          className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                        >
                          6-Digit Reset Code *
                        </label>
                        <input
                          id="auth-reset-code"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={resetCode}
                          onChange={(e) =>
                            setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                          placeholder="000000"
                          className="w-full px-3 py-2 bg-white border border-[#D9D5C9] text-sm font-mono tracking-widest focus:outline-none focus:border-[#0B1F3A]"
                        />
                        {fieldErrors.resetCode && (
                          <p className="text-xs text-red-700 mt-1">{fieldErrors.resetCode}</p>
                        )}
                      </div>
                      <div>
                        <label
                          htmlFor="auth-reset-new-pw"
                          className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                        >
                          New Password (min 6 chars) *
                        </label>
                        <input
                          id="auth-reset-new-pw"
                          type="password"
                          value={newResetPassword}
                          onChange={(e) => setNewResetPassword(e.target.value)}
                          placeholder="Choose a new password"
                          className="w-full px-3 py-2 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                        />
                        {fieldErrors.newResetPassword && (
                          <p className="text-xs text-red-700 mt-1">
                            {fieldErrors.newResetPassword}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50] disabled:opacity-60"
                    >
                      {busy ? 'Updating Password...' : 'Update Password & Sign In'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Email + Password Author Registration */}
        {tab === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="auth-reg-name"
                  className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                >
                  Author Full Name *
                </label>
                <input
                  id="auth-reg-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Adv. Priya Nair"
                  className="w-full px-3 py-2 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                  required
                />
                {fieldErrors.fullName && (
                  <p className="text-xs text-red-700 mt-1">{fieldErrors.fullName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="auth-reg-email"
                  className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                >
                  Email Address *
                </label>
                <input
                  id="auth-reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="author@university.edu"
                  className="w-full px-3 py-2 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                  required
                />
                {fieldErrors.email && (
                  <p className="text-xs text-red-700 mt-1">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="auth-reg-password"
                  className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                >
                  Create Password (min 6 chars) *
                </label>
                <input
                  id="auth-reg-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full px-3 py-2 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                  required
                />
                {fieldErrors.password && (
                  <p className="text-xs text-red-700 mt-1">{fieldErrors.password}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="auth-reg-confirm"
                  className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                >
                  Confirm Password *
                </label>
                <input
                  id="auth-reg-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3 py-2 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                  required
                />
                {fieldErrors.confirmPassword && (
                  <p className="text-xs text-red-700 mt-1">{fieldErrors.confirmPassword}</p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-reg-bio"
                className="block text-xs font-semibold text-[#0B1F3A] mb-1"
              >
                Short Author Bio (Optional — saved to your profile)
              </label>
              <textarea
                id="auth-reg-bio"
                rows={2}
                value={publisherBio}
                onChange={(e) => setPublisherBio(e.target.value)}
                placeholder="Briefly describe your academic background, institution, or areas of legal research..."
                className="w-full px-3 py-2 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
              />
              {fieldErrors.publisherBio && (
                <p className="text-xs text-red-700 mt-1">{fieldErrors.publisherBio}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-5 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50] disabled:opacity-60 transition-colors"
            >
              {busy ? 'Creating Author Account...' : 'Register JNLR Author Account'}
            </button>
          </form>
        )}

        <p className="text-[11px] text-[#64748B] flex items-center justify-center gap-1.5 text-center pt-1 border-t border-[#E6E3DA]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#8B6914] shrink-0" aria-hidden="true" />
          Private Author Accounts — your manuscripts and correspondence remain visible only to you
          and the editorial desk.
        </p>
      </div>
    </div>
  );
}

interface AuthorAuthModalProps {
  open: boolean;
  onClose: () => void;
  defaultTab?: 'otp' | 'register' | 'signin';
  initialName?: string;
  initialEmail?: string;
  initialBio?: string;
  heading?: string;
  description?: string;
}

export function AuthorAuthModal({
  open,
  onClose,
  defaultTab = 'otp',
  initialName = '',
  initialEmail = '',
  initialBio = '',
  heading = 'Sign In or Register — JNLR Author Account',
  description = 'Authenticate using a 6-digit email verification code or email & password to submit legal manuscripts, upload PDF or Word documents, and track editorial decisions.',
}: AuthorAuthModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Author sign in or registration"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071324]/75 p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-xl my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute top-3.5 right-3.5 z-10 p-1.5 text-white/80 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
        <AuthorAuthPanel
          defaultTab={defaultTab}
          heading={heading}
          description={description}
          initialName={initialName}
          initialEmail={initialEmail}
          initialBio={initialBio}
          onAuthenticated={onClose}
        />
      </div>
    </div>
  );
}
