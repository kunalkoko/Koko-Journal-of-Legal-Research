import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin } from 'lucide-react';
import { useJournal } from '../firebase/journalStore';
import { POLICY_PAGES } from '../data/journalContent';
import { isValidEmail, type ContactInquiry } from '../utils/journalLogic';
import { buildInquiryMailtoHref, OFFICIAL_INQUIRY_EMAIL } from '../utils/inquiryMailer';
import type { RoutePage } from './Layout';

const POLICY_NAV_LINKS: Array<{ page: RoutePage; label: string }> = [
  { page: 'about', label: 'About the Journal' },
  { page: 'aims-scope', label: 'Aims and Scope' },
  { page: 'author-guidelines', label: 'Author Guidelines' },
  { page: 'peer-review-policy', label: 'Peer Review Policy' },
  { page: 'publication-ethics', label: 'Publication Ethics' },
  { page: 'publication-charges', label: 'Publication Charges' },
  { page: 'plagiarism-policy', label: 'Plagiarism Policy' },
  { page: 'retraction-policy', label: 'Retraction & Correction' },
  { page: 'copyright-policy', label: 'Copyright Policy' },
  { page: 'privacy-policy', label: 'Privacy Policy' },
  { page: 'terms-conditions', label: 'Terms and Conditions' },
];

