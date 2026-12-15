import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Clock, FileText, Newspaper } from 'lucide-react';
import { useJournal } from '../context/JournalContext';
import { isValidEmail } from '../utils/journalLogic';
import type { RoutePage } from './Layout';

interface InternshipsPageProps {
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

const PLANNED_TRACKS = [
  {
    index: '01',
    title: 'Legal Research & Doctrinal Analysis',
    icon: BookOpen,
    summary:
      'Assist with doctrinal research notes, statutory comparisons, legislative histories, and formal citation checks in OSCOLA, Bluebook, and APA formats.',
  },
  {
    index: '02',
    title: 'Editorial & Copy-Editing Support',
    icon: FileText,
    summary:
      'Learn academic journal standards through manuscript formatting checks, footnote verification, double-blind anonymization workflows, and pre-publication proofreading.',
  },
  {
    index: '03',
    title: 'Daily Legal News & Blog Desk',
    icon: Newspaper,
    summary:
      'Draft crisp daily court briefs, High Court and Supreme Court case updates, legislative summaries, and accessible legal commentary for the JNLR Daily News & Blog section.',
  },
] as const;

export function InternshipsPage({ onNavigate }: InternshipsPageProps) {
  const { settings, submitContactInquiry } = useJournal();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [institution, setInstitution] = useState('');
  const [track, setTrack] = useState<string>(PLANNED_TRACKS[0].title);
  const [note, setNote] = useState('');
  const [submitState, setSubmitState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const handleInterestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setSubmitState('error');
      setFeedback('Please enter your full name.');
      return;
    }
    if (!isValidEmail(email)) {
      setSubmitState('error');
      setFeedback('Please enter a valid academic or personal email address.');
      return;
    }
    if (institution.trim().length < 2) {
      setSubmitState('error');
      setFeedback('Please enter your law school, university, or current academic year.');
      return;
    }

    setSubmitState('submitting');
    setFeedback('');
    try {
      const composedMessage = [
        `Internship Program Early Notification Request (Coming Soon)`,
        `Institution / Year: ${institution.trim()}`,
        `Preferred Track: ${track}`,
        note.trim() ? `Research Interests / Note: ${note.trim()}` : 'Research Interests / Note: Not specified.',
      ].join('\n');

      const res = await submitContactInquiry({
        name: fullName.trim(),
        email: email.trim(),
        inquiryType: 'General Inquiry',
        subject: `Internship Waitlist Notification — ${track}`,
        message: composedMessage,
      });

      setSubmitState('success');
      setFeedback(
        `Interest recorded and forwarded to ${res.recipientEmail}. You will be notified when JurisNova Law Review (JNLR) opens applications for the inaugural internship cohort.`
      );
      setFullName('');
      setEmail('');
      setInstitution('');
      setNote('');
    } catch {
      setSubmitState('error');
      setFeedback(
        `Could not record your request right now. You may also write directly to ${settings.contactEmail}.`
      );
    }
  };

