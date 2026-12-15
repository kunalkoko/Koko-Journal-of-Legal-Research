import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { useJournal, type OwnerStatusResult } from '../context/JournalContext';
import { formatAuthError, isValidEmail } from '../utils/journalLogic';
import type { RoutePage } from './Layout';

interface OwnerAccessPageProps {
  onNavigate: (page: RoutePage) => void;
}

export function OwnerAccessPage({ onNavigate }: OwnerAccessPageProps) {
  const { user, isAdmin, getOwnerStatus, setupOwnerAccount, loginOwnerAccount } = useJournal();
  const [status, setStatus] = useState<OwnerStatusResult | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('Kunal Koko');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await getOwnerStatus();
        if (active) setStatus(res);
      } catch (err) {
        if (active) setError(formatAuthError(err));
      } finally {
        if (active) setLoadingStatus(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [getOwnerStatus]);

  if (user && isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-[#0B1F3A]/25 p-8 space-y-5">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#8B6914] font-semibold">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            Verified Founder Session Active
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-[#0B1F3A] font-semibold">
            JurisNova Law Review — Private Founder Console
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            Signed in as <strong className="text-[#0B1F3A]">{user.displayName}</strong> (
            <span className="font-mono text-xs">{user.email}</span>) with verified Founder
            authority.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('portal')}
            className="w-full py-3 px-5 bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#132C50] transition-colors"
          >
            Open Private Founder Control Panel
          </button>
        </div>
      </div>
    );
  }

  const isFirstRunSetup = Boolean(status && !status.configured && !status.envManaged);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!isValidEmail(email)) {
      setError('Enter a valid Owner email address.');
      return;
    }

    if (isFirstRunSetup) {
      if (password.length < 10) {
        setError('Owner password must be at least 10 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Owner passwords do not match.');
        return;
      }
      setBusy(true);
      try {
        await setupOwnerAccount({
          email: email.trim(),
          displayName: displayName.trim() || 'Kunal Koko',
          password,
        });
        setNotice('Owner account activated and permanently locked to this verified credential.');
        onNavigate('portal');
      } catch (err) {
        setError(formatAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!password) {
      setError('Enter the Owner password.');
      return;
    }

    setBusy(true);
    try {
      await loginOwnerAccount({ email: email.trim(), password });
      setNotice('Owner session verified.');
      onNavigate('portal');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-16">
      <div className="bg-white border border-[#0B1F3A]/25 shadow-sm overflow-hidden">
        <div className="bg-[#06101F] text-white px-7 py-6 space-y-1.5 border-b-2 border-[#C8A24A]">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#E2C77E] font-semibold">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            Private Founder &amp; Publisher Access
          </div>
          <h1 className="font-serif text-2xl font-semibold text-white">
            {loadingStatus
              ? 'Verifying Founder Access...'
              : isFirstRunSetup
                ? 'One-Time Founder Activation — Kunal Koko'
                : 'Founder Sign-In — JurisNova Law Review'}
          </h1>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">
            {isFirstRunSetup
              ? 'Activate the permanent Founder account for Kunal Koko using the designated Founder email. Upon activation, you are automatically assigned Founder privileges and logged directly into the Founder Control Panel — public setup then closes permanently.'
              : 'Restricted strictly to the Founder & Publisher (Kunal Koko) of JurisNova Law Review (JNLR). All governance and publication approval APIs are enforced server-side.'}
          </p>
        </div>

        <div className="p-7 bg-[#FBFBF9] space-y-5">
          {error && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-xs text-red-900"
            >
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="bg-[#F4F3EE] border border-[#C5A34E] p-3.5 flex items-start gap-2.5 text-xs text-[#0B1F3A]"
            >
              <CheckCircle2 className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          {!loadingStatus && (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {isFirstRunSetup && (
                <div>
                  <label
                    htmlFor="owner-display-name"
                    className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                  >
                    Founder &amp; Publisher Name *
                  </label>
                  <input
                    id="owner-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="owner-email"
                  className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                >
                  Owner Email Address *
                </label>
                <input
                  id="owner-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter verified owner email"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="owner-password"
                  className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                >
                  {isFirstRunSetup ? 'Create Owner Password (min 10 characters) *' : 'Owner Password *'}
                </label>
                <input
                  id="owner-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isFirstRunSetup ? 'At least 10 characters' : 'Enter Owner password'}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                  required
                />
              </div>

              {isFirstRunSetup && (
                <div>
                  <label
                    htmlFor="owner-confirm-password"
                    className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                  >
                    Confirm Owner Password *
                  </label>
                  <input
                    id="owner-confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter Owner password"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 px-5 bg-[#06101F] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#112645] disabled:opacity-60 transition-colors"
              >
                {busy
                  ? 'Authenticating...'
                  : isFirstRunSetup
                    ? 'Activate Permanent Founder Account'
                    : 'Sign In to Founder Control Panel'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