export function PolicyDocumentPage({
  pageKey,
  onNavigate,
}: {
  pageKey: string;
  onNavigate: (page: RoutePage) => void;
}) {
  const { settings } = useJournal();
  const content = POLICY_PAGES[pageKey] || POLICY_PAGES.about;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Left Policy Navigation Rail */}
        <aside className="lg:col-span-3 lg:sticky lg:top-24">
          <p className="text-xs uppercase tracking-widest text-[#8B6914] font-semibold mb-4">
            Journal Policies &amp; Governance
          </p>
          <nav aria-label="Journal Policies" className="border-t border-[#E6E3DA]">
            {POLICY_NAV_LINKS.map((link) => {
              const active = link.page === pageKey;
              return (
                <button
                  key={link.page}
                  type="button"
                  onClick={() => onNavigate(link.page)}
                  className={`w-full text-left py-2.5 px-3 text-sm border-b border-[#E6E3DA] transition-colors block ${
                    active
                      ? 'bg-[#0B1F3A] text-white font-medium'
                      : 'text-[#334155] hover:bg-[#F4F3EE] hover:text-[#0B1F3A]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Policy Prose */}
        <article className="lg:col-span-9 bg-white border border-[#E6E3DA] p-7 sm:p-10 lg:p-12 space-y-8">
          <header className="pb-6 border-b border-[#E6E3DA] space-y-2">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
              <span className="text-[#8B6914] font-medium">{settings.journalName}</span>
              <span aria-hidden="true">·</span>
              <span>{content.lastUpdated}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">ISSN: {settings.issn}</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold">
              {content.title}
            </h1>
            <p className="text-base text-[#475569]">{content.subtitle}</p>
          </header>

          <div className="space-y-8 max-w-prose">
            {content.sections.map((section) => (
              <section key={section.heading} className="space-y-3">
                <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
                  {section.heading}
                </h2>
                {section.paragraphs.map((p, i) => (
                  <p key={i} className="text-sm sm:text-base text-[#334155] leading-relaxed">
                    {p}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="space-y-2 pt-1 pl-5 list-disc text-sm sm:text-base text-[#334155]">
                    {section.bullets.map((b, i) => (
                      <li key={i} className="leading-relaxed">
                        {b}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <div className="pt-8 border-t border-[#E6E3DA] flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-[#64748B]">
              Published by {settings.publisher} · Founder &amp; Publisher: {settings.founderName}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('submit')}
              className="px-5 py-2.5 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50]"
            >
              Proceed to Manuscript Submission
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}

export function EditorialBoardPage({ onNavigate }: { onNavigate: (page: RoutePage) => void }) {
  const { settings, boardMembers } = useJournal();

  const sections: Array<'Leadership' | 'Editorial Board' | 'Peer Review Panel' | 'Advisory Board'> = [
    'Leadership',
    'Editorial Board',
    'Peer Review Panel',
    'Advisory Board',
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-12">
      <header className="border-b border-[#E6E3DA] pb-8 space-y-3 max-w-3xl">
        <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium">
          Editorial Governance
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold">
          Editorial Board
        </h1>
        <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
          Koko Journal of Legal Research lists only verified appointments. We do not publish
          placeholder names, fabricated affiliations, or unconfirmed advisory credentials.
        </p>
      </header>

      {/* Founder & Publisher — Always Featured */}
      <section className="bg-white border border-[#E6E3DA] p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-3">
          <div className="aspect-[3/4] max-w-[220px] bg-[#0B1F3A] p-6 flex flex-col justify-between text-white">
            <span className="text-[10px] uppercase tracking-widest text-[#C5A34E]">
              Founder &amp; Publisher
            </span>
            <div className="text-center space-y-2 my-auto">
              <div className="w-16 h-16 mx-auto border border-[#C5A34E]/60 flex items-center justify-center font-serif text-2xl text-[#C5A34E]">
                KK
              </div>
              <p className="font-serif text-base">{settings.founderName}</p>
            </div>
            <span className="text-[10px] text-center text-[#94A3B8]">
              Portrait placeholder
            </span>
          </div>
        </div>
        <div className="lg:col-span-9 space-y-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#8B6914] font-semibold">
              Founder &amp; Publisher
            </p>
            <h2 className="font-serif text-3xl text-[#0B1F3A] font-semibold mt-1">
              {settings.founderName}
            </h2>
            <p className="text-sm text-[#64748B]">
              {settings.journalName} ({settings.abbreviation}) · {settings.publisher}
            </p>
          </div>
          <div className="space-y-3 text-sm text-[#334155] leading-relaxed">
            {settings.founderBio.split(/\n\n+/).map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>
          <p className="text-xs text-[#475569]">
            <strong className="text-[#0B1F3A]">Academic Background:</strong>{' '}
            {settings.founderAcademicBackground}
          </p>
          <p className="text-xs text-[#64748B]">
            <strong className="text-[#0B1F3A]">Research Interests:</strong>{' '}
            {settings.founderResearchInterests.join(' · ')}
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <a
              href="https://www.instagram.com/wordsbykoko/"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-[#0B1F3A] underline underline-offset-4 hover:text-[#8B6914]"
            >
              Instagram: @wordsbykoko
            </a>
            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
            <a
              href="https://www.instagram.com/realkunal___/"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-[#0B1F3A] underline underline-offset-4 hover:text-[#8B6914]"
            >
              Personal: @realkunal___
            </a>
          </div>
        </div>
      </section>

      {/* Verified Board Appointments */}
      {boardMembers.length === 0 ? (
        <section className="bg-[#F4F3EE] border border-[#E6E3DA] p-8 sm:p-10 space-y-4">
          <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
            Open Call for Editorial Board &amp; Peer Reviewers
          </h2>
          <p className="text-sm text-[#334155] leading-relaxed max-w-3xl">
            As an independent inaugural legal research journal, KJLR is actively constituting its
            Editorial Board and Double-Blind Peer Review Panel. Law faculty, doctoral scholars,
            practising advocates, and subject-matter specialists in our sixteen legal research
            categories are invited to apply. Verified appointments are added exclusively by the
            Journal Administrator.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50]"
            >
              Submit Editorial / Reviewer Application
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-10">
          {sections.map((sectionName) => {
            const membersInSection = boardMembers.filter((m) => m.section === sectionName);
            if (membersInSection.length === 0) return null;
            return (
              <section key={sectionName} className="space-y-5">
                <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold pb-3 border-b border-[#E6E3DA]">
                  {sectionName}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {membersInSection.map((member) => (
                    <div key={member.id} className="bg-white border border-[#E6E3DA] p-6 space-y-2.5">
                      <p className="text-xs uppercase tracking-wider text-[#8B6914] font-semibold">
                        {member.roleTitle}
                      </p>
                      <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                        {member.name}
                      </h3>
                      {member.affiliation && (
                        <p className="text-xs text-[#64748B]">{member.affiliation}</p>
                      )}
                      {member.bio && (
                        <p className="text-sm text-[#475569] leading-relaxed pt-1">{member.bio}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ContactPage() {
  const { settings, submitContactInquiry } = useJournal();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [inquiryType, setInquiryType] = useState<ContactInquiry['inquiryType']>('General Inquiry');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [spamAnswer, setSpamAnswer] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [receipt, setReceipt] = useState<{
    inquiryId: string;
    recipientEmail: string;
    emailDelivered: boolean;
    activationRequired: boolean;
    mailtoHref: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (honeypot.trim()) nextErrors.spam = 'Automated request blocked.';
    if (name.trim().length < 2) nextErrors.name = 'Enter your full name.';
    if (!isValidEmail(email)) nextErrors.email = 'Enter a valid email address.';
    if (subject.trim().length < 3) nextErrors.subject = 'Enter a concise subject line.';
    if (message.trim().length < 10) nextErrors.message = 'Provide at least 10 characters in your message.';
    if (spamAnswer.trim() !== '9') nextErrors.spam = 'Please solve the anti-spam check (4 + 5 = 9).';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setStatus('submitting');
    try {
      const submissionPayload = { name, email, inquiryType, subject, message };
      const res = await submitContactInquiry(submissionPayload);
      setReceipt({
        inquiryId: res.inquiryId,
        recipientEmail: res.recipientEmail,
        emailDelivered: res.emailDelivered,
        activationRequired: res.activationRequired,
        mailtoHref: buildInquiryMailtoHref(submissionPayload, res.recipientEmail),
      });
      setStatus('success');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      setSpamAnswer('');
    } catch {
      setStatus('error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium mb-1">
              Editorial Office
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold">
              Contact Us
            </h1>
            <p className="text-sm text-[#475569] mt-3 leading-relaxed">
              Reach the Koko Journal of Legal Research editorial desk regarding manuscript
              submissions, double-blind peer review, editorial board or reviewer applications, or
              permissions inquiries.
            </p>
          </div>

          <div className="bg-white border border-[#E6E3DA] p-6 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#8B6914] mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-[#0B1F3A]">Direct Editorial Inbox</p>
                <a
                  href={`mailto:${OFFICIAL_INQUIRY_EMAIL}`}
                  className="text-[#0B1F3A] underline underline-offset-4 hover:text-[#8B6914] font-mono text-xs break-all"
                >
                  {OFFICIAL_INQUIRY_EMAIL}
                </a>
                <p className="text-xs text-[#64748B] mt-1">
                  Every inquiry submitted through this form is forwarded directly to{' '}
                  <strong className="text-[#0B1F3A]">{OFFICIAL_INQUIRY_EMAIL}</strong> and logged in
                  the Editorial Administration desk.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#8B6914] mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-[#0B1F3A]">Publisher</p>
                <p className="text-[#475569]">{settings.editorialOfficeLocation}</p>
                <p className="text-xs text-[#64748B] mt-1">
                  Founder &amp; Publisher: {settings.founderName} · ISSN: {settings.issn}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E6E3DA] p-7 sm:p-10">
          {status === 'success' ? (
            <div className="py-8 text-center space-y-4">
              <CheckCircle2 className="w-10 h-10 text-[#8B6914] mx-auto" />
              <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
                Inquiry Sent to the Editorial Office
              </h2>
              <p className="text-sm text-[#475569] max-w-md mx-auto leading-relaxed">
                Thank you for contacting Koko Journal of Legal Research. Your inquiry has been{' '}
                {receipt?.emailDelivered
                  ? 'delivered directly by email to '
                  : 'recorded and forwarded to '}
                <strong className="text-[#0B1F3A] font-mono">
                  {receipt?.recipientEmail || OFFICIAL_INQUIRY_EMAIL}
                </strong>
                .
              </p>
              {receipt?.inquiryId && (
                <p className="text-xs text-[#64748B] font-mono">
                  Reference ID: {receipt.inquiryId}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setStatus('idle');
                    setReceipt(null);
                  }}
                  className="px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50]"
                >
                  Send Another Inquiry
                </button>
                {receipt?.mailtoHref && (
                  <a
                    href={receipt.mailtoHref}
                    className="px-4 py-2.5 border border-[#D9D5C9] text-[#0B1F3A] text-xs font-medium hover:bg-[#F4F3EE]"
                  >
                    Also Open in Email App
                  </a>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold pb-3 border-b border-[#E6E3DA]">
                Send an Inquiry or Board Application
              </h2>

              {/* Honeypot spam field */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="contact-website">Website</label>
                <input
                  id="contact-website"
                  type="text"
                  tabIndex={-1}
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                  {errors.name && <p className="text-xs text-red-700 mt-1">{errors.name}</p>}
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                    Email Address *
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                  {errors.email && <p className="text-xs text-red-700 mt-1">{errors.email}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-type" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                    Inquiry Category *
                  </label>
                  <select
                    id="contact-type"
                    value={inquiryType}
                    onChange={(e) => setInquiryType(e.target.value as ContactInquiry['inquiryType'])}
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm bg-white focus:outline-none focus:border-[#0B1F3A]"
                  >
                    <option value="General Inquiry">General Inquiry</option>
                    <option value="Editorial Board Application">Editorial Board Application</option>
                    <option value="Peer Reviewer Application">Peer Reviewer Application</option>
                    <option value="Manuscript Query">Manuscript Query</option>
                    <option value="Permissions & Copyright">Permissions &amp; Copyright</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="contact-subject" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                    Subject *
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                    required
                  />
                  {errors.subject && <p className="text-xs text-red-700 mt-1">{errors.subject}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                  Message (Include credentials &amp; subject expertise if applying to the Board/Review Panel) *
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#0B1F3A]"
                  required
                />
                {errors.message && <p className="text-xs text-red-700 mt-1">{errors.message}</p>}
              </div>

              <div>
                <label htmlFor="contact-spam" className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                  Spam Protection Check: What is 4 + 5? *
                </label>
                <input
                  id="contact-spam"
                  type="text"
                  inputMode="numeric"
                  value={spamAnswer}
                  onChange={(e) => setSpamAnswer(e.target.value)}
                  className="w-40 px-3.5 py-2 border border-[#D9D5C9] text-sm font-mono focus:outline-none focus:border-[#0B1F3A]"
                  required
                />
                {errors.spam && <p className="text-xs text-red-700 mt-1">{errors.spam}</p>}
              </div>

              {status === 'error' && (
                <p className="text-xs text-red-700">
                  Could not submit your inquiry at this moment. Please verify all fields and try again.
                </p>
              )}

              <button
                type="submit"
                disabled={status === 'submitting'}
                className="px-6 py-3 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] disabled:opacity-60"
              >
                {status === 'submitting' ? 'Sending...' : 'Submit Inquiry'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
