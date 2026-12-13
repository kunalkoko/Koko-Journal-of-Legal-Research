import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ArrowRight, Download, Search, X } from 'lucide-react';
import { useJournal } from '../firebase/journalStore';
import { POLICY_PAGES } from '../data/journalContent';
import {
  LEGAL_CATEGORIES,
  searchJournalCatalog,
  type SearchResultItem,
  type SearchScope,
} from '../utils/journalLogic';
import { downloadPublicationPdf } from '../utils/pdfExport';
import type { RoutePage } from './Layout';

interface SearchPageProps {
  initialQuery?: string;
  onNavigate: (
    page: RoutePage,
    opts?: { category?: string; paperId?: string; postId?: string; query?: string }
  ) => void;
  onQuerySync?: (query: string) => void;
}

const SUGGESTED_QUERIES = [
  'Daily News',
  'Constitutional Law',
  'Copyright',
  'Double-Blind Peer Review',
  'OSCOLA',
  'Kunal Koko',
  'Volume 1',
  'Plagiarism',
];

const SCOPE_TABS: Array<{ id: SearchScope; label: string }> = [
  { id: 'all', label: 'All Results' },
  { id: 'publications', label: 'Papers & Articles' },
  { id: 'blogs', label: 'Daily News & Blogs' },
  { id: 'categories', label: 'Categories' },
  { id: 'issues', label: 'Issues' },
  { id: 'policies', label: 'Policies & Ethics' },
  { id: 'people', label: 'Editorial & Founder' },
];

