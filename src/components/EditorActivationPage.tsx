import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  useJournal,
  type EditorActivationPreview,
} from '../context/JournalContext';
import {
  EDITOR_PERMISSION_LABELS,
  getRoleDisplayLabel,
} from '../utils/journalLogic';
import type { RoutePage } from './Layout';

interface EditorActivationPageProps {
  initialToken?: string;
  onNavigate: (page: RoutePage) => void;
}

export function EditorActivationPage({
  initialToken = '',
  onNavigate,
}: EditorActivationPageProps) {
  const { verifyEditorActivationToken, completeEditorActivation } = useJournal();

  const [tokenInput, setTokenInput] = useState(initialToken);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [preview, setPreview] = useState<EditorActivationPreview | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [activating, setActivating] = useState(false);
  const [activateError, setActivateError] = useState('');
  const [activated, setActivated] = useState(false);

  const runVerification = async (tok: string) => {
    const cleaned = tok.trim();
    if (!cleaned) {
      setVerifyError('Please enter your one-time editorial activation token.');
      return;
    }
    setVerifying(true);
    setVerifyError('');
    setPreview(null);
    try {
      const res = await verifyEditorActivationToken(cleaned);
      setPreview(res);
    } catch (err) {
      setVerifyError(
        err instanceof Error
          ? err.message
          : 'This activation link is invalid, expired, or has already been used.'
      );
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    if (initialToken && initialToken.trim().length >= 16) {
      setTokenInput(initialToken.trim());
      void runVerification(initialToken.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialToken]);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setActivateError('');

    if (password.length < 8) {
      setActivateError('Please choose a strong password of at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setActivateError('Password confirmation does not match.');
      return;
    }

    setActivating(true);
    try {
      await completeEditorActivation({ token: tokenInput.trim(), password });
      setActivated(true);
    } catch (err) {
      setActivateError(
        err instanceof Error
          ? err.message
          : 'Unable to complete editor activation. Please request a fresh invitation from the Founder.'
      );
    } finally {
      setActivating(false);
    }
  };

  return (
    <div className="bg-[#FAF9F5] min-h-screen">
      <section className="bg-[#06101F] text-white border-b-2 border-[#C8A24A]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <p className="text-[11px] uppercase tracking-[0.26em] text-[#E6CE8A] font-semibold mb-2">
            JurisNova Law Review · Secure Editorial Onboarding
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-white">
            Activate Editorial Account
          </h1>
          <p className="mt-3 text-sm text-slate-300 max-w-2xl leading-relaxed">
            Editorial privileges at JurisNova Law Review are activated exclusively after Founder
            approval and one-time invitation verification. Complete your password setup below to
            access your permission-scoped Editor Dashboard.
          </p>
        </div>
      </section>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        {activated ? (
          <div className="bg-white border border-[#D6D2C4] shadow-sm p-8 text-center">
            <div className="w-14 h-14 mx-auto bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-700" />
            </div>
            <h2 className="font-serif text-2xl font-semibold text-[#0B1F3A] mt-4">
              Editorial Account Activated
            </h2>
            <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto leading-relaxed">
              Your JurisNova Law Review editorial credentials are now active and you are signed in.
              Your one-time invitation link has been permanently invalidated.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('portal')}
                className="px-6 py-3 bg-[#0B1F3A] hover:bg-[#143054] text-white text-xs font-semibold uppercase tracking-[0.16em] transition-colors"
              >
                Open Editor Dashboard
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-[#D6D2C4] shadow-sm p-6 sm:p-8 space-y-6">
            {/* Step 1: Verify Token */}
            {!preview && (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 border-b border-[#E6E2D6] pb-3">
                  <KeyRound className="w-5 h-5 text-[#9B7729]" />
                  <h2 className="font-serif text-xl font-semibold text-[#0B1F3A]">
                    Verify One-Time Invitation Token
                  </h2>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Open the activation link emailed to you upon Founder approval, or paste your
                  one-time activation token below.
                </p>

                {verifyError && (
                  <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{verifyError}</span>
                  </div>
                )}

                <div className="space-y-3">
                  <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#0B1F3A]">
                    Activation Token
                  </label>
                  <input
                    type="text"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="Paste your one-time activation token"
                    className="w-full px-3.5 py-2.5 border border-[#CFCAC0] bg-[#FAF9F5] font-mono text-xs text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                  />
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => void runVerification(tokenInput)}
                    className="px-5 py-2.5 bg-[#0B1F3A] hover:bg-[#143054] text-white text-xs font-semibold uppercase tracking-[0.14em] transition-colors disabled:opacity-60"
                  >
                    {verifying ? 'Verifying Invitation...' : 'Verify Invitation'}
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: Confirmed Invitation + Password Setup */}
            {preview && (
              <form onSubmit={handleActivate} className="space-y-5">
                <div className="bg-[#FAF9F5] border border-[#D6D2C4] p-5 space-y-2.5">
                  <div className="flex items-center gap-2 text-emerald-800 text-xs font-semibold uppercase tracking-[0.14em]">
                    <ShieldCheck className="w-4 h-4" />
                    Founder Approval Verified
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 pt-1">
                    <p>
                      <strong className="text-[#0B1F3A]">Candidate:</strong> {preview.applicantName}
                    </p>
                    <p>
                      <strong className="text-[#0B1F3A]">Email:</strong> {preview.applicantEmail}
                    </p>
                    <p>
                      <strong className="text-[#0B1F3A]">Reference:</strong>{' '}
                      <span className="font-mono">{preview.trackingRef}</span>
                    </p>
                    <p>
                      <strong className="text-[#0B1F3A]">Assigned Role:</strong>{' '}
                      {getRoleDisplayLabel(preview.assignedRole)}
                    </p>
                  </div>
                  {preview.assignedPermissions.length > 0 && (
                    <div className="pt-2 border-t border-[#E6E2D6]">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                        Assigned Editorial Permissions
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {preview.assignedPermissions.map((perm) => (
                          <span
                            key={perm}
                            className="px-2.5 py-0.5 bg-[#0B1F3A] text-[#F1DFAD] text-[11px] font-medium"
                          >
                            {EDITOR_PERMISSION_LABELS[perm] || perm}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-[#E6E2D6] pt-4 space-y-4">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#9B7729]" />
                    <h3 className="font-serif text-lg font-semibold text-[#0B1F3A]">
                      Set Your Editorial Password
                    </h3>
                  </div>

                  {activateError && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs">
                      {activateError}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                      New Password (Minimum 8 Characters)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter a strong password"
                      className="w-full px-3.5 py-2.5 border border-[#CFCAC0] bg-[#FAF9F5] text-sm text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full px-3.5 py-2.5 border border-[#CFCAC0] bg-[#FAF9F5] text-sm text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={activating}
                    className="w-full py-3 bg-[#0B1F3A] hover:bg-[#143054] text-white text-xs font-semibold uppercase tracking-[0.16em] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <UserCheck className="w-4 h-4 text-[#E6CE8A]" />
                    {activating ? 'Activating Account...' : 'Complete Activation & Open Dashboard'}
                  </button>
                </div>
              </form>
            )}

            <div className="border-t border-[#E6E2D6] pt-4 flex items-center justify-between text-xs text-slate-500">
              <button
                type="button"
                onClick={() => onNavigate('apply-editor')}
                className="text-[#0B1F3A] hover:text-[#9B7729] underline underline-offset-4"
              >
                Apply for Editorial Position
              </button>
              <button
                type="button"
                onClick={() => onNavigate('portal')}
                className="text-[#0B1F3A] hover:text-[#9B7729] underline underline-offset-4"
              >
                Author &amp; Editorial Sign-In
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
