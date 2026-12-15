import React, { useState, useMemo } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, Download, Link2, Search } from 'lucide-react';
import { useJournal } from '../context/JournalContext';
import {
  buildPaperSlug,
  filterPublications,
  formatCitation,
  LEGAL_CATEGORIES,
  type CitationStyle,
  type Publication,
  type PublicationType,
} from '../utils/journalLogic';
import type { RoutePage } from './Layout';
import { JournalCoverTemplate } from './JournalCoverTemplate';

interface ArchiveProps {
  mode: 'published-papers' | 'legal-articles';
  initialCategory?: string;
  onNavigate: (page: RoutePage, opts?: { category?: string; paperId?: string }) => void;
}

export function PublicationsArchivePage({ mode, initialCategory = 'All', onNavigate }: ArchiveProps) {
  const { allPublicationsIncludingDemo, publications, settings, downloadPublishedPaperFile } = useJournal();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || 'All');

  const pubType: PublicationType = mode === 'published-papers' ? 'research_paper' : 'legal_article';

  const filtered = useMemo(
    () =>
      filterPublications(allPublicationsIncludingDemo, {
        query: searchQuery,
        category: selectedCategory,
        type: pubType,
      }),
    [allPublicationsIncludingDemo, searchQuery, selectedCategory, pubType]
  );

  const realCount = publications.filter((p) => p.publicationType === pubType).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="border-b border-[#E6E3DA] pb-8 mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium">
            {mode === 'published-papers'
              ? 'Formally Published Peer-Reviewed Archive'
              : 'General Legal Commentary & Case-Law Analyses'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold">
            {mode === 'published-papers' ? 'Published Research Papers' : 'Legal Articles'}
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            {mode === 'published-papers'
              ? 'Formally accepted and published doctrinal, empirical, and comparative legal research papers that have completed double-blind peer review.'
              : 'General legal articles, statutory notes, and case-law commentaries distinct from formally peer-reviewed research papers published in bound journal issues.'}
          </p>
        </div>

        {/* Clean segmented toggle between Published Papers & Legal Articles */}
        <div className="flex items-center gap-1 p-1 bg-[#F4F3EE] border border-[#E6E3DA] self-start">
          <button
            type="button"
            onClick={() => onNavigate('published-papers')}
            className={`px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              mode === 'published-papers'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-[#334155] hover:text-[#0B1F3A]'
            }`}
          >
            Research Papers
          </button>
          <button
            type="button"
            onClick={() => onNavigate('legal-articles')}
            className={`px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              mode === 'legal-articles'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-[#334155] hover:text-[#0B1F3A]'
            }`}
          >
            Legal Articles
          </button>
        </div>
      </div>

      {/* Transparency banner when inaugural records are still being populated */}
      {realCount === 0 && (
        <div className="mb-8 bg-[#F4F3EE] border border-[#E6E3DA] p-5 text-sm text-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p>
            <strong className="text-[#0B1F3A]">Inaugural Archive Notice:</strong> No formally published{' '}
            {mode === 'published-papers' ? 'research papers' : 'legal articles'} have been released yet
            (ISSN: <span className="font-mono">{settings.issn}</span>). The entry below is a clearly
            labeled <strong>Demonstration Layout Specimen</strong> showing the exact reader, citation,
            and PDF format used for published work.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('submit')}
            className="px-4 py-2 bg-[#0B1F3A] text-white text-xs font-medium whitespace-nowrap shrink-0 hover:bg-[#132C50]"
          >
            Submit Original Paper
          </button>
        </div>
      )}

      {/* Search & Category Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-10">
        <div className="md:col-span-7 relative">
          <label htmlFor="archive-search" className="sr-only">
            Search archive by title, author, abstract, or keyword
          </label>
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="archive-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, author, keyword, or abstract..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
          />
        </div>
        <div className="md:col-span-5">
          <label htmlFor="archive-category" className="sr-only">
            Filter by legal research category
          </label>
          <select
            id="archive-category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-white border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
          >
            <option value="All">All 15 Legal Research Categories</option>
            {LEGAL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E6E3DA] p-12 text-center space-y-4">
          <h2 className="font-serif text-2xl text-[#0B1F3A]">No matching entries found</h2>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            No {mode === 'published-papers' ? 'research papers' : 'legal articles'} currently match your
            selected category or search filter.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
              }}
              className="px-4 py-2 border border-[#D9D5C9] text-sm text-[#0B1F3A] hover:bg-[#F4F3EE]"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={() => onNavigate('submit')}
              className="px-4 py-2 bg-[#0B1F3A] text-white text-sm hover:bg-[#132C50]"
            >
              Submit in This Category
            </button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-[#E6E3DA] border-t border-b border-[#E6E3DA] bg-white">
          {filtered.map((paper) => (
            <article key={paper.id} className="p-6 sm:p-8 space-y-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B]">
                <span className="font-medium text-[#8B6914]">{paper.category}</span>
                <span aria-hidden="true">·</span>
                <span>{paper.publicationDate}</span>
                {paper.volume > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Vol. {paper.volume}, Issue {paper.issueNumber}
                    </span>
                  </>
                )}
                {paper.isDemo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#0B1F3A] font-medium">
                      DEMO SPECIMEN (LAYOUT PREVIEW ONLY)
                    </span>
                  </>
                )}
              </div>

              <h2 className="font-serif text-2xl text-[#0B1F3A] font-medium leading-snug">
                <button
                  type="button"
                  onClick={() => onNavigate('paper-detail', { paperId: paper.id })}
                  className="text-left hover:text-[#1D3D6B] hover:underline underline-offset-4"
                >
                  {paper.title}
                </button>
              </h2>

              <p className="text-sm text-[#334155]">
                {paper.authors.join(', ')}
                {paper.affiliations[0] ? ` · ${paper.affiliations[0]}` : ''}
              </p>

              <p className="text-sm text-[#475569] leading-relaxed">{paper.abstract}</p>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-[#64748B]">
                  Keywords: {paper.keywords.join(', ')}
                </p>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigate('paper-detail', { paperId: paper.id })}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1F3A] hover:text-[#8B6914]"
                  >
                    Read Paper
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadPublishedPaperFile(paper)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[#0B1F3A] text-xs font-medium text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

interface IssuesPageProps {
  mode: 'current-issue' | 'previous-issues';
  onNavigate: (page: RoutePage, opts?: { paperId?: string }) => void;
}

export function IssuesPage({ mode, onNavigate }: IssuesPageProps) {
  const { allIssuesIncludingDemo, allPublicationsIncludingDemo, issues, settings, downloadPublishedPaperFile } = useJournal();

  const currentIssue =
    allIssuesIncludingDemo.find((i) => i.status === 'current') || allIssuesIncludingDemo[0];
  const archivedIssues = issues.filter((i) => i.status === 'archived');

  if (mode === 'previous-issues') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-10">
        <div className="border-b border-[#E6E3DA] pb-8">
          <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium mb-1">
            Volume &amp; Issue Archives
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold">
            Previous Issues
          </h1>
          <p className="text-sm text-[#475569] mt-2 max-w-2xl">
            Complete chronological archive of past volumes published by JurisNova Law Review (JNLR)
            (ISSN: <span className="font-mono">{settings.issn}</span>).
          </p>
        </div>

        {archivedIssues.length === 0 ? (
          <div className="bg-white border border-[#E6E3DA] p-10 sm:p-12 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-8 space-y-3">
              <h2 className="font-serif text-2xl text-[#06101F]">
                Inaugural Volume Currently Under Preparation
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed">
                JurisNova Law Review (JNLR) is currently preparing its inaugural issue (Volume 1,
                Issue 1). As subsequent issues are released, completed volumes will be permanently
                catalogued here with bespoke issue covers, full bibliographic metadata, and
                downloadable PDFs.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('current-issue')}
                  className="px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50]"
                >
                  View Current Issue
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('submit')}
                  className="px-5 py-2.5 border border-[#D9D5C9] text-[#0B1F3A] text-sm font-medium hover:bg-[#F4F3EE]"
                >
                  Submit to Volume 1
                </button>
              </div>
            </div>
            <div className="md:col-span-4 text-xs font-mono text-[#64748B] border-t md:border-t-0 md:border-l border-[#E6E3DA] pt-6 md:pt-0 md:pl-6 space-y-2">
              <p>Archived Volumes: 0</p>
              <p>Active Issue: Vol. {currentIssue.volume}, Issue {currentIssue.issueNumber}</p>
              <p>ISSN: {settings.issn}</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {archivedIssues.map((iss) => {
              const issuePapers = allPublicationsIncludingDemo.filter((p) => p.issueId === iss.id);
              return (
                <div key={iss.id} className="bg-white border border-[#E4E0D5] p-6 flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <JournalCoverTemplate
                      issue={iss}
                      issn={settings.issn}
                      publisher={settings.publisher}
                      founderName={settings.founderName}
                      compact
                      className="mx-auto max-w-[240px]"
                    />
                    <div className="space-y-2">
                      <p className="text-xs font-mono text-[#9B7729] tabular-nums">
                        Vol. {iss.volume}, Issue {iss.issueNumber} · {iss.year}
                      </p>
                      <h2 className="font-serif text-xl text-[#06101F] font-semibold">{iss.title}</h2>
                      <p className="text-xs text-[#64748B]">
                        {iss.period} · Published {iss.publishedDate}
                      </p>
                      <p className="text-sm text-[#475569] leading-relaxed">{iss.editorialNote}</p>
                    </div>
                  </div>
                  <div className="pt-4 border-t border-[#E6E3DA] space-y-2">
                    <p className="text-xs font-medium text-[#0B1F3A] tabular-nums">
                      {issuePapers.length} Published Paper(s)
                    </p>
                    {issuePapers.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onNavigate('paper-detail', { paperId: p.id })}
                        className="block text-left text-xs text-[#1D3D6B] hover:underline"
                      >
                        {p.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Current Issue View
  const issuePapers = allPublicationsIncludingDemo.filter(
    (p) => p.issueId === currentIssue.id || (currentIssue.isDemo && p.publicationType === 'research_paper')
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-12 border-b border-[#E6E3DA] items-start">
        <div className="lg:col-span-4 flex justify-center lg:justify-start">
          <JournalCoverTemplate
            issue={currentIssue}
            issn={settings.issn}
            publisher={settings.publisher}
            founderName={settings.founderName}
          />
        </div>

        <div className="lg:col-span-8 space-y-5">
          <div className="flex flex-wrap items-center gap-x-3 text-xs text-[#64748B]">
            <span className="uppercase tracking-widest text-[#8B6914] font-semibold">Current Issue</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Volume {currentIssue.volume}, Issue {currentIssue.issueNumber}
            </span>
            <span aria-hidden="true">·</span>
            <span>{currentIssue.publishedDate}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">ISSN: {settings.issn}</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold">
            {currentIssue.title}
          </h1>

          <p className="text-base text-[#334155] leading-relaxed max-w-2xl">
            {currentIssue.editorialNote}
          </p>

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('submit')}
              className="px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50]"
            >
              Submit Manuscript for Consideration
            </button>
            <button
              type="button"
              onClick={() => onNavigate('previous-issues')}
              className="px-5 py-2.5 border border-[#D9D5C9] text-[#0B1F3A] text-sm font-medium hover:bg-[#F4F3EE]"
            >
              Previous Issues Archive
            </button>
          </div>
        </div>
      </div>

      {/* Table of Contents */}
      <div className="space-y-6">
        <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
          Table of Contents
        </h2>
        <div className="divide-y divide-[#E6E3DA] border-t border-b border-[#E6E3DA] bg-white">
          {issuePapers.map((paper) => (
            <div key={paper.id} className="p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
                  <span className="text-[#8B6914] font-medium">{paper.category}</span>
                  {paper.pageRange && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">pp. {paper.pageRange}</span>
                    </>
                  )}
                  {paper.isDemo && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#0B1F3A] font-medium">
                        Demo Layout Specimen
                      </span>
                    </>
                  )}
                </div>
                <h3 className="font-serif text-xl text-[#0B1F3A] font-medium">
                  <button
                    type="button"
                    onClick={() => onNavigate('paper-detail', { paperId: paper.id })}
                    className="text-left hover:underline underline-offset-4"
                  >
                    {paper.title}
                  </button>
                </h3>
                <p className="text-sm text-[#475569]">{paper.authors.join(', ')}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('paper-detail', { paperId: paper.id })}
                  className="px-4 py-2 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE]"
                >
                  Abstract &amp; Full Text
                </button>
                <button
                  type="button"
                  onClick={() => downloadPublishedPaperFile(paper)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50]"
                >
                  <Download className="w-3.5 h-3.5" />
                  PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface PaperDetailPageProps {
  paperId: string;
  onNavigate: (page: RoutePage, opts?: { category?: string }) => void;
}

