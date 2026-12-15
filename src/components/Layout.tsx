import React, { useEffect, useState } from 'react';
import { Clock, LogIn, LogOut, Megaphone, Menu, Search, X } from 'lucide-react';
import { useJournal } from '../context/JournalContext';
import { formatLiveDateTime, getRoleDisplayLabel } from '../utils/journalLogic';
import { AuthorAuthModal } from './AuthorAuthPanel';
import { JournalLogo } from './JournalLogo';

export type RoutePage =
  | 'home'
  | 'about'
  | 'aims-scope'
  | 'editorial-board'
  | 'founder'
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
  | 'portal'
  | 'owner-access'
  | 'apply-editor'
  | 'activate-editor';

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
      token?: string;
    }
  ) => void;
  children: React.ReactNode;
}

export function Layout({ currentPage, onNavigate, children }: LayoutProps) {
  const { settings, user, userProfile, effectiveRole, isAdmin, announcements, signOut } =
    useJournal();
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
  const liveAnnouncement = announcements[0] || null;

  // Strict 3-zone header: 5 concise single-line top-level links
  const navItems: Array<{ label: string; page: RoutePage }> = [
    { label: 'Archive', page: 'published-papers' },
    { label: 'Issues', page: 'current-issue' },
    { label: 'Editorial Board', page: 'editorial-board' },
    { label: 'News & Blog', page: 'blog' },
    {
      label: user
        ? isAdmin
          ? 'Founder Panel'
          : `Portal (${getRoleDisplayLabel(effectiveRole)})`
        : 'Portal',
      page: 'portal',
    },
  ];

  const handleLinkClick = (page: RoutePage) => {
    setMobileMenuOpen(false);
    onNavigate(page);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-[#0E1A2B]">
      {/* Sticky Top Shell: Institutional Edition Bar + Primary JurisNova Header */}
      <div className="sticky top-0 z-40">
        {/* Midnight Navy Institutional Utility Bar */}
        <div
          aria-label="Journal edition and live time"
          className="bg-[#06101F] text-[#E2E8F0] border-b border-[#C8A24A]/25 text-xs"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <Clock className="w-3.5 h-3.5 text-[#E2C77E] shrink-0" aria-hidden="true" />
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
                id="jnlr-live-clock"
                className="font-mono font-medium text-white tabular-nums tracking-tight whitespace-nowrap"
              >
                {liveClock.timeLabel}
              </span>
            </div>

            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <span className="hidden lg:inline text-[#94A3B8] font-mono">
                {settings.publisher} · ISSN: {settings.issn}
              </span>
              <button
                type="button"
                onClick={() => handleLinkClick('founder')}
                className="hidden sm:inline text-[#E2C77E] hover:text-white font-medium transition-colors whitespace-nowrap"
              >
                Founder &amp; Publisher
              </button>
              <span aria-hidden="true" className="hidden sm:inline text-[#475569]">|</span>
              {user ? (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleLinkClick('portal')}
                    className="text-white hover:text-[#E2C77E] font-medium transition-colors whitespace-nowrap max-w-[140px] truncate"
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
                  className="inline-flex items-center gap-1.5 text-white hover:text-[#E2C77E] font-medium transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#E2C77E]" aria-hidden="true" />
                  Sign In / Register
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Strict 3-Zone Top Bar Contract */}
        <header className="bg-[#FAF9F5]/95 backdrop-blur-sm border-b border-[#E4E0D5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: JurisNova Crest + Single-Line Wordmark */}
            <button
              type="button"
              onClick={() => handleLinkClick('home')}
              className="inline-flex items-center gap-3 whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-[#9B7729] focus-visible:outline-offset-4 group"
            >
              <JournalLogo size={40} variant="navy" />
              <span className="flex flex-col leading-none">
                <span className="font-serif text-lg sm:text-[21px] font-semibold tracking-[0.04em] uppercase text-[#06101F] group-hover:text-[#112645] transition-colors">
                  JurisNova
                </span>
                <span className="text-[10px] font-sans font-semibold uppercase tracking-[0.22em] text-[#9B7729] mt-0.5">
                  Law Review · JNLR
                </span>
              </span>
            </button>

            {/* Zone 2: Clean Single-Line Navigation Links */}
            <nav
              aria-label="Primary Navigation"
              className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#334155]"
            >
              {navItems.map((item) => {
                const isActive =
                  currentPage === item.page ||
                  (item.page === 'published-papers' &&
                    (currentPage === 'legal-articles' || currentPage === 'paper-detail')) ||
                  (item.page === 'current-issue' && currentPage === 'previous-issues') ||
                  (item.page === 'editorial-board' &&
                    (currentPage === 'founder' || currentPage === 'about'));
                return (
                  <button
                    key={item.page}
                    type="button"
                    onClick={() => handleLinkClick(item.page)}
                    className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b ${
                      isActive
                        ? 'text-[#06101F] border-[#9B7729] font-semibold'
                        : 'border-transparent hover:text-[#06101F] hover:border-[#C8A24A]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Global Search + Submit Research CTA (+ Mobile Toggle) */}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (currentPage === 'search') {
                    document.getElementById('jnlr-global-search-input')?.focus();
                  } else {
                    onNavigate('search');
                  }
                }}
                aria-label="Search JurisNova Law Review"
                title="Search journal (/)"
                className={`w-10 h-10 inline-flex items-center justify-center border transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#9B7729] focus-visible:outline-offset-2 ${
                  currentPage === 'search'
                    ? 'border-[#9B7729] bg-[#F3F1EA] text-[#06101F]'
                    : 'border-[#D9D5C9] bg-white text-[#06101F] hover:border-[#06101F] hover:bg-[#F3F1EA]'
                }`}
              >
                <Search className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleLinkClick('submit')}
                className="px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-[#06101F] hover:bg-[#112645] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#9B7729] focus-visible:outline-offset-2"
              >
                Submit Research
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                className="lg:hidden p-2 text-[#06101F] hover:bg-[#F3F1EA] transition-colors"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Responsive Mobile Drawer */}
          {mobileMenuOpen && (
            <nav
              aria-label="Mobile Navigation"
              className="lg:hidden border-t border-[#E4E0D5] bg-white px-6 py-5 space-y-4 max-h-[80vh] overflow-y-auto"
            >
              <div className="grid grid-cols-2 gap-2.5 text-sm">
                <button type="button" onClick={() => handleLinkClick('home')} className="text-left py-2 text-[#06101F] font-medium">Home</button>
                <button type="button" onClick={() => handleLinkClick('search')} className="text-left py-2 text-[#06101F] font-medium">Search Journal</button>
                <button type="button" onClick={() => handleLinkClick('about')} className="text-left py-2 text-[#334155]">About JurisNova</button>
                <button type="button" onClick={() => handleLinkClick('aims-scope')} className="text-left py-2 text-[#334155]">Aims &amp; Scope</button>
                <button type="button" onClick={() => handleLinkClick('editorial-board')} className="text-left py-2 text-[#334155]">Editorial Board</button>
                <button type="button" onClick={() => handleLinkClick('apply-editor')} className="text-left py-2 text-[#9B7729] font-medium">Apply for Editorial Position</button>
                <button type="button" onClick={() => handleLinkClick('founder')} className="text-left py-2 text-[#06101F] font-medium">Founder &amp; Publisher</button>
                <button type="button" onClick={() => handleLinkClick('current-issue')} className="text-left py-2 text-[#334155]">Current Issue</button>
                <button type="button" onClick={() => handleLinkClick('previous-issues')} className="text-left py-2 text-[#334155]">Previous Issues</button>
                <button type="button" onClick={() => handleLinkClick('published-papers')} className="text-left py-2 text-[#334155]">Research Archive</button>
                <button type="button" onClick={() => handleLinkClick('legal-articles')} className="text-left py-2 text-[#334155]">Legal Articles</button>
                <button type="button" onClick={() => handleLinkClick('blog')} className="text-left py-2 text-[#06101F] font-medium">Daily News &amp; Blog</button>
                <button type="button" onClick={() => handleLinkClick('internships')} className="text-left py-2 text-[#9B7729] font-medium">Internships (Coming Soon)</button>
                <button type="button" onClick={() => handleLinkClick('author-guidelines')} className="text-left py-2 text-[#334155]">Author Guidelines</button>
                <button type="button" onClick={() => handleLinkClick('peer-review-policy')} className="text-left py-2 text-[#334155]">Peer Review Policy</button>
                <button type="button" onClick={() => handleLinkClick('publication-ethics')} className="text-left py-2 text-[#334155]">Publication Ethics</button>
                <button type="button" onClick={() => handleLinkClick('publication-charges')} className="text-left py-2 text-[#334155]">Publication Charges</button>
                <button type="button" onClick={() => handleLinkClick('research-visibility')} className="text-left py-2 text-[#9B7729] font-medium">Visibility Assistance (₹399)</button>
                <button type="button" onClick={() => handleLinkClick('portal')} className="text-left py-2 text-[#06101F] font-medium">Author &amp; Editorial Portal</button>
                <button type="button" onClick={() => handleLinkClick('contact')} className="text-left py-2 text-[#334155]">Contact Us</button>
              </div>
              <div className="pt-3 border-t border-[#E4E0D5] flex items-center justify-between gap-3">
                {user ? (
                  <>
                    <span className="text-xs text-[#475569] truncate">{user.email}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        signOut();
                      }}
                      className="px-3.5 py-2 border border-[#D9D5C9] text-xs font-medium text-[#06101F] hover:bg-[#F3F1EA]"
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
                    className="w-full py-2.5 bg-[#06101F] text-white text-xs font-semibold hover:bg-[#112645]"
                  >
                    Sign In / Register Account
                  </button>
                )}
              </div>
            </nav>
          )}
        </header>

        {/* Founder-Approved Official Website Announcement Bar */}
        {liveAnnouncement && (
          <div className="bg-[#F3EFE2] border-b border-[#C8A24A]/50 text-[#0B1F3A]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Megaphone className="w-3.5 h-3.5 text-[#9B7729] shrink-0" aria-hidden="true" />
                <span className="font-semibold uppercase tracking-[0.1em] text-[#9B7729] shrink-0">
                  {liveAnnouncement.title}:
                </span>
                <span className="text-[#0B1F3A] truncate">{liveAnnouncement.message}</span>
              </div>
              {liveAnnouncement.linkRoute && (
                <button
                  type="button"
                  onClick={() => handleLinkClick(liveAnnouncement.linkRoute as RoutePage)}
                  className="text-[#0B1F3A] hover:text-[#9B7729] font-semibold underline underline-offset-4 shrink-0"
                >
                  View Details &rarr;
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Sophisticated Academic Footer */}
      <footer className="bg-[#06101F] text-[#E2E8F0] border-t-2 border-[#C8A24A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/10">
            {/* Column 1: Official Journal Identity */}
            <div className="space-y-4">
              <div className="flex items-center gap-3.5">
                <JournalLogo size={50} variant="navy" />
                <div>
                  <h2 className="font-serif text-lg text-white font-semibold uppercase tracking-wide leading-snug">
                    JURISNOVA LAW REVIEW (JNLR)
                  </h2>
                  <p className="text-xs italic font-serif text-[#E2C77E] mt-0.5">
                    Advancing Law. Shaping Tomorrow.
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Independent Academic Legal Research Journal dedicated to promoting legal research,
                jurisprudence, critical thinking, and contemporary legal scholarship.
              </p>
              <dl className="text-xs text-[#94A3B8] space-y-1.5 pt-2 border-t border-white/10">
                <div>
                  <dt className="inline text-[#E2C77E]">Published by: </dt>
                  <dd className="inline text-[#F1F5F9]">{settings.publisher}</dd>
                </div>
                <div>
                  <dt className="inline text-[#E2C77E]">Founder &amp; Publisher: </dt>
                  <dd className="inline text-[#F1F5F9]">{settings.founderName}</dd>
                </div>
                <div>
                  <dt className="inline text-[#E2C77E]">ISSN: </dt>
                  <dd className="inline font-mono text-[#F1F5F9]">{settings.issn}</dd>
                </div>
                <div>
                  <dt className="inline text-[#E2C77E]">Editorial Contact: </dt>
                  <dd className="inline text-[#F1F5F9]">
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

            {/* Column 2: Journal & Archive */}
            <div>
              <h3 className="font-sans text-xs uppercase tracking-[0.2em] text-[#E2C77E] font-semibold mb-4">
                Journal &amp; Archives
              </h3>
              <ul className="space-y-2.5 text-sm text-[#CBD5E1]">
                <li><button type="button" onClick={() => handleLinkClick('home')} className="hover:text-white transition-colors">Home</button></li>
                <li><button type="button" onClick={() => handleLinkClick('about')} className="hover:text-white transition-colors">About JurisNova</button></li>
                <li><button type="button" onClick={() => handleLinkClick('aims-scope')} className="hover:text-white transition-colors">Aims &amp; Scope</button></li>
                <li><button type="button" onClick={() => handleLinkClick('editorial-board')} className="hover:text-white transition-colors">Editorial Board</button></li>
                <li><button type="button" onClick={() => handleLinkClick('founder')} className="hover:text-white transition-colors">Founder &amp; Publisher</button></li>
                <li><button type="button" onClick={() => handleLinkClick('current-issue')} className="hover:text-white transition-colors">Current Issue</button></li>
                <li><button type="button" onClick={() => handleLinkClick('previous-issues')} className="hover:text-white transition-colors">Previous Issues</button></li>
                <li><button type="button" onClick={() => handleLinkClick('published-papers')} className="hover:text-white transition-colors">Research Archive</button></li>
                <li><button type="button" onClick={() => handleLinkClick('legal-articles')} className="hover:text-white transition-colors">Legal Articles</button></li>
                <li><button type="button" onClick={() => handleLinkClick('blog')} className="hover:text-white transition-colors">Daily News &amp; Blog</button></li>
              </ul>
            </div>

            {/* Column 3: Submissions & Author Services */}
            <div>
              <h3 className="font-sans text-xs uppercase tracking-[0.2em] text-[#E2C77E] font-semibold mb-4">
                Submissions &amp; Authors
              </h3>
              <ul className="space-y-2.5 text-sm text-[#CBD5E1]">
                <li><button type="button" onClick={() => handleLinkClick('submit')} className="hover:text-white transition-colors font-medium text-white">Submit Your Research</button></li>
                <li><button type="button" onClick={() => handleLinkClick('author-guidelines')} className="hover:text-white transition-colors">Author Guidelines</button></li>
                <li><button type="button" onClick={() => handleLinkClick('peer-review-policy')} className="hover:text-white transition-colors">Peer Review Policy</button></li>
                <li><button type="button" onClick={() => handleLinkClick('publication-ethics')} className="hover:text-white transition-colors">Publication Ethics</button></li>
                <li><button type="button" onClick={() => handleLinkClick('publication-charges')} className="hover:text-white transition-colors">Publication Charges</button></li>
                <li><button type="button" onClick={() => handleLinkClick('research-visibility')} className="hover:text-white transition-colors">Research Visibility Assistance (₹399)</button></li>
                <li><button type="button" onClick={() => handleLinkClick('apply-editor')} className="hover:text-white transition-colors text-[#E2C77E] font-medium">Apply for Editorial Position</button></li>
                <li><button type="button" onClick={() => handleLinkClick('internships')} className="hover:text-white transition-colors">Legal Internships (Coming Soon)</button></li>
                <li><button type="button" onClick={() => handleLinkClick('portal')} className="hover:text-white transition-colors">Author &amp; Editorial Portal</button></li>
                <li><button type="button" onClick={() => handleLinkClick('search')} className="hover:text-white transition-colors">Search Journal</button></li>
                <li><button type="button" onClick={() => handleLinkClick('contact')} className="hover:text-white transition-colors">Contact Us</button></li>
              </ul>
            </div>

            {/* Column 4: Policies & Academic Integrity */}
            <div>
              <h3 className="font-sans text-xs uppercase tracking-[0.2em] text-[#E2C77E] font-semibold mb-4">
                Policies &amp; Governance
              </h3>
              <ul className="space-y-2.5 text-sm text-[#CBD5E1]">
                <li><button type="button" onClick={() => handleLinkClick('plagiarism-policy')} className="hover:text-white transition-colors">Plagiarism Policy</button></li>
                <li><button type="button" onClick={() => handleLinkClick('retraction-policy')} className="hover:text-white transition-colors">Retraction Policy</button></li>
                <li><button type="button" onClick={() => handleLinkClick('copyright-policy')} className="hover:text-white transition-colors">Copyright Policy</button></li>
                <li><button type="button" onClick={() => handleLinkClick('privacy-policy')} className="hover:text-white transition-colors">Privacy Policy</button></li>
                <li><button type="button" onClick={() => handleLinkClick('terms-conditions')} className="hover:text-white transition-colors">Terms &amp; Conditions</button></li>
              </ul>
              <div className="mt-6 pt-5 border-t border-white/10 text-xs text-[#94A3B8] space-y-1.5">
                <p className="text-[#E2C77E] uppercase tracking-wider font-semibold text-[11px]">
                  Submission Integrity
                </p>
                <p className="leading-relaxed">
                  Website publication on JurisNova Law Review is free (₹0). Payment never
                  guarantees peer-review acceptance.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#94A3B8]">
            <p>
              &copy; {new Date().getFullYear()} JurisNova Law Review (JNLR). Published by{' '}
              {settings.publisher}. Founder &amp; Publisher: {settings.founderName}. All rights reserved.
            </p>
            <div className="flex items-center gap-4">
              <p className="font-mono text-[#CBD5E1]">ISSN: {settings.issn}</p>
              <button
                type="button"
                onClick={() => handleLinkClick('owner-access')}
                className="text-[#94A3B8]/80 hover:text-[#E2C77E] transition-colors"
              >
                Founder Console
              </button>
            </div>
          </div>
        </div>
      </footer>

      <AuthorAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultTab="otp"
        heading="Sign In or Register — JurisNova Account"
        description="Sign in or register using your email address with a 6-digit verification code or password to submit legal research papers, track editorial decisions, and manage your author profile."
      />
    </div>
  );
}
