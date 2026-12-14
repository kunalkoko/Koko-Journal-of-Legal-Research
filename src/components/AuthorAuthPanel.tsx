import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useJournal } from '../firebase/journalStore';
import {
  mapFirebaseAuthError,
  validateEmailSignInInput,
  validateRegistrationInput,
} from '../utils/journalLogic';

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29A11.96 11.96 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

/**
 * Non-blocking email verification banner shown inside Portal for Email/Password
 * accounts that have not yet clicked their verification link.
 */
export function EmailVerificationNotice() {
  const { user, resendEmailVerificationLink, refreshVerificationStatus } = useJournal();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  if (!user || user.emailVerified) return null;

  return (
    <div className="bg-[#F4F3EE] border border-[#C5A34E] px-5 py-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-[#0B1F3A]">
          <Mail className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Optional Email Verification:</strong> Your KJLR account ({user.email}) is active
            and ready for manuscript submissions. Verify your inbox link anytime to confirm your
            email address for editorial notifications.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setError('');
              setNotice('');
              setBusy(true);
              try {
                await resendEmailVerificationLink();
                setNotice(`Verification link sent to ${user.email}.`);
              } catch (err) {
                setError(mapFirebaseAuthError(err));
              } finally {
                setBusy(false);
              }
            }}
            className="px-3 py-1.5 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50] disabled:opacity-60"
          >
            Resend Link
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setError('');
              setNotice('');
              setBusy(true);
              try {
                const ok = await refreshVerificationStatus();
                setNotice(
                  ok
                    ? 'Email verified successfully.'
                    : 'Not verified yet — click the link in your inbox, then refresh.'
                );
              } catch (err) {
                setError(mapFirebaseAuthError(err));
              } finally {
                setBusy(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0B1F3A] text-[#0B1F3A] text-xs font-medium hover:bg-white disabled:opacity-60"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>
      {notice && <p className="text-xs text-emerald-800">{notice}</p>}
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}

interface AuthorAuthPanelProps {
  heading?: string;
  description?: string;
  defaultTab?: 'register' | 'signin';
  initialName?: string;
  initialEmail?: string;
  initialBio?: string;
  compact?: boolean;
  onAuthenticated?: () => void;
}

export function AuthorAuthPanel({
  heading = 'Sign In with Google or Register a KJLR Account',
  description = 'Sign in or create a free KJLR Author Account so your manuscripts, tracking IDs, Publisher Bio, peer-review updates, and correspondence stay linked permanently.',
  defaultTab = 'register',
  initialName = '',
  initialEmail = '',
  initialBio = '',
  compact = false,
  onAuthenticated,
}: AuthorAuthPanelProps) {
  const {
    signIn,
    signInEmail,
    registerEmailAccount,
    sendPasswordResetLink,
  } = useJournal();

  const [tab, setTab] = useState<'register' | 'signin'>(defaultTab);
  const [showEmailForm, setShowEmailForm] = useState(true);
  const [showResetPrompt, setShowResetPrompt] = useState(false);
  const [fullName, setFullName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [publisherBio, setPublisherBio] = useState(initialBio);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [authError, setAuthError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setStatusMessage('');
    setBusy(true);
    try {
      await signIn();
      onAuthenticated?.();
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setStatusMessage('');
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
        'Account created and signed in! Your KJLR Author Account is active immediately.'
      );
      onAuthenticated?.();
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setStatusMessage('');
    const validation = validateEmailSignInInput({ email, password });
    setFieldErrors(validation.errors);
    if (!validation.valid) return;

    setBusy(true);
    try {
      await signInEmail(email, password);
      onAuthenticated?.();
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    setAuthError('');
    setStatusMessage('');
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFieldErrors({ email: 'Enter your registered email address first to receive a reset link.' });
      return;
    }
    setFieldErrors({});
    setBusy(true);
    try {
      await sendPasswordResetLink(cleanEmail);
      setStatusMessage(
        `Password reset email sent to ${cleanEmail}. Check your inbox (and spam folder) to choose a new password.`
      );
      setShowResetPrompt(false);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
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
          KJLR Secure Authentication
        </div>
        <h2 className="font-serif text-xl sm:text-2xl font-semibold text-white leading-snug">
          {heading}
        </h2>
        <p className="text-xs text-[#CBD5E1] leading-relaxed">{description}</p>
      </div>

      <div className="p-6 space-y-5 bg-[#FBFBF9]">
        {/* Primary Action: Instant Google Login / Registration */}
        <div className="space-y-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="w-full inline-flex items-center justify-center gap-3 px-5 py-3.5 bg-white border-2 border-[#0B1F3A] text-[#0B1F3A] text-sm font-semibold hover:bg-[#F4F3EE] transition-colors disabled:opacity-60"
          >
            <GoogleMark />
            <span>{busy ? 'Connecting to Google...' : 'Continue with Google (Login or Register)'}</span>
          </button>
          <p className="text-[11px] text-[#64748B] flex items-center justify-center gap-1.5 text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-[#8B6914] shrink-0" aria-hidden="true" />
            Fastest option — automatically signs in existing authors or registers a new KJLR Author Account.
          </p>
        </div>

        {/* Toggle / Divider for Email Registration & Sign-In */}
        <div className="relative flex items-center">
          <div className="flex-grow border-t border-[#D9D5C9]" />
          <button
            type="button"
            onClick={() => setShowEmailForm((prev) => !prev)}
            className="mx-3 text-[11px] uppercase tracking-wider font-semibold text-[#475569] hover:text-[#0B1F3A]"
          >
            {showEmailForm ? 'Or Register / Sign In with Email' : 'Or Register / Sign In with Email ↓'}
          </button>
          <div className="flex-grow border-t border-[#D9D5C9]" />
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

        {(showEmailForm || !compact) && (
          <div className="space-y-4">
            <div
              role="tablist"
              aria-label="Email account authentication mode"
              className="grid grid-cols-2 border border-[#D9D5C9] bg-white p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'register'}
                onClick={() => {
                  setTab('register');
                  setShowResetPrompt(false);
                  setFieldErrors({});
                  setAuthError('');
                }}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold transition-colors ${
                  tab === 'register'
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-[#475569] hover:text-[#0B1F3A]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                Register New Account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'signin'}
                onClick={() => {
                  setTab('signin');
                  setShowResetPrompt(false);
                  setFieldErrors({});
                  setAuthError('');
                }}
                className={`py-2 px-3 text-xs font-semibold transition-colors ${
                  tab === 'signin'
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-[#475569] hover:text-[#0B1F3A]'
                }`}
              >
                Sign In with Email
              </button>
            </div>

            {tab === 'register' ? (
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="auth-reg-name"
                      className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                    >
                      Author / Publisher Full Name *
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
                    Short Author / Publisher Bio (Optional — saved to your profile)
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
                  {busy ? 'Creating Author Account...' : 'Register KJLR Author Account'}
                </button>
              </form>
            ) : (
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
                      setShowResetPrompt((v) => !v);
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
                      setTab('register');
                      setFieldErrors({});
                      setAuthError('');
                    }}
                    className="text-[#475569] hover:text-[#0B1F3A]"
                  >
                    Need an account? Register &rarr;
                  </button>
                </div>

                {showResetPrompt && (
                  <div className="bg-[#F4F3EE] border border-[#D9D5C9] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-[#334155]">
                      Send a Firebase password reset link to{' '}
                      <strong className="text-[#0B1F3A]">{email.trim() || 'your email above'}</strong>.
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handlePasswordReset}
                      className="px-3.5 py-2 bg-[#8B6914] text-white text-xs font-semibold hover:bg-[#755710] disabled:opacity-60 whitespace-nowrap"
                    >
                      Send Reset Email
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-5 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50] disabled:opacity-60 transition-colors"
                >
                  {busy ? 'Signing In...' : 'Sign In with Email'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface AuthorAuthModalProps {
  open: boolean;
  onClose: () => void;
  defaultTab?: 'register' | 'signin';
  initialName?: string;
  initialEmail?: string;
  initialBio?: string;
  heading?: string;
  description?: string;
}

export function AuthorAuthModal({
  open,
  onClose,
  defaultTab = 'register',
  initialName = '',
  initialEmail = '',
  initialBio = '',
  heading = 'Sign In or Register — KJLR Account',
  description = 'Sign in with Google or create a free KJLR account with email and password to submit manuscripts, track reviews, and manage your Publisher Bio.',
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