export function PaperDetailPage({ paperId, onNavigate }: PaperDetailPageProps) {
  const { allPublicationsIncludingDemo, settings, downloadPublishedPaperFile } = useJournal();
  const [citationStyle, setCitationStyle] = useState<CitationStyle>('OSCOLA');
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const paper: Publication | undefined =
    allPublicationsIncludingDemo.find((p) => p.id === paperId) || allPublicationsIncludingDemo[0];

  if (!paper) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl text-[#06101F]">Publication Not Found</h1>
        <button
          type="button"
          onClick={() => onNavigate('published-papers')}
          className="px-5 py-2.5 bg-[#06101F] text-white text-sm"
        >
          Back to Archive
        </button>
      </div>
    );
  }

  const formattedCitation = formatCitation(paper, citationStyle, settings.issn);
  const permanentHash = `#/paper/${buildPaperSlug(paper)}`;

  const handleCopyCitation = async () => {
    try {
      await navigator.clipboard.writeText(formattedCitation);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleCopyPermanentLink = async () => {
    try {
      const fullUrl = `${window.location.origin}${window.location.pathname}${permanentHash}`;
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const paragraphs = paper.bodyText.split(/\n\n+/);

  return (
    <article className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
      <div className="mb-8">
        <button
          type="button"
          onClick={() =>
            onNavigate(paper.publicationType === 'research_paper' ? 'published-papers' : 'legal-articles')
          }
          className="inline-flex items-center gap-2 text-xs font-medium text-[#475569] hover:text-[#06101F]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to {paper.publicationType === 'research_paper' ? 'Research Archive' : 'Legal Articles'}
        </button>
      </div>

      {paper.isDemo && (
        <div className="mb-8 bg-[#F3F1EA] border border-[#C8A24A] p-4 text-xs sm:text-sm text-[#06101F]">
          <strong>Demonstration Layout Specimen:</strong> This entry illustrates the dedicated
          JurisNova Law Review (JNLR) research paper page, permanent descriptive URL, multi-format
          legal citation generator, and PDF typesetting output. It is not a formally published
          scholarly record.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Main Reading Column (70% editorial measure) */}
        <div className="lg:col-span-8 space-y-8">
          <header className="space-y-4 pb-8 border-b border-[#E6E3DA]">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B]">
              <span className="font-semibold text-[#8B6914]">
                {paper.publicationType === 'research_paper'
                  ? 'Peer-Reviewed Research Paper'
                  : 'General Legal Article'}
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onNavigate('published-papers', { category: paper.category })}
                className="hover:text-[#0B1F3A] underline underline-offset-2"
              >
                {paper.category}
              </button>
              <span aria-hidden="true">·</span>
              <span>{paper.publicationDate}</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold leading-tight">
              {paper.title}
            </h1>

            <div className="space-y-1 pt-1">
              <p className="text-base font-medium text-[#0F1B2D]">{paper.authors.join(', ')}</p>
              {paper.affiliations.length > 0 && (
                <p className="text-sm text-[#64748B]">{paper.affiliations.join(' · ')}</p>
              )}
            </div>
          </header>

          {/* Abstract Block */}
          <section className="bg-white border border-[#E6E3DA] p-6 sm:p-8 space-y-3">
            <h2 className="font-sans text-xs uppercase tracking-widest text-[#8B6914] font-semibold">
              Abstract
            </h2>
            <p className="text-sm sm:text-base text-[#334155] leading-relaxed">{paper.abstract}</p>
            <div className="pt-3 border-t border-[#E6E3DA] text-xs text-[#475569]">
              <strong className="text-[#0B1F3A]">Keywords:</strong> {paper.keywords.join(' · ')}
            </div>
          </section>

          {/* Full Text Prose */}
          <section className="space-y-5 max-w-prose text-[#1E293B] text-base leading-[1.8]">
            {paragraphs.map((para, idx) => {
              const trimmed = para.trim();
              if (!trimmed) return null;
              if (trimmed.startsWith('## ') || trimmed.startsWith('### ')) {
                return (
                  <h2
                    key={idx}
                    className="font-serif text-2xl text-[#0B1F3A] font-semibold pt-4 pb-1"
                  >
                    {trimmed.replace(/^#+\s*/, '')}
                  </h2>
                );
              }
              return (
                <p key={idx} className={idx === 1 ? 'editorial-dropcap' : ''}>
                  {trimmed}
                </p>
              );
            })}
          </section>

          {/* Author / Publisher Bio Block */}
          {paper.authorBio && paper.authorBio.trim() !== '' && (
            <section
              aria-labelledby="author-publisher-bio-heading"
              className="bg-[#F4F3EE] border border-[#D9D5C9] p-6 sm:p-7 space-y-2.5"
            >
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#8B6914] font-semibold">
                About the Author / Publisher
              </p>
              <h2
                id="author-publisher-bio-heading"
                className="font-serif text-xl text-[#0B1F3A] font-semibold"
              >
                {paper.authors.join(', ')}
              </h2>
              <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">
                {paper.authorBio}
              </p>
            </section>
          )}
        </div>

        {/* Right Margin Sidebar: Bibliographic Metadata, PDF Download & Citations */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          <div className="bg-white border border-[#E6E3DA] p-6 space-y-5">
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => downloadPublishedPaperFile(paper)}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#06101F] text-white text-sm font-medium hover:bg-[#112645] transition-colors"
              >
                <Download className="w-4 h-4" />
                {paper.uploadedFileName ? 'Download Uploaded PDF' : 'Download Typeset PDF'}
              </button>
              <button
                type="button"
                onClick={handleCopyPermanentLink}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 border border-[#D9D5C9] text-[#06101F] text-xs font-medium hover:bg-[#F3F1EA] transition-colors"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-[#9B7729]" /> : <Link2 className="w-3.5 h-3.5" />}
                {copiedLink ? 'Permanent URL Copied' : 'Copy Permanent Paper URL'}
              </button>
            </div>

            <dl className="divide-y divide-[#E4E0D5] text-xs">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#64748B]">Journal</dt>
                <dd className="text-[#06101F] font-medium text-right">
                  {settings.journalName} ({settings.abbreviation})
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#64748B]">Publication Date</dt>
                <dd className="text-[#06101F] text-right">{paper.publicationDate}</dd>
              </div>
              {paper.volume > 0 && (
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Volume &amp; Issue</dt>
                  <dd className="font-mono text-[#06101F] text-right tabular-nums">
                    Vol. {paper.volume}, Issue {paper.issueNumber}
                  </dd>
                </div>
              )}
              {paper.pageRange && (
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Pages</dt>
                  <dd className="font-mono text-[#06101F] text-right tabular-nums">{paper.pageRange}</dd>
                </div>
              )}
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#64748B]">ISSN</dt>
                <dd className="font-mono text-[#06101F] text-right">{settings.issn}</dd>
              </div>
              {/* Conditional DOI — rendered ONLY when an actual DOI has been assigned */}
              {paper.doi.trim() !== '' && (
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#64748B]">DOI</dt>
                  <dd className="font-mono text-[#06101F] text-right break-all">{paper.doi}</dd>
                </div>
              )}
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#64748B]">Publisher</dt>
                <dd className="text-[#06101F] text-right">{settings.publisher}</dd>
              </div>
            </dl>
          </div>

          {/* Standard Legal Citation Formatter */}
          <div className="bg-white border border-[#E6E3DA] p-6 space-y-4">
            <h2 className="font-sans text-xs uppercase tracking-widest text-[#8B6914] font-semibold">
              How to Cite This Paper
            </h2>
            <div className="flex items-center gap-1 p-1 bg-[#F4F3EE] border border-[#E6E3DA]">
              {(['OSCOLA', 'Bluebook', 'APA'] as CitationStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setCitationStyle(style)}
                  className={`flex-1 py-1.5 text-xs font-medium transition-colors ${
                    citationStyle === style
                      ? 'bg-[#0B1F3A] text-white'
                      : 'text-[#334155] hover:text-[#0B1F3A]'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
            <p className="text-xs font-mono text-[#1E293B] bg-[#FBFBF9] border border-[#E6E3DA] p-3.5 leading-relaxed">
              {formattedCitation}
            </p>
            <button
              type="button"
              onClick={handleCopyCitation}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE] transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#8B6914]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Citation Copied' : `Copy ${citationStyle} Citation`}
            </button>
          </div>
        </aside>
      </div>
    </article>
  );
}
