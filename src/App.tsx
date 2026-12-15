import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { JournalProvider, useJournal } from './context/JournalContext';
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
  FounderProfilePage,
  PolicyDocumentPage,
} from './components/EditorialAndPolicyPages';
import { SubmitPaperPage } from './components/SubmitPaperPage';
import { PortalDashboard } from './components/PortalDashboard';
import { OwnerAccessPage } from './components/OwnerAccessPage';
import { ApplyEditorialPage } from './components/ApplyEditorialPage';
import { EditorActivationPage } from './components/EditorActivationPage';
import { SearchPage } from './components/SearchPage';
import { ResearchVisibilityPage } from './components/ResearchVisibilitySection';
import { BlogAndNewsPage } from './components/BlogAndNewsPage';
import { InternshipsPage } from './components/InternshipsPage';
import { DEMO_SPECIMEN_PUBLICATIONS, POLICY_PAGES } from './data/journalContent';
import { buildPaperSlug, extractPaperIdFromSlug } from './utils/journalLogic';
import { applyPageSeo } from './utils/seo';

const VALID_PAGES = new Set<RoutePage>([
  'home',
  'about',
  'aims-scope',
  'editorial-board',
  'founder',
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
  'owner-access',
  'apply-editor',
  'activate-editor',
]);

function parseHashRoute(): {
  page: RoutePage;
  paperId: string;
  postId: string;
  openBlogUpload: boolean;
  category: string;
  query: string;
  focusOrderForm: boolean;
  token: string;
} {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart || '');

  // Support permanent descriptive research paper URLs: #/paper/<slug>--<id>
  if (pathPart && pathPart.startsWith('paper/')) {
    const slugPart = decodeURIComponent(pathPart.slice('paper/'.length));
    return {
      page: 'paper-detail',
      paperId: extractPaperIdFromSlug(slugPart),
      postId: '',
      openBlogUpload: false,
      category: 'All',
      query: '',
      focusOrderForm: false,
      token: '',
    };
  }

  const candidate = (pathPart || 'home') as RoutePage;
  return {
    page: VALID_PAGES.has(candidate) ? candidate : 'home',
    paperId: params.get('paper') || '',
    postId: params.get('post') || '',
    openBlogUpload: params.get('upload') === '1',
    category: params.get('category') || 'All',
    query: params.get('q') || '',
    focusOrderForm: params.get('order') === '1',
    token: params.get('token') || '',
  };
}

