import React, { useEffect, useState } from 'react';
import { Clock, LogIn, LogOut, Menu, Search, X } from 'lucide-react';
import { useJournal } from '../firebase/journalStore';
import { formatLiveDateTime } from '../utils/journalLogic';
import { AuthorAuthModal } from './AuthorAuthPanel';
import { JournalLogo } from './JournalLogo';

export type RoutePage =
  | 'home'
  | 'about'
  | 'aims-scope'
  | 'editorial-board'
  | 'submit'
  | 'author-guidelines'
  | 'publication-ethics'
  | 'peer-review-policy'
  | 'publication-charges'
  | 'current-issue'
  | 'previous-issues'
  | 'published-papers'
  | 'legal-articles'
  | 'paper-detail'
  | 'blog'
  | 'internships'
  | 'contact'
  | 'privacy-policy'
  | 'terms-conditions'
  | 'copyright-policy'
  | 'plagiarism-policy'
  | 'retraction-policy'
  | 'research-visibility'
  | 'search'
  | 'portal';

interface LayoutProps {
  currentPage: RoutePage;
  onNavigate: (
    page: RoutePage,
    opts?: {
      category?: string;
      paperId?: string;
      postId?: string;
      openBlogUpload?: boolean;
      portalTab?: string;
      query?: string;
      focusOrderForm?: boolean;
    }
  ) => void;
  children: React.ReactNode;
}

