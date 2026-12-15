import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Newspaper,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  ASSETS,
  DEMO_INAUGURAL_ISSUE,
  DEMO_SPECIMEN_BLOG_POSTS,
  DEMO_SPECIMEN_PUBLICATIONS,
} from '../data/journalContent';
import { useJournal } from '../context/JournalContext';
import {
  estimateReadTimeMinutes,
  filterBlogPosts,
  isValidEmail,
  LEGAL_CATEGORIES,
} from '../utils/journalLogic';
import { JournalCoverTemplate } from './JournalCoverTemplate';
import { JournalLogo } from './JournalLogo';
import type { RoutePage } from './Layout';
import { ResearchVisibilityShowcase } from './ResearchVisibilitySection';

interface HomePageProps {
  onNavigate: (
    page: RoutePage,
    opts?: {
      category?: string;
      paperId?: string;
      postId?: string;
      openBlogUpload?: boolean;
      focusOrderForm?: boolean;
    }
  ) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { settings, issues, publications, blogPosts, boardMembers, subscribeNewsletter } = useJournal();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [newsletterMessage, setNewsletterMessage] = useState('');

  const activeIssue =
    issues.find((i) => i.status === 'current') ||
    issues[0] ||
    DEMO_INAUGURAL_ISSUE;

  const publishedPapers = publications.filter((p) => p.publicationType === 'research_paper');
  const publishedArticles = publications.filter((p) => p.publicationType === 'legal_article');

  const displayPapers =
    publishedPapers.length > 0
      ? publishedPapers.slice(0, 4)
      : DEMO_SPECIMEN_PUBLICATIONS.filter((p) => p.publicationType === 'research_paper');

  const displayArticles =
    publishedArticles.length > 0
      ? publishedArticles.slice(0, 3)
      : DEMO_SPECIMEN_PUBLICATIONS.filter((p) => p.publicationType === 'legal_article');