const ROUTE_SEO: Record<RoutePage, { title: string; description: string }> = {
  home: {
    title: 'JurisNova Law Review (JNLR) — Advancing Law. Shaping Tomorrow.',
    description:
      'JurisNova Law Review (JNLR) is an independent academic legal research journal published by Koko Legal Publications (Founder & Publisher: Kunal Koko), dedicated to legal research, scholarship, and jurisprudence.',
  },
  about: {
    title: 'About JurisNova Law Review (JNLR) — Koko Legal Publications',
    description:
      'Learn about JurisNova Law Review (JNLR), its editorial mission, academic independence, transparent publishing model, and publisher Koko Legal Publications.',
  },
  'aims-scope': {
    title: 'Aims & Scope — JurisNova Law Review (JNLR)',
    description:
      'Explore the scholarly aims, publication tracks, and 15 legal research categories covered by JurisNova Law Review (JNLR).',
  },
  'editorial-board': {
    title: 'Editorial Board — JurisNova Law Review (JNLR)',
    description:
      'Editorial governance, Founder & Publisher Kunal Koko, verified Editorial Board members, and invitations to join the JNLR Peer Review Panel.',
  },
  founder: {
    title: 'Founder & Publisher: Kunal Koko — JurisNova Law Review (JNLR)',
    description:
      'Official profile of Kunal Koko, Founder & Publisher of Koko Legal Publications and JurisNova Law Review (JNLR).',
  },
  submit: {
    title: 'Submit Your Research — JurisNova Law Review (JNLR)',
    description:
      'Submit original legal research papers and legal articles to JurisNova Law Review (JNLR). Double-blind peer review and free website publication.',
  },
  'author-guidelines': {
    title: 'Author Guidelines — JurisNova Law Review (JNLR)',
    description:
      'Manuscript preparation, formatting, OSCOLA/Bluebook/APA citation standards, and submission requirements for JurisNova Law Review.',
  },
  'publication-ethics': {
    title: 'Publication Ethics — JurisNova Law Review (JNLR)',
    description:
      'Publication Ethics & Malpractice Statement upholding editorial independence, originality, and scholarly integrity at JurisNova Law Review.',
  },
  'peer-review-policy': {
    title: 'Peer Review Policy — JurisNova Law Review (JNLR)',
    description:
      'Double-blind peer-review architecture and seven-stage editorial evaluation workflow at JurisNova Law Review (JNLR).',
  },
  'publication-charges': {
    title: 'Publication Charges — JurisNova Law Review (JNLR)',
    description:
      'Free website publication (₹0) on JurisNova Law Review and transparent disclosure of optional ₹399 Research Visibility Assistance.',
  },
  'current-issue': {
    title: 'Current Issue — JurisNova Law Review (JNLR)',
    description:
      'Browse the current volume and issue of JurisNova Law Review (JNLR), published by Koko Legal Publications.',
  },
  'previous-issues': {
    title: 'Previous Issues & Volumes — JurisNova Law Review (JNLR)',
    description:
      'Explore archived volumes, past issues, and bound journal covers of JurisNova Law Review (JNLR).',
  },
  'published-papers': {
    title: 'Research Archive — JurisNova Law Review (JNLR)',
    description:
      'Browse published peer-reviewed legal research papers across 15 legal disciplines in JurisNova Law Review (JNLR).',
  },
  'legal-articles': {
    title: 'Legal Articles — JurisNova Law Review (JNLR)',
    description:
      'Read analytical legal articles, statutory commentaries, and case-law notes published on JurisNova Law Review (JNLR).',
  },
  'paper-detail': {
    title: 'Research Publication — JurisNova Law Review (JNLR)',
    description:
      'Full academic reading record, abstract, OSCOLA/Bluebook/APA citations, and downloadable PDF offprint from JurisNova Law Review (JNLR).',
  },
  blog: {
    title: 'Daily Legal News & Blog — JurisNova Law Review (JNLR)',
    description:
      'Daily court updates, statutory briefings, case notes, and contemporary legal blogs from the JurisNova Law Review editorial desk.',
  },
  internships: {
    title: 'Legal Research & Editorial Internships — JurisNova Law Review (JNLR)',
    description:
      'Upcoming remote legal research, editorial, and daily news desk internship cohorts at JurisNova Law Review (JNLR).',
  },
  contact: {
    title: 'Contact Us — JurisNova Law Review (JNLR)',
    description:
      'Contact the JurisNova Law Review editorial office, submit manuscript queries, or apply to join the Editorial Board and Peer Review Panel.',
  },
  'privacy-policy': {
    title: 'Privacy Policy — JurisNova Law Review (JNLR)',
    description: 'Privacy Policy and author data protection practices at JurisNova Law Review (JNLR).',
  },
  'terms-conditions': {
    title: 'Terms & Conditions — JurisNova Law Review (JNLR)',
    description: 'Terms and Conditions governing use of JurisNova Law Review (JNLR) and Koko Legal Publications.',
  },
  'copyright-policy': {
    title: 'Copyright Policy — JurisNova Law Review (JNLR)',
    description: 'Publishing license, author rights, and attribution standards at JurisNova Law Review (JNLR).',
  },
  'plagiarism-policy': {
    title: 'Plagiarism Policy — JurisNova Law Review (JNLR)',
    description: 'Zero-tolerance originality and anti-plagiarism policy at JurisNova Law Review (JNLR).',
  },
  'retraction-policy': {
    title: 'Retraction Policy — JurisNova Law Review (JNLR)',
    description: 'Correction, errata, and formal retraction procedures at JurisNova Law Review (JNLR).',
  },
  'research-visibility': {
    title: 'Research Visibility Assistance (₹399) — JurisNova Law Review (JNLR)',
    description:
      'Optional Research Visibility Assistance (₹399/paper) by Koko Legal Publications for SSRN, Academia.edu, and Google Scholar discoverability readiness.',
  },
  search: {
    title: 'Search Journal Archive — JurisNova Law Review (JNLR)',
    description:
      'Search published research papers, legal articles, daily news, issues, legal categories, and policies across JurisNova Law Review (JNLR).',
  },
  portal: {
    title: 'Author & Editorial Portal — JurisNova Law Review (JNLR)',
    description:
      'Track manuscript submissions, upload revisions, conduct double-blind peer review, and manage JurisNova Law Review issues.',
  },
  'owner-access': {
    title: 'Founder Console — JurisNova Law Review (JNLR)',
    description: 'Private Founder & Publisher authentication console for JurisNova Law Review (JNLR).',
  },
  'apply-editor': {
    title: 'Apply for Editorial Position — JurisNova Law Review (JNLR)',
    description:
      'Apply to serve as an Editor, Managing Editor, or Double-Blind Peer Reviewer at JurisNova Law Review (JNLR) and track your application status.',
  },
  'activate-editor': {
    title: 'Activate Editorial Account — JurisNova Law Review (JNLR)',
    description:
      'Complete one-time Founder-approved editorial account verification and onboarding for JurisNova Law Review (JNLR).',
  },
};