export function Layout({ currentPage, onNavigate, children }: LayoutProps) {
  const { settings, user, userProfile, effectiveRole, isAdmin, signOut } = useJournal();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const liveClock = formatLiveDateTime(now);

  const navItems: Array<{ label: string; page: RoutePage }> = [
    { label: 'Archive', page: 'published-papers' },
    { label: 'Issues', page: 'current-issue' },
    { label: 'News & Blog', page: 'blog' },
    { label: 'Internships', page: 'internships' },
    { label: 'Editorial Board', page: 'editorial-board' },
    { label: 'Policies', page: 'author-guidelines' },
    {
      label: user ? (isAdmin ? 'Portal (Owner)' : `Portal (${effectiveRole})`) : 'Portal',
      page: 'portal',
    },
  ];

  const handleLinkClick = (page: RoutePage) => {
    setMobileMenuOpen(false);
    onNavigate(page);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBFBF9] text-[#0F1B2D]">
      {/* Sticky Top Shell: Live Date & Time Bar + Primary Header */}
      <div className="sticky top-0 z-40">
        {/* Live Date & Time Institutional Edition Bar */}
        <div
          aria-label="Live date and time"
          className="bg-[#0B1F3A] text-[#E2E8F0] border-b border-[#1D3D6B] text-xs"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <Clock className="w-3.5 h-3.5 text-[#C5A34E] shrink-0" aria-hidden="true" />
              <time
                dateTime={now.toISOString()}
                className="hidden sm:inline text-[#CBD5E1] whitespace-nowrap truncate"
              >
                {liveClock.dateLabel}
              </time>
              <time
                dateTime={now.toISOString()}
                className="sm:hidden text-[#CBD5E1] whitespace-nowrap"
              >
                {liveClock.shortDateLabel}
              </time>
              <span aria-hidden="true" className="text-[#475569]">|</span>
              <span
                id="kjlr-live-clock"
                className="font-mono font-medium text-white tabular-nums tracking-tight whitespace-nowrap"
              >
                {liveClock.timeLabel}
              </span>
            </div>

            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <span className="hidden md:inline text-[#94A3B8] font-mono">
                ISSN: {settings.issn}
              </span>
              <button
                type="button"
                onClick={() => handleLinkClick('blog')}
                className="hidden sm:inline text-[#C5A34E] hover:text-white font-medium transition-colors whitespace-nowrap"
              >
                Daily News &amp; Blog &rarr;
              </button>
              <span aria-hidden="true" className="hidden sm:inline text-[#475569]">|</span>
              {user ? (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleLinkClick('portal')}
                    className="text-white hover:text-[#C5A34E] font-medium transition-colors whitespace-nowrap max-w-[140px] truncate"
                    title={user.email || 'Account'}
                  >
                    {userProfile?.displayName || user.displayName || user.email?.split('@')[0] || 'Account'}
                  </button>
                  <button
                    type="button"
                    onClick={() => signOut()}
                    className="inline-flex items-center gap-1 text-[#CBD5E1] hover:text-white transition-colors whitespace-nowrap"
                    title="Sign Out"
                  >
                    <LogOut className="w-3 h-3" aria-hidden="true" />
                    <span className="hidden sm:inline">Sign Out</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex items-center gap-1.5 text-white hover:text-[#C5A34E] font-medium transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#C5A34E]" aria-hidden="true" />
                  Sign In / Register
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Strict 3-Zone Top Bar Contract */}
        <header className="bg-[#FBFBF9]/95 backdrop-blur-sm border-b border-[#E6E3DA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Institutional KJLR emblem + single-line wordmark */}
          <button
            type="button"
            onClick={() => handleLinkClick('home')}
            className="inline-flex items-center gap-2.5 font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#0B1F3A] hover:text-[#1D3D6B] transition-colors whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-[#8B6914] focus-visible:outline-offset-4"
          >
            <JournalLogo size="sm" variant="navy" />
            <span className="hidden sm:inline">Koko Journal of Legal Research</span>
            <span className="sm:hidden">KJLR</span>
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-5 xl:gap-6 text-sm font-medium text-[#334155]"
          >
            {navItems.map((item) => {
              const isActive =
                currentPage === item.page ||
                (item.page === 'published-papers' &&
                  (currentPage === 'legal-articles' || currentPage === 'paper-detail')) ||
                (item.page === 'current-issue' && currentPage === 'previous-issues') ||
                (item.page === 'author-guidelines' &&
                  [
                    'about',
                    'aims-scope',
                    'publication-ethics',
                    'peer-review-policy',
                    'publication-charges',
                    'privacy-policy',
                    'terms-conditions',
                    'copyright-policy',
                    'plagiarism-policy',
                    'retraction-policy',
                  ].includes(currentPage));
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => handleLinkClick(item.page)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b ${
                    isActive
                      ? 'text-[#0B1F3A] border-[#8B6914]'
                      : 'border-transparent hover:text-[#0B1F3A] hover:border-[#C5A34E]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Global Search Icon + Primary Action (+ mobile menu toggle on small screens) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                if (currentPage === 'search') {
                  document.getElementById('kjlr-global-search-input')?.focus();
                } else {
                  onNavigate('search');
                }
              }}
              aria-label="Search journal"
              title="Search journal (/)"
              className={`w-10 h-10 inline-flex items-center justify-center border transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#8B6914] focus-visible:outline-offset-2 ${
                currentPage === 'search'
                  ? 'border-[#8B6914] bg-[#F4F3EE] text-[#0B1F3A]'
                  : 'border-[#D9D5C9] bg-white text-[#0B1F3A] hover:border-[#0B1F3A] hover:bg-[#F4F3EE]'
              }`}
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleLinkClick('submit')}
              className="px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-[#0B1F3A] hover:bg-[#132C50] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#8B6914] focus-visible:outline-offset-2"
            >
              Submit Paper
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2 text-[#0B1F3A] hover:bg-[#F4F3EE] transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Responsive Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="lg:hidden border-t border-[#E6E3DA] bg-white px-6 py-5 space-y-4"
          >
            <div className="grid grid-cols-2 gap-3 text-sm">
              <button type="button" onClick={() => handleLinkClick('home')} className="text-left py-2 text-[#0B1F3A] font-medium">Home</button>
              <button type="button" onClick={() => handleLinkClick('search')} className="text-left py-2 text-[#0B1F3A] font-medium">Search Journal</button>
              <button type="button" onClick={() => handleLinkClick('about')} className="text-left py-2 text-[#334155]">About Journal</button>
              <button type="button" onClick={() => handleLinkClick('aims-scope')} className="text-left py-2 text-[#334155]">Aims &amp; Scope</button>
              <button type="button" onClick={() => handleLinkClick('editorial-board')} className="text-left py-2 text-[#334155]">Editorial Board</button>
              <button type="button" onClick={() => handleLinkClick('current-issue')} className="text-left py-2 text-[#334155]">Current Issue</button>
              <button type="button" onClick={() => handleLinkClick('previous-issues')} className="text-left py-2 text-[#334155]">Previous Issues</button>
              <button type="button" onClick={() => handleLinkClick('published-papers')} className="text-left py-2 text-[#334155]">Research Papers</button>
              <button type="button" onClick={() => handleLinkClick('legal-articles')} className="text-left py-2 text-[#334155]">Legal Articles</button>
              <button type="button" onClick={() => handleLinkClick('blog')} className="text-left py-2 text-[#0B1F3A] font-medium">Daily News &amp; Blog</button>
              <button type="button" onClick={() => handleLinkClick('internships')} className="text-left py-2 text-[#8B6914] font-medium">Internships (Coming Soon)</button>
              <button type="button" onClick={() => handleLinkClick('author-guidelines')} className="text-left py-2 text-[#334155]">Author Guidelines</button>
              <button type="button" onClick={() => handleLinkClick('peer-review-policy')} className="text-left py-2 text-[#334155]">Peer Review</button>
              <button type="button" onClick={() => handleLinkClick('research-visibility')} className="text-left py-2 text-[#8B6914] font-medium">Research Visibility (₹399)</button>
              <button type="button" onClick={() => handleLinkClick('portal')} className="text-left py-2 text-[#0B1F3A] font-medium">Author &amp; Editorial Portal</button>
              <button type="button" onClick={() => handleLinkClick('contact')} className="text-left py-2 text-[#334155]">Contact Us</button>
            </div>
            <div className="pt-3 border-t border-[#E6E3DA] flex items-center justify-between gap-3">
              {user ? (
                <>
                  <span className="text-xs text-[#475569] truncate">{user.email}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      signOut();
                    }}
                    className="px-3.5 py-2 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE]"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModalOpen(true);
                  }}
                  className="w-full py-2.5 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50]"
                >
                  Sign In / Register Account
                </button>
              )}
            </div>
          </nav>
        )}
        </header>
      </div>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Institutional Academic Footer */}
      <footer className="bg-[#0B1F3A] text-[#E2E8F0] border-t border-[#1D3D6B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-[#1D3D6B]">
            {/* Brand & Identity */}
            <div className="space-y-4">
              <div className="flex items-center gap-3.5">
                <JournalLogo size="md" variant="gold" />
                <h2 className="font-serif text-xl text-white font-semibold leading-snug">
                  {settings.journalName} ({settings.abbreviation})
                </h2>
              </div>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                Advancing Legal Research, Knowledge and Justice.
              </p>
              <dl className="text-xs text-[#94A3B8] space-y-1.5 pt-2">
                <div>
                  <dt className="inline text-[#C5A34E]">Publisher: </dt>
                  <dd className="inline text-[#E2E8F0]">{settings.publisher}</dd>
                </div>
                <div>
                  <dt className="inline text-[#C5A34E]">Founder &amp; Publisher: </dt>
                  <dd className="inline text-[#E2E8F0]">{settings.founderName}</dd>
                </div>
                <div>
                  <dt className="inline text-[#C5A34E]">ISSN: </dt>
                  <dd className="inline font-mono text-[#E2E8F0]">{settings.issn}</dd>
                </div>
                <div>
                  <dt className="inline text-[#C5A34E]">Editorial Contact: </dt>
                  <dd className="inline text-[#E2E8F0]">
                    <a
                      href={`mailto:${settings.contactEmail}`}
                      className="hover:text-white underline underline-offset-4"
                    >
                      {settings.contactEmail}
                    </a>
                  </dd>
                </div>
              </dl>
            </div>

            {/* Journal & Archive */}
            <div>
              <h3 className="font-sans text-xs uppercase tracking-widest text-[#C5A34E] font-semibold mb-4">
                Journal &amp; Archives
              </h3>
              <ul className="space-y-2.5 text-sm text-[#CBD5E1]">
                <li><button type="button" onClick={() => handleLinkClick('home')} className="hover:text-white transition-colors">Home</button></li>
                <li><button type="button" onClick={() => handleLinkClick('search')} className="hover:text-white transition-colors">Search Journal</button></li>
                <li><button type="button" onClick={() => handleLinkClick('about')} className="hover:text-white transition-colors">About the Journal</button></li>
                <li><button type="button" onClick={() => handleLinkClick('aims-scope')} className="hover:text-white transition-colors">Aims and Scope</button></li>
                <li><button type="button" onClick={() => handleLinkClick('editorial-board')} className="hover:text-white transition-colors">Editorial Board</button></li>
                <li><button type="button" onClick={() => handleLinkClick('current-issue')} className="hover:text-white transition-colors">Current Issue</button></li>
                <li><button type="button" onClick={() => handleLinkClick('previous-issues')} className="hover:text-white transition-colors">Previous Issues</button></li>
                <li><button type="button" onClick={() => handleLinkClick('published-papers')} className="hover:text-white transition-colors">Published Research Papers</button></li>
                <li><button type="button" onClick={() => handleLinkClick('legal-articles')} className="hover:text-white transition-colors">Legal Articles</button></li>
                <li><button type="button" onClick={() => handleLinkClick('blog')} className="hover:text-white transition-colors">Daily Legal News &amp; Blog</button></li>
              </ul>
            </div>

            {/* Submissions & Review */}
            <div>
              <h3 className="font-sans text-xs uppercase tracking-widest text-[#C5A34E] font-semibold mb-4">
                For Authors &amp; Reviewers
              </h3>
              <ul className="space-y-2.5 text-sm text-[#CBD5E1]">
                <li><button type="button" onClick={() => handleLinkClick('submit')} className="hover:text-white transition-colors">Submit Your Paper</button></li>
                <li><button type="button" onClick={() => handleLinkClick('author-guidelines')} className="hover:text-white transition-colors">Author Guidelines</button></li>
                <li><button type="button" onClick={() => handleLinkClick('peer-review-policy')} className="hover:text-white transition-colors">Peer Review Policy</button></li>
                <li><button type="button" onClick={() => handleLinkClick('publication-ethics')} className="hover:text-white transition-colors">Publication Ethics</button></li>
                <li><button type="button" onClick={() => handleLinkClick('publication-charges')} className="hover:text-white transition-colors">Publication Charges</button></li>
                <li><button type="button" onClick={() => handleLinkClick('research-visibility')} className="hover:text-white transition-colors">Research Visibility Assistance (₹399)</button></li>
                <li><button type="button" onClick={() => handleLinkClick('internships')} className="hover:text-white transition-colors">Legal Internships (Coming Soon)</button></li>
                <li><button type="button" onClick={() => handleLinkClick('portal')} className="hover:text-white transition-colors">Author, Review &amp; Editorial Portal</button></li>
                <li><button type="button" onClick={() => handleLinkClick('contact')} className="hover:text-white transition-colors">Contact Us</button></li>
              </ul>
            </div>

            {/* Governance & Legal Policies */}
            <div>
              <h3 className="font-sans text-xs uppercase tracking-widest text-[#C5A34E] font-semibold mb-4">
                Policies &amp; Integrity
              </h3>
              <ul className="space-y-2.5 text-sm text-[#CBD5E1]">
                <li><button type="button" onClick={() => handleLinkClick('plagiarism-policy')} className="hover:text-white transition-colors">Plagiarism Policy</button></li>
                <li><button type="button" onClick={() => handleLinkClick('retraction-policy')} className="hover:text-white transition-colors">Retraction &amp; Correction Policy</button></li>
                <li><button type="button" onClick={() => handleLinkClick('copyright-policy')} className="hover:text-white transition-colors">Copyright Policy</button></li>
                <li><button type="button" onClick={() => handleLinkClick('privacy-policy')} className="hover:text-white transition-colors">Privacy Policy</button></li>
                <li><button type="button" onClick={() => handleLinkClick('terms-conditions')} className="hover:text-white transition-colors">Terms and Conditions</button></li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#94A3B8]">
            <p>
              &copy; {new Date().getFullYear()} {settings.journalName} ({settings.abbreviation}) · Published by{' '}
              {settings.publisher}. Independent Academic Legal Research Journal.
            </p>
            <p className="font-mono">ISSN: {settings.issn}</p>
          </div>
        </div>
      </footer>

      <AuthorAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultTab="signin"
        heading="Sign In or Register — KJLR Account"
        description="Use your Google account or register with email & password to submit research papers, publish legal blog drafts, and track manuscript status."
      />
    </div>
  );
}
