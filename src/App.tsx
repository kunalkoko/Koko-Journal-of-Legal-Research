import React, { useState, useEffect, useCallback } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { JournalProvider } from './firebase/journalStore';
import { Layout, type RoutePage } from './components/Layout';
import { HomePage } from './components/HomePage';
import {
  IssuesPage,
  PaperDetailPage,
  PublicationsArchivePage,
} from './components/ArchiveAndPaperPages';
import {
  ContactPage,
  EditorialBoardPage,
  PolicyDocumentPage,
} from './components/EditorialAndPolicyPages';
import { SubmitPaperPage } from './components/SubmitPaperPage';
import { PortalDashboard } from './components/PortalDashboard';
import { SearchPage } from './components/SearchPage';
import { ResearchVisibilityPage } from './components/ResearchVisibilitySection';
import { BlogAndNewsPage } from './components/BlogAndNewsPage';
import { InternshipsPage } from './components/InternshipsPage';

const VALID_PAGES = new Set<RoutePage>([
  'home',
  'about',
  'aims-scope',
  'editorial-board',
  'submit',
  'author-guidelines',
  'publication-ethics',
  'peer-review-policy',
  'publication-charges',
  'current-issue',
  'previous-issues',
  'published-papers',
  'legal-articles',
  'paper-detail',
  'blog',
  'internships',
  'contact',
  'privacy-policy',
  'terms-conditions',
  'copyright-policy',
  'plagiarism-policy',
  'retraction-policy',
  'research-visibility',
  'search',
  'portal',
]);

function parseHashRoute(): {
  page: RoutePage;
  paperId: string;
  postId: string;
  openBlogUpload: boolean;
  category: string;
  query: string;
  focusOrderForm: boolean;
} {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart || '');
  const candidate = (pathPart || 'home') as RoutePage;
  return {
    page: VALID_PAGES.has(candidate) ? candidate : 'home',
    paperId: params.get('paper') || '',
    postId: params.get('post') || '',
    openBlogUpload: params.get('upload') === '1',
    category: params.get('category') || 'All',
    query: params.get('q') || '',
    focusOrderForm: params.get('order') === '1',
  };
}

