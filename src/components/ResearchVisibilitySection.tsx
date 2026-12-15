import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  QrCode,
  ShieldCheck,
  Smartphone,
  Upload,
} from 'lucide-react';
import { ASSETS, DEFAULT_PAYMENT_UPI_ID } from '../data/journalContent';
import { useJournal } from '../context/JournalContext';
import {
  ACADEMIC_VISIBILITY_PLATFORMS,
  buildUpiPaymentUri,
  isAcceptedPdfFilename,
  RESEARCH_VISIBILITY_DISCLAIMER,
  RESEARCH_VISIBILITY_FEE_INR,
  validateVisibilityOrderInput,
  validateVisibilityOrderStepOne,
  type AcademicVisibilityPlatform,
  type EmailNotification,
  type VisibilityOrder,
} from '../utils/journalLogic';
import type { RoutePage } from './Layout';
import { AuthorAuthModal, AuthorAuthPanel } from './AuthorAuthPanel';

type PaymentOptionMethod = 'UPI ID / App' | 'UPI QR Code' | 'Bank Transfer (IMPS / NEFT)';

function formatFileSize(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function SsrnPlatformMark() {
  return (
    <div className="flex items-center gap-3" aria-label="SSRN – Elsevier platform representation">
      <svg
        width="40"
        height="40"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="40" height="40" fill="#0B1F3A" />
        <rect x="3" y="3" width="34" height="34" stroke="#E06D1F" strokeWidth="1.25" />
        <text
          x="20"
          y="23"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="11"
          fontWeight="700"
          fontFamily="Georgia, serif"
          letterSpacing="0.8"
        >
          SSRN
        </text>
      </svg>
      <div>
        <p className="font-serif text-lg font-semibold text-[#0B1F3A] leading-tight">
          SSRN – Elsevier
        </p>
        <p className="text-[11px] uppercase tracking-wider text-[#64748B]">
          Social Science Research Network
        </p>
      </div>
    </div>
  );
}

function AcademiaPlatformMark() {
  return (
    <div className="flex items-center gap-3" aria-label="Academia.edu platform representation">
      <svg
        width="40"
        height="40"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="40" height="40" fill="#F4F3EE" stroke="#0B1F3A" strokeWidth="1.25" />
        <text
          x="20"
          y="27"
          textAnchor="middle"
          fill="#0B1F3A"
          fontSize="22"
          fontWeight="700"
          fontFamily="Georgia, serif"
        >
          A
        </text>
      </svg>
      <div>
        <p className="font-serif text-lg font-semibold text-[#0B1F3A] leading-tight">
          Academia.edu
        </p>
        <p className="text-[11px] uppercase tracking-wider text-[#64748B]">
          Scholarly Sharing Network
        </p>
      </div>
    </div>
  );
}

function GoogleScholarPlatformMark() {
  return (
    <div className="flex items-center gap-3" aria-label="Google Scholar platform representation">
      <svg
        width="40"
        height="40"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="40" height="40" fill="#EFF4FB" stroke="#2D5A9E" strokeWidth="1.25" />
        <path d="M20 10L8 16.5L20 23L32 16.5L20 10Z" fill="#2D5A9E" />
        <path
          d="M13 20.5V26.2C13 28 16.2 29.8 20 29.8C23.8 29.8 27 28 27 26.2V20.5L20 24.4L13 20.5Z"
          fill="#0B1F3A"
        />
        <path d="M31 17.5V25" stroke="#8B6914" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <div>
        <p className="font-serif text-lg font-semibold text-[#0B1F3A] leading-tight">
          Google Scholar
        </p>
        <p className="text-[11px] uppercase tracking-wider text-[#64748B]">
          Automated Scholarly Indexing
        </p>
      </div>
    </div>
  );
}

const INCLUDED_FEATURES = [
  'SSRN submission assistance.',
  'Academia.edu upload assistance.',
  'Google Scholar indexing-readiness assistance.',
  'Research metadata preparation.',
  'Author profile guidance.',
  'Submission status assistance.',
] as const;

interface ResearchVisibilityShowcaseProps {
  onRequestAssistance: () => void;
  onSubmitFree?: () => void;
  compactTop?: boolean;
}

export function ResearchVisibilityShowcase({
  onRequestAssistance,
  onSubmitFree,
  compactTop = false,
}: ResearchVisibilityShowcaseProps) {
  return (
    <section
      aria-labelledby="research-visibility-heading"
      className={`bg-white border-y border-[#E6E3DA] ${compactTop ? 'py-12 lg:py-16' : 'py-16 lg:py-20'}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Header */}
        <div className="max-w-3xl space-y-3">
          <p className="text-xs uppercase tracking-[0.2em] text-[#8B6914] font-semibold">
            Optional Research Visibility &amp; Academic Platform Assistance
          </p>
          <h2
            id="research-visibility-heading"
            className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold leading-tight"
          >
            Get Your Research Published &amp; Discoverable Across Academic Platforms
          </h2>
          <p className="text-base sm:text-lg text-[#475569] leading-relaxed">
            Expand the visibility of your legal research and academic work through established
            scholarly platforms.
          </p>
        </div>

        {/* Clear Fee Distinction: Website Publication FREE (₹0) vs Other Academic Platforms PAID (₹399) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#FBFBF9] border border-[#D9D5C9] p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-4 border-b border-[#E6E3DA] pb-3">
                <p className="text-xs uppercase tracking-widest text-[#8B6914] font-semibold">
                  JNLR Website Publication
                </p>
                <span className="font-serif text-2xl font-semibold text-[#0B1F3A] tabular-nums">
                  FREE <span className="text-sm font-sans font-normal text-[#64748B]">(₹0)</span>
                </span>
              </div>
              <p className="text-sm text-[#334155] leading-relaxed">
                Submitting your manuscript and publishing directly on the{' '}
                <strong className="text-[#0B1F3A]">JurisNova Law Review (JNLR) website</strong>{' '}
                is <strong className="text-[#0B1F3A]">100% Free</strong>. Includes double-blind
                peer review, official JNLR website publication, downloadable PDF, and OSCOLA /
                Bluebook / APA citations at zero cost.
              </p>
            </div>
            {onSubmitFree && (
              <div>
                <button
                  type="button"
                  onClick={onSubmitFree}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1F3A] hover:text-[#8B6914] underline underline-offset-4"
                >
                  Submit Paper to JNLR Website (Free)
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          <div className="bg-[#F4F3EE] border border-[#0B1F3A]/25 p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-4 border-b border-[#D9D5C9] pb-3">
                <p className="text-xs uppercase tracking-widest text-[#0B1F3A] font-semibold">
                  Other Academic Platforms Assistance
                </p>
                <span className="font-serif text-2xl font-semibold text-[#0B1F3A] tabular-nums">
                  ₹{RESEARCH_VISIBILITY_FEE_INR}{' '}
                  <span className="text-sm font-sans font-normal text-[#64748B]">/ Paper</span>
                </span>
              </div>
              <p className="text-sm text-[#334155] leading-relaxed">
                Publishing and visibility support across external platforms (
                <strong className="text-[#0B1F3A]">
                  SSRN – Elsevier, Academia.edu &amp; Google Scholar readiness
                </strong>
                ) is an <strong className="text-[#0B1F3A]">optional paid service</strong> by Koko
                Legal Publications — completely separate from free JNLR website publication and peer
                review.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={onRequestAssistance}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B6914] hover:text-[#0B1F3A] underline underline-offset-4"
              >
                Request Optional Platform Assistance (₹{RESEARCH_VISIBILITY_FEE_INR})
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Three Supported Academic Platforms */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {/* A. SSRN – Elsevier */}
          <article className="bg-[#FBFBF9] border border-[#E6E3DA] p-6 sm:p-7 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E6E3DA]">
                <SsrnPlatformMark />
                <span className="font-mono text-xs text-[#8B6914] font-medium shrink-0">A</span>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs uppercase tracking-wider text-[#64748B] font-semibold">
                  Service Assistance
                </p>
                <ul className="space-y-2 text-sm text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Preparing paper submission details.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Formatting title, abstract and author information.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Helping authors create or complete their SSRN profiles.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Guiding authors through the official SSRN submission process.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Providing submission confirmation details when available.</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E6E3DA]">
              <a
                href="https://www.ssrn.com/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B1F3A] hover:text-[#8B6914] underline underline-offset-4"
              >
                Official Website: ssrn.com
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </article>

          {/* B. Academia.edu */}
          <article className="bg-[#FBFBF9] border border-[#E6E3DA] p-6 sm:p-7 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E6E3DA]">
                <AcademiaPlatformMark />
                <span className="font-mono text-xs text-[#8B6914] font-medium shrink-0">B</span>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs uppercase tracking-wider text-[#64748B] font-semibold">
                  Service Assistance
                </p>
                <ul className="space-y-2 text-sm text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Preparing research paper metadata.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Helping authors create or update their profiles.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Uploading eligible research papers with author permission.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Adding abstracts, keywords and author information.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Sharing the resulting publication/profile link.</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E6E3DA]">
              <a
                href="https://www.academia.edu/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B1F3A] hover:text-[#8B6914] underline underline-offset-4"
              >
                Official Website: academia.edu
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </article>

          {/* C. Google Scholar */}
          <article className="bg-[#FBFBF9] border border-[#E6E3DA] p-6 sm:p-7 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E6E3DA]">
                <GoogleScholarPlatformMark />
                <span className="font-mono text-xs text-[#8B6914] font-medium shrink-0">C</span>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs uppercase tracking-wider text-[#64748B] font-semibold">
                  Service Assistance
                </p>
                <ul className="space-y-2 text-sm text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Preparing Google Scholar-compatible research paper metadata.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Structuring individual article webpages.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Preparing searchable PDF documents.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Adding appropriate author and publication information.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Helping authors understand Google Scholar profile setup.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Checking discoverability and providing guidance on indexing eligibility.</span>
                  </li>
                </ul>
              </div>

              <div className="bg-white border border-[#D9D5C9] p-3.5 text-xs text-[#334155] leading-relaxed">
                <strong className="text-[#0B1F3A] uppercase tracking-wider text-[11px]">
                  Important:{' '}
                </strong>
                Google Scholar indexing is automated and controlled by Google&apos;s systems. JNLR
                cannot directly submit papers for guaranteed inclusion, guarantee indexing or sell
                Google Scholar listings.
              </div>
            </div>

            <div className="pt-4 border-t border-[#E6E3DA]">
              <a
                href="https://scholar.google.com/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B1F3A] hover:text-[#8B6914] underline underline-offset-4"
              >
                Official Website: scholar.google.com
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </article>
        </div>

        {/* Section 16: Pricing Card & Section 17: Mandatory Transparency Disclaimer */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Pricing Card */}
          <div className="lg:col-span-6 bg-[#0B1F3A] text-white p-8 sm:p-10 flex flex-col justify-between space-y-8">
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/15">
                <div className="space-y-1.5">
                  <p className="text-xs uppercase tracking-[0.2em] text-[#C5A34E] font-semibold">
                    RESEARCH VISIBILITY ASSISTANCE
                  </p>
                  <p className="text-xs text-[#CBD5E1]">
                    External Academic Platforms Support · JNLR Website Publication Remains Free (₹0)
                  </p>
                </div>
                <div className="sm:text-right shrink-0">
                  <p className="font-serif text-3xl sm:text-4xl font-semibold text-white tabular-nums whitespace-nowrap">
                    ₹{RESEARCH_VISIBILITY_FEE_INR}
                    <span className="text-base font-sans font-normal text-[#CBD5E1]"> / Paper</span>
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs uppercase tracking-widest text-[#C5A34E] font-semibold">
                  Includes
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm text-[#E2E8F0]">
                  {INCLUDED_FEATURES.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 text-[#C5A34E] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-2 space-y-3">
              <button
                type="button"
                onClick={onRequestAssistance}
                className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 bg-[#C5A34E] text-[#071324] font-semibold text-sm tracking-wide hover:bg-[#d6b765] transition-colors"
              >
                GET VISIBILITY ASSISTANCE – ₹{RESEARCH_VISIBILITY_FEE_INR}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <p className="text-[11px] text-[#CBD5E1] text-center">
                Includes UPI / QR / Bank Transfer payment options &amp; instant Order Reference
                Number after payment confirmation.
              </p>
            </div>
          </div>

          {/* Mandatory Transparency & Third-Party Platform Disclaimer */}
          <div className="lg:col-span-6 bg-[#F4F3EE] border border-[#D9D5C9] p-8 sm:p-10 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-[#0B1F3A]">
                <ShieldCheck className="w-5 h-5 text-[#8B6914] shrink-0" aria-hidden="true" />
                <h3 className="font-serif text-xl font-semibold">
                  Transparency &amp; Third-Party Platform Disclaimer
                </h3>
              </div>

              <p className="text-sm text-[#0F1B2D] leading-relaxed font-medium bg-white border border-[#E6E3DA] p-4">
                {RESEARCH_VISIBILITY_DISCLAIMER}
              </p>

              <ul className="space-y-2 text-xs text-[#475569] leading-relaxed">
                <li>
                  <strong className="text-[#0B1F3A]">Free Website Publication:</strong> Publishing
                  accepted papers directly on the JNLR website is completely free (₹0). Only
                  optional external platform visibility assistance carries the ₹
                  {RESEARCH_VISIBILITY_FEE_INR} service charge.
                </li>
                <li>
                  <strong className="text-[#0B1F3A]">No Official Affiliation:</strong> JurisNova Law
                  Review (JNLR) and Koko Legal Publications have no official partnership,
                  affiliation, endorsement, or authorised representation with Elsevier, SSRN,
                  Academia.edu, or Google.
                </li>
                <li>
                  <strong className="text-[#0B1F3A]">Author Permission &amp; Copyright:</strong> All
                  third-party platform uploads and profile assistance are carried out solely with
                  explicit author permission and subject to author copyright and co-author compliance.
                </li>
              </ul>
            </div>

            <p className="text-[11px] text-[#64748B] border-t border-[#D9D5C9] pt-4 leading-relaxed">
              Trademark Notice: SSRN®, Elsevier®, Academia.edu®, and Google Scholar™ are independent
              trademarks of their respective owners, referenced solely to identify third-party
              academic platforms.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export interface VisibilityOrderCheckoutProps {
  onNavigate: (page: RoutePage) => void;
  focusOrderForm?: boolean;
  embedded?: boolean;
  initialValues?: {
    authorName?: string;
    authorEmail?: string;
    paperTitle?: string;
    abstract?: string;
  };
}

export function VisibilityOrderCheckout({
  onNavigate,
  focusOrderForm = false,
  embedded = false,
  initialValues,
}: VisibilityOrderCheckoutProps) {
  const { user, userProfile, settings, submitVisibilityOrder } = useJournal();
  const orderSectionRef = useRef<HTMLElement | null>(null);
  const authorNameRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<1 | 2>(1);
  const [authorName, setAuthorName] = useState(
    initialValues?.authorName || userProfile?.displayName || ''
  );
  const [authorEmail, setAuthorEmail] = useState(
    initialValues?.authorEmail || userProfile?.email || ''
  );
  const [contactNumber, setContactNumber] = useState('');
  const [paperTitle, setPaperTitle] = useState(initialValues?.paperTitle || '');
  const [abstract, setAbstract] = useState(initialValues?.abstract || '');
  const [pdfFileName, setPdfFileName] = useState('');
  const [pdfFileSizeBytes, setPdfFileSizeBytes] = useState(0);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [preferredPlatforms, setPreferredPlatforms] = useState<AcademicVisibilityPlatform[]>([
    ...ACADEMIC_VISIBILITY_PLATFORMS,
  ]);
  const [authorConsent, setAuthorConsent] = useState(false);

  // Step 2: Payment Options + Post-Payment Processing Activation
  const [paymentMethod, setPaymentMethod] = useState<PaymentOptionMethod>('UPI QR Code');
  const [qrMode, setQrMode] = useState<'official' | 'direct399'>('official');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentReceiptName, setPaymentReceiptName] = useState('');
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [copiedField, setCopiedField] = useState('');
  const [upiQrDataUrl, setUpiQrDataUrl] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    order: VisibilityOrder;
    ackEmail: EmailNotification;
    savedToCloud: boolean;
  } | null>(null);
  const isAuthenticatedAndVerified = Boolean(user);

  const beneficiaryName = settings.paymentBeneficiaryName?.trim() || 'Kunal · Koko Legal Publications';
  const configuredUpiId = settings.paymentUpiId?.trim() || DEFAULT_PAYMENT_UPI_ID;
  const configuredBankDetails = settings.paymentBankDetails?.trim() || '';
  const usesDefaultKunalUpi =
    configuredUpiId.toLowerCase() === DEFAULT_PAYMENT_UPI_ID.toLowerCase();

  const upiUri = useMemo(
    () =>
      buildUpiPaymentUri({
        upiId: configuredUpiId,
        payeeName: beneficiaryName,
        amountInr: RESEARCH_VISIBILITY_FEE_INR,
        transactionNote: `JNLR Visibility - ${paperTitle.slice(0, 35) || 'Paper'}`,
      }),
    [configuredUpiId, beneficiaryName, paperTitle]
  );

  useEffect(() => {
    let active = true;
    if (!upiUri) {
      setUpiQrDataUrl('');
      return;
    }
    QRCode.toDataURL(upiUri, {
      width: 220,
      margin: 2,
      color: { dark: '#0B1F3A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setUpiQrDataUrl(url);
      })
      .catch(() => {
        if (active) setUpiQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [upiUri]);

  useEffect(() => {
    if (userProfile) {
      setAuthorName((prev) => prev || userProfile.displayName || '');
      setAuthorEmail((prev) => prev || userProfile.email || '');
    }
  }, [userProfile]);

  const scrollToOrderForm = () => {
    orderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => {
      authorNameRef.current?.focus();
    }, 250);
  };

  useEffect(() => {
    if (focusOrderForm) {
      scrollToOrderForm();
    }
  }, [focusOrderForm]);

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(''), 2500);
    } catch {
      // Clipboard API unavailable in restricted frames
    }
  };

  const togglePlatform = (platform: AcademicVisibilityPlatform) => {
    setPreferredPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setPdfFileName('');
      setPdfFileSizeBytes(0);
      setPdfFile(null);
      return;
    }
    if (!isAcceptedPdfFilename(file.name)) {
      setPdfFileName('');
      setPdfFileSizeBytes(0);
      setPdfFile(null);
      setErrors((prev) => ({
        ...prev,
        pdfFileName: 'Only PDF (.pdf) files are accepted for Research Visibility Assistance.',
      }));
      return;
    }
    setPdfFile(file);
    setPdfFileName(file.name);
    setPdfFileSizeBytes(file.size);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.pdfFileName;
      return next;
    });
  };

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticatedAndVerified) {
      setAuthModalOpen(true);
      return;
    }
    const validation = validateVisibilityOrderStepOne({
      authorName,
      authorEmail,
      contactNumber,
      paperTitle,
      abstract,
      pdfFileName,
      pdfFileSizeBytes,
      preferredPlatforms,
      authorConsent,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    setStep(2);
    orderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleConfirmPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const formattedPaymentRef = [
      `[${paymentMethod}]`,
      paymentReference.trim(),
      paymentReceiptName ? `(Receipt: ${paymentReceiptName})` : '',
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 120);

    const validation = validateVisibilityOrderInput({
      authorName,
      authorEmail,
      contactNumber,
      paperTitle,
      abstract,
      pdfFileName,
      pdfFileSizeBytes,
      preferredPlatforms,
      authorConsent,
      paymentConfirmed,
      paymentReference: paymentReference.trim(),
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await submitVisibilityOrder(
        {
          authorName,
          authorEmail,
          contactNumber,
          paperTitle,
          abstract,
          pdfFileName,
          pdfFileSizeBytes,
          preferredPlatforms,
          authorConsent,
          paymentConfirmed,
          paymentReference: formattedPaymentRef,
        },
        pdfFile
      );
      setSubmittedResult(res);
      orderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSubmittedResult(null);
    setStep(1);
    setPaperTitle('');
    setAbstract('');
    setPdfFileName('');
    setPdfFileSizeBytes(0);
    setPdfFile(null);
    setPreferredPlatforms([...ACADEMIC_VISIBILITY_PLATFORMS]);
    setAuthorConsent(false);
    setPaymentMethod('UPI QR Code');
    setQrMode('official');
    setPaymentReference('');
    setPaymentReceiptName('');
    setPaymentConfirmed(false);
    setErrors({});
  };

  return (
    <section
      id="visibility-order-form"
      ref={orderSectionRef}
      aria-labelledby="visibility-order-heading"
      className={embedded ? '' : 'max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20'}
    >
      {submittedResult ? (
          <div className="bg-white border border-[#E6E3DA] p-8 sm:p-10 space-y-8">
            <div className="border-b border-[#E6E3DA] pb-6 space-y-3">
              <div className="flex items-center gap-2.5 text-[#8B6914]">
                <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
                <p className="text-xs uppercase tracking-widest font-semibold">
                  ₹{RESEARCH_VISIBILITY_FEE_INR} Payment Recorded · Order Processing Activated
                </p>
              </div>
              <h2 className="font-serif text-3xl text-[#0B1F3A] font-semibold">
                Processing Activated — Research Visibility Order Confirmed
              </h2>
              <p className="text-sm text-[#475569]">
                Your order is now active in the Koko Legal Publications processing queue. Metadata
                preparation and platform submission guidance have been initiated while your ₹
                {RESEARCH_VISIBILITY_FEE_INR} payment reference undergoes administrative verification.
              </p>
            </div>

            {/* Order Reference Box */}
            <div className="bg-[#0B1F3A] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-widest text-[#C5A34E]">
                  Order Reference Number
                </p>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-white mt-1 tabular-nums">
                  {submittedResult.order.orderRef}
                </p>
              </div>
              <div className="sm:text-right text-xs text-[#CBD5E1] space-y-1">
                <p>
                  Amount Paid:{' '}
                  <strong className="font-mono text-white">
                    ₹{submittedResult.order.serviceFeeInr}.00
                  </strong>
                </p>
                <p>
                  Processing Status:{' '}
                  <strong className="text-[#C5A34E]">
                    {submittedResult.order.completionStatus} (Activated)
                  </strong>
                </p>
                <p>
                  Payment Verification:{' '}
                  <strong className="text-white">{submittedResult.order.paymentStatus}</strong>
                </p>
              </div>
            </div>

            {/* Live Post-Payment Processing Pipeline */}
            <div className="bg-[#FBFBF9] border border-[#D9D5C9] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E3DA] pb-3">
                <h3 className="font-serif text-lg font-semibold text-[#0B1F3A]">
                  Active Processing Workflow
                </h3>
                <span className="font-mono text-xs uppercase tracking-wider text-[#8B6914] font-semibold">
                  Status: Processing Activated
                </span>
              </div>
              <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <li className="bg-white border border-[#0B1F3A] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-[#0B1F3A] font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-[#8B6914] shrink-0" aria-hidden="true" />
                    <span>1. Payment Logged</span>
                  </div>
                  <p className="text-[#475569] leading-relaxed">
                    ₹{RESEARCH_VISIBILITY_FEE_INR} payment confirmation &amp; UTR reference recorded.
                  </p>
                </li>
                <li className="bg-[#0B1F3A] text-white border border-[#0B1F3A] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-[#C5A34E] font-semibold">
                    <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
                    <span>2. Processing Active</span>
                  </div>
                  <p className="text-[#CBD5E1] leading-relaxed">
                    Metadata structuring &amp; PDF readiness initiated for your selected platforms.
                  </p>
                </li>
                <li className="bg-white border border-[#E6E3DA] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-[#475569] font-semibold">
                    <Clock className="w-4 h-4 text-[#94A3B8] shrink-0" aria-hidden="true" />
                    <span>3. Platform Submission</span>
                  </div>
                  <p className="text-[#64748B] leading-relaxed">
                    Guided upload &amp; profile setup across {submittedResult.order.preferredPlatforms.join(', ')}.
                  </p>
                </li>
                <li className="bg-white border border-[#E6E3DA] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-[#475569] font-semibold">
                    <Mail className="w-4 h-4 text-[#94A3B8] shrink-0" aria-hidden="true" />
                    <span>4. Links Delivered</span>
                  </div>
                  <p className="text-[#64748B] leading-relaxed">
                    Confirmation details &amp; profile links emailed to your address.
                  </p>
                </li>
              </ol>
            </div>

            {/* Summary Metadata */}
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-[#FBFBF9] border border-[#E6E3DA] p-5">
              <div>
                <dt className="text-xs uppercase tracking-wider text-[#64748B]">Author</dt>
                <dd className="text-[#0B1F3A] font-medium mt-0.5">
                  {submittedResult.order.authorName}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-[#64748B]">Contact</dt>
                <dd className="text-[#0B1F3A] mt-0.5">
                  {submittedResult.order.authorEmail} · {submittedResult.order.contactNumber}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs uppercase tracking-wider text-[#64748B]">
                  Research Paper Title
                </dt>
                <dd className="text-[#0B1F3A] font-medium mt-0.5">
                  {submittedResult.order.paperTitle}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-[#64748B]">Uploaded PDF</dt>
                <dd className="font-mono text-xs text-[#0B1F3A] mt-0.5">
                  {submittedResult.order.pdfFileName} (
                  {formatFileSize(submittedResult.order.pdfFileSizeBytes)})
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-[#64748B]">
                  Preferred Platforms
                </dt>
                <dd className="text-[#0B1F3A] mt-0.5">
                  {submittedResult.order.preferredPlatforms.join(', ')}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs uppercase tracking-wider text-[#64748B]">
                  Payment Method &amp; Reference Recorded
                </dt>
                <dd className="font-mono text-xs text-[#0B1F3A] mt-0.5">
                  {submittedResult.order.paymentReference}
                </dd>
              </div>
            </dl>

            {/* Acknowledgement Email Preview */}
            <div className="bg-[#F4F3EE] border border-[#D9D5C9] p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#0B1F3A]">
                <Mail className="w-4 h-4 text-[#8B6914]" aria-hidden="true" />
                <h3 className="font-serif text-lg font-semibold">
                  Order Acknowledgement Email
                </h3>
              </div>
              <div className="text-xs font-mono text-[#475569] space-y-0.5 border-b border-[#D9D5C9] pb-3">
                <p>To: {submittedResult.ackEmail.recipientEmail}</p>
                <p>Subject: {submittedResult.ackEmail.subject}</p>
                <p>
                  Record Status:{' '}
                  {submittedResult.savedToCloud
                    ? 'Persisted to JNLR Support Desk Queue'
                    : 'Recorded in Local Session'}
                </p>
              </div>
              <p className="text-xs sm:text-sm text-[#334155] whitespace-pre-line leading-relaxed">
                {submittedResult.ackEmail.body}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('portal')}
                className="px-6 py-3 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] transition-colors"
              >
                {user ? 'View Order in Author Portal' : 'Go to Author Portal'}
              </button>
              <button
                type="button"
                onClick={handleResetForm}
                className="px-6 py-3 border border-[#D9D5C9] text-[#0B1F3A] text-sm font-medium hover:bg-[#F4F3EE] transition-colors"
              >
                Submit Another Order
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-[#E6E3DA] p-6 sm:p-10 space-y-8">
            {/* Step Progress Header */}
            <div className="border-b border-[#E6E3DA] pb-6 space-y-4">
              <div className="space-y-1.5">
                <p className="text-xs uppercase tracking-widest text-[#8B6914] font-semibold">
                  Optional Paid Platform Assistance · ₹{RESEARCH_VISIBILITY_FEE_INR} / Paper
                </p>
                <h2
                  id="visibility-order-heading"
                  className="font-serif text-3xl text-[#0B1F3A] font-semibold"
                >
                  Request Research Visibility Assistance
                </h2>
                <p className="text-sm text-[#475569]">
                  Remember: Publishing directly on the JNLR website is <strong>free (₹0)</strong>.
                  Complete this order only for optional external academic platform assistance.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div
                  className={`p-3.5 border text-xs flex items-center gap-3 ${
                    step === 1
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                      : 'bg-[#F4F3EE] text-[#0B1F3A] border-[#C5A34E]'
                  }`}
                >
                  <span className="font-mono font-semibold">01</span>
                  <span className="font-medium">Paper Details, PDF Upload &amp; Author Consent</span>
                </div>
                <div
                  className={`p-3.5 border text-xs flex items-center gap-3 ${
                    step === 2
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                      : 'bg-[#FBFBF9] text-[#64748B] border-[#E6E3DA]'
                  }`}
                >
                  <span className="font-mono font-semibold">02</span>
                  <span className="font-medium">
                    Payment Options (₹{RESEARCH_VISIBILITY_FEE_INR}) &amp; Confirm After Payment
                  </span>
                </div>
              </div>
            </div>

            {Object.keys(errors).length > 0 && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 p-4 flex items-start gap-3 text-xs text-red-900"
              >
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="font-semibold">
                  Please review the highlighted fields before continuing.
                </p>
              </div>
            )}

            {/* =================================================================
                STEP 1: ORDER DETAILS, PDF UPLOAD, PLATFORMS & CONSENT
               ================================================================= */}
            {step === 1 && (
              <div className="space-y-8">
                {!isAuthenticatedAndVerified && (
                  <AuthorAuthPanel
                    compact
                    heading="Sign In or Register with Email to Upload Manuscript PDF"
                    description="Sign in with a 6-digit email verification code or register a free JNLR Author Account so your ₹399 external platform order, receipt, and platform links remain accessible in your Author Portal."
                    initialName={authorName}
                    initialEmail={authorEmail}
                  />
                )}
              <form onSubmit={handleProceedToPayment} className="space-y-8" noValidate>
                {/* 1. Author Details */}
                <fieldset className="space-y-4">
                  <legend className="font-serif text-xl text-[#0B1F3A] font-semibold pb-2 border-b border-[#E6E3DA] w-full">
                    1. Author Information
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="rva-author-name"
                        className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
                      >
                        Author Name <span className="text-red-700">*</span>
                      </label>
                      <input
                        ref={authorNameRef}
                        id="rva-author-name"
                        type="text"
                        value={authorName}
                        onChange={(e) => setAuthorName(e.target.value)}
                        placeholder="Full legal or academic name"
                        className="w-full px-3.5 py-2.5 bg-[#FBFBF9] border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
                        required
                      />
                      {errors.authorName && (
                        <p className="text-xs text-red-700 mt-1">{errors.authorName}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="rva-author-email"
                        className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
                      >
                        Email Address <span className="text-red-700">*</span>
                      </label>
                      <input
                        id="rva-author-email"
                        type="email"
                        value={authorEmail}
                        onChange={(e) => setAuthorEmail(e.target.value)}
                        placeholder="author@university.edu"
                        className="w-full px-3.5 py-2.5 bg-[#FBFBF9] border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
                        required
                      />
                      {errors.authorEmail && (
                        <p className="text-xs text-red-700 mt-1">{errors.authorEmail}</p>
                      )}
                    </div>
                  </div>

                  <div className="sm:w-1/2 sm:pr-2">
                    <label
                      htmlFor="rva-contact-number"
                      className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
                    >
                      Contact Number <span className="text-red-700">*</span>
                    </label>
                    <input
                      id="rva-contact-number"
                      type="tel"
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 bg-[#FBFBF9] border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
                      required
                    />
                    {errors.contactNumber && (
                      <p className="text-xs text-red-700 mt-1">{errors.contactNumber}</p>
                    )}
                  </div>
                </fieldset>

                {/* 2. Research Paper & PDF Upload */}
                <fieldset className="space-y-4">
                  <legend className="font-serif text-xl text-[#0B1F3A] font-semibold pb-2 border-b border-[#E6E3DA] w-full">
                    2. Research Paper &amp; PDF Document
                  </legend>

                  <div>
                    <label
                      htmlFor="rva-paper-title"
                      className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
                    >
                      Research Paper Title <span className="text-red-700">*</span>
                    </label>
                    <input
                      id="rva-paper-title"
                      type="text"
                      value={paperTitle}
                      onChange={(e) => setPaperTitle(e.target.value)}
                      placeholder="Enter the complete title of your legal research paper or article"
                      className="w-full px-3.5 py-2.5 bg-[#FBFBF9] border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
                      required
                    />
                    {errors.paperTitle && (
                      <p className="text-xs text-red-700 mt-1">{errors.paperTitle}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="rva-pdf-upload"
                      className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
                    >
                      Research Paper Upload (PDF) <span className="text-red-700">*</span>
                    </label>
                    <div className="bg-[#FBFBF9] border border-dashed border-[#CBD5E1] p-5 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <label
                          htmlFor="rva-pdf-upload"
                          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0B1F3A] text-white text-xs font-medium cursor-pointer hover:bg-[#132C50] w-fit"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          Choose PDF File
                        </label>
                        <input
                          id="rva-pdf-upload"
                          type="file"
                          accept=".pdf,application/pdf"
                          onChange={handleFileChange}
                          className="sr-only"
                        />
                        {pdfFileName ? (
                          <div className="flex items-center gap-2 text-xs text-[#0B1F3A]">
                            <FileText className="w-4 h-4 text-[#8B6914] shrink-0" aria-hidden="true" />
                            <span className="font-mono break-all">{pdfFileName}</span>
                            <span className="text-[#64748B] shrink-0">
                              ({formatFileSize(pdfFileSizeBytes)})
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-[#64748B]">
                            Accepted format: .pdf only (maximum 25 MB).
                          </span>
                        )}
                      </div>
                    </div>
                    {errors.pdfFileName && (
                      <p className="text-xs text-red-700 mt-1">{errors.pdfFileName}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="rva-abstract"
                      className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
                    >
                      Abstract <span className="text-red-700">*</span>
                    </label>
                    <textarea
                      id="rva-abstract"
                      rows={5}
                      value={abstract}
                      onChange={(e) => setAbstract(e.target.value)}
                      placeholder="Provide your research paper abstract (150–300 words recommended for academic platform metadata)..."
                      className="w-full px-3.5 py-2.5 bg-[#FBFBF9] border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
                      required
                    />
                    {errors.abstract && (
                      <p className="text-xs text-red-700 mt-1">{errors.abstract}</p>
                    )}
                  </div>
                </fieldset>

                {/* 3. Preferred Academic Platforms */}
                <fieldset className="space-y-3">
                  <legend className="font-serif text-xl text-[#0B1F3A] font-semibold pb-2 border-b border-[#E6E3DA] w-full">
                    3. Preferred Academic Platforms <span className="text-red-700">*</span>
                  </legend>
                  <p className="text-xs text-[#64748B]">
                    Select all external platforms you would like included under this ₹
                    {RESEARCH_VISIBILITY_FEE_INR} order.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    {ACADEMIC_VISIBILITY_PLATFORMS.map((platform) => {
                      const checked = preferredPlatforms.includes(platform);
                      return (
                        <label
                          key={platform}
                          className={`flex items-start gap-3 p-4 border cursor-pointer transition-colors ${
                            checked
                              ? 'border-[#0B1F3A] bg-[#F4F3EE]'
                              : 'border-[#E6E3DA] bg-[#FBFBF9] hover:border-[#CBD5E1]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePlatform(platform)}
                            className="mt-0.5 accent-[#0B1F3A]"
                          />
                          <span className="text-sm font-medium text-[#0B1F3A]">{platform}</span>
                        </label>
                      );
                    })}
                  </div>
                  {errors.preferredPlatforms && (
                    <p className="text-xs text-red-700 mt-1">{errors.preferredPlatforms}</p>
                  )}
                </fieldset>

                {/* 4. Author Consent */}
                <fieldset className="space-y-3">
                  <legend className="font-serif text-xl text-[#0B1F3A] font-semibold pb-2 border-b border-[#E6E3DA] w-full">
                    4. Author Consent &amp; Copyright Compliance
                  </legend>
                  <label className="flex items-start gap-3 p-4 bg-[#FBFBF9] border border-[#E6E3DA] cursor-pointer">
                    <input
                      id="rva-author-consent"
                      type="checkbox"
                      checked={authorConsent}
                      onChange={(e) => setAuthorConsent(e.target.checked)}
                      className="mt-1 accent-[#0B1F3A]"
                    />
                    <span className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                      I confirm that I am the author (or hold written permission from all co-authors)
                      and possess full copyright authority to share this manuscript on third-party
                      academic platforms. I grant explicit permission to Koko Legal Publications to
                      prepare metadata and assist with eligible submissions/uploads, and I
                      acknowledge that third-party acceptance or indexing is never guaranteed and
                      remains separate from JNLR&apos;s free website publication and peer-review
                      process.
                    </span>
                  </label>
                  {errors.authorConsent && (
                    <p className="text-xs text-red-700">{errors.authorConsent}</p>
                  )}
                </fieldset>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E6E3DA]">
                  <p className="text-xs text-[#64748B]">
                    Next step: Choose a payment option (UPI / QR / Bank Transfer) and confirm after
                    paying ₹{RESEARCH_VISIBILITY_FEE_INR}.
                  </p>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 bg-[#0B1F3A] text-white font-semibold text-sm hover:bg-[#132C50] transition-colors"
                  >
                    {isAuthenticatedAndVerified
                      ? `Proceed to Payment Options — ₹${RESEARCH_VISIBILITY_FEE_INR}`
                      : `Sign In / Register to Continue (₹${RESEARCH_VISIBILITY_FEE_INR})`}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
              </div>
            )}

            {/* =================================================================
                STEP 2: CHOOSE PAYMENT OPTION -> AFTER YOU PAY CONFIRMATION
               ================================================================= */}
            {step === 2 && (
              <form onSubmit={handleConfirmPaymentSubmit} className="space-y-8" noValidate>
                {/* Compact Order Summary Strip */}
                <div className="bg-[#FBFBF9] border border-[#E6E3DA] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 text-xs">
                    <p className="uppercase tracking-wider text-[#8B6914] font-semibold">
                      Order Summary Ready for Payment
                    </p>
                    <p className="font-serif text-base text-[#0B1F3A] font-semibold">
                      {paperTitle}
                    </p>
                    <p className="text-[#475569]">
                      {authorName} · <span className="font-mono">{pdfFileName}</span> ·{' '}
                      {preferredPlatforms.join(', ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="sm:text-right">
                      <p className="text-[11px] uppercase tracking-wider text-[#64748B]">
                        Total Payable
                      </p>
                      <p className="font-serif text-2xl font-semibold text-[#0B1F3A] tabular-nums">
                        ₹{RESEARCH_VISIBILITY_FEE_INR}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setErrors({});
                        setStep(1);
                      }}
                      className="px-3 py-2 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE]"
                    >
                      Edit Details
                    </button>
                  </div>
                </div>

                {/* Part A: Payment Options */}
                <fieldset className="space-y-4">
                  <legend className="font-serif text-xl text-[#0B1F3A] font-semibold pb-2 border-b border-[#E6E3DA] w-full">
                    Step 2A. Select Payment Option &amp; Pay ₹{RESEARCH_VISIBILITY_FEE_INR}
                  </legend>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(
                      [
                        {
                          method: 'UPI QR Code' as const,
                          label: 'Scan UPI QR Code',
                          sub: 'GPay, PhonePe, Paytm, BHIM',
                          Icon: QrCode,
                        },
                        {
                          method: 'UPI ID / App' as const,
                          label: 'UPI ID / UPI App',
                          sub: 'Direct ₹399 UPI app pay',
                          Icon: Smartphone,
                        },
                        {
                          method: 'Bank Transfer (IMPS / NEFT)' as const,
                          label: 'Bank Transfer',
                          sub: 'IMPS / NEFT / RTGS',
                          Icon: Building2,
                        },
                      ]
                    ).map(({ method, label, sub, Icon }) => {
                      const active = paymentMethod === method;
                      return (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          aria-pressed={active}
                          className={`text-left p-4 border transition-colors space-y-1.5 ${
                            active
                              ? 'border-[#0B1F3A] bg-[#0B1F3A] text-white'
                              : 'border-[#E6E3DA] bg-[#FBFBF9] text-[#0B1F3A] hover:border-[#0B1F3A]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <Icon
                                className={`w-4 h-4 shrink-0 ${
                                  active ? 'text-[#C5A34E]' : 'text-[#8B6914]'
                                }`}
                                aria-hidden="true"
                              />
                              <span className="text-sm font-semibold truncate">{label}</span>
                            </div>
                            <span
                              className={`font-mono text-xs font-semibold shrink-0 tabular-nums ${
                                active ? 'text-[#C5A34E]' : 'text-[#0B1F3A]'
                              }`}
                            >
                              ₹{RESEARCH_VISIBILITY_FEE_INR}
                            </span>
                          </div>
                          <p className={`text-xs ${active ? 'text-[#CBD5E1]' : 'text-[#64748B]'}`}>
                            {sub}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Payment Option Panel */}
                  <div className="bg-[#F4F3EE] border border-[#D9D5C9] p-6 space-y-5">
                    {/* Direct ₹399 Amount Banner inside Payment Option */}
                    <div className="bg-[#0B1F3A] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-[11px] uppercase tracking-widest text-[#C5A34E] font-semibold">
                          Direct Payment Amount · {paymentMethod}
                        </p>
                        <p className="text-xs text-[#CBD5E1]">
                          Payee: <strong className="text-white">{beneficiaryName}</strong>
                        </p>
                      </div>
                      <p className="font-serif text-2xl sm:text-3xl font-semibold text-white tabular-nums whitespace-nowrap">
                        ₹{RESEARCH_VISIBILITY_FEE_INR}
                        <span className="text-xs font-sans font-normal text-[#CBD5E1]">.00 INR</span>
                      </p>
                    </div>

                    {paymentMethod === 'UPI QR Code' && (
                      <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
                        <div className="bg-white border border-[#D9D5C9] p-4 shrink-0 flex flex-col items-center space-y-3 w-full max-w-[260px]">
                          {usesDefaultKunalUpi && qrMode === 'official' ? (
                            <img
                              src={ASSETS.paymentQrImage}
                              alt={`Official Google Pay UPI QR code for ${beneficiaryName} (${configuredUpiId}) — Pay ₹${RESEARCH_VISIBILITY_FEE_INR}`}
                              className="w-56 h-auto object-contain block"
                            />
                          ) : upiQrDataUrl ? (
                            <div className="p-2 text-center space-y-2">
                              <img
                                src={upiQrDataUrl}
                                alt={`Direct ₹${RESEARCH_VISIBILITY_FEE_INR} pre-filled UPI QR code for ${configuredUpiId}`}
                                className="w-48 h-48 mx-auto block"
                              />
                              <p className="font-mono text-[11px] text-[#0B1F3A] font-semibold">
                                Auto-fills ₹{RESEARCH_VISIBILITY_FEE_INR}.00 in UPI Apps
                              </p>
                            </div>
                          ) : (
                            <div className="w-48 h-48 bg-[#FBFBF9] border border-dashed border-[#94A3B8] flex flex-col items-center justify-center p-4 text-center space-y-2">
                              <QrCode className="w-10 h-10 text-[#64748B]" aria-hidden="true" />
                              <p className="text-[11px] text-[#475569] leading-snug">
                                Generating ₹{RESEARCH_VISIBILITY_FEE_INR} UPI QR...
                              </p>
                            </div>
                          )}

                          <div className="w-full pt-2 border-t border-[#E6E3DA] text-center">
                            <p className="font-mono text-xs font-semibold text-[#0B1F3A]">
                              Payable: ₹{RESEARCH_VISIBILITY_FEE_INR}.00
                            </p>
                          </div>

                          {usesDefaultKunalUpi && upiQrDataUrl && (
                            <div className="grid grid-cols-2 gap-1.5 w-full pt-1">
                              <button
                                type="button"
                                onClick={() => setQrMode('official')}
                                className={`px-2 py-1.5 text-[11px] font-medium border transition-colors ${
                                  qrMode === 'official'
                                    ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                                    : 'bg-[#FBFBF9] text-[#0B1F3A] border-[#D9D5C9] hover:bg-[#F4F3EE]'
                                }`}
                              >
                                Official QR
                              </button>
                              <button
                                type="button"
                                onClick={() => setQrMode('direct399')}
                                className={`px-2 py-1.5 text-[11px] font-medium border transition-colors ${
                                  qrMode === 'direct399'
                                    ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                                    : 'bg-[#FBFBF9] text-[#0B1F3A] border-[#D9D5C9] hover:bg-[#F4F3EE]'
                                }`}
                              >
                                Auto ₹{RESEARCH_VISIBILITY_FEE_INR} QR
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="space-y-4 text-xs text-[#334155] leading-relaxed flex-1 w-full">
                          <div className="space-y-1.5">
                            <p className="text-base font-serif font-semibold text-[#0B1F3A]">
                              Scan &amp; Pay ₹{RESEARCH_VISIBILITY_FEE_INR} with Any UPI App
                            </p>
                            <p>
                              Open <strong>Google Pay, PhonePe, Paytm, or BHIM</strong> and scan the
                              QR code to pay{' '}
                              <strong className="font-mono text-[#0B1F3A]">
                                ₹{RESEARCH_VISIBILITY_FEE_INR}.00
                              </strong>{' '}
                              directly to <strong>{beneficiaryName}</strong>.
                            </p>
                          </div>

                          <div className="bg-white border border-[#E6E3DA] p-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="text-[11px] uppercase tracking-wider text-[#64748B]">
                                Official UPI ID
                              </p>
                              <p className="font-mono text-sm sm:text-base font-semibold text-[#0B1F3A] mt-0.5 break-all">
                                {configuredUpiId}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopy('upi-qr', configuredUpiId)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE]"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              {copiedField === 'upi-qr' ? 'Copied UPI ID' : 'Copy UPI ID'}
                            </button>
                          </div>

                          {upiUri && (
                            <div className="flex flex-wrap items-center gap-3">
                              <a
                                href={upiUri}
                                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50] transition-colors"
                              >
                                <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                                Pay ₹{RESEARCH_VISIBILITY_FEE_INR} Now via UPI App
                              </a>
                              <span className="text-[11px] text-[#64748B]">
                                Opens your mobile UPI app with ₹{RESEARCH_VISIBILITY_FEE_INR} pre-filled.
                              </span>
                            </div>
                          )}

                          <p className="text-[#475569] border-t border-[#D9D5C9] pt-3">
                            <strong>Next:</strong> Right after completing your ₹
                            {RESEARCH_VISIBILITY_FEE_INR} payment, enter the 12-digit UTR /
                            Transaction ID in <strong>Step 2B</strong> below to immediately activate
                            order processing.
                          </p>
                        </div>
                      </div>
                    )}

                    {paymentMethod === 'UPI ID / App' && (
                      <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <p className="text-xs uppercase tracking-wider text-[#8B6914] font-semibold">
                              Pay ₹{RESEARCH_VISIBILITY_FEE_INR} Directly via UPI ID / Mobile UPI App
                            </p>
                            <p className="text-sm text-[#0B1F3A] font-medium mt-0.5">
                              Send{' '}
                              <span className="font-mono font-semibold">
                                ₹{RESEARCH_VISIBILITY_FEE_INR}.00
                              </span>{' '}
                              to <strong>{beneficiaryName}</strong> via GPay, PhonePe, Paytm, or BHIM.
                            </p>
                          </div>
                          {upiUri && (
                            <a
                              href={upiUri}
                              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50] shrink-0"
                            >
                              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                              Pay ₹{RESEARCH_VISIBILITY_FEE_INR} in UPI App
                            </a>
                          )}
                        </div>

                        <div className="bg-white border border-[#E6E3DA] p-4 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-[11px] uppercase tracking-wider text-[#64748B]">
                              Official UPI ID (Amount: ₹{RESEARCH_VISIBILITY_FEE_INR})
                            </p>
                            <p className="font-mono text-base font-semibold text-[#0B1F3A] mt-0.5 break-all">
                              {configuredUpiId}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy('upi', configuredUpiId)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE]"
                          >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            {copiedField === 'upi' ? 'Copied UPI ID' : 'Copy UPI ID'}
                          </button>
                        </div>

                        <p className="text-xs text-[#475569]">
                          After completing your ₹{RESEARCH_VISIBILITY_FEE_INR} payment, enter your
                          12-digit UTR / Transaction ID in Step 2B below to activate processing
                          immediately.
                        </p>
                      </div>
                    )}

                    {paymentMethod === 'Bank Transfer (IMPS / NEFT)' && (
                      <div className="space-y-3 text-xs text-[#334155] leading-relaxed">
                        <p className="text-sm font-semibold text-[#0B1F3A]">
                          Direct Bank Transfer (IMPS / NEFT) — Pay ₹{RESEARCH_VISIBILITY_FEE_INR}.00
                        </p>
                        <p>
                          Beneficiary: <strong className="text-[#0B1F3A]">{beneficiaryName}</strong>{' '}
                          · Exact Transfer Amount:{' '}
                          <strong className="font-mono text-[#0B1F3A]">
                            ₹{RESEARCH_VISIBILITY_FEE_INR}.00
                          </strong>
                        </p>
                        {configuredBankDetails ? (
                          <div className="bg-white border border-[#E6E3DA] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <pre className="font-mono text-xs text-[#0B1F3A] whitespace-pre-wrap">
                              {configuredBankDetails}
                            </pre>
                            <button
                              type="button"
                              onClick={() => handleCopy('bank', configuredBankDetails)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE] shrink-0"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              {copiedField === 'bank' ? 'Copied' : 'Copy Details'}
                            </button>
                          </div>
                        ) : (
                          <div className="bg-white border border-[#E6E3DA] p-4">
                            For IMPS / NEFT account number and IFSC details of{' '}
                            <strong>{beneficiaryName}</strong>, please contact{' '}
                            <a
                              href={`mailto:${settings.contactEmail}`}
                              className="text-[#0B1F3A] underline underline-offset-2 font-medium"
                            >
                              {settings.contactEmail}
                            </a>{' '}
                            or use the instant <strong>Scan UPI QR Code (₹{RESEARCH_VISIBILITY_FEE_INR})</strong>{' '}
                            tab above. Once your ₹{RESEARCH_VISIBILITY_FEE_INR} transfer is complete,
                            submit your UTR / Transaction reference below to activate processing.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </fieldset>

                {/* Part B: After You Pay — Confirm Payment & Activate Processing */}
                <fieldset className="space-y-4">
                  <legend className="font-serif text-xl text-[#0B1F3A] font-semibold pb-2 border-b border-[#E6E3DA] w-full">
                    Step 2B. After You Pay ₹{RESEARCH_VISIBILITY_FEE_INR} — Activate Processing
                  </legend>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    Completed your{' '}
                    <strong className="font-mono text-[#0B1F3A]">
                      ₹{RESEARCH_VISIBILITY_FEE_INR}
                    </strong>{' '}
                    payment via <strong className="text-[#0B1F3A]">{paymentMethod}</strong>? Enter
                    your transaction reference below to immediately{' '}
                    <strong className="text-[#0B1F3A]">activate order processing</strong>, generate
                    your Order Reference Number, and receive your confirmation email.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="rva-payment-ref"
                        className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
                      >
                        Transaction ID / UTR Reference Number <span className="text-red-700">*</span>
                      </label>
                      <input
                        id="rva-payment-ref"
                        type="text"
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        placeholder="e.g., 412987654321 or UTR..."
                        className="w-full px-3.5 py-2.5 bg-[#FBFBF9] border border-[#D9D5C9] text-sm font-mono text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
                        required
                      />
                      {errors.paymentReference && (
                        <p className="text-xs text-red-700 mt-1">{errors.paymentReference}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="rva-payment-receipt"
                        className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
                      >
                        Payment Receipt / Screenshot (Optional)
                      </label>
                      <div className="flex items-center gap-2.5 px-3 py-2 bg-[#FBFBF9] border border-[#D9D5C9]">
                        <label
                          htmlFor="rva-payment-receipt"
                          className="px-3 py-1 bg-[#F4F3EE] border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] cursor-pointer hover:bg-[#E6E3DA] shrink-0"
                        >
                          Attach Proof
                        </label>
                        <input
                          id="rva-payment-receipt"
                          type="file"
                          accept=".png,.jpg,.jpeg,.pdf"
                          onChange={(e) => setPaymentReceiptName(e.target.files?.[0]?.name || '')}
                          className="sr-only"
                        />
                        <span className="text-xs text-[#64748B] truncate font-mono">
                          {paymentReceiptName || 'PNG / JPG / PDF (optional)'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <label className="flex items-start gap-3 p-4 bg-[#FBFBF9] border border-[#E6E3DA] cursor-pointer">
                    <input
                      id="rva-payment-confirmed"
                      type="checkbox"
                      checked={paymentConfirmed}
                      onChange={(e) => setPaymentConfirmed(e.target.checked)}
                      className="mt-1 accent-[#0B1F3A]"
                    />
                    <span className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                      I confirm that I have completed the{' '}
                      <strong className="text-[#0B1F3A]">₹{RESEARCH_VISIBILITY_FEE_INR}</strong>{' '}
                      payment to {beneficiaryName} via{' '}
                      <strong className="text-[#0B1F3A]">{paymentMethod}</strong> and authorize
                      immediate activation of Research Visibility Assistance processing while my UTR
                      reference is verified.
                    </span>
                  </label>
                  {errors.paymentConfirmed && (
                    <p className="text-xs text-red-700">{errors.paymentConfirmed}</p>
                  )}
                </fieldset>

                {/* Verbatim Section 17 Disclaimer before submission */}
                <div className="bg-[#FBFBF9] border border-[#D9D5C9] p-4 text-xs text-[#475569] leading-relaxed">
                  <strong className="text-[#0B1F3A] uppercase tracking-wider text-[11px] block mb-1">
                    Mandatory Transparency Notice
                  </strong>
                  {RESEARCH_VISIBILITY_DISCLAIMER}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E6E3DA]">
                  <button
                    type="button"
                    onClick={() => {
                      setErrors({});
                      setStep(1);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-3 border border-[#D9D5C9] text-[#0B1F3A] text-sm font-medium hover:bg-[#F4F3EE]"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    Back to Details
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 bg-[#0B1F3A] text-white font-semibold text-sm hover:bg-[#132C50] transition-colors disabled:opacity-60"
                  >
                    {submitting
                      ? `Activating Processing & Recording ₹${RESEARCH_VISIBILITY_FEE_INR} Payment...`
                      : `I Have Paid ₹${RESEARCH_VISIBILITY_FEE_INR} — Activate Processing & Generate Order Ref`}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            )}
        </div>
      )}

      <AuthorAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialName={authorName}
        initialEmail={authorEmail}
        heading="Sign In or Register with Email to Upload PDF"
        description="Your paper details are preserved. Sign in with your email address or register a free JNLR Author Account to continue to ₹399 payment options."
      />
    </section>
  );
}

interface ResearchVisibilityPageProps {
  onNavigate: (page: RoutePage) => void;
  focusOrderForm?: boolean;
}

export function ResearchVisibilityPage({
  onNavigate,
  focusOrderForm = false,
}: ResearchVisibilityPageProps) {
  const { settings } = useJournal();
  const [triggerFocus, setTriggerFocus] = useState(0);

  return (
    <div>
      {/* Page Masthead */}
      <section className="bg-[#0B1F3A] text-white py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <p className="text-xs uppercase tracking-[0.2em] text-[#C5A34E] font-medium">
            {settings.publisher} · Optional Paid Support · Website Publication Remains Free (₹0)
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-white max-w-4xl leading-tight">
            Research Visibility &amp; Academic Platform Assistance
          </h1>
          <p className="text-sm sm:text-base text-[#CBD5E1] max-w-2xl leading-relaxed">
            Publishing directly on the JurisNova Law Review (JNLR) website is 100% free (₹0). For authors who also want
            external academic platform assistance across SSRN – Elsevier, Academia.edu, and Google
            Scholar discoverability readiness, optional paid support is available at ₹
            {RESEARCH_VISIBILITY_FEE_INR} / Paper.
          </p>
        </div>
      </section>

      {/* Reusable Full Service Showcase */}
      <ResearchVisibilityShowcase
        onSubmitFree={() => onNavigate('submit')}
        onRequestAssistance={() => setTriggerFocus((n) => n + 1)}
        compactTop
      />

      {/* Dedicated 2-Step Order & Payment Confirmation Section */}
      <VisibilityOrderCheckout
        onNavigate={onNavigate}
        focusOrderForm={focusOrderForm || triggerFocus > 0}
      />
    </div>
  );
}