  return (
    <div className="bg-[#FBFBF9]">
      {/* Masthead */}
      <section className="bg-[#0B1F3A] text-white border-b border-[#1D3D6B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="max-w-3xl space-y-5">
            <p className="text-xs uppercase tracking-[0.2em] text-[#C5A34E] font-medium">
              {settings.publisher} · Academic Mentorship &amp; Training · Coming Soon
            </p>
            <h1 className="font-serif text-3xl sm:text-5xl font-semibold leading-[1.14] text-white">
              JNLR Legal Research &amp; Editorial Internship Program
            </h1>
            <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
              JurisNova Law Review is preparing to launch a structured, merit-based remote
              internship program for law students and early-career legal researchers. Applications
              are not open yet—inaugural cohort dates, intake guidelines, and formal application
              forms will be announced here shortly.
            </p>

            <div className="pt-4 border-t border-white/15 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#E2E8F0]">
              <span className="inline-flex items-center gap-1.5 font-mono text-[#C5A34E]">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                Status: Coming Soon
              </span>
              <span aria-hidden="true" className="text-[#C5A34E]">·</span>
              <span>Mode: Online / Remote</span>
              <span aria-hidden="true" className="text-[#C5A34E]">·</span>
              <span>Application Fee: ₹0 (Merit-Based)</span>
              <span aria-hidden="true" className="text-[#C5A34E]">·</span>
              <span>Inaugural Cohort: Upcoming</span>
            </div>
          </div>
        </div>
      </section>

      {/* Planned Tracks */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-18">
        <div className="pb-5 border-b border-[#E6E3DA] mb-10 max-w-2xl space-y-1.5">
          <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium">
            Planned Program Structure
          </p>
          <h2 className="font-serif text-3xl text-[#0B1F3A] font-semibold">
            Proposed Internship Tracks
          </h2>
          <p className="text-sm text-[#475569]">
            The upcoming program is being structured around three focused legal research and
            academic publishing tracks.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
          {PLANNED_TRACKS.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.index}
                className="bg-white border border-[#E6E3DA] p-6 sm:p-7 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[#8B6914] font-semibold tabular-nums">
                      {item.index}
                    </span>
                    <Icon className="w-4 h-4 text-[#0B1F3A]" aria-hidden="true" />
                  </div>
                  <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed">{item.summary}</p>
                </div>
                <p className="pt-3 border-t border-[#E6E3DA] text-xs font-mono text-[#64748B]">
                  Applications: Coming Soon
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Program Standards + Early Notification Form */}
      <section className="bg-[#F4F3EE] border-t border-[#E6E3DA] py-14 lg:py-18">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Program Details */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium">
                Eligibility &amp; Standards
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#0B1F3A] font-semibold">
                What to Expect When Applications Open
              </h2>
            </div>

            <dl className="divide-y divide-[#D9D5C9] border-y border-[#D9D5C9] text-sm">
              <div className="py-4">
                <dt className="text-xs uppercase tracking-wider text-[#8B6914] font-semibold mb-1">
                  Eligible Candidates
                </dt>
                <dd className="text-[#334155] leading-relaxed">
                  Students enrolled in 3-year LL.B., 5-year integrated LL.B. (B.A. / B.B.A. / B.Com.
                  LL.B.), LL.M. scholars, and recent law graduates with strong legal writing skills.
                </dd>
              </div>
              <div className="py-4">
                <dt className="text-xs uppercase tracking-wider text-[#8B6914] font-semibold mb-1">
                  Duration &amp; Format
                </dt>
                <dd className="text-[#334155] leading-relaxed">
                  Planned 4 to 8 week remote cohorts with structured weekly research, editing, or
                  daily news desk milestones.
                </dd>
              </div>
              <div className="py-4">
                <dt className="text-xs uppercase tracking-wider text-[#8B6914] font-semibold mb-1">
                  Certification &amp; Integrity
                </dt>
                <dd className="text-[#334155] leading-relaxed">
                  There is no registration or application fee. Certificates of Completion will be
                  issued strictly upon verified, plagiarism-free completion of assigned work.
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => onNavigate('submit')}
                className="inline-flex items-center gap-1.5 text-[#0B1F3A] hover:text-[#8B6914] underline underline-offset-4"
              >
                Submit a Research Paper Instead
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <span aria-hidden="true" className="text-[#94A3B8]">·</span>
              <button
                type="button"
                onClick={() => onNavigate('blog')}
                className="inline-flex items-center gap-1.5 text-[#0B1F3A] hover:text-[#8B6914] underline underline-offset-4"
              >
                Explore Daily News &amp; Blog
              </button>
            </div>
          </div>

          {/* Right: Launch Notification / Waitlist Form */}
          <div className="lg:col-span-7 bg-white border border-[#E6E3DA] p-6 sm:p-8 space-y-5">
            <div className="border-b border-[#E6E3DA] pb-4 space-y-1">
              <p className="text-xs uppercase tracking-widest text-[#8B6914] font-semibold">
                Launch Alert · Coming Soon
              </p>
              <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
                Get Notified When Applications Open
              </h2>
              <p className="text-xs sm:text-sm text-[#475569]">
                Leave your academic contact details to receive an email notice as soon as JurisNova
                Law Review (JNLR) opens its inaugural internship intake.
              </p>
            </div>

            <form onSubmit={handleInterestSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="intern-full-name"
                    className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
                  >
                    Full Name <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="intern-full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Ananya Verma"
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="intern-email"
                    className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
                  >
                    Email Address <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="intern-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@lawuniversity.edu"
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="intern-institution"
                    className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
                  >
                    Law School / University &amp; Year <span className="text-red-700">*</span>
                  </label>
                  <input
                    id="intern-institution"
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="e.g., 3rd Year B.B.A. LL.B. (Hons.)"
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="intern-track"
                    className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
                  >
                    Preferred Track
                  </label>
                  <select
                    id="intern-track"
                    value={track}
                    onChange={(e) => setTrack(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] bg-white text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
                  >
                    {PLANNED_TRACKS.map((t) => (
                      <option key={t.index} value={t.title}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="intern-note"
                  className="block text-xs font-semibold text-[#0B1F3A] mb-1.5"
                >
                  Areas of Legal Interest (Optional)
                </label>
                <textarea
                  id="intern-note"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Constitutional Law, Intellectual Property Rights, Arbitration..."
                  className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
                />
              </div>

              {feedback && (
                <p
                  role="status"
                  className={`text-xs flex items-start gap-2 p-3 border ${
                    submitState === 'error'
                      ? 'bg-red-50 border-red-200 text-red-800'
                      : 'bg-[#F4F3EE] border-[#D9D5C9] text-[#0B1F3A]'
                  }`}
                >
                  {submitState === 'success' && (
                    <CheckCircle2 className="w-4 h-4 text-[#8B6914] shrink-0 mt-0.5" />
                  )}
                  <span>{feedback}</span>
                </p>
              )}

              <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#64748B]">
                  Official contact:{' '}
                  <span className="font-mono text-[#0B1F3A]">{settings.contactEmail}</span>
                </p>
                <button
                  type="submit"
                  disabled={submitState === 'submitting'}
                  className="px-6 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {submitState === 'submitting' ? 'Recording...' : 'Notify Me at Launch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
