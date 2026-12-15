import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, FileUp, Lock, MailCheck, UserCheck } from 'lucide-react';
import { useJournal } from '../context/JournalContext';
import {
  LEGAL_CATEGORIES,
  RESEARCH_VISIBILITY_FEE_INR,
  validateManuscriptSubmission,
  type EmailNotification,
  type Manuscript,
  type PublicationType,
} from '../utils/journalLogic';
import type { RoutePage } from './Layout';
import { AuthorAuthModal, AuthorAuthPanel } from './AuthorAuthPanel';
import { VisibilityOrderCheckout } from './ResearchVisibilitySection';
import { WritingInstructionsSidebar } from './WritingInstructionsSidebar';

interface SubmitPaperPageProps {
  onNavigate: (
    page: RoutePage,
    opts?: {
      category?: string;
      paperId?: string;
      postId?: string;
      openBlogUpload?: boolean;
      query?: string;
      focusOrderForm?: boolean;
    }
  ) => void;
}

export function SubmitPaperPage({ onNavigate }: SubmitPaperPageProps) {
  const { user, userProfile, submitManuscript } = useJournal();

  const [publishingTrack, setPublishingTrack] = useState<'free' | 'paid'>('free');
  const [authorName, setAuthorName] = useState(userProfile?.displayName || user?.displayName || '');
  const [authorEmail, setAuthorEmail] = useState(userProfile?.email || user?.email || '');
  const [affiliation, setAffiliation] = useState(userProfile?.affiliation || '');
  const [designation, setDesignation] = useState(userProfile?.designation || '');
  const [coAuthors, setCoAuthors] = useState('');
  const [authorBio, setAuthorBio] = useState(userProfile?.bio || '');
  const [saveBioToProfile, setSaveBioToProfile] = useState(true);
  const [title, setTitle] = useState('');
  const [abstract, setAbstract] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [category, setCategory] = useState<string>(LEGAL_CATEGORIES[0]);
  const [submissionType, setSubmissionType] = useState<PublicationType>('research_paper');
  const [fileName, setFileName] = useState('');
  const [fileSizeBytes, setFileSizeBytes] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [manuscriptContentText, setManuscriptContentText] = useState('');
  const [originalityDeclared, setOriginalityDeclared] = useState(false);
  const [copyrightConsent, setCopyrightConsent] = useState(false);
  const [spamAnswer, setSpamAnswer] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [receipt, setReceipt] = useState<{
    manuscript: Manuscript;
    ackEmail: EmailNotification;
    savedToCloud: boolean;
  } | null>(null);

  // Auto-populate empty author fields when a user signs in or profile loads
  useEffect(() => {
    if (userProfile) {
      setAuthorName((prev) => prev || userProfile.displayName || user?.displayName || '');
      setAuthorEmail((prev) => prev || userProfile.email || user?.email || '');
      setAffiliation((prev) => prev || userProfile.affiliation || '');
      setDesignation((prev) => prev || userProfile.designation || '');
      setAuthorBio((prev) => prev || userProfile.bio || '');
    } else if (user) {
      setAuthorName((prev) => prev || user.displayName || '');
      setAuthorEmail((prev) => prev || user.email || '');
    }
  }, [user, userProfile]);

  const isAuthenticatedAuthor = Boolean(user);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setFileName('');
      setFileSizeBytes(0);
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    setFileName(file.name);
    setFileSizeBytes(file.size);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.fileName;
      return next;
    });

    // Extract readable plain text excerpt if small enough for blind review text preview
    if (file.size < 2_000_000) {
      try {
        const text = await file.text();
        // Keep printable ASCII/Unicode excerpts when plain text, otherwise allow manual paste
        const printable = text.replace(/[^\x20-\x7E\n\r\t]/g, '').trim();
        if (printable.length > 80 && !printable.startsWith('PK')) {
          setManuscriptContentText((prev) => prev || printable.slice(0, 20000));
        }
      } catch {
        // Binary .docx handled gracefully via metadata + optional text excerpt
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!isAuthenticatedAuthor) {
      setAuthModalOpen(true);
      setSubmitError(
        'Please sign in or register a free JNLR Author Account with your email address to upload your manuscript. Your entered details are preserved.'
      );
      return;
    }

    const validation = validateManuscriptSubmission({
      authorName,
      authorEmail,
      affiliation,
      designation,
      coAuthors,
      authorBio,
      title,
      abstract,
      keywordsText,
      category,
      submissionType,
      fileName,
      fileSizeBytes,
      manuscriptContentText,
      originalityDeclared,
      copyrightConsent,
      spamAnswer,
      expectedSpamAnswer: '7',
      honeypot,
    });

    setErrors(validation.errors);
    if (!validation.valid) return;

    setSubmitting(true);
    try {
      const result = await submitManuscript(
        {
          authorName,
          authorEmail,
          affiliation,
          designation,
          coAuthors,
          authorBio,
          title,
          abstract,
          keywordsText,
          category,
          submissionType,
          fileName,
          fileSizeBytes,
          manuscriptContentText,
          originalityDeclared,
          copyrightConsent,
          spamAnswer,
          expectedSpamAnswer: '7',
          honeypot,
        },
        { syncBioToProfile: saveBioToProfile, file: selectedFile }
      );
      setReceipt(result);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to submit manuscript. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div className="bg-white border border-[#E6E3DA] p-8 sm:p-10 space-y-6">
          <div className="flex items-start gap-4">
            <CheckCircle2 className="w-8 h-8 text-[#8B6914] shrink-0 mt-1" />
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-widest text-[#8B6914] font-semibold">
                Manuscript Registered
              </p>
              <h1 className="font-serif text-3xl text-[#0B1F3A] font-semibold">
                Submission Received Successfully
              </h1>
              <p className="text-sm text-[#475569]">
                Your manuscript has been logged with status <strong>Submitted</strong> and assigned
                a unique tracking identifier.
              </p>
            </div>
          </div>

          <dl className="bg-[#F4F3EE] border border-[#E6E3DA] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#64748B]">Tracking ID</dt>
              <dd className="font-mono text-lg font-semibold text-[#0B1F3A] mt-0.5">
                {receipt.manuscript.trackingId}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#64748B]">Editorial Status</dt>
              <dd className="font-medium text-[#8B6914] mt-0.5">{receipt.manuscript.status}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs uppercase tracking-wider text-[#64748B]">Manuscript Title</dt>
              <dd className="font-serif text-base text-[#0B1F3A] mt-0.5">
                {receipt.manuscript.title}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#64748B]">Category</dt>
              <dd className="text-[#334155] mt-0.5">{receipt.manuscript.category}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#64748B]">Attached File</dt>
              <dd className="font-mono text-xs text-[#334155] mt-1">{receipt.manuscript.fileName}</dd>
            </div>
            {receipt.manuscript.authorBio && (
              <div className="sm:col-span-2 pt-2 border-t border-[#E6E3DA]">
                <dt className="text-xs uppercase tracking-wider text-[#64748B]">
                  Author / Publisher Bio Recorded
                </dt>
                <dd className="text-xs text-[#334155] mt-1 leading-relaxed whitespace-pre-line">
                  {receipt.manuscript.authorBio}
                </dd>
              </div>
            )}
          </dl>

          {/* Automated Acknowledgement Email Receipt */}
          <div className="border border-[#E6E3DA] p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#0B1F3A] font-semibold">
              <MailCheck className="w-4 h-4 text-[#8B6914]" />
              Automated Acknowledgement Notice Dispatched
            </div>
            <p className="text-xs text-[#64748B]">
              <strong>To:</strong> {receipt.ackEmail.recipientEmail} ·{' '}
              <strong>Subject:</strong> {receipt.ackEmail.subject}
            </p>
            <pre className="whitespace-pre-wrap font-sans text-xs text-[#334155] bg-[#FBFBF9] border border-[#E6E3DA] p-4 leading-relaxed">
              {receipt.ackEmail.body}
            </pre>
            <p className="text-xs text-[#0B1F3A] bg-[#F4F3EE] border border-[#C5A34E] px-4 py-2.5">
              <strong>Direct Admin Approval:</strong> Your manuscript is now queued directly for
              JurisNova Law Review (JNLR) Administrator approval. As soon as the Administrator approves it, your paper will
              appear live on the JNLR website automatically.
            </p>
            {!receipt.savedToCloud && (
              <p className="text-xs text-[#8B6914]">
                Session notice: Sign in with your JNLR Email Author Account in the Portal to persist
                future manuscripts directly to the database.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('portal')}
              className="px-6 py-3 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50]"
            >
              Track in Author Dashboard
            </button>
            <button
              type="button"
              onClick={() => {
                setReceipt(null);
                setTitle('');
                setAbstract('');
                setKeywordsText('');
                setFileName('');
                setFileSizeBytes(0);
                setSelectedFile(null);
                setManuscriptContentText('');
                setOriginalityDeclared(false);
                setCopyrightConsent(false);
                setSpamAnswer('');
              }}
              className="px-6 py-3 border border-[#D9D5C9] text-[#0B1F3A] text-sm font-medium hover:bg-[#F4F3EE]"
            >
              Submit Another Manuscript
            </button>
          </div>

          {/* Optional External Platform Visibility Notice */}
          <div className="bg-[#F4F3EE] border border-[#D9D5C9] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-wider text-[#8B6914] font-semibold">
                Website Publication is Free (₹0) · External Platforms Optional
              </p>
              <p className="text-xs text-[#334155] leading-relaxed">
                Publishing on the JurisNova Law Review (JNLR) website costs ₹0. If you also want optional assistance
                publishing or preparing metadata for external platforms (SSRN – Elsevier,
                Academia.edu, Google Scholar readiness), paid visibility support is available
                separately at ₹399 / Paper.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setReceipt(null);
                setPublishingTrack('paid');
              }}
              className="px-4 py-2.5 border border-[#0B1F3A] text-[#0B1F3A] text-xs font-semibold hover:bg-[#0B1F3A] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Add Paid Platforms (₹{RESEARCH_VISIBILITY_FEE_INR})
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-10">
      {/* Top Publishing Option Selector: Free Website Publication (₹0) vs Paid External Platform Assistance (₹399) */}
      <section aria-labelledby="publish-option-heading" className="space-y-4">
        <div className="space-y-1.5">
          <p className="text-xs uppercase tracking-[0.2em] text-[#8B6914] font-semibold">
            Step 1 · Choose Your Publishing Option
          </p>
          <h1
            id="publish-option-heading"
            className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold"
          >
            Publish Your Research Paper — Free or Paid Platform Assistance
          </h1>
          <p className="text-sm text-[#475569] max-w-3xl leading-relaxed">
            Choose whether you want to publish directly on the JurisNova Law Review (JNLR)
            website for <strong>free (₹0)</strong>, or request optional paid assistance (
            <strong>₹{RESEARCH_VISIBILITY_FEE_INR} / Paper</strong>) for external academic platforms
            (SSRN – Elsevier, Academia.edu, and Google Scholar readiness).
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Choose publishing option"
          className="grid grid-cols-1 md:grid-cols-2 gap-5"
        >
          {/* Option 1: Free Website Publication */}
          <button
            type="button"
            role="radio"
            aria-checked={publishingTrack === 'free'}
            onClick={() => setPublishingTrack('free')}
            className={`text-left p-6 sm:p-7 border transition-colors flex flex-col justify-between gap-4 ${
              publishingTrack === 'free'
                ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                : 'bg-white text-[#0B1F3A] border-[#D9D5C9] hover:border-[#0B1F3A]/50'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-4 pb-3 border-b border-current/15">
                <div>
                  <p
                    className={`text-[11px] uppercase tracking-[0.18em] font-semibold ${
                      publishingTrack === 'free' ? 'text-[#C5A34E]' : 'text-[#8B6914]'
                    }`}
                  >
                    Option 1 · Free Website Publication
                  </p>
                  <p className="font-serif text-xl sm:text-2xl font-semibold mt-1">
                    JNLR Website Publication
                  </p>
                </div>
                <span className="font-serif text-2xl sm:text-3xl font-semibold tabular-nums whitespace-nowrap shrink-0">
                  FREE{' '}
                  <span
                    className={`text-sm font-sans font-normal ${
                      publishingTrack === 'free' ? 'text-[#CBD5E1]' : 'text-[#64748B]'
                    }`}
                  >
                    (₹0)
                  </span>
                </span>
              </div>
              <ul
                className={`space-y-1.5 text-xs sm:text-sm ${
                  publishingTrack === 'free' ? 'text-[#E2E8F0]' : 'text-[#334155]'
                }`}
              >
                <li className="flex items-start gap-2">
                  <Check
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      publishingTrack === 'free' ? 'text-[#C5A34E]' : 'text-[#8B6914]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>100% free submission, double-blind peer review &amp; JNLR website publication.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      publishingTrack === 'free' ? 'text-[#C5A34E]' : 'text-[#8B6914]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Includes unique JNLR Tracking ID, downloadable PDF &amp; OSCOLA / Bluebook / APA citations.</span>
                </li>
              </ul>
            </div>
            <p
              className={`text-xs font-semibold uppercase tracking-wider ${
                publishingTrack === 'free' ? 'text-[#C5A34E]' : 'text-[#0B1F3A]'
              }`}
            >
              {publishingTrack === 'free'
                ? '✓ Selected — Free Website Submission Form Below'
                : 'Select Free Website Publication (₹0) →'}
            </p>
          </button>

          {/* Option 2: Paid External Academic Platform Assistance */}
          <button
            type="button"
            role="radio"
            aria-checked={publishingTrack === 'paid'}
            onClick={() => setPublishingTrack('paid')}
            className={`text-left p-6 sm:p-7 border transition-colors flex flex-col justify-between gap-4 ${
              publishingTrack === 'paid'
                ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                : 'bg-white text-[#0B1F3A] border-[#D9D5C9] hover:border-[#0B1F3A]/50'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-4 pb-3 border-b border-current/15">
                <div>
                  <p
                    className={`text-[11px] uppercase tracking-[0.18em] font-semibold ${
                      publishingTrack === 'paid' ? 'text-[#C5A34E]' : 'text-[#8B6914]'
                    }`}
                  >
                    Option 2 · Paid External Platform Support
                  </p>
                  <p className="font-serif text-xl sm:text-2xl font-semibold mt-1">
                    Other Academic Platforms
                  </p>
                </div>
                <span className="font-serif text-2xl sm:text-3xl font-semibold tabular-nums whitespace-nowrap shrink-0">
                  ₹{RESEARCH_VISIBILITY_FEE_INR}{' '}
                  <span
                    className={`text-sm font-sans font-normal ${
                      publishingTrack === 'paid' ? 'text-[#CBD5E1]' : 'text-[#64748B]'
                    }`}
                  >
                    / Paper
                  </span>
                </span>
              </div>
              <ul
                className={`space-y-1.5 text-xs sm:text-sm ${
                  publishingTrack === 'paid' ? 'text-[#E2E8F0]' : 'text-[#334155]'
                }`}
              >
                <li className="flex items-start gap-2">
                  <Check
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      publishingTrack === 'paid' ? 'text-[#C5A34E]' : 'text-[#8B6914]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>SSRN – Elsevier, Academia.edu &amp; Google Scholar indexing-readiness assistance.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      publishingTrack === 'paid' ? 'text-[#C5A34E]' : 'text-[#8B6914]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Direct ₹{RESEARCH_VISIBILITY_FEE_INR} UPI QR / UPI App payment &amp; instant post-payment processing activation.</span>
                </li>
              </ul>
            </div>
            <p
              className={`text-xs font-semibold uppercase tracking-wider ${
                publishingTrack === 'paid' ? 'text-[#C5A34E]' : 'text-[#8B6914]'
              }`}
            >
              {publishingTrack === 'paid'
                ? `✓ Selected — Paid ₹${RESEARCH_VISIBILITY_FEE_INR} Order & QR Checkout Below`
                : `Select Paid External Platforms Assistance (₹${RESEARCH_VISIBILITY_FEE_INR}) →`}
            </p>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Guidance & Writing Instructions Rail */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-28">
          {!isAuthenticatedAuthor ? (
            <div className="bg-[#0B1F3A] text-white p-6 space-y-3">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#C5A34E] font-semibold">
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                Login / Registration Required
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Authors must sign in or register a free JNLR Author Account using their email address
                before uploading a manuscript so tracking IDs, Author Bios, and editorial decisions
                stay securely linked to your private dashboard.
              </p>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="w-full py-2.5 px-4 bg-[#C5A34E] text-[#071324] text-xs font-semibold hover:bg-[#d6b765] transition-colors"
              >
                Sign In / Register with Email
              </button>
            </div>
          ) : (
            <div className="bg-[#F4F3EE] border border-[#C5A34E] p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#8B6914] font-semibold">
                <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                {user?.emailVerified ? 'Verified Author Session' : 'Signed-In Author Session'}
              </div>
              <p className="text-xs text-[#0B1F3A] font-medium break-all">{user?.email}</p>
              <p className="text-[11px] text-[#475569] leading-relaxed">
                Your manuscript and Author / Publisher Bio will be linked automatically to your
                Author Dashboard.
              </p>
            </div>
          )}

          {publishingTrack === 'free' ? (
            <div className="bg-white border border-[#E6E3DA] p-6 space-y-4 text-xs text-[#475569]">
              <h2 className="font-serif text-lg text-[#0B1F3A] font-semibold">
                Free Website Submission Checklist
              </h2>
              <ul className="space-y-2 list-disc pl-4 leading-relaxed">
                <li>Manuscript prepared in PDF (.pdf) or Microsoft Word (.doc or .docx) format.</li>
                <li>Author identifying information removed from manuscript body for double-blind review.</li>
                <li>Consistent citation style (OSCOLA, Bluebook, or APA).</li>
                <li>Original, unpublished work not under concurrent review elsewhere.</li>
                <li>Zero submission fee and <strong>100% Free JNLR Website Publication (₹0)</strong>; acceptance is strictly merit-based.</li>
                <li>Want external platforms too? Switch to Option 2 above or add it after submitting free.</li>
              </ul>
              <div className="pt-2 flex gap-4 font-medium text-[#0B1F3A]">
                <button
                  type="button"
                  onClick={() => onNavigate('author-guidelines')}
                  className="underline underline-offset-4 hover:text-[#8B6914]"
                >
                  Author Guidelines
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('peer-review-policy')}
                  className="underline underline-offset-4 hover:text-[#8B6914]"
                >
                  Peer Review Policy
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#E6E3DA] p-6 space-y-4 text-xs text-[#475569]">
              <h2 className="font-serif text-lg text-[#0B1F3A] font-semibold">
                Paid Platform Assistance Checklist (₹{RESEARCH_VISIBILITY_FEE_INR})
              </h2>
              <ul className="space-y-2 list-disc pl-4 leading-relaxed">
                <li>Upload your finalized research paper in <strong>PDF (.pdf)</strong> format (up to 25 MB).</li>
                <li>Covers <strong>SSRN – Elsevier</strong>, <strong>Academia.edu</strong>, and <strong>Google Scholar</strong> discoverability readiness.</li>
                <li>Direct <strong>₹{RESEARCH_VISIBILITY_FEE_INR}</strong> payment via Official UPI QR Code, Auto ₹{RESEARCH_VISIBILITY_FEE_INR} QR, UPI App, or Bank Transfer.</li>
                <li>Order processing activates immediately after you enter your UTR / Transaction ID.</li>
                <li>Completely optional and independent from JNLR&apos;s free website publication and peer review.</li>
              </ul>
              <div className="pt-2 flex flex-wrap gap-4 font-medium text-[#0B1F3A]">
                <button
                  type="button"
                  onClick={() => onNavigate('research-visibility')}
                  className="underline underline-offset-4 hover:text-[#8B6914]"
                >
                  View Full Service Details
                </button>
                <button
                  type="button"
                  onClick={() => setPublishingTrack('free')}
                  className="underline underline-offset-4 hover:text-[#8B6914]"
                >
                  Switch to Free Website (₹0)
                </button>
              </div>
            </div>
          )}

          {/* Side Writing & Formatting Instructions for Research Papers & Blogs */}
          <WritingInstructionsSidebar
            defaultMode="research_paper"
            onNavigate={onNavigate}
          />
        </aside>

        {/* Right Publishing Workspace: Free Manuscript Form OR Paid ₹399 Visibility Checkout */}
        {publishingTrack === 'paid' ? (
          <div className="lg:col-span-8">
            <VisibilityOrderCheckout
              onNavigate={onNavigate}
              embedded
              initialValues={{
                authorName,
                authorEmail,
                paperTitle: title,
                abstract,
              }}
            />
          </div>
        ) : (
        <div className="lg:col-span-8 space-y-6">
          {/* Inline Google Login / Register Gate when not signed in */}
          {!isAuthenticatedAuthor && (
            <AuthorAuthPanel
              initialName={authorName}
              initialEmail={authorEmail}
              initialBio={authorBio}
            />
          )}

          <div className="bg-white border border-[#E6E3DA] p-7 sm:p-10">
            <form onSubmit={handleSubmit} className="space-y-7" noValidate>
            {/* Hidden honeypot */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="ms-honeypot">Organization URL</label>
              <input
                id="ms-honeypot"
                type="text"
                tabIndex={-1}
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            {/* Section 1: Author Information */}
            <fieldset className="space-y-4">
              <legend className="font-serif text-xl text-[#0B1F3A] font-semibold pb-2 border-b border-[#E6E3DA] w-full">
                1. Corresponding Author &amp; Co-Author Details
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label htmlFor="ms-author-name" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                    Author Full Name *
                  </label>
                  <input
                    id="ms-author-name"
                    type="text"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="e.g., Adv. Priya Nair"
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                  {errors.authorName && <p className="text-xs text-red-700 mt-1">{errors.authorName}</p>}
                </div>

                <div>
                  <label htmlFor="ms-author-email" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                    Email Address *
                  </label>
                  <input
                    id="ms-author-email"
                    type="email"
                    value={authorEmail}
                    onChange={(e) => setAuthorEmail(e.target.value)}
                    placeholder="author@institution.edu"
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                  {errors.authorEmail && <p className="text-xs text-red-700 mt-1">{errors.authorEmail}</p>}
                </div>

                <div>
                  <label htmlFor="ms-affiliation" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                    Institutional Affiliation *
                  </label>
                  <input
                    id="ms-affiliation"
                    type="text"
                    value={affiliation}
                    onChange={(e) => setAffiliation(e.target.value)}
                    placeholder="University, Law Firm, or Independent Researcher"
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                  {errors.affiliation && <p className="text-xs text-red-700 mt-1">{errors.affiliation}</p>}
                </div>

                <div>
                  <label htmlFor="ms-designation" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                    Academic / Professional Designation *
                  </label>
                  <input
                    id="ms-designation"
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="e.g., LL.B. Student, Advocate, Assistant Professor"
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                  {errors.designation && <p className="text-xs text-red-700 mt-1">{errors.designation}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="ms-coauthors" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                  Co-Author Details (Optional — Full Name, Affiliation &amp; Email)
                </label>
                <input
                  id="ms-coauthors"
                  type="text"
                  value={coAuthors}
                  onChange={(e) => setCoAuthors(e.target.value)}
                  placeholder="Leave blank if single-authored"
                  className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                />
              </div>

              <div className="pt-1 space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="ms-author-bio" className="block text-xs font-semibold text-[#0B1F3A]">
                    Author / Publisher Bio (Displayed on Published Paper &amp; Editorial Record)
                  </label>
                  <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                    {authorBio.length} / 2,000
                  </span>
                </div>
                <textarea
                  id="ms-author-bio"
                  rows={4}
                  maxLength={2000}
                  value={authorBio}
                  onChange={(e) => setAuthorBio(e.target.value)}
                  placeholder="Briefly introduce yourself as an author or publisher — e.g., academic qualifications, institution, bar enrollment, legal research focus, or prior publications (2–4 sentences). This bio is stripped during double-blind peer review and displayed upon publication."
                  className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                />
                {errors.authorBio && <p className="text-xs text-red-700">{errors.authorBio}</p>}
                <label className="flex items-center gap-2.5 text-xs text-[#475569] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveBioToProfile}
                    onChange={(e) => setSaveBioToProfile(e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#0B1F3A]"
                  />
                  <span>
                    Save this Author / Publisher Bio to my JNLR Author Profile for future submissions
                  </span>
                </label>
              </div>
            </fieldset>

            {/* Section 2: Manuscript Metadata */}
            <fieldset className="space-y-4">
              <legend className="font-serif text-xl text-[#0B1F3A] font-semibold pb-2 border-b border-[#E6E3DA] w-full">
                2. Manuscript Details
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label htmlFor="ms-track" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                    Submission Track *
                  </label>
                  <select
                    id="ms-track"
                    value={submissionType}
                    onChange={(e) => setSubmissionType(e.target.value as PublicationType)}
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm bg-white focus:outline-none focus:border-[#0B1F3A]"
                  >
                    <option value="research_paper">Research Paper (Double-Blind Peer Review)</option>
                    <option value="legal_article">Legal Article / Case-Law Analysis</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ms-category" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                    Legal Subject Category *
                  </label>
                  <select
                    id="ms-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm bg-white focus:outline-none focus:border-[#0B1F3A]"
                  >
                    {LEGAL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  {errors.category && <p className="text-xs text-red-700 mt-1">{errors.category}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="ms-title" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                  Research Paper Title *
                </label>
                <input
                  id="ms-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter the complete academic title of your manuscript"
                  className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                  required
                />
                {errors.title && <p className="text-xs text-red-700 mt-1">{errors.title}</p>}
              </div>

              <div>
                <label htmlFor="ms-abstract" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                  Abstract (Minimum 30 characters; recommended 150–300 words) *
                </label>
                <textarea
                  id="ms-abstract"
                  rows={5}
                  value={abstract}
                  onChange={(e) => setAbstract(e.target.value)}
                  placeholder="Summarize the research question, methodology, legal authorities analyzed, and principal conclusions..."
                  className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                  required
                />
                {errors.abstract && <p className="text-xs text-red-700 mt-1">{errors.abstract}</p>}
              </div>

              <div>
                <label htmlFor="ms-keywords" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                  Keywords (Comma-separated, up to 10) *
                </label>
                <input
                  id="ms-keywords"
                  type="text"
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  placeholder="e.g., Constitutional Law, Basic Structure, Judicial Review, Proportionality"
                  className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                  required
                />
                {errors.keywordsText && <p className="text-xs text-red-700 mt-1">{errors.keywordsText}</p>}
              </div>
            </fieldset>

            {/* Section 3: Manuscript File Upload (PDF / DOC / DOCX) */}
            <fieldset className="space-y-4">
              <legend className="font-serif text-xl text-[#0B1F3A] font-semibold pb-2 border-b border-[#E6E3DA] w-full">
                3. Manuscript Upload (.PDF / .DOC / .DOCX)
              </legend>

              <div className="pt-2">
                <label
                  htmlFor="ms-file"
                  className="flex flex-col items-center justify-center border border-dashed border-[#94A3B8] bg-[#FBFBF9] hover:bg-[#F4F3EE] p-6 cursor-pointer transition-colors text-center"
                >
                  <FileUp className="w-6 h-6 text-[#8B6914] mb-2" />
                  <span className="text-sm font-medium text-[#0B1F3A]">
                    {fileName
                      ? `Selected: ${fileName}`
                      : 'Click to attach anonymized manuscript (.pdf, .doc, or .docx)'}
                  </span>
                  <span className="text-xs text-[#64748B] mt-1">
                    {fileSizeBytes > 0
                      ? `${(fileSizeBytes / 1024).toFixed(1)} KB · Ready for double-blind processing`
                      : 'Accepted formats: PDF (.pdf) or Microsoft Word (.doc, .docx) — max 25 MB'}
                  </span>
                  <input
                    id="ms-file"
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
                {errors.fileName && <p className="text-xs text-red-700 mt-1.5">{errors.fileName}</p>}
              </div>

              <div>
                <label htmlFor="ms-body-text" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                  Anonymized Manuscript Text Excerpt (Optional — enables in-portal double-blind reading)
                </label>
                <textarea
                  id="ms-body-text"
                  rows={4}
                  value={manuscriptContentText}
                  onChange={(e) => setManuscriptContentText(e.target.value)}
                  placeholder="Optional: Paste anonymized text of your manuscript here so blind reviewers can read directly inside the secure review desk. Author identifiers are automatically stripped prior to reviewer assignment."
                  className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                />
              </div>
            </fieldset>

            {/* Section 4: Declarations & Anti-Spam */}
            <fieldset className="space-y-4">
              <legend className="font-serif text-xl text-[#0B1F3A] font-semibold pb-2 border-b border-[#E6E3DA] w-full">
                4. Declarations &amp; Verification
              </legend>

              <div className="space-y-3 pt-2">
                <label className="flex items-start gap-3 text-sm text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={originalityDeclared}
                    onChange={(e) => setOriginalityDeclared(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[#0B1F3A]"
                  />
                  <span>
                    <strong className="text-[#0B1F3A]">Declaration of Originality:</strong> I certify
                    that this manuscript is my/our original, unpublished work, free from plagiarism,
                    and is not currently under consideration by any other journal or publication. *
                  </span>
                </label>
                {errors.originalityDeclared && (
                  <p className="text-xs text-red-700 pl-7">{errors.originalityDeclared}</p>
                )}

                <label className="flex items-start gap-3 text-sm text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={copyrightConsent}
                    onChange={(e) => setCopyrightConsent(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[#0B1F3A]"
                  />
                  <span>
                    <strong className="text-[#0B1F3A]">Copyright &amp; Publication Consent:</strong> I
                    agree to JurisNova Law Review’s Peer Review Policy, Publication Ethics,
                    and Copyright Policy, and consent to double-blind peer review and editorial
                    archiving upon acceptance. *
                  </span>
                </label>
                {errors.copyrightConsent && (
                  <p className="text-xs text-red-700 pl-7">{errors.copyrightConsent}</p>
                )}
              </div>

              <div className="pt-2">
                <label htmlFor="ms-spam" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                  Human Verification (Spam Protection): What is 3 + 4? *
                </label>
                <input
                  id="ms-spam"
                  type="text"
                  inputMode="numeric"
                  value={spamAnswer}
                  onChange={(e) => setSpamAnswer(e.target.value)}
                  className="w-36 px-3.5 py-2 border border-[#D9D5C9] text-sm font-mono focus:outline-none focus:border-[#0B1F3A]"
                  required
                />
                {errors.spamAnswer && <p className="text-xs text-red-700 mt-1">{errors.spamAnswer}</p>}
              </div>
            </fieldset>

            {submitError && (
              <div role="alert" className="p-4 bg-red-50 border border-red-200 text-xs text-red-800">
                {submitError}
              </div>
            )}

            <div className="pt-3 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E3DA]">
              <p className="text-xs text-[#64748B]">
                {isAuthenticatedAuthor ? (
                  <>
                    Upon submission, a unique tracking ID (<span className="font-mono">JNLR-YYYY-XXXXXX</span>)
                    and acknowledgement notice will be generated immediately.
                  </>
                ) : (
                  <>
                    Sign in or register a free JNLR Email Author Account to finalize upload and
                    receive your unique <span className="font-mono">JNLR-YYYY-XXXXXX</span> tracking
                    ID.
                  </>
                )}
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="px-7 py-3 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] disabled:opacity-60 whitespace-nowrap"
              >
                {submitting
                  ? 'Submitting Manuscript...'
                  : isAuthenticatedAuthor
                    ? 'Submit Paper Free (₹0)'
                    : 'Sign In / Register to Submit Paper'}
              </button>
            </div>
          </form>
          </div>
        </div>
        )}
      </div>

      {/* Modal Auth Gate preserving all manuscript details if an unsigned author clicks submit */}
      <AuthorAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialName={authorName}
        initialEmail={authorEmail}
        initialBio={authorBio}
      />
    </div>
  );
}
