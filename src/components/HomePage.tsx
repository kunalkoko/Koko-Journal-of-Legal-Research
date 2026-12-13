import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  Newspaper,
  PlusCircle,
  Search,
  ShieldCheck,
  Scale,
} from 'lucide-react';
import { useJournal } from '../firebase/journalStore';
import { ASSETS } from '../data/journalContent';
import {
  estimateReadTimeMinutes,
  isValidEmail,
  LEGAL_CATEGORIES,
} from '../utils/journalLogic';
import type { RoutePage } from './Layout';
import { ResearchVisibilityShowcase } from './ResearchVisibilitySection';
import { JournalLogo } from './JournalLogo';

interface HomePageProps {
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

export function HomePage({ onNavigate }: HomePageProps) {
  const {
    settings,
    allIssuesIncludingDemo,
    allPublicationsIncludingDemo,
    allBlogPostsIncludingDemo,
    boardMembers,
    subscribeNewsletter,
  } = useJournal();

  const [quickSearch, setQuickSearch] = useState('');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterState, setNewsletterState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [newsletterMsg, setNewsletterMsg] = useState('');

  const currentIssue =
    allIssuesIncludingDemo.find((i) => i.status === 'current') || allIssuesIncludingDemo[0];

  const latestDispatches = allBlogPostsIncludingDemo
    .filter((p) => p.status === 'Published')
    .slice(0, 3);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(newsletterEmail)) {
      setNewsletterState('error');
      setNewsletterMsg('Please enter a valid email address.');
      return;
    }
    setNewsletterState('submitting');
    setNewsletterMsg('');
    try {
      await subscribeNewsletter(newsletterEmail);
      setNewsletterState('success');
      setNewsletterMsg('Subscribed. You will receive issue alerts and Calls for Papers from KJLR.');
      setNewsletterEmail('');
    } catch {
      setNewsletterState('error');
      setNewsletterMsg('Could not record your subscription right now. Please try again.');
    }
  };

  return (
    <div>
      {/* 1 & 2 & 3 & 4: Institutional Hero Section */}
      <section className="relative bg-[#0B1F3A] text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <p className="text-xs uppercase tracking-[0.2em] text-[#C5A34E] font-medium">
                {settings.publisher} · Independent Academic Legal Research Journal
              </p>

              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.4rem] leading-[1.12] font-semibold text-white">
                Advancing Legal Research and Scholarship
              </h1>

              <p className="text-base sm:text-lg text-[#E2E8F0] font-serif italic">
                &ldquo;Advancing Legal Research, Knowledge and Justice.&rdquo;
              </p>

              <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed max-w-2xl">
                Koko Journal of Legal Research (KJLR) is an independent academic publishing platform
                founded by <strong className="text-white font-medium">{settings.founderName}</strong>.
                We provide a rigorous, double-blind peer-reviewed forum for doctrinal analysis,
                jurisprudence, case-law commentary, and comparative legal research from India and
                international contributors.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('submit')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-[#C5A34E] text-[#071324] font-semibold text-sm hover:bg-[#d6b765] transition-colors whitespace-nowrap shrink-0"
                >
                  Submit Your Research Paper
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('published-papers')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 border border-white/25 text-white text-sm font-medium hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Research Archive
                </button>
              </div>

              {/* Clean Unboxed Operational Metadata Strip */}
              <div className="pt-6 border-t border-white/15 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#CBD5E1]">
                <span className="font-mono">ISSN: {settings.issn}</span>
                <span aria-hidden="true" className="hidden sm:inline text-[#C5A34E]">·</span>
                <span>Double-Blind Peer Review</span>
                <span aria-hidden="true" className="hidden sm:inline text-[#C5A34E]">·</span>
                <span>OSCOLA / Bluebook / APA</span>
                <span aria-hidden="true" className="hidden sm:inline text-[#C5A34E]">·</span>
                <span>Free Website Publication (₹0)</span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] bg-[#132C50] border border-white/15 overflow-hidden">
                <img
                  src={ASSETS.heroLibrary}
                  alt="Quiet academic law library reading room with bound legal volumes and brass lamps"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#071324]/80 via-[#071324]/15 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-3 text-xs text-[#E2E8F0]">
                  <div>
                    <p className="font-serif text-base text-white">{settings.journalName}</p>
                    <p className="text-[#CBD5E1] mt-0.5">
                      Founder &amp; Publisher: {settings.founderName}
                    </p>
                  </div>
                  <JournalLogo size="md" variant="gold" className="shadow-md" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Quick-Search Strip */}
      <section
        aria-label="Search the Journal Catalog"
        className="bg-[#F4F3EE] border-b border-[#E6E3DA]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <form
            role="search"
            aria-label="Quick search Koko Journal of Legal Research"
            onSubmit={(e) => {
              e.preventDefault();
              onNavigate('search', { query: quickSearch.trim() });
            }}
            className="flex flex-col md:flex-row items-stretch md:items-center gap-3"
          >
            <div className="relative flex-1">
              <label htmlFor="kjlr-home-search" className="sr-only">
                Search research papers, legal articles, categories, issues, or policies
              </label>
              <Search
                className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="kjlr-home-search"
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search research papers, legal articles, categories, issues, or editorial policies..."
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] transition-colors whitespace-nowrap shrink-0"
            >
              Search Journal
            </button>
          </form>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
            <span className="font-medium text-[#8B6914]">Popular lookups:</span>
            {['Constitutional Law', 'Copyright', 'Peer Review', 'OSCOLA', 'Kunal Koko'].map(
              (term, idx) => (
                <React.Fragment key={term}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <button
                    type="button"
                    onClick={() => onNavigate('search', { query: term })}
                    className="text-[#334155] hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors"
                  >
                    {term}
                  </button>
                </React.Fragment>
              )
            )}
          </div>
        </div>
      </section>

      {/* 5 & 6: Latest Published Articles + Current Journal Issue */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Section 5: Latest Published Articles */}
          <div className="lg:col-span-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E6E3DA]">
              <div>
                <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium mb-1">
                  Scholarly Record
                </p>
                <h2 className="font-serif text-3xl text-[#0B1F3A] font-semibold">
                  Latest Published Articles
                </h2>
              </div>
              <div className="flex items-center gap-5 text-sm">
                <button
                  type="button"
                  onClick={() => onNavigate('published-papers')}
                  className="text-[#0B1F3A] font-medium hover:text-[#8B6914] transition-colors whitespace-nowrap"
                >
                  Research Papers
                </button>
                <span aria-hidden="true" className="text-[#CBD5E1]">/</span>
                <button
                  type="button"
                  onClick={() => onNavigate('legal-articles')}
                  className="text-[#0B1F3A] font-medium hover:text-[#8B6914] transition-colors whitespace-nowrap"
                >
                  Legal Articles
                </button>
              </div>
            </div>

            <div className="divide-y divide-[#E6E3DA]">
              {allPublicationsIncludingDemo.slice(0, 4).map((item) => (
                <article key={item.id} className="py-7 space-y-3">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B]">
                    <span className="font-medium text-[#8B6914]">
                      {item.publicationType === 'research_paper'
                        ? 'Peer-Reviewed Research Paper'
                        : 'General Legal Article'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.publicationDate}</span>
                    {item.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#0B1F3A] font-medium">
                          Demo Layout Specimen (Not a Published Record)
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="font-serif text-xl sm:text-2xl text-[#0B1F3A] font-medium leading-snug">
                    <button
                      type="button"
                      onClick={() => onNavigate('paper-detail', { paperId: item.id })}
                      className="text-left hover:text-[#1D3D6B] hover:underline underline-offset-4 transition-colors"
                    >
                      {item.title}
                    </button>
                  </h3>

                  <p className="text-sm text-[#334155]">
                    {item.authors.join(', ')}
                    {item.affiliations[0] ? ` — ${item.affiliations[0]}` : ''}
                  </p>

                  <p className="text-sm text-[#475569] leading-relaxed line-clamp-3">
                    {item.abstract}
                  </p>

                  <div className="pt-1 flex items-center gap-6 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => onNavigate('paper-detail', { paperId: item.id })}
                      className="inline-flex items-center gap-1.5 text-[#0B1F3A] hover:text-[#8B6914] transition-colors"
                    >
                      Read Full Paper &amp; Citations
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    {item.volume > 0 && (
                      <span className="font-mono text-[#64748B] tabular-nums">
                        Vol. {item.volume}, Issue {item.issueNumber}
                        {item.pageRange ? ` · pp. ${item.pageRange}` : ''}
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Section 6: Current Journal Issue */}
          <aside className="lg:col-span-4 bg-white border border-[#E6E3DA] p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E6E3DA] pb-3">
              <p className="text-xs uppercase tracking-widest text-[#8B6914] font-semibold">
                Current Journal Issue
              </p>
              <span className="text-xs font-mono text-[#64748B] tabular-nums">
                Vol. {currentIssue.volume} · No. {currentIssue.issueNumber}
              </span>
            </div>

            {/* Composed Journal Cover Design */}
            <div className="relative aspect-[3/4] w-full bg-[#0B1F3A] overflow-hidden border border-[#E6E3DA]">
              <img
                src={ASSETS.journalCover}
                alt="Koko Journal of Legal Research navy cloth bound issue cover"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#071324]/85 via-[#071324]/30 to-[#071324]/90 p-6 flex flex-col justify-between items-center text-center">
                <div className="space-y-1.5 pt-2">
                  <p className="text-[10px] tracking-[0.22em] uppercase text-[#C5A34E] font-medium">
                    Koko Legal Publications
                  </p>
                  <p className="font-serif text-lg sm:text-xl text-white font-semibold leading-snug">
                    Koko Journal of Legal Research
                  </p>
                </div>
                <JournalLogo size="lg" variant="gold" className="my-2 shadow-lg" />
                <div className="space-y-1.5 pb-1">
                  <p className="text-xs font-mono text-[#E2E8F0] tabular-nums">
                    Volume {currentIssue.volume} · Issue {currentIssue.issueNumber} · {currentIssue.year}
                  </p>
                  <p className="text-[11px] font-mono text-[#C5A34E]">
                    ISSN: {settings.issn}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold leading-snug">
                {currentIssue.title}
              </h3>
              <p className="text-xs text-[#64748B]">
                {currentIssue.period} · {currentIssue.publishedDate}
              </p>
              <p className="text-sm text-[#475569] leading-relaxed">
                {currentIssue.editorialNote}
              </p>
            </div>

            <div className="pt-2 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('current-issue')}
                className="w-full py-2.5 px-4 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] transition-colors"
              >
                View Current Issue
              </button>
              <button
                type="button"
                onClick={() => onNavigate('previous-issues')}
                className="w-full py-2.5 px-4 border border-[#E6E3DA] text-[#0B1F3A] text-sm font-medium hover:bg-[#F4F3EE] transition-colors"
              >
                Browse Previous Issues
              </button>
            </div>
          </aside>
        </div>
      </section>

      {/* 6B: Daily Legal News & Blog Desk */}
      <section className="bg-white border-t border-[#E6E3DA] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#E6E3DA] mb-10">
            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-widest text-[#8B6914] font-semibold inline-flex items-center gap-2">
                <Newspaper className="w-3.5 h-3.5" aria-hidden="true" />
                Daily Dispatches &amp; Legal Commentary
              </p>
              <h2 className="font-serif text-3xl text-[#0B1F3A] font-semibold">
                Daily Legal News &amp; Blog
              </h2>
              <p className="text-sm text-[#475569] max-w-2xl">
                Timely daily news briefs, case-law updates, legal blogs, and editorial notes
                published alongside KJLR&rsquo;s formal peer-reviewed archive.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('blog', { openBlogUpload: true })}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50] transition-colors whitespace-nowrap"
              >
                <PlusCircle className="w-4 h-4 text-[#C5A34E]" aria-hidden="true" />
                Upload Daily News / Blog
              </button>
              <button
                type="button"
                onClick={() => onNavigate('blog')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE] transition-colors whitespace-nowrap"
              >
                View All News &amp; Blogs
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            className={`grid grid-cols-1 gap-7 ${
              latestDispatches.length === 1
                ? 'md:grid-cols-1 max-w-2xl'
                : latestDispatches.length === 2
                ? 'md:grid-cols-2'
                : 'md:grid-cols-3'
            }`}
          >
            {latestDispatches.map((post) => (
              <article
                key={post.id}
                className="bg-[#FBFBF9] border border-[#E6E3DA] p-6 flex flex-col justify-between gap-4 hover:border-[#C5A34E] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#64748B]">
                    <span className="font-semibold uppercase tracking-wider text-[#8B6914]">
                      {post.postType}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{post.publishDate}</span>
                    {post.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#0B1F3A]">Sample</span>
                      </>
                    )}
                  </div>

                  <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold leading-snug">
                    <button
                      type="button"
                      onClick={() => onNavigate('blog', { postId: post.id })}
                      className="text-left hover:text-[#1D3D6B] hover:underline underline-offset-4 transition-colors"
                    >
                      {post.title}
                    </button>
                  </h3>

                  <p className="text-xs text-[#64748B]">
                    {post.category} · {estimateReadTimeMinutes(post.content)} min read
                  </p>

                  <p className="text-sm text-[#475569] leading-relaxed line-clamp-3">
                    {post.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E6E3DA] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#334155] truncate">{post.authorName}</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('blog', { postId: post.id })}
                    className="inline-flex items-center gap-1 font-semibold text-[#0B1F3A] hover:text-[#8B6914] whitespace-nowrap shrink-0"
                  >
                    Read
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 7: Browse Research Categories (All 16 Legal Categories) */}
      <section className="bg-[#F4F3EE] border-y border-[#E6E3DA] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium mb-1">
                Subject Index
              </p>
              <h2 className="font-serif text-3xl text-[#0B1F3A] font-semibold">
                Browse Research Categories
              </h2>
            </div>
            <p className="text-sm text-[#475569] max-w-md">
              Submissions and archival publications are classified across sixteen doctrinal,
              procedural, and comparative legal disciplines.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-[#D9D5C9]">
            {LEGAL_CATEGORIES.map((category, index) => (
              <button
                key={category}
                type="button"
                onClick={() => onNavigate('published-papers', { category })}
                className="group text-left bg-[#FBFBF9] hover:bg-white border-r border-b border-[#D9D5C9] p-5 transition-colors flex flex-col justify-between gap-3"
              >
                <span className="font-mono text-xs text-[#8B6914] tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[#0B1F3A] group-hover:text-[#1D3D6B]">
                    {category}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#8B6914] shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 8: Call for Papers Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="bg-[#0B1F3A] text-white p-8 sm:p-12 lg:p-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-8 space-y-4">
            <p className="text-xs uppercase tracking-[0.2em] text-[#C5A34E] font-medium">
              Call for Papers · {settings.callForPapersOpen ? 'Submissions Open' : 'Currently Closed'}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-white">
              {settings.callForPapersTitle}
            </h2>
            <p className="text-sm text-[#CBD5E1] leading-relaxed max-w-2xl">
              {settings.callForPapersNote}
            </p>
            <p className="text-xs font-mono text-[#C5A34E] pt-1">
              Schedule: {settings.callForPapersDeadline} · Format: DOC / DOCX · Review: Double-Blind Peer Review
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => onNavigate('submit')}
              className="w-full py-3.5 px-6 bg-[#C5A34E] text-[#071324] font-semibold text-sm hover:bg-[#d6b765] transition-colors"
            >
              Submit Manuscript Now
            </button>
            <button
              type="button"
              onClick={() => onNavigate('author-guidelines')}
              className="w-full py-3 px-6 border border-white/25 text-white text-sm font-medium hover:bg-white/10 transition-colors"
            >
              Read Author Guidelines
            </button>
          </div>
        </div>
      </section>

      {/* 9: Why Publish With KJLR? */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 lg:pb-20">
        <div className="pb-6 border-b border-[#E6E3DA] mb-10">
          <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium mb-1">
            Editorial Standards
          </p>
          <h2 className="font-serif text-3xl text-[#0B1F3A] font-semibold">
            Why Publish With KJLR?
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <Scale className="w-5 h-5 text-[#8B6914]" aria-hidden="true" />
            <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
              01. Genuine Double-Blind Review
            </h3>
            <p className="text-sm text-[#475569] leading-relaxed">
              Author identities are systematically stripped before reviewer assignment, and reviewer
              identities remain confidential throughout evaluation.
            </p>
          </div>
          <div className="space-y-3">
            <ShieldCheck className="w-5 h-5 text-[#8B6914]" aria-hidden="true" />
            <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
              02. Merit-Only Acceptance
            </h3>
            <p className="text-sm text-[#475569] leading-relaxed">
              Editorial decisions rest exclusively on doctrinal rigour, originality, and legal
              reasoning. Manuscripts are never accepted on the basis of fee payment.
            </p>
          </div>
          <div className="space-y-3">
            <FileText className="w-5 h-5 text-[#8B6914]" aria-hidden="true" />
            <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
              03. Tracked Submission Portal
            </h3>
            <p className="text-sm text-[#475569] leading-relaxed">
              Contributors receive a unique manuscript tracking ID and follow all seven review stages
              through a dedicated Author Dashboard with direct editorial correspondence.
            </p>
          </div>
          <div className="space-y-3">
            <BookOpen className="w-5 h-5 text-[#8B6914]" aria-hidden="true" />
            <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
              04. Permanent Typeset Archive
            </h3>
            <p className="text-sm text-[#475569] leading-relaxed">
              Every formally published paper receives a dedicated archival page with downloadable
              PDF and formatted OSCOLA, Bluebook, and APA citations.
            </p>
          </div>
        </div>
      </section>

      {/* 10 & 11: Editorial Board Introduction & Founder Profile (Kunal Koko) */}
      <section className="bg-white border-y border-[#E6E3DA] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          {/* Founder & Publisher Profile */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4">
              {/* Dignified Placeholder Portrait Frame (No fabricated human photo) */}
              <div className="aspect-[3/4] w-full max-w-sm bg-[#0B1F3A] border border-[#E6E3DA] p-8 flex flex-col justify-between text-white">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-[#C5A34E]">
                  <span>Founder &amp; Publisher</span>
                  <span className="font-mono">KJLR</span>
                </div>
                <div className="text-center space-y-3 my-auto">
                  <div className="w-24 h-24 mx-auto border border-[#C5A34E]/60 flex items-center justify-center">
                    <span className="font-serif text-3xl text-[#C5A34E] tracking-wider">KK</span>
                  </div>
                  <p className="font-serif text-xl text-white">{settings.founderName}</p>
                  <p className="text-xs text-[#94A3B8]">
                    Official portrait photograph placeholder — to be uploaded by the Publisher
                  </p>
                </div>
                <div className="border-t border-white/15 pt-4 text-xs text-[#CBD5E1] text-center">
                  {settings.publisher}
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-6">
              <div>
                <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium mb-1">
                  Founder &amp; Publisher Profile
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold">
                  {settings.founderName}
                </h2>
                <p className="text-sm text-[#475569] mt-1">
                  Founder &amp; Publisher, {settings.journalName} ({settings.abbreviation}) · {settings.publisher}
                </p>
              </div>

              <div className="space-y-4 text-sm sm:text-base text-[#334155] leading-relaxed max-w-3xl">
                {settings.founderBio.split(/\n\n+/).map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[#E6E3DA] text-sm">
                <div>
                  <dt className="text-xs uppercase tracking-wider text-[#8B6914] font-semibold mb-1.5">
                    Academic Background &amp; Selected Works
                  </dt>
                  <dd className="text-[#475569] leading-relaxed">
                    {settings.founderAcademicBackground}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wider text-[#8B6914] font-semibold mb-1.5">
                    Research Interests
                  </dt>
                  <dd className="text-[#334155] leading-relaxed">
                    {settings.founderResearchInterests.join(' · ')}
                  </dd>
                </div>
              </dl>

              <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <a
                  href="https://www.instagram.com/wordsbykoko/"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#0B1F3A] underline underline-offset-4 hover:text-[#8B6914]"
                >
                  Writing &amp; Excerpts (@wordsbykoko)
                </a>
                <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                <a
                  href="https://www.instagram.com/realkunal___/"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#0B1F3A] underline underline-offset-4 hover:text-[#8B6914]"
                >
                  Personal (@realkunal___)
                </a>
                {settings.founderProfileUrl && (
                  <>
                    <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                    <a
                      href={settings.founderProfileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-[#0B1F3A] underline underline-offset-4 hover:text-[#8B6914]"
                    >
                      Author Profile &amp; SSRN
                    </a>
                  </>
                )}
                <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('editorial-board')}
                  className="inline-flex items-center gap-1.5 font-medium text-[#0B1F3A] hover:text-[#8B6914] transition-colors"
                >
                  View Editorial Governance
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 10: Editorial Board Introduction */}
          <div className="pt-12 border-t border-[#E6E3DA] grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium">
                Editorial Governance
              </p>
              <h2 className="font-serif text-3xl text-[#0B1F3A] font-semibold">
                Editorial Board &amp; Peer Review Panel
              </h2>
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                KJLR publishes only verified editorial appointments—we do not list fictitious
                editorial board members or unverified titles. Currently,{' '}
                <span className="font-medium text-[#0B1F3A]">
                  {boardMembers.length === 0
                    ? 'Founder & Publisher Kunal Koko oversees inaugural governance while editorial and peer-review appointments are open for qualified legal scholars and practitioners.'
                    : `${boardMembers.length} verified editorial board appointment(s) are listed alongside Founder & Publisher ${settings.founderName}.`}
                </span>
              </p>
              <div className="pt-2 flex flex-wrap gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('editorial-board')}
                  className="px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] transition-colors"
                >
                  View Editorial Board
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="px-5 py-2.5 border border-[#E6E3DA] text-[#0B1F3A] text-sm font-medium hover:bg-[#F4F3EE] transition-colors"
                >
                  Apply as Reviewer or Editor
                </button>
              </div>
            </div>
            <div className="lg:col-span-5">
              <div className="aspect-[4/3] bg-[#F4F3EE] border border-[#E6E3DA] overflow-hidden">
                <img
                  src={ASSETS.judicialArchitecture}
                  alt="Classical judicial colonnade and marble steps in morning light"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 12: Publication Ethics & Peer Review Information */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="aspect-[4/3] bg-[#F4F3EE] border border-[#E6E3DA] overflow-hidden">
              <img
                src={ASSETS.legalMonographs}
                alt="Bound navy blue legal journals and archival legal manuscripts on limestone reading desk"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium">
              Standards &amp; Ethics
            </p>
            <h2 className="font-serif text-3xl text-[#0B1F3A] font-semibold">
              Publication Ethics &amp; Double-Blind Peer Review
            </h2>
            <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
              Every research paper submitted to KJLR undergoes initial editorial screening for
              originality and scope, followed by double-blind peer review where author and reviewer
              identities remain concealed. We strictly distinguish general legal articles,
              submitted manuscripts, accepted papers, and formally published journal issues.
            </p>
            <p className="text-sm text-[#475569] leading-relaxed">
              KJLR does not claim indexing in Scopus, Web of Science, UGC-CARE, or other abstracting
              databases unless independently verified. ISSN and DOI records are displayed only after
              official assignment.
            </p>
            <div className="pt-2 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-[#0B1F3A]">
              <button type="button" onClick={() => onNavigate('peer-review-policy')} className="hover:text-[#8B6914] underline underline-offset-4">
                Peer Review Policy
              </button>
              <button type="button" onClick={() => onNavigate('publication-ethics')} className="hover:text-[#8B6914] underline underline-offset-4">
                Publication Ethics
              </button>
              <button type="button" onClick={() => onNavigate('plagiarism-policy')} className="hover:text-[#8B6914] underline underline-offset-4">
                Plagiarism Policy
              </button>
              <button type="button" onClick={() => onNavigate('retraction-policy')} className="hover:text-[#8B6914] underline underline-offset-4">
                Retraction Policy
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 15, 16, 17: Research Visibility & Academic Platform Assistance */}
      <ResearchVisibilityShowcase
        onSubmitFree={() => onNavigate('submit')}
        onRequestAssistance={() =>
          onNavigate('research-visibility', { focusOrderForm: true })
        }
      />

      {/* 18: Legal Research & Editorial Internships (Coming Soon) */}
      <section className="bg-white border-t border-[#E6E3DA] py-14 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border border-[#E6E3DA] bg-[#FBFBF9] p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <p className="text-xs uppercase tracking-[0.2em] text-[#8B6914] font-semibold">
                Academic Training &amp; Mentorship · Coming Soon
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#0B1F3A] font-semibold">
                Legal Research &amp; Editorial Internships — Coming Soon
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed max-w-2xl">
                KJLR will soon open remote, merit-based internship cohorts for LL.B. and LL.M.
                students across Legal Research, Editorial Copy-Editing, and the Daily Legal News
                &amp; Blog Desk. No application fees—register your interest to be notified when
                applications open.
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#64748B]">
                <span className="font-mono text-[#0B1F3A] font-medium">Status: Coming Soon</span>
                <span aria-hidden="true">·</span>
                <span>Remote Academic Cohorts</span>
                <span aria-hidden="true">·</span>
                <span>Zero Application Fee</span>
              </div>
            </div>
            <div className="lg:col-span-4 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => onNavigate('internships')}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] transition-colors whitespace-nowrap"
              >
                Internships (Coming Soon)
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('internships')}
                className="w-full py-2.5 px-5 border border-[#D9D5C9] bg-white text-[#0B1F3A] text-xs font-medium hover:bg-[#F4F3EE] transition-colors whitespace-nowrap"
              >
                Join Launch Notification List
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 13: Newsletter Subscription */}
      <section className="bg-[#F4F3EE] border-t border-[#E6E3DA] py-14">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
          <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium">
            Journal Dispatches
          </p>
          <h2 className="font-serif text-3xl text-[#0B1F3A] font-semibold">
            Subscribe to Calls for Papers &amp; Issue Alerts
          </h2>
          <p className="text-sm text-[#475569]">
            Receive concise notifications when new volumes, peer-reviewed research papers, or
            thematic Calls for Papers are announced by Koko Journal of Legal Research.
          </p>
          <form
            onSubmit={handleNewsletterSubmit}
            className="flex flex-col sm:flex-row gap-3 max-w-lg mx-auto pt-2"
            noValidate
          >
            <label htmlFor="kjlr-newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="kjlr-newsletter-email"
              type="email"
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your academic or professional email"
              className="flex-1 px-4 py-3 bg-white border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
              required
            />
            <button
              type="submit"
              disabled={newsletterState === 'submitting'}
              className="px-6 py-3 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {newsletterState === 'submitting' ? 'Subscribing...' : 'Subscribe'}
            </button>
          </form>
          {newsletterMsg && (
            <p
              role="status"
              className={`text-xs flex items-center justify-center gap-1.5 ${
                newsletterState === 'error' ? 'text-red-700' : 'text-[#0B1F3A]'
              }`}
            >
              {newsletterState === 'success' && <CheckCircle2 className="w-4 h-4 text-[#8B6914]" />}
              {newsletterMsg}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