function JournalAppShell() {
  const { publications, settings } = useJournal();
  const initial = parseHashRoute();
  const [currentPage, setCurrentPage] = useState<RoutePage>(initial.page);
  const [selectedCategory, setSelectedCategory] = useState<string>(initial.category);
  const [selectedPaperId, setSelectedPaperId] = useState<string>(initial.paperId);
  const [selectedPostId, setSelectedPostId] = useState<string>(initial.postId);
  const [openBlogUpload, setOpenBlogUpload] = useState<boolean>(initial.openBlogUpload);
  const [searchQuery, setSearchQuery] = useState<string>(initial.query);
  const [focusOrderForm, setFocusOrderForm] = useState<boolean>(initial.focusOrderForm);
  const [activationToken, setActivationToken] = useState<string>(initial.token);

  const allPapers = useMemo(
    () => (publications.length > 0 ? publications : DEMO_SPECIMEN_PUBLICATIONS),
    [publications]
  );

  const activePaper = useMemo(() => {
    if (currentPage !== 'paper-detail') return null;
    return (
      allPapers.find((p) => p.id === selectedPaperId) ||
      DEMO_SPECIMEN_PUBLICATIONS.find((p) => p.id === selectedPaperId) ||
      allPapers[0] ||
      null
    );
  }, [currentPage, allPapers, selectedPaperId]);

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
      setActivationToken(parsed.token);
      if (!parsed.focusOrderForm) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Synchronize page title, meta description, OpenGraph, canonical URL, and ScholarlyArticle metadata
  useEffect(() => {
    if (currentPage === 'paper-detail' && activePaper) {
      const slug = buildPaperSlug(activePaper);
      applyPageSeo({
        title: `${activePaper.title} — JurisNova Law Review (JNLR)`,
        description: activePaper.abstract.slice(0, 160),
        canonicalHash: `#/paper/${slug}`,
        publication: activePaper,
        issn: settings.issn,
      });
      return;
    }

    const policyDoc = POLICY_PAGES[currentPage];
    const baseSeo = ROUTE_SEO[currentPage] || ROUTE_SEO.home;
    applyPageSeo({
      title: policyDoc ? `${policyDoc.title} — JurisNova Law Review (JNLR)` : baseSeo.title,
      description: policyDoc ? policyDoc.subtitle : baseSeo.description,
      canonicalHash: currentPage === 'home' ? '' : `#/${currentPage}`,
      publication: null,
      issn: settings.issn,
    });
  }, [currentPage, activePaper, settings.issn]);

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
        token?: string;
      }
    ) => {
      const nextCat = opts?.category ?? 'All';
      const nextPaper = opts?.paperId ?? '';
      const nextPost = opts?.postId ?? '';
      const nextOpenUpload = Boolean(opts?.openBlogUpload);
      const nextQuery = opts?.query ?? '';
      const nextFocusOrder = Boolean(opts?.focusOrderForm);
      const nextToken = opts?.token ?? '';
      setCurrentPage(page);
      setSelectedCategory(nextCat);
      setSelectedPaperId(nextPaper);
      setSelectedPostId(nextPost);
      setOpenBlogUpload(nextOpenUpload);
      setSearchQuery(nextQuery);
      setFocusOrderForm(nextFocusOrder);
      setActivationToken(nextToken);

      let targetHash = '';
      if (page === 'paper-detail' && nextPaper) {
        const matched =
          allPapers.find((p) => p.id === nextPaper) ||
          DEMO_SPECIMEN_PUBLICATIONS.find((p) => p.id === nextPaper);
        targetHash = matched
          ? `#/paper/${buildPaperSlug(matched)}`
          : `#/paper-detail?paper=${encodeURIComponent(nextPaper)}`;
      } else {
        const search = new URLSearchParams();
        if (nextCat && nextCat !== 'All') search.set('category', nextCat);
        if (nextPaper) search.set('paper', nextPaper);
        if (nextPost) search.set('post', nextPost);
        if (page === 'blog' && nextOpenUpload) search.set('upload', '1');
        if (page === 'search' && nextQuery.trim()) search.set('q', nextQuery.trim());
        if (page === 'research-visibility' && nextFocusOrder) search.set('order', '1');
        if (page === 'activate-editor' && nextToken) search.set('token', nextToken);
        const qs = search.toString();
        targetHash = page === 'home' && !qs ? '' : `#/${page}${qs ? `?${qs}` : ''}`;
      }

      window.history.pushState(null, '', targetHash || window.location.pathname);
      if (!nextFocusOrder) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [allPapers]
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
      case 'founder':
        return <FounderProfilePage onNavigate={handleNavigate} />;
      case 'submit':
        return <SubmitPaperPage onNavigate={handleNavigate} />;
      case 'contact':
        return <ContactPage />;
      case 'portal':
        return <PortalDashboard onNavigate={handleNavigate} />;
      case 'owner-access':
        return <OwnerAccessPage onNavigate={handleNavigate} />;
      case 'apply-editor':
        return <ApplyEditorialPage onNavigate={handleNavigate} />;
      case 'activate-editor':
        return (
          <EditorActivationPage
            initialToken={activationToken}
            onNavigate={handleNavigate}
          />
        );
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