function JournalAppShell() {
  const initial = parseHashRoute();
  const [currentPage, setCurrentPage] = useState<RoutePage>(initial.page);
  const [selectedCategory, setSelectedCategory] = useState<string>(initial.category);
  const [selectedPaperId, setSelectedPaperId] = useState<string>(initial.paperId);
  const [selectedPostId, setSelectedPostId] = useState<string>(initial.postId);
  const [openBlogUpload, setOpenBlogUpload] = useState<boolean>(initial.openBlogUpload);
  const [searchQuery, setSearchQuery] = useState<string>(initial.query);
  const [focusOrderForm, setFocusOrderForm] = useState<boolean>(initial.focusOrderForm);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      setCurrentPage(parsed.page);
      setSelectedCategory(parsed.category);
      setSelectedPaperId(parsed.paperId);
      setSelectedPostId(parsed.postId);
      setOpenBlogUpload(parsed.openBlogUpload);
      setSearchQuery(parsed.query);
      setFocusOrderForm(parsed.focusOrderForm);
      if (!parsed.focusOrderForm) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleNavigate = useCallback(
    (
      page: RoutePage,
      opts?: {
        category?: string;
        paperId?: string;
        postId?: string;
        openBlogUpload?: boolean;
        query?: string;
        focusOrderForm?: boolean;
      }
    ) => {
      const nextCat = opts?.category ?? 'All';
      const nextPaper = opts?.paperId ?? '';
      const nextPost = opts?.postId ?? '';
      const nextOpenUpload = Boolean(opts?.openBlogUpload);
      const nextQuery = opts?.query ?? '';
      const nextFocusOrder = Boolean(opts?.focusOrderForm);
      setCurrentPage(page);
      setSelectedCategory(nextCat);
      setSelectedPaperId(nextPaper);
      setSelectedPostId(nextPost);
      setOpenBlogUpload(nextOpenUpload);
      setSearchQuery(nextQuery);
      setFocusOrderForm(nextFocusOrder);

      const search = new URLSearchParams();
      if (nextCat && nextCat !== 'All') search.set('category', nextCat);
      if (nextPaper) search.set('paper', nextPaper);
      if (nextPost) search.set('post', nextPost);
      if (page === 'blog' && nextOpenUpload) search.set('upload', '1');
      if (page === 'search' && nextQuery.trim()) search.set('q', nextQuery.trim());
      if (page === 'research-visibility' && nextFocusOrder) search.set('order', '1');
      const qs = search.toString();
      const targetHash = page === 'home' && !qs ? '' : `#/${page}${qs ? `?${qs}` : ''}`;
      window.history.pushState(null, '', targetHash || window.location.pathname);
      if (!nextFocusOrder) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    []
  );

  const handleSearchQuerySync = useCallback((nextQuery: string) => {
    setSearchQuery(nextQuery);
    const trimmed = nextQuery.trim();
    const qs = trimmed ? `?q=${encodeURIComponent(trimmed)}` : '';
    window.history.replaceState(null, '', `#/search${qs}`);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      handleNavigate('search');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNavigate]);

  const renderPage = () => {
    switch (currentPage) {
      case 'home':
        return <HomePage onNavigate={handleNavigate} />;
      case 'search':
        return (
          <SearchPage
            initialQuery={searchQuery}
            onNavigate={handleNavigate}
            onQuerySync={handleSearchQuerySync}
          />
        );
      case 'research-visibility':
        return (
          <ResearchVisibilityPage
            onNavigate={handleNavigate}
            focusOrderForm={focusOrderForm}
          />
        );
      case 'published-papers':
        return (
          <PublicationsArchivePage
            key={`papers-${selectedCategory}`}
            mode="published-papers"
            initialCategory={selectedCategory}
            onNavigate={handleNavigate}
          />
        );
      case 'legal-articles':
        return (
          <PublicationsArchivePage
            key={`articles-${selectedCategory}`}
            mode="legal-articles"
            initialCategory={selectedCategory}
            onNavigate={handleNavigate}
          />
        );
      case 'current-issue':
        return <IssuesPage mode="current-issue" onNavigate={handleNavigate} />;
      case 'previous-issues':
        return <IssuesPage mode="previous-issues" onNavigate={handleNavigate} />;
      case 'paper-detail':
        return <PaperDetailPage paperId={selectedPaperId} onNavigate={handleNavigate} />;
      case 'blog':
        return (
          <BlogAndNewsPage
            initialPostId={selectedPostId}
            initialOpenUpload={openBlogUpload}
            onNavigate={handleNavigate}
          />
        );
      case 'internships':
        return <InternshipsPage onNavigate={handleNavigate} />;
      case 'editorial-board':
        return <EditorialBoardPage onNavigate={handleNavigate} />;
      case 'submit':
        return <SubmitPaperPage onNavigate={handleNavigate} />;
      case 'contact':
        return <ContactPage />;
      case 'portal':
        return <PortalDashboard onNavigate={handleNavigate} />;
      case 'about':
      case 'aims-scope':
      case 'author-guidelines':
      case 'publication-ethics':
      case 'peer-review-policy':
      case 'publication-charges':
      case 'privacy-policy':
      case 'terms-conditions':
      case 'copyright-policy':
      case 'plagiarism-policy':
      case 'retraction-policy':
        return <PolicyDocumentPage pageKey={currentPage} onNavigate={handleNavigate} />;
      default:
        return <HomePage onNavigate={handleNavigate} />;
    }
  };

  return (
    <Layout currentPage={currentPage} onNavigate={handleNavigate}>
      {renderPage()}
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <JournalProvider>
        <JournalAppShell />
      </JournalProvider>
    </ErrorBoundary>
  );
}