function HighlightedText({ text, query }: { text: string; query: string }) {
  const terms = query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  if (terms.length === 0) {
    return <>{text}</>;
  }

  const regex = new RegExp(`(${terms.join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <mark
            key={idx}
            className="bg-[#F4EEDB] text-[#0B1F3A] font-medium px-0.5 rounded-[2px]"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

export function SearchPage({ initialQuery = '', onNavigate, onQuerySync }: SearchPageProps) {
  const {
    allPublicationsIncludingDemo,
    allBlogPostsIncludingDemo,
    allIssuesIncludingDemo,
    boardMembers,
    settings,
  } = useJournal();

  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState<SearchScope>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const policiesList = useMemo(() => Object.values(POLICY_PAGES), []);

  const searchResult = useMemo(
    () =>
      searchJournalCatalog({
        query,
        scope,
        categoryFilter,
        publications: allPublicationsIncludingDemo,
        blogPosts: allBlogPostsIncludingDemo,
        issues: allIssuesIncludingDemo,
        boardMembers,
        policies: policiesList,
        settings,
      }),
    [
      query,
      scope,
      categoryFilter,
      allPublicationsIncludingDemo,
      allBlogPostsIncludingDemo,
      allIssuesIncludingDemo,
      boardMembers,
      policiesList,
      settings,
    ]
  );

  const handleQueryChange = (next: string) => {
    setQuery(next);
    if (onQuerySync) {
      onQuerySync(next);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onQuerySync) {
      onQuerySync(query.trim());
    }
  };

  const handleOpenResult = (item: SearchResultItem) => {
    const page = item.targetPage as RoutePage;
    onNavigate(page, {
      paperId: item.targetPaperId,
      postId: item.targetPostId,
      category: item.targetCategory,
    });
  };

  const getActionLabel = (item: SearchResultItem): string => {
    switch (item.kind) {
      case 'publications':
        return 'Read Full Text';
      case 'blogs':
        return 'Read Dispatch';
      case 'categories':
        return 'Browse Discipline';
      case 'issues':
        return 'Open Journal Issue';
      case 'policies':
        return 'Read Policy';
      case 'people':
        return 'View Editorial Profile';
    }
  };

  const hasQuery = query.trim().length > 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      {/* Header */}
      <div className="border-b border-[#E6E3DA] pb-8 mb-8 space-y-2 max-w-3xl">
        <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium">
          Journal Catalog &amp; Discovery
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold">
          Search Koko Journal of Legal Research
        </h1>
        <p className="text-sm text-[#475569] leading-relaxed">
          Search across peer-reviewed research papers, legal articles, journal issues, all sixteen
          legal disciplines, editorial policies, and governance profiles.
        </p>
      </div>

      {/* Primary Search Form */}
      <form
        role="search"
        aria-label="Search Koko Journal of Legal Research"
        onSubmit={handleFormSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-3 mb-8"
      >
        <div className="lg:col-span-7 relative">
          <label htmlFor="kjlr-global-search-input" className="sr-only">
            Search papers, authors, categories, issues, or policies
          </label>
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            id="kjlr-global-search-input"
            type="search"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Search by paper title, author, legal topic, keyword, or policy..."
            className="w-full pl-11 pr-10 py-3 bg-white border border-[#D9D5C9] text-sm sm:text-base text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A] [&::-webkit-search-cancel-button]:appearance-none"
          />
          {hasQuery && (
            <button
              type="button"
              onClick={() => {
                handleQueryChange('');
                setScope('all');
                setCategoryFilter('All');
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0B1F3A]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="kjlr-search-category-filter" className="sr-only">
            Filter results by legal research category
          </label>
          <select
            id="kjlr-search-category-filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-3.5 py-3 bg-white border border-[#D9D5C9] text-sm text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
          >
            <option value="All">All Disciplines &amp; Sections</option>
            {LEGAL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <button
            type="submit"
            className="w-full h-full min-h-[46px] px-5 py-3 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50] transition-colors whitespace-nowrap"
          >
            Search
          </button>
        </div>
      </form>

      {/* Active Search Results View */}
      {hasQuery ? (
        <div className="space-y-6">
          {/* Scope Filter Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E6E3DA] pb-4">
            <div
              role="tablist"
              aria-label="Filter search results by content type"
              className="flex flex-wrap items-center gap-1.5"
            >
              {SCOPE_TABS.map((tab) => {
                const count = searchResult.counts[tab.id];
                const active = scope === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setScope(tab.id)}
                    className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap tabular-nums border ${
                      active
                        ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                        : 'bg-[#F4F3EE] text-[#334155] border-[#E6E3DA] hover:text-[#0B1F3A] hover:bg-white'
                    }`}
                  >
                    {tab.label} ({count})
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-[#64748B] tabular-nums shrink-0" role="status">
              Showing {searchResult.items.length} result{searchResult.items.length === 1 ? '' : 's'} for{' '}
              <span className="font-medium text-[#0B1F3A]">&ldquo;{searchResult.query}&rdquo;</span>
            </p>
          </div>

          {searchResult.items.length === 0 ? (
            <div className="bg-white border border-[#E6E3DA] p-10 sm:p-12 text-center space-y-4">
              <h2 className="font-serif text-2xl text-[#0B1F3A]">
                No matching records found
              </h2>
              <p className="text-sm text-[#475569] max-w-lg mx-auto leading-relaxed">
                No published papers, legal articles, categories, issues, or editorial policies matched{' '}
                <strong className="text-[#0B1F3A]">&ldquo;{searchResult.query}&rdquo;</strong>
                {categoryFilter !== 'All' ? ` within ${categoryFilter}` : ''}. Try broader legal
                terms or reset active filters.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    handleQueryChange('');
                    setScope('all');
                    setCategoryFilter('All');
                    inputRef.current?.focus();
                  }}
                  className="px-4 py-2.5 border border-[#D9D5C9] text-sm font-medium text-[#0B1F3A] hover:bg-[#F4F3EE]"
                >
                  Clear Search
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('published-papers')}
                  className="px-4 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50]"
                >
                  Browse Full Archive
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#E6E3DA] border-t border-b border-[#E6E3DA] bg-white">
              {searchResult.items.map((item) => (
                <article key={item.id} className="p-6 sm:p-7 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B]">
                    {item.meta.map((entry, idx) => (
                      <React.Fragment key={`${item.id}-m-${idx}`}>
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span
                          className={
                            idx === 0
                              ? 'font-medium text-[#8B6914]'
                              : entry.toLowerCase().includes('demo')
                              ? 'font-mono text-[#0B1F3A] font-medium'
                              : ''
                          }
                        >
                          {entry}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>

                  <h2 className="font-serif text-xl sm:text-2xl text-[#0B1F3A] font-medium leading-snug">
                    <button
                      type="button"
                      onClick={() => handleOpenResult(item)}
                      className="text-left hover:text-[#1D3D6B] hover:underline underline-offset-4"
                    >
                      <HighlightedText text={item.title} query={searchResult.query} />
                    </button>
                  </h2>

                  {item.subtitle && (
                    <p className="text-sm text-[#334155]">
                      <HighlightedText text={item.subtitle} query={searchResult.query} />
                    </p>
                  )}

                  {item.snippet && (
                    <p className="text-sm text-[#475569] leading-relaxed">
                      <HighlightedText text={item.snippet} query={searchResult.query} />
                    </p>
                  )}

                  <div className="pt-2 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => handleOpenResult(item)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1F3A] hover:text-[#8B6914] transition-colors"
                    >
                      {getActionLabel(item)}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    {item.publication && (
                      <button
                        type="button"
                        onClick={() => downloadPublicationPdf(item.publication!, settings.issn)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0B1F3A] text-xs font-medium text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download PDF
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Initial Discovery State when query is empty */
        <div className="space-y-12">
          <section className="bg-[#F4F3EE] border border-[#E6E3DA] p-6 sm:p-8 space-y-4">
            <h2 className="font-sans text-xs uppercase tracking-widest text-[#8B6914] font-semibold">
              Suggested Queries
            </h2>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_QUERIES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    handleQueryChange(term);
                    setScope('all');
                  }}
                  className="px-3.5 py-2 bg-white border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:border-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white transition-colors whitespace-nowrap"
                >
                  {term}
                </button>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <section className="lg:col-span-8 space-y-4">
              <div className="pb-3 border-b border-[#E6E3DA]">
                <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
                  Browse by Legal Research Discipline
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 divide-y divide-[#E6E3DA] border-b border-[#E6E3DA]">
                {LEGAL_CATEGORIES.map((category, idx) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => onNavigate('published-papers', { category })}
                    className="py-3.5 text-left flex items-center justify-between gap-3 group hover:text-[#1D3D6B]"
                  >
                    <span className="text-sm text-[#0B1F3A] font-medium">
                      <span className="font-mono text-xs text-[#8B6914] mr-2.5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {category}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#8B6914] shrink-0" />
                  </button>
                ))}
              </div>
            </section>

            <aside className="lg:col-span-4 space-y-4">
              <div className="pb-3 border-b border-[#E6E3DA]">
                <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
                  Key Journal Sections
                </h2>
              </div>
              <ul className="divide-y divide-[#E6E3DA] border-b border-[#E6E3DA] text-sm">
                {[
                  { label: 'Daily Legal News & Blog', page: 'blog' as RoutePage },
                  { label: 'Legal Internships (Coming Soon)', page: 'internships' as RoutePage },
                  { label: 'Published Research Papers', page: 'published-papers' as RoutePage },
                  { label: 'General Legal Articles', page: 'legal-articles' as RoutePage },
                  { label: 'Current Journal Issue', page: 'current-issue' as RoutePage },
                  { label: 'Editorial Board & Founder', page: 'editorial-board' as RoutePage },
                  { label: 'Author Guidelines', page: 'author-guidelines' as RoutePage },
                  { label: 'Peer Review Policy', page: 'peer-review-policy' as RoutePage },
                  { label: 'Publication Ethics', page: 'publication-ethics' as RoutePage },
                  { label: 'Submit Your Paper', page: 'submit' as RoutePage },
                ].map((link) => (
                  <li key={link.page}>
                    <button
                      type="button"
                      onClick={() => onNavigate(link.page)}
                      className="w-full py-3 text-left flex items-center justify-between text-[#334155] hover:text-[#0B1F3A] transition-colors"
                    >
                      <span>{link.label}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8]" />
                    </button>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