  const livePublishedBlogs = filterBlogPosts(blogPosts, {});
  const displayBlogs =
    livePublishedBlogs.length > 0 ? livePublishedBlogs.slice(0, 3) : DEMO_SPECIMEN_BLOG_POSTS.slice(0, 2);
  const showingDemoBlogs = livePublishedBlogs.length === 0;

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(newsletterEmail)) {
      setNewsletterStatus('error');
      setNewsletterMessage('Please enter a valid academic or personal email address.');
      return;
    }
    setNewsletterStatus('loading');
    try {
      await subscribeNewsletter(newsletterEmail);
      setNewsletterStatus('success');
      setNewsletterMessage('Subscribed. You will receive issue release alerts and Call for Papers notices.');
      setNewsletterEmail('');
    } catch {
      setNewsletterStatus('error');
      setNewsletterMessage('Subscription could not be saved right now. Please try again shortly.');
    }
  };

  return (
    <div>
      {/* =====================================================================
          1. HERO — DEEP MIDNIGHT NAVY & METALLIC GOLD ACADEMIC MASTHEAD
         ===================================================================== */}
      <section className="relative bg-[#06101F] text-white border-b-2 border-[#C8A24A] overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 18% 22%, rgba(200, 162, 74, 0.12) 0%, transparent 48%), radial-gradient(circle at 86% 78%, rgba(25, 58, 108, 0.35) 0%, transparent 55%)',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Editorial Identity */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-center gap-3">
                <JournalLogo size={54} variant="navy" />
                <div className="space-y-0.5">
                  <p className="text-xs uppercase tracking-[0.24em] text-[#E2C77E] font-semibold">
                    {settings.publisher}
                  </p>
                  <p className="text-xs text-[#CBD5E1]">
                    Independent Academic Legal Research Journal · Official Abbreviation: {settings.abbreviation}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-[56px] font-semibold tracking-[0.02em] text-white leading-[1.08]">
                  JURISNOVA LAW REVIEW
                </h1>
                <p className="font-serif italic text-xl sm:text-2xl text-[#E2C77E] tracking-wide">
                  “Advancing Law. Shaping Tomorrow.”
                </p>
              </div>

              <p className="text-base sm:text-lg text-[#CBD5E1] max-w-2xl leading-relaxed">
                An independent academic platform dedicated to promoting legal research, critical
                thinking and scholarly contributions from the legal community.
              </p>

              {/* Two Prominent Official Actions */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('submit')}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#C8A24A] text-[#06101F] text-sm font-semibold tracking-wider uppercase hover:bg-[#E2C77E] transition-colors focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
                >
                  Submit Your Research
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('published-papers')}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 border border-[#C8A24A]/70 text-white text-sm font-semibold tracking-wider uppercase hover:bg-white/10 transition-colors"
                >
                  Explore the Journal
                </button>
              </div>

              {/* Clean Zero-Pill Institutional Metadata Ledger */}
              <div className="pt-6 border-t border-white/15 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#CBD5E1]">
                <span>
                  <strong className="text-[#E2C77E] font-medium">Publisher:</strong> {settings.publisher}
                </span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span>
                  <strong className="text-[#E2C77E] font-medium">Founder:</strong> {settings.founderName}
                </span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span className="font-mono">
                  <strong className="text-[#E2C77E] font-sans font-medium">ISSN:</strong> {settings.issn}
                </span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span>
                  <strong className="text-[#E2C77E] font-medium">Website Publication:</strong> Free (₹0)
                </span>
              </div>
            </div>

            {/* Right Architectural Visual Plate */}
            <div className="lg:col-span-5">
              <figure className="relative bg-[#0B1D38] border border-[#C8A24A]/45 p-2.5 shadow-2xl">
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#06101F]">
                  <img
                    src={ASSETS.heroLibrary}
                    alt="JurisNova Law Review academic reading hall with midnight-navy law shelves and open legal volumes"
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="pt-3 pb-1 px-1 flex items-center justify-between gap-4 text-xs text-[#CBD5E1]">
                  <span>Double-Blind Peer-Reviewed Legal Scholarship</span>
                  <span className="font-mono text-[#E2C77E] shrink-0">JNLR · 2026</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. ABOUT JURISNOVA & OFFICIAL PUBLICATION STRUCTURE
         ===================================================================== */}
      <section className="bg-white border-b border-[#E4E0D5] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs uppercase tracking-[0.22em] text-[#9B7729] font-semibold">
                About JurisNova Law Review
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#06101F] leading-tight">
                Rigorous Legal Research, Jurisprudence, and Contemporary Legal Scholarship
              </h2>
              <p className="text-sm sm:text-base text-[#334155] leading-relaxed">
                <strong>JurisNova Law Review (JNLR)</strong> is an independent academic legal
                research journal published by <strong>{settings.publisher}</strong> and founded by{' '}
                <strong>{settings.founderName}</strong>. Built for international academic
                presentation, JurisNova fosters doctrinal clarity, comparative analysis, critical
                jurisprudence, and contemporary legal inquiry across fifteen legal disciplines.
              </p>
              <p className="text-sm text-[#475569] leading-relaxed">
                Submissions are evaluated strictly on originality, analytical depth, and scholarly
                merit through double-blind peer review. Publishing on the JurisNova website is
                completely free (₹0), and payment never influences or guarantees acceptance.
              </p>
              <div className="flex flex-wrap items-center gap-6 pt-2 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="inline-flex items-center gap-1.5 text-[#06101F] hover:text-[#9B7729] transition-colors"
                >
                  Read Full Journal Profile <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('aims-scope')}
                  className="inline-flex items-center gap-1.5 text-[#475569] hover:text-[#06101F] transition-colors"
                >
                  Aims &amp; Scope <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Structured Official Journal Identity Ledger */}
            <div className="lg:col-span-5 bg-[#FAF9F5] border border-[#E4E0D5] p-7 space-y-5">
              <div className="flex items-center justify-between border-b border-[#E4E0D5] pb-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#9B7729] font-semibold">
                    Official Publication Record
                  </p>
                  <h3 className="font-serif text-xl font-semibold text-[#06101F] mt-0.5">
                    Journal Identity &amp; Structure
                  </h3>
                </div>
                <JournalLogo size={42} variant="navy" />
              </div>

              <dl className="divide-y divide-[#E4E0D5] text-sm">
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Journal</dt>
                  <dd className="font-semibold text-[#06101F] text-right">JurisNova Law Review</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Abbreviation</dt>
                  <dd className="font-mono font-semibold text-[#06101F] text-right">JNLR</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Publisher</dt>
                  <dd className="font-medium text-[#06101F] text-right">{settings.publisher}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Founder &amp; Publisher</dt>
                  <dd className="font-medium text-[#06101F] text-right">{settings.founderName}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Publication Type</dt>
                  <dd className="text-[#06101F] text-right">Independent Academic Law Journal</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">ISSN</dt>
                  <dd className="font-mono text-[#9B7729] font-medium text-right">{settings.issn}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. CURRENT ISSUE (CUSTOM COVER TEMPLATE) + LATEST RESEARCH PUBLICATIONS
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E4E0D5]">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-[#9B7729] font-semibold">
              Current Issue &amp; Latest Scholarship
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#06101F] mt-1">
              Volume {activeIssue.volume}, Issue {activeIssue.issueNumber} ({activeIssue.year})
            </h2>
          </div>
          <div className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => onNavigate('current-issue')}
              className="inline-flex items-center gap-1.5 text-[#06101F] hover:text-[#9B7729] transition-colors"
            >
              View Current Issue <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('previous-issues')}
              className="inline-flex items-center gap-1.5 text-[#475569] hover:text-[#06101F] transition-colors"
            >
              All Volumes &amp; Issues
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 pt-10 items-start">
          {/* Left: Dedicated JurisNova Volume/Issue Cover Template */}
          <div className="lg:col-span-4 flex flex-col items-center lg:items-start space-y-5">
            <JournalCoverTemplate
              issue={activeIssue}
              issn={settings.issn}
              publisher={settings.publisher}
              founderName={settings.founderName}
            />
            <div className="space-y-2 max-w-[340px]">
              <p className="text-xs uppercase tracking-wider text-[#9B7729] font-semibold">
                {activeIssue.period}
              </p>
              <p className="text-sm text-[#475569] leading-relaxed">{activeIssue.editorialNote}</p>
            </div>
          </div>

          {/* Right: Latest Research Publications + Featured Legal Articles */}
          <div className="lg:col-span-8 space-y-10">
            {/* Latest Research Publications */}
            <div className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-[#E4E0D5] pb-3">
                <h3 className="font-serif text-2xl font-semibold text-[#06101F]">
                  Latest Research Publications
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('published-papers')}
                  className="text-xs font-semibold uppercase tracking-wider text-[#9B7729] hover:text-[#06101F] transition-colors"
                >
                  Full Archive &rarr;
                </button>
              </div>

              <div className="divide-y divide-[#E4E0D5]">
                {displayPapers.map((paper) => (
                  <article key={paper.id} className="py-5 first:pt-2 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B]">
                      <span className="font-semibold uppercase tracking-wider text-[#9B7729]">
                        {paper.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {paper.volume > 0
                          ? `Vol. ${paper.volume}, Issue ${paper.issueNumber}`
                          : 'Online First'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{paper.publicationDate}</span>
                      {paper.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[#06101F]">Layout Specimen</span>
                        </>
                      )}
                    </div>
                    <h4 className="font-serif text-xl font-semibold text-[#06101F] leading-snug">
                      <button
                        type="button"
                        onClick={() => onNavigate('paper-detail', { paperId: paper.id })}
                        className="text-left hover:text-[#9B7729] transition-colors"
                      >
                        {paper.title}
                      </button>
                    </h4>
                    <p className="text-xs text-[#475569]">
                      By <strong className="text-[#06101F]">{paper.authors.join(', ')}</strong>
                      {paper.affiliations[0] ? ` · ${paper.affiliations[0]}` : ''}
                    </p>
                    <p className="text-sm text-[#334155] leading-relaxed line-clamp-2">
                      {paper.abstract}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('paper-detail', { paperId: paper.id })}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#06101F] hover:text-[#9B7729] transition-colors pt-1"
                    >
                      Read Full Paper &amp; PDF <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </article>
                ))}
              </div>
            </div>

            {/* Featured Legal Articles */}
            <div className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-[#E4E0D5] pb-3">
                <h3 className="font-serif text-2xl font-semibold text-[#06101F]">
                  Featured Legal Articles
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('legal-articles')}
                  className="text-xs font-semibold uppercase tracking-wider text-[#9B7729] hover:text-[#06101F] transition-colors"
                >
                  All Legal Articles &rarr;
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {displayArticles.map((article) => (
                  <article
                    key={article.id}
                    className="bg-white border border-[#E4E0D5] p-6 flex flex-col justify-between space-y-4 hover:border-[#C8A24A] transition-colors"
                  >
                    <div className="space-y-2.5">
                      <p className="text-xs text-[#64748B]">
                        <span className="font-semibold uppercase tracking-wider text-[#9B7729]">
                          {article.category}
                        </span>
                        <span className="mx-1.5">·</span>
                        <span>{article.publicationDate}</span>
                      </p>
                      <h4 className="font-serif text-lg font-semibold text-[#06101F] leading-snug">
                        <button
                          type="button"
                          onClick={() => onNavigate('paper-detail', { paperId: article.id })}
                          className="text-left hover:text-[#9B7729] transition-colors"
                        >
                          {article.title}
                        </button>
                      </h4>
                      <p className="text-xs text-[#475569] leading-relaxed line-clamp-3">
                        {article.abstract}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#F3F1EA] flex items-center justify-between text-xs">
                      <span className="text-[#475569] truncate">{article.authors.join(', ')}</span>
                      <button
                        type="button"
                        onClick={() => onNavigate('paper-detail', { paperId: article.id })}
                        className="font-semibold text-[#06101F] hover:text-[#9B7729] shrink-0 ml-2"
                      >
                        Read &rarr;
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. CALL FOR PAPERS — HIGH-CONTRAST MIDNIGHT NAVY BAND
         ===================================================================== */}
      <section className="bg-[#09182E] text-white border-y border-[#C8A24A]/40 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-8 space-y-4">
              <p className="text-xs uppercase tracking-[0.22em] text-[#E2C77E] font-semibold">
                Call for Papers · {settings.callForPapersOpen ? 'Submissions Open' : 'Intake Notice'}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-white leading-tight">
                {settings.callForPapersTitle}
              </h2>
              <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed max-w-2xl">
                {settings.callForPapersNote}
              </p>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#E2C77E] pt-1">
                <span>Intake Window: {settings.callForPapersDeadline}</span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span>Double-Blind Peer Review</span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span>Zero Website Publication Fee (₹0)</span>
              </div>
            </div>
            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
              <button
                type="button"
                onClick={() => onNavigate('submit')}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#C8A24A] text-[#06101F] font-semibold text-sm uppercase tracking-wider hover:bg-[#E2C77E] transition-colors"
              >
                Submit Your Research
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('author-guidelines')}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 border border-white/25 text-white font-medium text-sm hover:bg-white/10 transition-colors"
              >
                Read Author Guidelines
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. RESEARCH CATEGORIES (ALL 15 LEGAL DISCIPLINES)
         ===================================================================== */}
      <section className="bg-white border-b border-[#E4E0D5] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4E0D5]">
            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-[0.22em] text-[#9B7729] font-semibold">
                Subject Classification
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#06101F]">
                Legal Research Categories
              </h2>
            </div>
            <p className="text-sm text-[#475569] max-w-md">
              Browse scholarly papers and legal commentary organized across all fifteen dedicated
              legal disciplines of JurisNova Law Review.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-[#E4E0D5] border border-[#E4E0D5]">
            {LEGAL_CATEGORIES.map((category, index) => {
              const count = publications.filter((p) => p.category === category).length;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onNavigate('published-papers', { category })}
                  className="group bg-[#FAF9F5] hover:bg-white p-5 text-left flex items-center justify-between gap-4 transition-colors"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] text-[#9B7729] block mb-1">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="font-serif text-base font-semibold text-[#06101F] group-hover:text-[#9B7729] transition-colors block truncate">
                      {category}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {count > 0 && (
                      <span className="font-mono text-xs text-[#64748B]">{count}</span>
                    )}
                    <ArrowRight
                      className="w-4 h-4 text-[#94A3B8] group-hover:text-[#06101F] group-hover:translate-x-0.5 transition-all"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          6. DAILY LEGAL NEWS & BLOG DISPATCHES
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4E0D5]">
          <div className="space-y-1.5">
            <p className="text-xs uppercase tracking-[0.22em] text-[#9B7729] font-semibold">
              Daily Legal Briefings &amp; Commentary
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#06101F]">
              Daily Legal News &amp; Blog
            </h2>
          </div>
          <div className="flex items-center gap-5 text-sm font-medium">
            <button
              type="button"
              onClick={() => onNavigate('blog')}
              className="inline-flex items-center gap-1.5 text-[#06101F] hover:text-[#9B7729] transition-colors"
            >
              <Newspaper className="w-4 h-4" aria-hidden="true" />
              All Dispatches &rarr;
            </button>
            <button
              type="button"
              onClick={() => onNavigate('blog', { openBlogUpload: true })}
              className="text-[#9B7729] hover:text-[#06101F] transition-colors"
            >
              Upload Post
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-8">
          {displayBlogs.map((post) => (
            <article
              key={post.id}
              className="bg-white border border-[#E4E0D5] p-6 flex flex-col justify-between space-y-4 hover:border-[#C8A24A] transition-colors"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
                  <span className="font-semibold uppercase tracking-wider text-[#9B7729]">
                    {post.postType}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{post.publishDate}</span>
                  <span aria-hidden="true">·</span>
                  <span>{estimateReadTimeMinutes(post.content)} min read</span>
                </div>
                <h3 className="font-serif text-lg font-semibold text-[#06101F] leading-snug">
                  <button
                    type="button"
                    onClick={() => onNavigate('blog', { postId: post.id })}
                    className="text-left hover:text-[#9B7729] transition-colors"
                  >
                    {post.title}
                  </button>
                </h3>
                <p className="text-xs text-[#475569] leading-relaxed line-clamp-3">
                  {post.summary}
                </p>
              </div>
              <div className="pt-3 border-t border-[#F3F1EA] flex items-center justify-between text-xs">
                <span className="text-[#475569] truncate">{post.authorName}</span>
                <button
                  type="button"
                  onClick={() => onNavigate('blog', { postId: post.id })}
                  className="font-semibold text-[#06101F] hover:text-[#9B7729] shrink-0"
                >
                  Read &rarr;
                </button>
              </div>
            </article>
          ))}
        </div>
        {showingDemoBlogs && (
          <p className="text-xs text-[#64748B] mt-4">
            Showing layout specimens until the Editorial Desk publishes live daily legal news dispatches.
          </p>
        )}
      </section>

      {/* =====================================================================
          7. EDITORIAL BOARD & PUBLICATION ETHICS
         ===================================================================== */}
      <section className="bg-[#F3F1EA] border-y border-[#E4E0D5] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          {/* Editorial Board Summary */}
          <div className="lg:col-span-6 bg-white border border-[#E4E0D5] p-8 space-y-5">
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 text-[#9B7729]" aria-hidden="true" />
              <p className="text-xs uppercase tracking-[0.2em] text-[#9B7729] font-semibold">
                Editorial Governance
              </p>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#06101F]">
              Editorial Board &amp; Peer Review Panel
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              JurisNova Law Review maintains complete transparency regarding editorial
              representation. Only verified, consenting legal scholars and practitioners are listed
              on our Editorial Board and Peer Review Panel—never fabricated names or unverified
              affiliations.
            </p>
            <div className="pt-2 border-t border-[#E4E0D5] text-xs text-[#334155] space-y-1.5">
              <p>
                <strong className="text-[#06101F]">Founder &amp; Publisher:</strong>{' '}
                {settings.founderName} ({settings.publisher})
              </p>
              <p>
                <strong className="text-[#06101F]">Verified Board Members Listed:</strong>{' '}
                {boardMembers.length > 0
                  ? `${boardMembers.length} verified member${boardMembers.length > 1 ? 's' : ''}`
                  : 'Open Call for Verified Legal Academicians & Reviewers'}
              </p>
            </div>
            <div className="flex flex-wrap gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('editorial-board')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#06101F] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#112645] transition-colors"
              >
                View Editorial Board
              </button>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#D9D5C9] text-[#06101F] text-xs font-semibold uppercase tracking-wider hover:bg-[#FAF9F5] transition-colors"
              >
                Apply as Editor / Reviewer
              </button>
            </div>
          </div>

          {/* Publication Ethics Summary */}
          <div className="lg:col-span-6 bg-white border border-[#E4E0D5] p-8 space-y-5">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-[#9B7729]" aria-hidden="true" />
              <p className="text-xs uppercase tracking-[0.2em] text-[#9B7729] font-semibold">
                Academic Integrity
              </p>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#06101F]">
              Publication Ethics &amp; Double-Blind Standards
            </h2>
            <ul className="space-y-3 text-sm text-[#334155]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#9B7729] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Strict double-blind peer review isolating author identities and reviewer identities.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#9B7729] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Zero-tolerance plagiarism screening, citation verification, and transparent retraction rules.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#9B7729] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Editorial independence: payment never influences or guarantees acceptance.
                </span>
              </li>
            </ul>
            <div className="flex flex-wrap gap-5 pt-2 text-xs font-semibold uppercase tracking-wider">
              <button
                type="button"
                onClick={() => onNavigate('publication-ethics')}
                className="text-[#06101F] hover:text-[#9B7729] transition-colors"
              >
                Publication Ethics &rarr;
              </button>
              <button
                type="button"
                onClick={() => onNavigate('peer-review-policy')}
                className="text-[#06101F] hover:text-[#9B7729] transition-colors"
              >
                Peer Review Policy &rarr;
              </button>
              <button
                type="button"
                onClick={() => onNavigate('plagiarism-policy')}
                className="text-[#06101F] hover:text-[#9B7729] transition-colors"
              >
                Plagiarism Policy &rarr;
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          8. FOUNDER & PUBLISHER PROFILE — KUNAL KOKO
         ===================================================================== */}
      <section className="bg-white border-b border-[#E4E0D5] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Portrait Placeholder & Architectural Imprint */}
            <div className="lg:col-span-4">
              <div className="bg-[#06101F] border border-[#C8A24A]/50 p-7 text-center space-y-5">
                <div className="aspect-[4/5] w-full bg-[#0B1D38] border border-[#C8A24A]/35 flex flex-col items-center justify-center p-6 space-y-4">
                  <JournalLogo size={68} variant="navy" />
                  <div className="w-12 h-px bg-[#C8A24A]/60" />
                  <div className="space-y-1">
                    <p className="font-serif text-xl font-semibold text-white">
                      {settings.founderName}
                    </p>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#E2C77E]">
                      Founder &amp; Publisher
                    </p>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] max-w-[200px] leading-relaxed">
                    Official Portrait Placeholder · {settings.publisher}
                  </p>
                </div>
                <div className="text-xs text-[#CBD5E1] space-y-1">
                  <p className="font-semibold text-white">{settings.publisher}</p>
                  <p className="text-[#E2C77E]">JurisNova Law Review (JNLR)</p>
                </div>
              </div>
            </div>

            {/* Founder Bio & Verified Links */}
            <div className="lg:col-span-8 space-y-5">
              <p className="text-xs uppercase tracking-[0.22em] text-[#9B7729] font-semibold">
                Founder &amp; Publisher
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#06101F]">
                {settings.founderName}
              </h2>
              <p className="text-sm font-medium text-[#475569]">
                Founder &amp; Publisher · {settings.publisher} · JurisNova Law Review (JNLR)
              </p>
              <div className="space-y-3 text-sm text-[#334155] leading-relaxed">
                {settings.founderBio
                  .split('\n\n')
                  .slice(0, 2)
                  .map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#475569] pt-2 border-t border-[#E4E0D5]">
                <a
                  href="https://instagram.com/wordsbykoko"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#06101F] hover:text-[#9B7729] font-medium"
                >
                  Instagram @wordsbykoko <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href="https://instagram.com/realkunal___"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#06101F] hover:text-[#9B7729] font-medium"
                >
                  Personal @realkunal___ <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
                {settings.founderProfileUrl && (
                  <>
                    <span aria-hidden="true">·</span>
                    <a
                      href={settings.founderProfileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#06101F] hover:text-[#9B7729] font-medium"
                    >
                      Author Website <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </>
                )}
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('founder')}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#06101F] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#112645] transition-colors"
                >
                  View Complete Founder Profile
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          9. OPTIONAL RESEARCH VISIBILITY ASSISTANCE (₹399)
         ===================================================================== */}
      <ResearchVisibilityShowcase
        onSubmitFree={() => onNavigate('submit')}
        onRequestAssistance={() => onNavigate('research-visibility', { focusOrderForm: true })}
      />

      {/* =====================================================================
          10. INTERNSHIPS (COMING SOON) + NEWSLETTER SUBSCRIPTION
         ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Internships Card */}
          <div className="lg:col-span-6 bg-[#FAF9F5] border border-[#E4E0D5] p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-xs uppercase tracking-[0.2em] text-[#9B7729] font-semibold">
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
                <span>Academic Opportunity · Coming Soon</span>
              </div>
              <h2 className="font-serif text-2xl font-semibold text-[#06101F]">
                JurisNova Legal Research &amp; Editorial Internships
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed">
                Upcoming remote cohorts for LL.B., LL.M., and early-career researchers across
                doctrinal research, editorial assistance, and daily legal reporting. Zero
                application fee.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onNavigate('internships')}
                className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#06101F] hover:text-[#9B7729] transition-colors"
              >
                Explore Upcoming Cohorts <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Newsletter Card */}
          <div className="lg:col-span-6 bg-[#06101F] text-white border border-[#C8A24A]/40 p-8 space-y-5">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.2em] text-[#E2C77E] font-semibold">
                Journal Alerts
              </p>
              <h2 className="font-serif text-2xl font-semibold text-white">
                Subscribe to Issue Releases &amp; Calls for Papers
              </h2>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                Receive direct notifications when new JurisNova Law Review volumes, special calls,
                and major legal briefings are published.
              </p>
            </div>
            <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-3">
              <label htmlFor="jnlr-newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="jnlr-newsletter-email"
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Enter your academic or personal email"
                className="flex-1 px-4 py-3 bg-[#0B1D38] border border-white/20 text-sm text-white placeholder:text-[#94A3B8] focus:outline-none focus:border-[#C8A24A]"
                required
              />
              <button
                type="submit"
                disabled={newsletterStatus === 'loading'}
                className="px-6 py-3 bg-[#C8A24A] text-[#06101F] text-xs font-semibold uppercase tracking-wider hover:bg-[#E2C77E] transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {newsletterStatus === 'loading' ? 'Subscribing...' : 'Subscribe'}
              </button>
            </form>
            {newsletterMessage && (
              <p
                className={`text-xs ${
                  newsletterStatus === 'error' ? 'text-red-300' : 'text-[#E2C77E]'
                }`}
              >
                {newsletterMessage}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
