import React, { useRef, useState } from 'react';
import {
  Award,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileText,
  GraduationCap,
  KeyRound,
  Mail,
  Search,
  Send,
  ShieldCheck,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  useJournal,
  type PublicApplicationTrackResult,
} from '../context/JournalContext';
import {
  EDITOR_PERMISSION_LABELS,
  LEGAL_CATEGORIES,
  getRoleDisplayLabel,
  isAcceptedManuscriptFilename,
  type EditorAccessRequestedRole,
} from '../utils/journalLogic';
import type { RoutePage } from './Layout';

interface ApplyEditorialPageProps {
  onNavigate: (page: RoutePage) => void;
}

export function ApplyEditorialPage({ onNavigate }: ApplyEditorialPageProps) {
  const { user, userProfile, submitPublicEditorialApplication, trackEditorialApplication } =
    useJournal();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [applicantName, setApplicantName] = useState(
    userProfile?.displayName || user?.displayName || ''
  );
  const [applicantEmail, setApplicantEmail] = useState(
    userProfile?.email || user?.email || ''
  );
  const [designation, setDesignation] = useState(userProfile?.designation || '');
  const [qualifications, setQualifications] = useState('');
  const [affiliation, setAffiliation] = useState(userProfile?.affiliation || '');
  const [requestedRole, setRequestedRole] = useState<EditorAccessRequestedRole>('editor');
  const [expertiseText, setExpertiseText] = useState(
    userProfile?.researchInterests?.join(', ') || ''
  );
  const [experience, setExperience] = useState('');
  const [statement, setStatement] = useState('');
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [cvError, setCvError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedResult, setSubmittedResult] = useState<{
    trackingRef: string;
    applicantEmail: string;
    requestedRole: string;
  } | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  // Public status tracker state
  const [trackRefInput, setTrackRefInput] = useState('');
  const [trackEmailInput, setTrackEmailInput] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState('');
  const [trackedResult, setTrackedResult] = useState<PublicApplicationTrackResult | null>(null);

  const handleCvSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCvError('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setCvFile(null);
      return;
    }
    if (!isAcceptedManuscriptFilename(file.name)) {
      setCvError('Please upload your CV / Resume in PDF, DOC, or DOCX format.');
      setCvFile(null);
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setCvError('CV / Resume file must not exceed 15 MB.');
      setCvFile(null);
      return;
    }
    setCvFile(file);
  };

  const addSpecializationTag = (category: string) => {
    const existing = expertiseText
      .split(/[,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (existing.some((c) => c.toLowerCase() === category.toLowerCase())) return;
    if (existing.length >= 10) return;
    setExpertiseText([...existing, category].join(', '));
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setCvError('');

    if (applicantName.trim().length < 2) {
      setFormError('Please enter your full legal or academic name.');
      return;
    }
    if (!applicantEmail.trim() || !applicantEmail.includes('@')) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (designation.trim().length < 2) {
      setFormError('Please enter your current professional or academic designation.');
      return;
    }
    if (qualifications.trim().length < 2) {
      setFormError('Please enter your educational qualifications (e.g., LL.M., Ph.D., LL.B.).');
      return;
    }
    if (affiliation.trim().length < 2) {
      setFormError('Please enter your institution, university, chamber, or organisation.');
      return;
    }
    if (expertiseText.trim().length < 2) {
      setFormError('Please specify at least one area of legal specialisation.');
      return;
    }
    if (experience.trim().length < 10) {
      setFormError('Please provide a brief summary of your editorial or legal research experience.');
      return;
    }
    if (statement.trim().length < 20) {
      setFormError(
        'Please write a short statement (at least 20 characters) explaining why you wish to join JurisNova Law Review.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitPublicEditorialApplication(
        {
          applicantName: applicantName.trim(),
          applicantEmail: applicantEmail.trim(),
          designation: designation.trim(),
          qualifications: qualifications.trim(),
          affiliation: affiliation.trim(),
          requestedRole,
          expertiseText: expertiseText.trim(),
          experience: experience.trim(),
          statement: statement.trim(),
        },
        cvFile
      );

      setSubmittedResult({
        trackingRef: res.trackingRef,
        applicantEmail: applicantEmail.trim(),
        requestedRole,
      });
      setTrackRefInput(res.trackingRef);
      setTrackEmailInput(applicantEmail.trim());
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to submit editorial application. Please review your details and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackingError('');
    setTrackedResult(null);

    if (!trackRefInput.trim() || !trackEmailInput.trim()) {
      setTrackingError('Enter both your Reference ID (JNLR-ED-...) and registered email address.');
      return;
    }

    setTrackingLoading(true);
    try {
      const res = await trackEditorialApplication(trackRefInput.trim(), trackEmailInput.trim());
      setTrackedResult(res);
    } catch (err) {
      setTrackingError(
        err instanceof Error ? err.message : 'No matching editorial application was found.'
      );
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleCopyRef = async (ref: string) => {
    try {
      await navigator.clipboard.writeText(ref);
      setCopiedRef(true);
      window.setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const statusBadgeClass = (status: string) => {
    if (status === 'Approved') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (status === 'Approved (Awaiting Activation)')
      return 'bg-amber-50 text-amber-900 border-amber-300';
    if (status === 'Rejected' || status === 'Declined' || status === 'Revoked')
      return 'bg-red-50 text-red-800 border-red-200';
    if (status === 'More Info Requested') return 'bg-sky-50 text-sky-900 border-sky-200';
    return 'bg-[#F3F1EA] text-[#0B1F3A] border-[#D6D2C4]';
  };

  return (
    <div className="bg-[#FAF9F5] min-h-screen">
      {/* Formal Academic Header */}
      <section className="bg-[#06101F] text-white border-b-2 border-[#C8A24A]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <p className="text-[11px] uppercase tracking-[0.26em] text-[#E6CE8A] font-semibold mb-3">
            JurisNova Law Review · Editorial Governance &amp; Recruitment
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-white">
            Apply for Editorial Position
          </h1>
          <p className="mt-4 max-w-3xl text-sm sm:text-base text-slate-300 leading-relaxed">
            JurisNova Law Review (JNLR), published by Koko Legal Publications, invites applications
            from legal scholars, practitioners, faculty members, and senior researchers to serve on
            our Editorial Desk and Peer Review Panel. All editorial appointments are reviewed
            directly by the Founder &amp; Publisher, Kunal Koko, and activated exclusively through a
            verified one-time invitation link.
          </p>
          <div className="mt-6 flex flex-wrap gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B1F3A] border border-[#C8A24A]/40 text-[#F1DFAD]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C8A24A]" />
              Founder-Verified Appointments
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B1F3A] border border-white/15 text-slate-200">
              <Award className="w-3.5 h-3.5 text-[#C8A24A]" />
              Zero Application Fee
            </span>
            <button
              type="button"
              onClick={() => onNavigate('activate-editor')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#C8A24A]/15 hover:bg-[#C8A24A]/25 border border-[#C8A24A] text-[#F1DFAD] transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Already Approved? Activate Editor Account
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Main Application Form */}
        <div className="lg:col-span-8">
          {submittedResult ? (
            <div className="bg-white border border-[#D6D2C4] shadow-sm p-8">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6 text-emerald-700" />
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#9B7729] font-semibold">
                    Editorial Application Recorded
                  </p>
                  <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold mt-1">
                    Thank You for Applying to JurisNova Law Review
                  </h2>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    Your application for{' '}
                    <strong className="text-[#0B1F3A]">
                      {getRoleDisplayLabel(submittedResult.requestedRole)}
                    </strong>{' '}
                    has been securely logged and the Founder &amp; Publisher has been notified
                    automatically. A confirmation notice has also been prepared for{' '}
                    <strong className="text-[#0B1F3A]">{submittedResult.applicantEmail}</strong>.
                  </p>
                </div>
              </div>

              <div className="mt-6 bg-[#FAF9F5] border border-[#D6D2C4] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500 font-semibold">
                    Application Reference ID
                  </p>
                  <p className="font-mono text-xl font-bold text-[#0B1F3A] mt-1">
                    {submittedResult.trackingRef}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Save this reference ID to track your review status below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyRef(submittedResult.trackingRef)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0B1F3A] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#143054] transition-colors"
                >
                  {copiedRef ? (
                    <>
                      <ClipboardCheck className="w-4 h-4 text-[#E6CE8A]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-[#E6CE8A]" />
                      Copy Reference
                    </>
                  )}
                </button>
              </div>

              <div className="mt-6 border-t border-[#E6E2D6] pt-5 text-xs text-slate-600 space-y-2">
                <p className="font-semibold text-[#0B1F3A] uppercase tracking-[0.12em]">
                  What Happens Next?
                </p>
                <ol className="list-decimal list-inside space-y-1.5">
                  <li>
                    The Founder reviews your qualifications, legal specialisation, editorial
                    experience, and uploaded CV.
                  </li>
                  <li>
                    If approved, the Founder assigns your editorial scope and sends a secure
                    one-time activation link to your email.
                  </li>
                  <li>
                    Editorial access becomes active only after you complete account verification and
                    set your password via the activation page.
                  </li>
                </ol>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setSubmittedResult(null)}
                  className="px-4 py-2.5 border border-[#0B1F3A] text-[#0B1F3A] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#0B1F3A] hover:text-white transition-colors"
                >
                  Submit Another Application
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('editorial-board')}
                  className="px-4 py-2.5 bg-[#C8A24A] text-[#06101F] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#b5903c] transition-colors"
                >
                  View Editorial Board
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmitApplication}
              className="bg-white border border-[#D6D2C4] shadow-sm p-6 sm:p-8 space-y-6"
            >
              <div className="border-b border-[#E6E2D6] pb-4">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#9B7729] font-semibold">
                  Official Editorial Application Form
                </p>
                <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold mt-1">
                  Candidate Credentials &amp; Editorial Profile
                </h2>
              </div>

              {formError && (
                <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 text-sm">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder="e.g., Dr. Ananya Verma / Adv. Rohan Kapoor"
                    className="w-full px-3.5 py-2.5 border border-[#CFCAC0] bg-[#FAF9F5] text-sm text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                    Email Address <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={applicantEmail}
                    onChange={(e) => setApplicantEmail(e.target.value)}
                    placeholder="name@university.edu or chamber email"
                    className="w-full px-3.5 py-2.5 border border-[#CFCAC0] bg-[#FAF9F5] text-sm text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                    Professional Designation <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="e.g., Assistant Professor of Law / Advocate"
                    className="w-full px-3.5 py-2.5 border border-[#CFCAC0] bg-[#FAF9F5] text-sm text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                    Educational Qualifications <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={qualifications}
                    onChange={(e) => setQualifications(e.target.value)}
                    placeholder="e.g., Ph.D. (Law), LL.M. (Constitutional Law), B.A. LL.B."
                    className="w-full px-3.5 py-2.5 border border-[#CFCAC0] bg-[#FAF9F5] text-sm text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                    Institution / Organisation <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={affiliation}
                    onChange={(e) => setAffiliation(e.target.value)}
                    placeholder="University, Law School, Firm, or Independent Chambers"
                    className="w-full px-3.5 py-2.5 border border-[#CFCAC0] bg-[#FAF9F5] text-sm text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                    Position Applied For <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={requestedRole}
                    onChange={(e) => setRequestedRole(e.target.value as EditorAccessRequestedRole)}
                    className="w-full px-3.5 py-2.5 border border-[#CFCAC0] bg-[#FAF9F5] text-sm text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                  >
                    <option value="editor">Editorial Desk (Editor)</option>
                    <option value="managing_editor">Managing Editor</option>
                    <option value="reviewer">Double-Blind Peer Reviewer</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                  Areas of Legal Specialisation <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={expertiseText}
                  onChange={(e) => setExpertiseText(e.target.value)}
                  placeholder="Comma-separated (e.g., Constitutional Law, Arbitration, Cyber Law)"
                  className="w-full px-3.5 py-2.5 border border-[#CFCAC0] bg-[#FAF9F5] text-sm text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {LEGAL_CATEGORIES.slice(0, 8).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => addSpecializationTag(cat)}
                      className="text-[11px] px-2.5 py-1 bg-[#F3F1EA] hover:bg-[#0B1F3A] hover:text-white text-[#0B1F3A] border border-[#D6D2C4] transition-colors"
                    >
                      + {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                  Editorial &amp; Research Experience <span className="text-red-600">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder="Summarise prior editorial board service, peer-review engagements, law review publications, or legal research supervision..."
                  className="w-full px-3.5 py-2.5 border border-[#CFCAC0] bg-[#FAF9F5] text-sm text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                  Upload CV / Academic Resume (PDF, DOC, or DOCX — Optional, Max 15 MB)
                </label>
                <div className="border border-dashed border-[#B7B1A2] bg-[#FAF9F5] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Upload className="w-5 h-5 text-[#9B7729] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0B1F3A] truncate">
                        {cvFile ? cvFile.name : 'Select your Curriculum Vitae / Resume'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {cvFile
                          ? `${(cvFile.size / 1024).toFixed(1)} KB attached`
                          : 'Accepted formats: .pdf, .doc, .docx (reviewed confidentially by Founder)'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={handleCvSelection}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 bg-[#0B1F3A] text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#143054] transition-colors"
                    >
                      {cvFile ? 'Change File' : 'Choose CV'}
                    </button>
                    {cvFile && (
                      <button
                        type="button"
                        onClick={() => {
                          setCvFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="px-3 py-2 border border-[#CFCAC0] text-xs text-slate-600 hover:text-red-700"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                {cvError && <p className="text-xs text-red-700 mt-1.5">{cvError}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1.5">
                  Statement of Purpose — Why Join JurisNova Law Review?{' '}
                  <span className="text-red-600">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  value={statement}
                  onChange={(e) => setStatement(e.target.value)}
                  placeholder="Describe your scholarly vision, commitment to double-blind peer review standards, and how you wish to contribute to JurisNova Law Review..."
                  className="w-full px-3.5 py-2.5 border border-[#CFCAC0] bg-[#FAF9F5] text-sm text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                />
              </div>

              <div className="bg-[#FAF9F5] border-l-2 border-[#C8A24A] p-4 text-xs text-slate-600 leading-relaxed">
                <strong className="text-[#0B1F3A]">Governance Notice:</strong> Submitting an
                application does not immediately grant editorial access. Applications are verified
                by the Founder &amp; Publisher, who assigns specific permissions (Research Paper
                Editor, Legal Article Editor, Blog Editor, Reviewer, or Managing Editor). All
                final publication approvals remain exclusively with the Founder.
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#0B1F3A] hover:bg-[#143054] text-white text-xs font-semibold uppercase tracking-[0.16em] transition-colors disabled:opacity-60"
                >
                  <Send className="w-4 h-4 text-[#E6CE8A]" />
                  {submitting ? 'Submitting Application...' : 'Submit Editorial Application'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('editorial-board')}
                  className="text-xs font-medium text-[#0B1F3A] hover:text-[#9B7729] underline underline-offset-4"
                >
                  Return to Editorial Board
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Right Sidebar: Application Status Tracker & Editorial Standards */}
        <div className="lg:col-span-4 space-y-6">
          {/* Application Status Tracker */}
          <div className="bg-white border border-[#D6D2C4] shadow-sm p-6">
            <div className="flex items-center gap-2.5 border-b border-[#E6E2D6] pb-3.5">
              <Search className="w-4 h-4 text-[#9B7729]" />
              <h3 className="font-serif text-lg font-semibold text-[#0B1F3A]">
                Track Application Status
              </h3>
            </div>
            <p className="text-xs text-slate-600 mt-3 leading-relaxed">
              Check the real-time review status of your editorial application using your Reference
              ID and email address.
            </p>

            <form onSubmit={handleTrackStatus} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1">
                  Reference ID
                </label>
                <input
                  type="text"
                  value={trackRefInput}
                  onChange={(e) => setTrackRefInput(e.target.value)}
                  placeholder="JNLR-ED-2026-XXXXXX"
                  className="w-full px-3 py-2 border border-[#CFCAC0] bg-[#FAF9F5] font-mono text-xs text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0B1F3A] mb-1">
                  Registered Email
                </label>
                <input
                  type="email"
                  value={trackEmailInput}
                  onChange={(e) => setTrackEmailInput(e.target.value)}
                  placeholder="applicant@domain.com"
                  className="w-full px-3 py-2 border border-[#CFCAC0] bg-[#FAF9F5] text-xs text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
                />
              </div>
              {trackingError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-2.5">
                  {trackingError}
                </p>
              )}
              <button
                type="submit"
                disabled={trackingLoading}
                className="w-full py-2.5 bg-[#0B1F3A] hover:bg-[#143054] text-white text-xs font-semibold uppercase tracking-[0.14em] transition-colors disabled:opacity-60"
              >
                {trackingLoading ? 'Checking...' : 'Check Status'}
              </button>
            </form>

            {trackedResult && (
              <div className="mt-5 pt-4 border-t border-[#E6E2D6] space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#0B1F3A]">
                    {trackedResult.trackingRef}
                  </span>
                  <span
                    className={`px-2 py-0.5 border text-[11px] font-semibold ${statusBadgeClass(
                      trackedResult.status
                    )}`}
                  >
                    {trackedResult.status}
                  </span>
                </div>
                <p className="text-slate-700">
                  <strong>Applicant:</strong> {trackedResult.applicantName}
                </p>
                <p className="text-slate-700">
                  <strong>Role:</strong> {getRoleDisplayLabel(trackedResult.requestedRole)}
                </p>
                {trackedResult.assignedPermissions.length > 0 && (
                  <div>
                    <p className="font-semibold text-[#0B1F3A] mb-1">Assigned Permissions:</p>
                    <div className="flex flex-wrap gap-1">
                      {trackedResult.assignedPermissions.map((perm) => (
                        <span
                          key={perm}
                          className="px-2 py-0.5 bg-[#FAF9F5] border border-[#D6D2C4] text-[10px] text-[#0B1F3A]"
                        >
                          {EDITOR_PERMISSION_LABELS[perm] || perm}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {trackedResult.reviewNote && (
                  <div className="p-2.5 bg-[#FAF9F5] border border-[#E6E2D6] text-slate-700">
                    <strong className="text-[#0B1F3A] block mb-0.5">Founder Note:</strong>
                    {trackedResult.reviewNote}
                  </div>
                )}
                {trackedResult.awaitingActivation && (
                  <button
                    type="button"
                    onClick={() => onNavigate('activate-editor')}
                    className="w-full py-2.5 bg-[#C8A24A] hover:bg-[#b5903c] text-[#06101F] font-semibold uppercase tracking-[0.12em] transition-colors flex items-center justify-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Proceed to Account Activation
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Editorial Roles & Governance Summary */}
          <div className="bg-[#0B1F3A] text-white border border-[#C8A24A]/40 p-6 space-y-4">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#E6CE8A] font-semibold">
              Editorial Responsibilities
            </p>
            <div className="space-y-3 text-xs text-slate-200">
              <div className="flex items-start gap-2.5">
                <GraduationCap className="w-4 h-4 text-[#C8A24A] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">Research Paper &amp; Article Editors</p>
                  <p className="text-slate-300 mt-0.5">
                    Oversee initial screening, coordinate double-blind peer review, request
                    revisions, and forward vetted manuscripts for Founder Final Approval.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-[#C8A24A] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">Legal Blog &amp; News Editors</p>
                  <p className="text-slate-300 mt-0.5">
                    Fact-check daily legal developments, case notes, and legal blogs prior to
                    Founder approval and publication.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Briefcase className="w-4 h-4 text-[#C8A24A] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">Managing Editors</p>
                  <p className="text-slate-300 mt-0.5">
                    Coordinate editorial turnaround across tracks, monitor revision queues, and
                    prepare issue-ready dossiers for the Founder.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <UserCheck className="w-4 h-4 text-[#C8A24A] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">Strict Permission Isolation</p>
                  <p className="text-slate-300 mt-0.5">
                    Editors receive dedicated dashboard access strictly scoped to their Founder-set
                    permissions.
                  </p>
                </div>
              </div>
            </div>
            <div className="pt-3 border-t border-white/10 text-[11px] text-slate-300 flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-[#C8A24A] shrink-0" />
              <span>Queries: Editorial Office · Koko Legal Publications</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
