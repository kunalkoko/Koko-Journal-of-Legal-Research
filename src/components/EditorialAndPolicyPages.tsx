import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, ExternalLink, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { useJournal } from '../context/JournalContext';
import { POLICY_PAGES } from '../data/journalContent';
import { isValidEmail, type ContactInquiry } from '../utils/journalLogic';
import { buildInquiryMailtoHref, OFFICIAL_INQUIRY_EMAIL } from '../utils/inquiryMailer';
import { JournalLogo } from './JournalLogo';
import type { RoutePage } from './Layout';

const POLICY_NAV_LINKS: Array<{ page: RoutePage; label: string }> = [
  { page: 'about', label: 'About JurisNova' },
  { page: 'aims-scope', label: 'Aims & Scope' },
  { page: 'author-guidelines', label: 'Author Guidelines' },
  { page: 'peer-review-policy', label: 'Peer Review Policy' },
  { page: 'publication-ethics', label: 'Publication Ethics' },
  { page: 'publication-charges', label: 'Publication Charges' },
  { page: 'plagiarism-policy', label: 'Plagiarism Policy' },
  { page: 'retraction-policy', label: 'Retraction Policy' },
  { page: 'copyright-policy', label: 'Copyright Policy' },
  { page: 'privacy-policy', label: 'Privacy Policy' },
  { page: 'terms-conditions', label: 'Terms & Conditions' },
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
        <aside className="lg:col-span-3 lg:sticky lg:top-28">
          <p className="text-xs uppercase tracking-[0.2em] text-[#9B7729] font-semibold mb-4">
            Journal Policies &amp; Governance
          </p>
          <nav aria-label="Journal Policies" className="border-t border-[#E4E0D5]">
            {POLICY_NAV_LINKS.map((link) => {
              const active = link.page === pageKey;
              return (
                <button
                  key={link.page}
                  type="button"
                  onClick={() => onNavigate(link.page)}
                  className={`w-full text-left py-2.5 px-3 text-sm border-b border-[#E4E0D5] transition-colors block ${
                    active
                      ? 'bg-[#06101F] text-white font-medium'
                      : 'text-[#334155] hover:bg-[#F3F1EA] hover:text-[#06101F]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Policy Prose */}
        <article className="lg:col-span-9 bg-white border border-[#E4E0D5] p-7 sm:p-10 lg:p-12 space-y-8">
          <header className="pb-6 border-b border-[#E4E0D5] space-y-2">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
              <span className="text-[#9B7729] font-semibold">
                {settings.journalName} ({settings.abbreviation})
              </span>
              <span aria-hidden="true">·</span>
              <span>{content.lastUpdated}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">ISSN: {settings.issn}</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#06101F] font-semibold">
              {content.title}
            </h1>
            <p className="text-base text-[#475569]">{content.subtitle}</p>
          </header>

          <div className="space-y-8 max-w-prose">
            {content.sections.map((section) => (
              <section key={section.heading} className="space-y-3">
                <h2 className="font-serif text-2xl text-[#06101F] font-semibold">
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

          <div className="pt-8 border-t border-[#E4E0D5] flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-[#64748B]">
              Published by {settings.publisher} · Founder &amp; Publisher: {settings.founderName}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('submit')}
              className="px-5 py-2.5 bg-[#06101F] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#112645] transition-colors"
            >
              Submit Your Research
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}

/**
 * Dedicated Founder & Publisher Profile Page (#/founder)
 * Maintains factual accuracy for Kunal Koko and Koko Legal Publications without inventing credentials.
 */
export function FounderProfilePage({ onNavigate }: { onNavigate: (page: RoutePage) => void }) {
  const { settings } = useJournal();

  return (
    <div>
      {/* Midnight Navy Institutional Header */}
      <section className="bg-[#06101F] text-white border-b-2 border-[#C8A24A] py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
          <p className="text-xs uppercase tracking-[0.24em] text-[#E2C77E] font-semibold">
            {settings.publisher} · Institutional Leadership
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-white">
            Founder &amp; Publisher
          </h1>
          <p className="text-sm sm:text-base text-[#CBD5E1] max-w-2xl leading-relaxed">
            {settings.founderName} — Founder &amp; Publisher of {settings.publisher} and{' '}
            {settings.journalName} ({settings.abbreviation}).
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-12">
        {/* Main Profile Layout */}
        <section className="bg-white border border-[#E4E0D5] p-7 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Portrait Placeholder & Official Imprint */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-[#06101F] border border-[#C8A24A]/50 p-6 text-center space-y-5">
              <div className="aspect-[3/4] w-full bg-[#0B1D38] border border-[#C8A24A]/35 flex flex-col items-center justify-center p-6 space-y-4">
                <JournalLogo size={72} variant="navy" />
                <div className="w-14 h-px bg-[#C8A24A]/65" />
                <div className="space-y-1">
                  <p className="font-serif text-2xl font-semibold text-white">
                    {settings.founderName}
                  </p>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#E2C77E]">
                    Founder &amp; Publisher
                  </p>
                </div>
                <p className="text-[11px] text-[#94A3B8] max-w-[210px] leading-relaxed">
                  Official Profile Photograph Placeholder
                </p>
              </div>
              <dl className="text-left text-xs divide-y divide-white/10 text-[#CBD5E1]">
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#E2C77E]">Publisher</dt>
                  <dd className="text-white text-right">{settings.publisher}</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#E2C77E]">Journal</dt>
                  <dd className="text-white text-right">JurisNova Law Review (JNLR)</dd>
                </div>
                <div className="py-2 flex justify-between gap-3">
                  <dt className="text-[#E2C77E]">ISSN</dt>
                  <dd className="font-mono text-white text-right">{settings.issn}</dd>
                </div>
              </dl>
            </div>

            {/* Verified Professional & Author Links */}
            <div className="bg-[#FAF9F5] border border-[#E4E0D5] p-6 space-y-3">
              <p className="text-xs uppercase tracking-[0.2em] text-[#9B7729] font-semibold">
                Verified Links &amp; Contact
              </p>
              <ul className="space-y-2.5 text-sm">
                {settings.founderProfileUrl && (
                  <li>
                    <a
                      href={settings.founderProfileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-[#06101F] hover:text-[#9B7729] font-medium"
                    >
                      Official Author Website <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </li>
                )}
                <li>
                  <a
                    href="https://www.instagram.com/wordsbykoko/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#06101F] hover:text-[#9B7729] font-medium"
                  >
                    Author Instagram (@wordsbykoko) <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.instagram.com/realkunal___/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#06101F] hover:text-[#9B7729] font-medium"
                  >
                    Personal Profile (@realkunal___) <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${settings.contactEmail}`}
                    className="inline-flex items-center gap-1.5 text-[#06101F] hover:text-[#9B7729] font-mono text-xs break-all"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {settings.contactEmail}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Factual Biography, Research Focus & Publishing Identity */}
          <div className="lg:col-span-8 space-y-8">
            <div className="border-b border-[#E4E0D5] pb-5 space-y-1.5">
              <p className="text-xs uppercase tracking-[0.2em] text-[#9B7729] font-semibold">
                Founder &amp; Publisher · {settings.publisher}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#06101F] font-semibold">
                {settings.founderName}
              </h2>
              <p className="text-sm text-[#475569]">
                Founder &amp; Publisher · {settings.publisher} · {settings.journalName} ({settings.abbreviation})
              </p>
            </div>

            <div className="space-y-4 text-sm sm:text-base text-[#334155] leading-relaxed">
              {settings.founderBio.split(/\n\n+/).map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div className="bg-[#FAF9F5] border border-[#E4E0D5] p-6 space-y-2.5">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#9B7729] font-semibold">
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                  <span>Academic &amp; Literary Work</span>
                </div>
                <p className="text-sm text-[#334155] leading-relaxed">
                  {settings.founderAcademicBackground}
                </p>
              </div>

              <div className="bg-[#FAF9F5] border border-[#E4E0D5] p-6 space-y-2.5">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#9B7729] font-semibold">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Research Interests</span>
                </div>
                <ul className="space-y-1.5 text-sm text-[#334155]">
                  {settings.founderResearchInterests.map((interest) => (
                    <li key={interest} className="flex items-start gap-2">
                      <span className="text-[#9B7729] font-bold">·</span>
                      <span>{interest}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E4E0D5] flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('editorial-board')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#06101F] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#112645] transition-colors"
              >
                View Editorial Board <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#D9D5C9] text-[#06101F] text-xs font-semibold uppercase tracking-wider hover:bg-[#FAF9F5] transition-colors"
              >
                About JurisNova Law Review
              </button>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#D9D5C9] text-[#06101F] text-xs font-semibold uppercase tracking-wider hover:bg-[#FAF9F5] transition-colors"
              >
                Contact Editorial Office
              </button>
            </div>
          </div>
        </section>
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
      <header className="border-b border-[#E4E0D5] pb-8 space-y-3 max-w-3xl">
        <p className="text-xs uppercase tracking-[0.2em] text-[#9B7729] font-semibold">
          Editorial Governance · {settings.abbreviation}
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#06101F] font-semibold">
          Editorial Board
        </h1>
        <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
          JurisNova Law Review (JNLR) lists only verified appointments. We do not publish
          placeholder names, fabricated affiliations, or unconfirmed advisory credentials.
        </p>
      </header>

      {/* Founder & Publisher — Always Featured */}
      <section className="bg-white border border-[#E4E0D5] p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-3">
          <div className="aspect-[3/4] max-w-[220px] bg-[#06101F] border border-[#C8A24A]/45 p-6 flex flex-col justify-between text-white">
            <span className="text-[10px] uppercase tracking-widest text-[#E2C77E]">
              Founder &amp; Publisher
            </span>
            <div className="text-center space-y-2.5 my-auto flex flex-col items-center">
              <JournalLogo size={54} variant="navy" />
              <p className="font-serif text-base">{settings.founderName}</p>
            </div>
            <span className="text-[10px] text-center text-[#94A3B8]">
              Portrait placeholder
            </span>
          </div>
        </div>
        <div className="lg:col-span-9 space-y-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#9B7729] font-semibold">
              Founder &amp; Publisher
            </p>
            <h2 className="font-serif text-3xl text-[#06101F] font-semibold mt-1">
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
            <strong className="text-[#06101F]">Academic Background:</strong>{' '}
            {settings.founderAcademicBackground}
          </p>
          <p className="text-xs text-[#64748B]">
            <strong className="text-[#06101F]">Research Interests:</strong>{' '}
            {settings.founderResearchInterests.join(' · ')}
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <a
              href="https://www.instagram.com/wordsbykoko/"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-[#06101F] underline underline-offset-4 hover:text-[#9B7729]"
            >
              Instagram: @wordsbykoko
            </a>
            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
            <a
              href="https://www.instagram.com/realkunal___/"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-[#06101F] underline underline-offset-4 hover:text-[#9B7729]"
            >
              Personal: @realkunal___
            </a>
            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
            <button
              type="button"
              onClick={() => onNavigate('founder')}
              className="font-semibold text-[#9B7729] hover:text-[#06101F] underline underline-offset-4"
            >
              Full Founder Profile &rarr;
            </button>
          </div>
        </div>
      </section>

      {/* Verified Board Appointments */}
      {boardMembers.length === 0 ? (
        <section className="bg-[#F3F1EA] border border-[#E4E0D5] p-8 sm:p-10 space-y-4">
          <h2 className="font-serif text-2xl text-[#06101F] font-semibold">
            Open Call for Editorial Board &amp; Peer Reviewers
          </h2>
          <p className="text-sm text-[#334155] leading-relaxed max-w-3xl">
            As an independent inaugural legal research journal, JurisNova Law Review (JNLR) is
            actively constituting its Editorial Board and Double-Blind Peer Review Panel. Law
            faculty, doctoral scholars, practising advocates, and subject-matter specialists in our
            fifteen legal research categories are invited to apply. Verified appointments are added
            exclusively by the Journal Administrator.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('apply-editor')}
              className="px-5 py-2.5 bg-[#06101F] text-white text-sm font-medium hover:bg-[#112645]"
            >
              Apply for Editorial Position
            </button>
            <button
              type="button"
              onClick={() => onNavigate('activate-editor')}
              className="px-5 py-2.5 border border-[#06101F] text-[#06101F] text-sm font-medium hover:bg-[#06101F] hover:text-white transition-colors"
            >
              Activate Approved Editor Account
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
                <h2 className="font-serif text-2xl text-[#06101F] font-semibold pb-3 border-b border-[#E4E0D5]">
                  {sectionName}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {membersInSection.map((member) => {
                    const initials = member.name
                      .split(/\s+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase() || '')
                      .join('');
                    const safeUrl =
                      member.profileUrl && /^https?:\/\//i.test(member.profileUrl.trim())
                        ? member.profileUrl.trim()
                        : '';
                    return (
                      <div
                        key={member.id}
                        className="bg-white border border-[#E4E0D5] p-6 flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-[11px] uppercase tracking-wider text-[#9B7729] font-semibold">
                                {member.roleTitle}
                              </p>
                              <h3 className="font-serif text-xl text-[#06101F] font-semibold mt-0.5">
                                {member.name}
                              </h3>
                            </div>
                            <span
                              aria-hidden="true"
                              className="w-10 h-10 bg-[#06101F] text-[#E2C77E] border border-[#C8A24A]/50 font-serif text-sm font-semibold flex items-center justify-center shrink-0"
                            >
                              {initials || 'JN'}
                            </span>
                          </div>

                          {member.qualifications && (
                            <p className="text-xs font-medium text-[#06101F]">
                              {member.qualifications}
                            </p>
                          )}

                          {member.affiliation && (
                            <p className="text-xs text-[#64748B]">{member.affiliation}</p>
                          )}

                          {member.expertise && member.expertise.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {member.expertise.map((area) => (
                                <span
                                  key={area}
                                  className="px-2 py-0.5 bg-[#FAF9F5] border border-[#E4E0D5] text-[10px] font-medium text-[#06101F]"
                                >
                                  {area}
                                </span>
                              ))}
                            </div>
                          )}

                          {member.bio && (
                            <p className="text-sm text-[#475569] leading-relaxed pt-1">
                              {member.bio}
                            </p>
                          )}
                        </div>

                        {safeUrl && (
                          <div className="pt-3 border-t border-[#EFECE3]">
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#06101F] hover:text-[#9B7729]"
                            >
                              Academic Profile <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <section className="bg-[#F3F1EA] border border-[#E4E0D5] p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-widest text-[#9B7729] font-semibold">
                Editorial Recruitment
              </p>
              <h3 className="font-serif text-xl text-[#06101F] font-semibold">
                Join the JurisNova Editorial Desk or Peer Review Panel
              </h3>
              <p className="text-xs text-[#475569]">
                Submit your qualifications and CV for Founder review and permission-scoped access.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('apply-editor')}
              className="px-5 py-2.5 bg-[#06101F] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#112645] shrink-0"
            >
              Apply for Editorial Position
            </button>
          </section>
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
            <p className="text-xs uppercase tracking-[0.2em] text-[#9B7729] font-semibold mb-1">
              Editorial Office · {settings.abbreviation}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#06101F] font-semibold">
              Contact Us
            </h1>
            <p className="text-sm text-[#475569] mt-3 leading-relaxed">
              Reach the JurisNova Law Review (JNLR) editorial desk regarding manuscript
              submissions, double-blind peer review, editorial board or reviewer applications, or
              permissions inquiries.
            </p>
          </div>

          <div className="bg-white border border-[#E4E0D5] p-6 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#9B7729] mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-[#06101F]">Direct Editorial Inbox</p>
                <a
                  href={`mailto:${OFFICIAL_INQUIRY_EMAIL}`}
                  className="text-[#06101F] underline underline-offset-4 hover:text-[#9B7729] font-mono text-xs break-all"
                >
                  {OFFICIAL_INQUIRY_EMAIL}
                </a>
                <p className="text-xs text-[#64748B] mt-1">
                  Every inquiry submitted through this form is forwarded directly to{' '}
                  <strong className="text-[#06101F]">{OFFICIAL_INQUIRY_EMAIL}</strong> and logged in
                  the Editorial Administration desk.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#9B7729] mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-[#06101F]">Publisher</p>
                <p className="text-[#475569]">{settings.editorialOfficeLocation}</p>
                <p className="text-xs text-[#64748B] mt-1">
                  Founder &amp; Publisher: {settings.founderName} · ISSN: {settings.issn}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E4E0D5] p-7 sm:p-10">
          {status === 'success' ? (
            <div className="py-8 text-center space-y-4">
              <CheckCircle2 className="w-10 h-10 text-[#9B7729] mx-auto" />
              <h2 className="font-serif text-2xl text-[#06101F] font-semibold">
                Inquiry Sent to the Editorial Office
              </h2>
              <p className="text-sm text-[#475569] max-w-md mx-auto leading-relaxed">
                Thank you for contacting JurisNova Law Review (JNLR). Your inquiry has been{' '}
                {receipt?.emailDelivered
                  ? 'delivered directly by email to '
                  : 'recorded and forwarded to '}
                <strong className="text-[#06101F] font-mono">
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
                  className="px-5 py-2.5 bg-[#06101F] text-white text-sm font-medium hover:bg-[#112645]"
                >
                  Send Another Inquiry
                </button>
                {receipt?.mailtoHref && (
                  <a
                    href={receipt.mailtoHref}
                    className="px-4 py-2.5 border border-[#D9D5C9] text-[#06101F] text-xs font-medium hover:bg-[#F3F1EA]"
                  >
                    Also Open in Email App
                  </a>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <h2 className="font-serif text-2xl text-[#06101F] font-semibold pb-3 border-b border-[#E4E0D5]">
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
                  <label htmlFor="contact-name" className="block text-xs font-semibold text-[#06101F] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#06101F]"
                    required
                  />
                  {errors.name && <p className="text-xs text-red-700 mt-1">{errors.name}</p>}
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-semibold text-[#06101F] mb-1.5">
                    Email Address *
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#06101F]"
                    required
                  />
                  {errors.email && <p className="text-xs text-red-700 mt-1">{errors.email}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-type" className="block text-xs font-semibold text-[#06101F] mb-1.5">
                    Inquiry Category *
                  </label>
                  <select
                    id="contact-type"
                    value={inquiryType}
                    onChange={(e) => setInquiryType(e.target.value as ContactInquiry['inquiryType'])}
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm bg-white focus:outline-none focus:border-[#06101F]"
                  >
                    <option value="General Inquiry">General Inquiry</option>
                    <option value="Editorial Board Application">Editorial Board Application</option>
                    <option value="Peer Reviewer Application">Peer Reviewer Application</option>
                    <option value="Manuscript Query">Manuscript Query</option>
                    <option value="Permissions & Copyright">Permissions &amp; Copyright</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="contact-subject" className="block text-xs font-semibold text-[#06101F] mb-1.5">
                    Subject *
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#06101F]"
                    required
                  />
                  {errors.subject && <p className="text-xs text-red-700 mt-1">{errors.subject}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-semibold text-[#06101F] mb-1.5">
                  Message (Include credentials &amp; subject expertise if applying to the Board/Review Panel) *
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#D9D5C9] text-sm focus:outline-none focus:border-[#06101F]"
                  required
                />
                {errors.message && <p className="text-xs text-red-700 mt-1">{errors.message}</p>}
              </div>

              <div>
                <label htmlFor="contact-spam" className="block text-xs font-semibold text-[#06101F] mb-1.5">
                  Spam Protection Check: What is 4 + 5? *
                </label>
                <input
                  id="contact-spam"
                  type="text"
                  inputMode="numeric"
                  value={spamAnswer}
                  onChange={(e) => setSpamAnswer(e.target.value)}
                  className="w-40 px-3.5 py-2 border border-[#D9D5C9] text-sm font-mono focus:outline-none focus:border-[#06101F]"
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
                className="px-6 py-3 bg-[#06101F] text-white text-sm font-medium hover:bg-[#112645] disabled:opacity-60"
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
