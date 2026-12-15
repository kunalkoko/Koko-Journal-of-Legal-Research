import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  EyeOff,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Send,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useJournal } from '../context/JournalContext';
import {
  computePublicationStats,
  LEGAL_CATEGORIES,
  MANUSCRIPT_STATUSES,
  parseKeywords,
  validateEditorAccessRequest,
  VISIBILITY_COMPLETION_STATUSES,
  VISIBILITY_PAYMENT_STATUSES,
  type BlogPost,
  type EditorAccessRequestedRole,
  type JournalSettings,
  type Manuscript,
  type ManuscriptStatus,
  type PublicationType,
  type ReviewRecommendation,
  type VisibilityCompletionStatus,
  type VisibilityPaymentStatus,
} from '../utils/journalLogic';
import type { RoutePage } from './Layout';
import { AuthorAuthModal, AuthorAuthPanel, EmailVerificationNotice } from './AuthorAuthPanel';
import { BlogUploadComposer } from './BlogAndNewsPage';
import { FounderControlPanel } from './FounderControlPanel';
import { EditorWorkspacePanel } from './EditorWorkspacePanel';

type PortalTab = 'author' | 'reviewer' | 'editorial' | 'admin' | 'visibility-admin';

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function PortalDashboard({
  onNavigate,
}: {
  onNavigate: (
    page: RoutePage,
    opts?: { paperId?: string; postId?: string; category?: string }
  ) => void;
}) {
  const {
    user,
    authReady,
    userProfile,
    effectiveRole,
    isAdmin,
    isEditor,
    isReviewer,
    signOut,
    settings,
    boardMembers,
    issues,
    publications,
    blogPosts,
    manuscripts,
    blindReviews,
    messages,
    notifications,
    usersList,
    staffList,
    editorAccessRequests,
    inquiries,
    visibilityOrders,
    subscriberCount,
    saveUserProfile,
    resubmitRevision,
    downloadManuscriptFile,
    updateManuscriptStatus,
    assignBlindReviewer,
    submitBlindReview,
    sendManuscriptMessage,
    publishManuscriptAsPublication,
    createPublication,
    deletePublication,
    updateBlogPost,
    deleteBlogPost,
    createIssue,
    updateIssueStatus,
    addBoardMember,
    deleteBoardMember,
    saveJournalSettings,
    assignStaffRole,
    submitEditorAccessRequest,
    reviewEditorAccessRequest,
    updateInquiryStatus,
    updateVisibilityOrder,
    deleteVisibilityOrder,
    exportBackupJson,
  } = useJournal();

  const [activeTab, setActiveTab] = useState<PortalTab>(() => {
    if (isAdmin) return 'admin';
    if (isEditor) return 'editorial';
    if (isReviewer) return 'reviewer';
    return 'author';
  });

  const appliedRoleUidRef = useRef<string>('');
  useEffect(() => {
    if (!authReady) return;
    const currentKey = `${user?.uid || 'anon'}:${isAdmin}:${isEditor}:${isReviewer}`;
    if (appliedRoleUidRef.current === currentKey) return;
    appliedRoleUidRef.current = currentKey;
    if (isAdmin) setActiveTab('admin');
    else if (isEditor) setActiveTab('editorial');
    else if (isReviewer) setActiveTab('reviewer');
    else setActiveTab('author');
  }, [authReady, user?.uid, isAdmin, isEditor, isReviewer]);

  // Enforce strict Owner-only isolation: non-owners can never remain on admin tabs
  useEffect(() => {
    if (!isAdmin && (activeTab === 'admin' || activeTab === 'visibility-admin')) {
      setActiveTab('author');
    } else if (!isReviewer && !isAdmin && activeTab === 'reviewer') {
      setActiveTab('author');
    }
  }, [activeTab, isAdmin, isReviewer]);

  // Author Profile state
  const [profileDisplayName, setProfileDisplayName] = useState(userProfile?.displayName || '');
  const [profileAffiliation, setProfileAffiliation] = useState(userProfile?.affiliation || '');
  const [profileDesignation, setProfileDesignation] = useState(userProfile?.designation || '');
  const [profileBio, setProfileBio] = useState(userProfile?.bio || '');
  const [profileUrl, setProfileUrl] = useState(userProfile?.orcidOrProfileUrl || '');
  const [profileInterests, setProfileInterests] = useState(
    (userProfile?.researchInterests || []).join(', ')
  );
  const [profileSavedMsg, setProfileSavedMsg] = useState('');

  useEffect(() => {
    if (!userProfile) return;
    setProfileDisplayName(userProfile.displayName || '');
    setProfileAffiliation(userProfile.affiliation || '');
    setProfileDesignation(userProfile.designation || '');
    setProfileBio(userProfile.bio || '');
    setProfileUrl(userProfile.orcidOrProfileUrl || '');
    setProfileInterests((userProfile.researchInterests || []).join(', '));
  }, [userProfile]);

  // Messaging & revision state
  const [selectedMsId, setSelectedMsId] = useState<string>('');
  const [messageDraft, setMessageDraft] = useState('');
  const [revisionFileName, setRevisionFileName] = useState('');
  const [revisionFileSize, setRevisionFileSize] = useState(0);
  const [revisionFile, setRevisionFile] = useState<File | null>(null);
  const [revisionText, setRevisionText] = useState('');

  // Reviewer evaluation state
  const [reviewRec, setReviewRec] = useState<Record<string, ReviewRecommendation>>({});
  const [reviewAuthorComments, setReviewAuthorComments] = useState<Record<string, string>>({});
  const [reviewConfComments, setReviewConfComments] = useState<Record<string, string>>({});

  // Editorial decision & reviewer assignment state
  const [editorialStatusChoice, setEditorialStatusChoice] = useState<Record<string, ManuscriptStatus>>({});
  const [editorialNoteDraft, setEditorialNoteDraft] = useState<Record<string, string>>({});
  const [assignReviewerChoice, setAssignReviewerChoice] = useState<Record<string, string>>({});
  const [publishDoiDraft, setPublishDoiDraft] = useState<Record<string, string>>({});
  const [publishPagesDraft, setPublishPagesDraft] = useState<Record<string, string>>({});
  const [publishIssueDraft, setPublishIssueDraft] = useState<Record<string, string>>({});

  // Admin sub-tabs (default directly to Founder Control Panel)
  const [adminSubTab, setAdminSubTab] = useState<
    | 'founder-control'
    | 'approvals'
    | 'permissions'
    | 'overview'
    | 'issues'
    | 'publications'
    | 'blogs'
    | 'board'
    | 'users'
    | 'content'
    | 'inquiries'
    | 'emails'
  >('founder-control');
  const [editingPortalBlog, setEditingPortalBlog] = useState<BlogPost | null>(null);
  const [publishingId, setPublishingId] = useState<string>('');
  const [publishError, setPublishError] = useState<string>('');
  const [lastPublishedPaper, setLastPublishedPaper] = useState<{ id: string; title: string } | null>(
    null
  );

  // Permission-based Editor / Reviewer access request form state (for applicants)
  const [permApplicantName, setPermApplicantName] = useState('');
  const [permApplicantEmail, setPermApplicantEmail] = useState('');
  const [permAffiliation, setPermAffiliation] = useState('');
  const [permDesignation, setPermDesignation] = useState('');
  const [permRequestedRole, setPermRequestedRole] = useState<EditorAccessRequestedRole>('editor');
  const [permExpertiseText, setPermExpertiseText] = useState('');
  const [permStatement, setPermStatement] = useState('');
  const [permFormErrors, setPermFormErrors] = useState<Record<string, string>>({});
  const [permSubmitting, setPermSubmitting] = useState(false);
  const [permSubmitNotice, setPermSubmitNotice] = useState('');
  const [permOwnerNoteDraft, setPermOwnerNoteDraft] = useState<Record<string, string>>({});
  const [permBusyId, setPermBusyId] = useState('');

  useEffect(() => {
    if (!user) return;
    setPermApplicantName((prev) => prev || userProfile?.displayName || user.displayName || '');
    setPermApplicantEmail((prev) => prev || user.email || userProfile?.email || '');
    setPermAffiliation((prev) => prev || userProfile?.affiliation || '');
    setPermDesignation((prev) => prev || userProfile?.designation || '');
    setPermExpertiseText((prev) =>
      prev || (userProfile?.researchInterests && userProfile.researchInterests.length > 0
        ? userProfile.researchInterests.join(', ')
        : '')
    );
  }, [user, userProfile]);

  // Admin forms
  const [newIssueVol, setNewIssueVol] = useState(1);
  const [newIssueNum, setNewIssueNum] = useState(1);
  const [newIssueYear, setNewIssueYear] = useState(new Date().getFullYear());
  const [newIssuePeriod, setNewIssuePeriod] = useState('January–June 2026');
  const [newIssueTitle, setNewIssueTitle] = useState('');
  const [newIssueNote, setNewIssueNote] = useState('');

  const [newBoardName, setNewBoardName] = useState('');
  const [newBoardRole, setNewBoardRole] = useState('');
  const [newBoardSection, setNewBoardSection] = useState<'Leadership' | 'Editorial Board' | 'Peer Review Panel' | 'Advisory Board'>('Editorial Board');
  const [newBoardAff, setNewBoardAff] = useState('');
  const [newBoardBio, setNewBoardBio] = useState('');

  const [newPubTitle, setNewPubTitle] = useState('');
  const [newPubType, setNewPubType] = useState<PublicationType>('research_paper');
  const [newPubAuthors, setNewPubAuthors] = useState('');
  const [newPubAffiliations, setNewPubAffiliations] = useState('');
  const [newPubAuthorBio, setNewPubAuthorBio] = useState('');
  const [newPubCategory, setNewPubCategory] = useState<string>(LEGAL_CATEGORIES[0]);
  const [newPubAbstract, setNewPubAbstract] = useState('');
  const [newPubKeywords, setNewPubKeywords] = useState('');
  const [newPubBody, setNewPubBody] = useState('');
  const [newPubPages, setNewPubPages] = useState('');
  const [newPubDoi, setNewPubDoi] = useState('');
  const [newPubIssueId, setNewPubIssueId] = useState('');
  const [newPubPdfFile, setNewPubPdfFile] = useState<File | null>(null);

  const [settingsForm, setSettingsForm] = useState<JournalSettings>(settings);
  const [adminToast, setAdminToast] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [portalAuthError, setPortalAuthError] = useState('');

  // Visibility Orders Admin dashboard state
  const [visPaymentFilter, setVisPaymentFilter] = useState<'All' | VisibilityPaymentStatus>('All');
  const [visCompletionFilter, setVisCompletionFilter] = useState<'All' | VisibilityCompletionStatus>('All');
  const [visSearch, setVisSearch] = useState('');
  const [visPaymentDraft, setVisPaymentDraft] = useState<Record<string, VisibilityPaymentStatus>>({});
  const [visCompletionDraft, setVisCompletionDraft] = useState<Record<string, VisibilityCompletionStatus>>({});
  const [visLinksDraft, setVisLinksDraft] = useState<Record<string, string>>({});
  const [visNotesDraft, setVisNotesDraft] = useState<Record<string, string>>({});

  const filteredVisibilityOrders = useMemo(() => {
    const q = visSearch.trim().toLowerCase();
    return visibilityOrders.filter((order) => {
      if (visPaymentFilter !== 'All' && order.paymentStatus !== visPaymentFilter) return false;
      if (visCompletionFilter !== 'All' && order.completionStatus !== visCompletionFilter) return false;
      if (q) {
        const hay = [
          order.orderRef,
          order.authorName,
          order.authorEmail,
          order.paperTitle,
          order.paymentReference,
          order.pdfFileName,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visibilityOrders, visPaymentFilter, visCompletionFilter, visSearch]);

  const stats = useMemo(
    () =>
      computePublicationStats({
        manuscripts,
        publications,
        issues,
        boardMembers,
        subscriberCount,
      }),
    [manuscripts, publications, issues, boardMembers, subscriberCount]
  );

  const activeReviewers = staffList.filter((s) => s.active && s.role === 'reviewer');

  const publicationByManuscriptId = useMemo(() => {
    const map = new Map<string, (typeof publications)[number]>();
    for (const pub of publications) {
      if (pub.manuscriptId) {
        map.set(pub.manuscriptId, pub);
      }
    }
    return map;
  }, [publications]);

  // Every non-rejected manuscript that does not yet have a live publication record on the website
  const pendingApprovalManuscripts = useMemo(
    () =>
      manuscripts.filter(
        (ms) => ms.status !== 'Rejected' && !publicationByManuscriptId.has(ms.id)
      ),
    [manuscripts, publicationByManuscriptId]
  );

  const pendingDraftBlogs = useMemo(
    () => blogPosts.filter((post) => post.status === 'Draft'),
    [blogPosts]
  );

  const pendingPermissionRequests = useMemo(
    () => editorAccessRequests.filter((r) => r.status === 'Pending'),
    [editorAccessRequests]
  );

  const myAccessRequests = useMemo(
    () => (user ? editorAccessRequests.filter((r) => r.uid === user.uid) : []),
    [editorAccessRequests, user]
  );
  const latestMyAccessRequest = myAccessRequests[0] || null;
  const hasPendingMyAccessRequest = myAccessRequests.some((r) => r.status === 'Pending');

  const totalPendingApprovals = pendingApprovalManuscripts.length + pendingDraftBlogs.length;
  const totalOwnerAlerts = totalPendingApprovals + pendingPermissionRequests.length;

  const flashNotice = (msg: string) => {
    setAdminToast(msg);
    setTimeout(() => setAdminToast(''), 5000);
  };

  const handleDirectApproveAndPublish = async (ms: Manuscript) => {
    setPublishError('');
    setPublishingId(ms.id);
    try {
      const selectedIssueId = publishIssueDraft[ms.id] ?? (issues.find((i) => i.status === 'current')?.id || issues[0]?.id || '');
      const chosenIssue = issues.find((i) => i.id === selectedIssueId);
      const createdPub = await publishManuscriptAsPublication(ms, {
        issueId: chosenIssue?.id || '',
        volume: chosenIssue?.volume || 1,
        issueNumber: chosenIssue?.issueNumber || 1,
        pageRange: publishPagesDraft[ms.id] || '',
        publicationDate: new Date().toLocaleDateString('en-GB', {
          month: 'long',
          year: 'numeric',
        }),
        doi: publishDoiDraft[ms.id] || '',
        editorialNotes: editorialNoteDraft[ms.id] ?? ms.editorialNotes,
      });
      setLastPublishedPaper({ id: createdPub.id, title: createdPub.title });
      flashNotice(`Approved! "${ms.title}" is now published live on the JNLR website.`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to publish manuscript right now. Please try again.';
      setPublishError(message);
    } finally {
      setPublishingId('');
    }
  };

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jnlr_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashNotice('Journal database snapshot exported as JSON.');
  };

  if (!authReady) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-20 text-center text-sm text-[#64748B]">
        Initializing secure JNLR workspace...
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8">
      {/* Portal Header */}
      <div className="border-b border-[#E6E3DA] pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs uppercase tracking-widest text-[#8B6914] font-medium">
            Role-Based Publishing Workspace
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#0B1F3A] font-semibold">
            Author, Review &amp; Editorial Portal
          </h1>
          <p className="text-sm text-[#475569]">
            {user
              ? isAdmin
                ? `Signed in as ${user.email} · Journal Owner (Exclusive Administrator)`
                : `Signed in as ${user.email} · Active Role: ${effectiveRole.toUpperCase()}`
              : 'Sign in or register with your email address to access your personal Author Dashboard, submit manuscripts, track decisions, or request Editorial Portal permission.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate('submit')}
                className="px-4 py-2 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50]"
              >
                New Submission
              </button>
              <button
                type="button"
                onClick={() => signOut()}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE]"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50]"
            >
              <LogIn className="w-4 h-4" />
              Sign In / Register with Email
            </button>
          )}
        </div>
      </div>

      {portalAuthError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-300 px-5 py-3.5 text-sm text-red-900 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <span>{portalAuthError}</span>
          </div>
          <button
            type="button"
            onClick={() => setPortalAuthError('')}
            className="text-xs font-medium text-red-800 underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {user ? (
        <EmailVerificationNotice />
      ) : (
        <div className="max-w-2xl">
          <AuthorAuthPanel
            defaultTab="otp"
            heading="Sign In or Register — JNLR Portal"
            description="Sign in with a 6-digit email verification code or email & password to view your personal Author Dashboard, submit PDF/Word manuscripts, track decisions, or access assigned Editorial & Review desks."
          />
        </div>
      )}

      {publishError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-300 px-5 py-3 text-sm text-red-900 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <span>{publishError}</span>
          </div>
          <button
            type="button"
            onClick={() => setPublishError('')}
            className="text-xs font-medium text-red-800 underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {lastPublishedPaper && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-300 px-5 py-3.5 text-sm text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              <strong>Published Live on Website:</strong> {lastPublishedPaper.title}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('paper-detail', { paperId: lastPublishedPaper.id })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50]"
            >
              View Live Paper
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setLastPublishedPaper(null)}
              className="text-xs text-emerald-800 underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {adminToast && (
        <div role="status" className="bg-[#F4F3EE] border border-[#C5A34E] px-5 py-3 text-sm text-[#0B1F3A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#8B6914]" />
          {adminToast}
        </div>
      )}

      {/* Role Workspace Switcher — Admin options are strictly visible ONLY to the Journal Owner */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F3EE] border border-[#E6E3DA] w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('author')}
          className={`px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
            activeTab === 'author' ? 'bg-[#0B1F3A] text-white' : 'text-[#334155] hover:text-[#0B1F3A]'
          }`}
        >
          Author Dashboard
        </button>
        {(isReviewer || isAdmin) && (
          <button
            type="button"
            onClick={() => setActiveTab('reviewer')}
            className={`px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              activeTab === 'reviewer' ? 'bg-[#0B1F3A] text-white' : 'text-[#334155] hover:text-[#0B1F3A]'
            }`}
          >
            Double-Blind Reviewer Desk
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('editorial')}
          className={`px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
            activeTab === 'editorial' ? 'bg-[#0B1F3A] text-white' : 'text-[#334155] hover:text-[#0B1F3A]'
          }`}
        >
          {isEditor && !isAdmin
            ? 'Editor Dashboard'
            : isAdmin
              ? 'Editorial Desk'
              : hasPendingMyAccessRequest
                ? 'Editor Access (Pending)'
                : 'Apply / Editor Portal'}
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setSettingsForm(settings);
              setActiveTab('admin');
            }}
            className={`px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              activeTab === 'admin' ? 'bg-[#0B1F3A] text-white' : 'text-[#334155] hover:text-[#0B1F3A]'
            }`}
          >
            Founder Control Panel
            {totalOwnerAlerts > 0 ? ` (${totalOwnerAlerts} Pending)` : ''}
          </button>
        )}
        {isAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('visibility-admin')}
            className={`px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              activeTab === 'visibility-admin'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-[#334155] hover:text-[#0B1F3A]'
            }`}
          >
            Visibility Orders Admin
            {visibilityOrders.length > 0 ? ` (${visibilityOrders.length})` : ''}
          </button>
        )}
      </div>

      {/* =====================================================================
          TAB 1: AUTHOR DASHBOARD
         ===================================================================== */}
      {activeTab === 'author' && (
        <div className="space-y-10">
          {/* Manuscript Status Tracker */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
                Submitted Manuscripts &amp; Status Tracking
              </h2>
              <span className="text-xs font-mono text-[#64748B] tabular-nums">
                {manuscripts.length} Manuscript(s)
              </span>
            </div>

            {manuscripts.length === 0 ? (
              <div className="bg-white border border-[#E6E3DA] p-10 text-center space-y-4">
                <p className="font-serif text-xl text-[#0B1F3A]">No Manuscripts Submitted Yet</p>
                <p className="text-sm text-[#64748B] max-w-md mx-auto">
                  Submit an original legal research paper or article to track all seven editorial
                  stages (Submitted through Published) here.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('submit')}
                  className="px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#132C50]"
                >
                  Submit Your Paper
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {manuscripts.map((ms) => {
                  const stageIdx = MANUSCRIPT_STATUSES.indexOf(ms.status);
                  const msMessages = messages.filter((m) => m.manuscriptId === ms.id);
                  const isExpanded = selectedMsId === ms.id;

                  return (
                    <div key={ms.id} className="bg-white border border-[#E6E3DA] p-6 space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
                            <span className="font-mono font-semibold text-[#0B1F3A]">
                              {ms.trackingId}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{ms.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {ms.submissionType === 'research_paper'
                                ? 'Research Paper'
                                : 'Legal Article'}
                            </span>
                          </div>
                          <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                            {ms.title}
                          </h3>
                          <p className="text-xs text-[#64748B]">
                            File: <span className="font-mono">{ms.fileName}</span>
                          </p>
                        </div>
                        <div className="text-left sm:text-right shrink-0">
                          <p className="text-xs uppercase tracking-wider text-[#64748B]">
                            Current Stage
                          </p>
                          <p className="text-sm font-semibold text-[#8B6914] mt-0.5">{ms.status}</p>
                        </div>
                      </div>

                      {/* 7-Stage Progress Bar */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 pt-1">
                        {MANUSCRIPT_STATUSES.map((st, idx) => {
                          const isCurrent = st === ms.status;
                          const isPassed = idx < stageIdx && ms.status !== 'Rejected';
                          return (
                            <div
                              key={st}
                              className={`p-2 text-[11px] border ${
                                isCurrent
                                  ? 'bg-[#0B1F3A] text-white border-[#0B1F3A] font-semibold'
                                  : isPassed
                                    ? 'bg-[#F4F3EE] text-[#0B1F3A] border-[#C5A34E]'
                                    : 'bg-[#FBFBF9] text-[#94A3B8] border-[#E6E3DA]'
                              }`}
                            >
                              {st}
                            </div>
                          );
                        })}
                      </div>

                      {ms.authorBio && (
                        <div className="bg-[#F4F3EE] border border-[#E6E3DA] p-4 text-xs text-[#334155]">
                          <strong className="text-[#0B1F3A]">Author / Publisher Bio: </strong>
                          {ms.authorBio}
                        </div>
                      )}

                      {(() => {
                        const livePub = publicationByManuscriptId.get(ms.id);
                        if (!livePub) return null;
                        return (
                          <div className="bg-emerald-50 border border-emerald-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="text-xs text-emerald-950">
                              <strong>Approved &amp; Published Live on JNLR Website</strong> ·{' '}
                              {livePub.publicationDate}
                              {livePub.pageRange ? ` · pp. ${livePub.pageRange}` : ''}
                            </div>
                            <button
                              type="button"
                              onClick={() => onNavigate('paper-detail', { paperId: livePub.id })}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50] shrink-0"
                            >
                              View Live Paper
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })()}

                      {ms.editorialNotes && (
                        <div className="bg-[#FBFBF9] border border-[#E6E3DA] p-4 text-xs text-[#334155]">
                          <strong className="text-[#0B1F3A]">Editorial Desk Note: </strong>
                          {ms.editorialNotes}
                        </div>
                      )}

                      {/* Revision Resubmission Form if status === Revision Required */}
                      {ms.status === 'Revision Required' && user && (
                        <div className="bg-[#F4F3EE] border border-[#C5A34E] p-5 space-y-3">
                          <h4 className="font-serif text-base text-[#0B1F3A] font-semibold">
                            Submit Revised Manuscript (.PDF, .DOC, or .DOCX)
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  setRevisionFile(f);
                                  setRevisionFileName(f.name);
                                  setRevisionFileSize(f.size);
                                }
                              }}
                              className="text-xs"
                            />
                            <input
                              type="text"
                              value={revisionText}
                              onChange={(e) => setRevisionText(e.target.value)}
                              placeholder="Summary of revisions / updated anonymized text"
                              className="px-3 py-2 bg-white border border-[#D9D5C9] text-xs"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!revisionFileName) return;
                              await resubmitRevision(
                                ms.id,
                                revisionFileName,
                                revisionFileSize,
                                revisionText || ms.manuscriptContentText,
                                revisionFile
                              );
                              setRevisionFile(null);
                              setRevisionFileName('');
                              setRevisionFileSize(0);
                              setRevisionText('');
                              flashNotice('Revised manuscript submitted back to Peer Review.');
                            }}
                            className="px-4 py-2 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50]"
                          >
                            Upload Revised Copy
                          </button>
                        </div>
                      )}

                      {/* Correspondence Thread Toggle & Protected File Download */}
                      <div className="pt-2 border-t border-[#E6E3DA] flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedMsId(isExpanded ? '' : ms.id)}
                          className="text-xs font-medium text-[#0B1F3A] hover:text-[#8B6914]"
                        >
                          {isExpanded
                            ? 'Hide Editorial Correspondence'
                            : `Editorial Correspondence (${msMessages.length})`}
                        </button>
                        {ms.hasUploadedFile && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadManuscriptFile(ms.id, ms.fileName).catch((err) =>
                                setPublishError(
                                  err instanceof Error ? err.message : 'Unable to download file.'
                                )
                              )
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B1F3A] hover:text-[#8B6914]"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download Manuscript ({ms.fileName})
                          </button>
                        )}
                      </div>

                      {isExpanded && (
                        <div className="space-y-3 pt-2">
                          {msMessages.length === 0 ? (
                            <p className="text-xs text-[#64748B]">No messages yet for this manuscript.</p>
                          ) : (
                            <div className="space-y-2 max-h-60 overflow-y-auto">
                              {msMessages.map((msg) => (
                                <div key={msg.id} className="bg-[#FBFBF9] border border-[#E6E3DA] p-3 text-xs">
                                  <p className="font-semibold text-[#0B1F3A]">{msg.senderLabel}</p>
                                  <p className="text-[#334155] mt-1">{msg.body}</p>
                                </div>
                              ))}
                            </div>
                          )}
                          {user && (
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={messageDraft}
                                onChange={(e) => setMessageDraft(e.target.value)}
                                placeholder="Write a message to the Editorial Desk..."
                                className="flex-1 px-3 py-2 border border-[#D9D5C9] text-xs"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!messageDraft.trim()) return;
                                  await sendManuscriptMessage(ms, messageDraft);
                                  setMessageDraft('');
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0B1F3A] text-white text-xs font-medium"
                              >
                                <Send className="w-3.5 h-3.5" />
                                Send
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Author's Research Visibility Assistance Orders */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
                  Research Visibility Assistance Orders (₹399)
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Optional third-party platform assistance orders — strictly separate from JNLR peer review.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('research-visibility')}
                className="px-4 py-2 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE]"
              >
                Request Visibility Assistance
              </button>
            </div>

            {visibilityOrders.length === 0 ? (
              <div className="bg-white border border-[#E6E3DA] p-6 text-sm text-[#64748B]">
                No optional Research Visibility Assistance orders recorded for your account.
              </div>
            ) : (
              <div className="space-y-4">
                {visibilityOrders.map((ord) => (
                  <div key={ord.id} className="bg-white border border-[#E6E3DA] p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs font-mono font-semibold text-[#8B6914]">
                          {ord.orderRef} · ₹{ord.serviceFeeInr}
                        </p>
                        <h3 className="font-serif text-lg text-[#0B1F3A] font-semibold">
                          {ord.paperTitle}
                        </h3>
                        <p className="text-xs text-[#64748B]">
                          PDF: <span className="font-mono">{ord.pdfFileName}</span> · Platforms:{' '}
                          {ord.preferredPlatforms.join(', ')}
                        </p>
                      </div>
                      <div className="sm:text-right text-xs space-y-1 shrink-0">
                        <p className="text-[#475569]">
                          Payment:{' '}
                          <strong className="text-[#0B1F3A]">{ord.paymentStatus}</strong>
                        </p>
                        <p className="text-[#475569]">
                          Status:{' '}
                          <strong className="text-[#8B6914]">{ord.completionStatus}</strong>
                        </p>
                      </div>
                    </div>
                    {ord.platformLinks && (
                      <div className="bg-[#FBFBF9] border border-[#E6E3DA] p-3 text-xs text-[#334155] whitespace-pre-line">
                        <strong className="text-[#0B1F3A] block mb-1">
                          Platform Links &amp; Confirmation Details:
                        </strong>
                        {ord.platformLinks}
                      </div>
                    )}
                    {ord.adminNotes && (
                      <div className="bg-[#F4F3EE] border border-[#E6E3DA] p-3 text-xs text-[#334155] whitespace-pre-line">
                        <strong className="text-[#0B1F3A] block mb-1">Support Desk Notes:</strong>
                        {ord.adminNotes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Author Profile + Email Notifications Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Author / Publisher Profile Editor */}
            <section className="lg:col-span-6 bg-white border border-[#E6E3DA] p-6 space-y-4">
              <h2 className="font-serif text-xl text-[#0B1F3A] font-semibold border-b border-[#E6E3DA] pb-3">
                Author / Publisher Profile &amp; Bio
              </h2>
              {!user ? (
                <div className="space-y-3">
                  <p className="text-sm text-[#64748B]">
                    Sign in or register an author account with your email address to save your Author
                    Bio, institutional affiliation, designation, and research interests for future
                    manuscript submissions.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="px-4 py-2 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50]"
                  >
                    Sign In / Register with Email
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await saveUserProfile({
                      displayName: profileDisplayName || userProfile?.displayName || '',
                      affiliation: profileAffiliation,
                      designation: profileDesignation,
                      bio: profileBio,
                      orcidOrProfileUrl: profileUrl,
                      researchInterests: parseKeywords(profileInterests),
                    });
                    setProfileSavedMsg('Author profile saved.');
                    setTimeout(() => setProfileSavedMsg(''), 3000);
                  }}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="prof-name" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                        Full Name
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        value={profileDisplayName}
                        onChange={(e) => setProfileDisplayName(e.target.value)}
                        className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-desig" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                        Academic Designation
                      </label>
                      <input
                        id="prof-desig"
                        type="text"
                        value={profileDesignation}
                        onChange={(e) => setProfileDesignation(e.target.value)}
                        className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="prof-aff" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                      Institutional Affiliation
                    </label>
                    <input
                      id="prof-aff"
                      type="text"
                      value={profileAffiliation}
                      onChange={(e) => setProfileAffiliation(e.target.value)}
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-interests" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                      Research Interests (Comma-separated)
                    </label>
                    <input
                      id="prof-interests"
                      type="text"
                      value={profileInterests}
                      onChange={(e) => setProfileInterests(e.target.value)}
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-url" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                      ORCID / Academic Profile URL
                    </label>
                    <input
                      id="prof-url"
                      type="url"
                      value={profileUrl}
                      onChange={(e) => setProfileUrl(e.target.value)}
                      placeholder="https://orcid.org/..."
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-bio" className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                      Author / Publisher Bio (Auto-filled on Manuscript Submissions)
                    </label>
                    <textarea
                      id="prof-bio"
                      rows={4}
                      maxLength={2000}
                      value={profileBio}
                      onChange={(e) => setProfileBio(e.target.value)}
                      placeholder="Introduce your academic credentials, legal practice, publishing background, and areas of research..."
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="submit"
                      className="px-4 py-2 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50]"
                    >
                      Save Author Profile
                    </button>
                    {profileSavedMsg && <span className="text-xs text-[#8B6914]">{profileSavedMsg}</span>}
                  </div>
                </form>
              )}
            </section>

            {/* Automated Email Notifications */}
            <section className="lg:col-span-6 bg-white border border-[#E6E3DA] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E6E3DA] pb-3">
                <h2 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                  Automated Editorial Notices
                </h2>
                <Mail className="w-4 h-4 text-[#8B6914]" />
              </div>
              {notifications.length === 0 ? (
                <p className="text-sm text-[#64748B]">
                  Submission acknowledgements and editorial decision notices will appear here.
                </p>
              ) : (
                <div className="divide-y divide-[#E6E3DA] max-h-96 overflow-y-auto">
                  {notifications.map((n) => (
                    <div key={n.id} className="py-3.5 space-y-1">
                      <p className="text-xs font-semibold text-[#0B1F3A]">{n.subject}</p>
                      <p className="text-[11px] font-mono text-[#64748B]">
                        To: {n.recipientEmail} · Ref: {n.trackingId}
                      </p>
                      <p className="text-xs text-[#475569] whitespace-pre-line">{n.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: DOUBLE-BLIND REVIEWER DESK
         ===================================================================== */}
      {activeTab === 'reviewer' && (
        <div className="space-y-6">
          <div className="bg-[#F4F3EE] border border-[#E6E3DA] p-5 flex items-start gap-3 text-sm text-[#334155]">
            <EyeOff className="w-5 h-5 text-[#8B6914] shrink-0 mt-0.5" />
            <div>
              <strong className="text-[#0B1F3A]">Double-Blind Isolation Active:</strong> Author names,
              email addresses, institutional affiliations, and co-author records are strictly
              withheld by server-side access control. Reviewers receive only anonymized
              manuscript dossiers, and reviewer identities are never visible to authors.
            </div>
          </div>

          {!isReviewer && !isEditor && !isAdmin ? (
            <div className="bg-white border border-[#E6E3DA] p-10 text-center space-y-3">
              <h2 className="font-serif text-2xl text-[#0B1F3A]">Reviewer Access Required</h2>
              <p className="text-sm text-[#64748B] max-w-md mx-auto">
                Only approved peer reviewers appointed by the JNLR Administrator can view assigned
                blind review dossiers.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="px-5 py-2.5 bg-[#0B1F3A] text-white text-xs font-medium"
              >
                Apply to Join Peer Review Panel
              </button>
            </div>
          ) : blindReviews.length === 0 ? (
            <div className="bg-white border border-[#E6E3DA] p-10 text-center text-sm text-[#64748B]">
              No anonymized manuscripts are currently assigned for peer review.
            </div>
          ) : (
            <div className="space-y-6">
              {blindReviews.map((rev) => (
                <div key={rev.id} className="bg-white border border-[#E6E3DA] p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E3DA] pb-4">
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-[#8B6914]">
                        {rev.trackingId} · {rev.category} · Blind File: {rev.blindFileName}
                      </p>
                      <h3 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
                        {rev.blindTitle}
                      </h3>
                      <p className="text-xs text-[#64748B]">
                        Author Identity: [CONCEALED UNDER DOUBLE-BLIND PROTOCOL]
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-[#0B1F3A]">
                      {rev.reviewStatus} · {rev.recommendation}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs uppercase tracking-wider text-[#64748B] font-semibold">
                      Anonymized Abstract
                    </h4>
                    <p className="text-sm text-[#334155] leading-relaxed">{rev.blindAbstract}</p>
                    <p className="text-xs text-[#64748B]">
                      Keywords: {rev.blindKeywords.join(', ')}
                    </p>
                  </div>

                  {rev.blindContentText && (
                    <div className="bg-[#FBFBF9] border border-[#E6E3DA] p-4 max-h-60 overflow-y-auto text-xs text-[#334155] whitespace-pre-wrap">
                      {rev.blindContentText}
                    </div>
                  )}

                  {rev.reviewStatus !== 'Completed' ? (
                    <div className="border-t border-[#E6E3DA] pt-5 space-y-4">
                      <h4 className="font-serif text-lg text-[#0B1F3A] font-semibold">
                        Submit Double-Blind Evaluation
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                            Recommendation
                          </label>
                          <select
                            value={reviewRec[rev.id] || 'Minor Revision'}
                            onChange={(e) =>
                              setReviewRec((prev) => ({
                                ...prev,
                                [rev.id]: e.target.value as ReviewRecommendation,
                              }))
                            }
                            className="w-full px-3 py-2 border border-[#D9D5C9] text-sm bg-white"
                          >
                            <option value="Accept">Accept</option>
                            <option value="Minor Revision">Minor Revision</option>
                            <option value="Major Revision">Major Revision</option>
                            <option value="Reject">Reject</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                          Anonymized Comments for Author (Forwarded without reviewer identity)
                        </label>
                        <textarea
                          rows={4}
                          value={reviewAuthorComments[rev.id] || ''}
                          onChange={(e) =>
                            setReviewAuthorComments((prev) => ({ ...prev, [rev.id]: e.target.value }))
                          }
                          className="w-full px-3 py-2 border border-[#D9D5C9] text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                          Confidential Comments for Editor Only
                        </label>
                        <textarea
                          rows={3}
                          value={reviewConfComments[rev.id] || ''}
                          onChange={(e) =>
                            setReviewConfComments((prev) => ({ ...prev, [rev.id]: e.target.value }))
                          }
                          className="w-full px-3 py-2 border border-[#D9D5C9] text-sm"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          await submitBlindReview(
                            rev.id,
                            reviewRec[rev.id] || 'Minor Revision',
                            reviewAuthorComments[rev.id] || '',
                            reviewConfComments[rev.id] || ''
                          );
                          flashNotice(`Blind review submitted for ${rev.trackingId}.`);
                        }}
                        className="px-5 py-2.5 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50]"
                      >
                        Submit Blind Peer Review
                      </button>
                    </div>
                  ) : (
                    <div className="bg-[#F4F3EE] p-4 text-xs text-[#334155] space-y-1">
                      <p>
                        <strong>Submitted Recommendation:</strong> {rev.recommendation}
                      </p>
                      {rev.commentsForAuthor && (
                        <p>
                          <strong>Comments for Author:</strong> {rev.commentsForAuthor}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 3: EDITORIAL DESK
         ===================================================================== */}
      {activeTab === 'editorial' && (
        <div className="space-y-6">
          {!isEditor && !isAdmin ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-5 space-y-5">
                <div className="bg-white border border-[#E6E3DA] p-6 space-y-4">
                  <div className="flex items-center gap-2.5 text-[#8B6914]">
                    <Lock className="w-5 h-5 shrink-0" />
                    <span className="text-xs uppercase tracking-widest font-semibold">
                      Permission-Gated Editorial Portal
                    </span>
                  </div>
                  <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
                    Owner Approval Required for Editor Access
                  </h2>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    Access to the JNLR <strong>Editorial Desk</strong> and{' '}
                    <strong>Double-Blind Peer Reviewer Desk</strong> is strictly permission-based.
                    Submit a request with your academic or legal credentials — once the Journal
                    Owner reviews and approves your permission, your Editorial workspace unlocks
                    here automatically in real time.
                  </p>
                  <div className="bg-[#F4F3EE] border border-[#E6E3DA] p-4 space-y-2 text-xs text-[#334155]">
                    <p className="font-semibold text-[#0B1F3A]">How Permission Access Works:</p>
                    <ol className="list-decimal pl-4 space-y-1">
                      <li>Sign in or register using your JNLR email account.</li>
                      <li>Submit your Editor or Peer Reviewer permission request below.</li>
                      <li>
                        Your request is delivered directly to the Journal Owner&rsquo;s approval
                        queue and email.
                      </li>
                      <li>
                        Once approved by the Founder, you receive a one-time invitation link to
                        activate your permission-scoped Editor Dashboard.
                      </li>
                    </ol>
                  </div>
                  <div className="pt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('apply-editor')}
                      className="px-4 py-2 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50]"
                    >
                      Open Full Editorial Application (with CV Upload)
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('activate-editor')}
                      className="px-4 py-2 border border-[#0B1F3A] text-[#0B1F3A] text-xs font-semibold hover:bg-[#0B1F3A] hover:text-white"
                    >
                      Activate Approved Invite
                    </button>
                  </div>
                </div>

                {/* Live status tracker for user's own permission requests */}
                {user && latestMyAccessRequest && (
                  <div className="bg-white border border-[#C5A34E] p-6 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs uppercase tracking-widest text-[#8B6914] font-semibold">
                        Your Latest Permission Request
                      </p>
                      <span
                        className={`px-2.5 py-0.5 text-[11px] font-semibold border ${
                          latestMyAccessRequest.status === 'Pending'
                            ? 'bg-amber-50 text-amber-900 border-amber-300'
                            : latestMyAccessRequest.status === 'Approved'
                              ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                              : 'bg-red-50 text-red-900 border-red-300'
                        }`}
                      >
                        {latestMyAccessRequest.status === 'Pending'
                          ? 'Pending Owner Approval'
                          : latestMyAccessRequest.status}
                      </span>
                    </div>
                    <p className="font-serif text-lg text-[#0B1F3A] font-semibold">
                      {latestMyAccessRequest.requestedRole === 'editor'
                        ? 'Editorial Desk (Editor) Permission'
                        : 'Double-Blind Peer Reviewer Permission'}
                    </p>
                    <p className="text-xs text-[#475569]">
                      Applicant: {latestMyAccessRequest.applicantName} ·{' '}
                      {latestMyAccessRequest.affiliation} ({latestMyAccessRequest.designation})
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Expertise: {latestMyAccessRequest.expertise.join(', ')}
                    </p>
                    {latestMyAccessRequest.reviewNote && (
                      <div className="bg-[#FBFBF9] border border-[#E6E3DA] p-3 text-xs text-[#334155]">
                        <strong className="text-[#0B1F3A]">Owner Review Note: </strong>
                        {latestMyAccessRequest.reviewNote}
                      </div>
                    )}
                    {latestMyAccessRequest.status === 'Pending' && (
                      <p className="text-xs text-[#64748B]">
                        Your request is awaiting review by the Journal Owner. As soon as permission
                        is granted, this page will automatically unlock the Editorial Desk.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="lg:col-span-7">
                {!user ? (
                  <div className="bg-white border border-[#E6E3DA] p-8 space-y-4">
                    <div className="flex items-center gap-2 text-[#0B1F3A]">
                      <UserPlus className="w-5 h-5 text-[#8B6914]" />
                      <h3 className="font-serif text-xl font-semibold">
                        Sign In to Request Editorial Portal Permission
                      </h3>
                    </div>
                    <p className="text-sm text-[#475569]">
                      Editorial permissions are tied securely to your verified JNLR account. Sign in
                      or register using your email address to apply for Editor or Peer Reviewer
                      portal access.
                    </p>
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50]"
                    >
                      <LogIn className="w-4 h-4" />
                      Sign In / Register Account
                    </button>
                  </div>
                ) : hasPendingMyAccessRequest ? (
                  <div className="bg-white border border-[#E6E3DA] p-8 space-y-4">
                    <div className="flex items-center gap-2 text-[#8B6914]">
                      <ShieldCheck className="w-5 h-5" />
                      <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                        Permission Request Received — Awaiting Owner Approval
                      </h3>
                    </div>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      You already have an active Editorial / Reviewer permission request under
                      review by the Journal Owner. No further action is required — once approved,
                      your portal role updates immediately without creating a new account.
                    </p>
                    {permSubmitNotice && (
                      <div
                        role="status"
                        className="bg-emerald-50 border border-emerald-300 p-4 text-xs text-emerald-950"
                      >
                        {permSubmitNotice}
                      </div>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setPermSubmitNotice('');
                      const validation = validateEditorAccessRequest({
                        applicantName: permApplicantName,
                        applicantEmail: permApplicantEmail,
                        affiliation: permAffiliation,
                        designation: permDesignation,
                        requestedRole: permRequestedRole,
                        expertiseText: permExpertiseText,
                        statement: permStatement,
                      });
                      if (!validation.valid) {
                        setPermFormErrors(validation.errors);
                        return;
                      }
                      setPermFormErrors({});
                      setPermSubmitting(true);
                      try {
                        const result = await submitEditorAccessRequest({
                          applicantName: permApplicantName,
                          applicantEmail: permApplicantEmail,
                          affiliation: permAffiliation,
                          designation: permDesignation,
                          requestedRole: permRequestedRole,
                          expertiseText: permExpertiseText,
                          statement: permStatement,
                        });
                        setPermStatement('');
                        setPermSubmitNotice(
                          result.emailDelivered
                            ? 'Permission request submitted! It is now queued in the Journal Owner approval console and emailed directly to the Owner.'
                            : 'Permission request saved in the Journal Owner approval queue. You will get immediate portal access once the Owner approves.'
                        );
                        flashNotice('Editor Portal permission request submitted to the Journal Owner.');
                      } catch (err) {
                        setPermFormErrors({
                          form:
                            err instanceof Error
                              ? err.message
                              : 'Unable to submit permission request right now.',
                        });
                      } finally {
                        setPermSubmitting(false);
                      }
                    }}
                    className="bg-white border border-[#E6E3DA] p-6 sm:p-8 space-y-4"
                  >
                    <div className="border-b border-[#E6E3DA] pb-3">
                      <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                        Request Editorial / Reviewer Portal Permission
                      </h3>
                      <p className="text-xs text-[#64748B] mt-1">
                        Submitted directly to the Journal Owner for approval. Administrative
                        privileges remain exclusive to the Journal Owner.
                      </p>
                    </div>

                    {permFormErrors.form && (
                      <div className="bg-red-50 border border-red-300 p-3 text-xs text-red-900">
                        {permFormErrors.form}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          value={permApplicantName}
                          onChange={(e) => setPermApplicantName(e.target.value)}
                          placeholder="Adv. / Dr. / Prof. Full Name"
                          className="w-full px-3 py-2 border border-[#D9D5C9] text-sm"
                          required
                        />
                        {permFormErrors.applicantName && (
                          <p className="text-xs text-red-700 mt-1">{permFormErrors.applicantName}</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                          Account Email *
                        </label>
                        <input
                          type="email"
                          value={permApplicantEmail}
                          onChange={(e) => setPermApplicantEmail(e.target.value)}
                          className="w-full px-3 py-2 border border-[#D9D5C9] text-sm bg-[#FBFBF9]"
                          required
                        />
                        {permFormErrors.applicantEmail && (
                          <p className="text-xs text-red-700 mt-1">{permFormErrors.applicantEmail}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                          Institutional Affiliation / Chambers *
                        </label>
                        <input
                          type="text"
                          value={permAffiliation}
                          onChange={(e) => setPermAffiliation(e.target.value)}
                          placeholder="University, Law School, Bar, or Research Institute"
                          className="w-full px-3 py-2 border border-[#D9D5C9] text-sm"
                          required
                        />
                        {permFormErrors.affiliation && (
                          <p className="text-xs text-red-700 mt-1">{permFormErrors.affiliation}</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                          Academic / Legal Designation *
                        </label>
                        <input
                          type="text"
                          value={permDesignation}
                          onChange={(e) => setPermDesignation(e.target.value)}
                          placeholder="e.g., Assistant Professor, Advocate, LL.M. Scholar"
                          className="w-full px-3 py-2 border border-[#D9D5C9] text-sm"
                          required
                        />
                        {permFormErrors.designation && (
                          <p className="text-xs text-red-700 mt-1">{permFormErrors.designation}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                          Requested Portal Role *
                        </label>
                        <select
                          value={permRequestedRole}
                          onChange={(e) =>
                            setPermRequestedRole(e.target.value as EditorAccessRequestedRole)
                          }
                          className="w-full px-3 py-2 border border-[#D9D5C9] text-sm bg-white"
                        >
                          <option value="editor">Editorial Desk (Editor Permission)</option>
                          <option value="reviewer">Double-Blind Peer Reviewer</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                          Legal Research Expertise (comma-separated) *
                        </label>
                        <input
                          type="text"
                          value={permExpertiseText}
                          onChange={(e) => setPermExpertiseText(e.target.value)}
                          placeholder="e.g., Constitutional Law, Cyber Law, Arbitration"
                          className="w-full px-3 py-2 border border-[#D9D5C9] text-sm"
                          required
                        />
                        {permFormErrors.expertiseText && (
                          <p className="text-xs text-red-700 mt-1">{permFormErrors.expertiseText}</p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0B1F3A] mb-1">
                        Credentials &amp; Reason for Requesting Portal Permission *
                      </label>
                      <textarea
                        rows={4}
                        value={permStatement}
                        onChange={(e) => setPermStatement(e.target.value)}
                        placeholder="Briefly describe your legal qualifications, publications, or editorial experience so the Journal Owner can review and grant access..."
                        className="w-full px-3 py-2 border border-[#D9D5C9] text-sm"
                        required
                      />
                      {permFormErrors.statement && (
                        <p className="text-xs text-red-700 mt-1">{permFormErrors.statement}</p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={permSubmitting}
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50] disabled:opacity-60"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {permSubmitting
                        ? 'Sending Permission Request...'
                        : 'Submit Permission Request to Journal Owner'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          ) : !isAdmin ? (
            <EditorWorkspacePanel />
          ) : (
            <div className="space-y-6">
              <div className="bg-[#F4F3EE] border border-[#E6E3DA] p-4 text-xs text-[#334155]">
                <strong>Editorial Principle:</strong> Every decision must rest solely on academic
                merit and peer-review evaluation. Never accept a manuscript merely due to fee
                payment. Assigning a reviewer automatically strips author metadata into an isolated
                double-blind dossier.
              </div>

              {manuscripts.length === 0 ? (
                <div className="bg-white border border-[#E6E3DA] p-10 text-center text-sm text-[#64748B]">
                  No manuscripts currently in the editorial queue.
                </div>
              ) : (
                manuscripts.map((ms: Manuscript) => {
                  const reviewsForMs = blindReviews.filter((r) => r.manuscriptId === ms.id);
                  return (
                    <div key={ms.id} className="bg-white border border-[#E6E3DA] p-6 space-y-5">
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-[#E6E3DA] pb-4">
                        <div className="space-y-1">
                          <p className="text-xs font-mono text-[#8B6914]">
                            {ms.trackingId} · {ms.category} · {ms.status}
                          </p>
                          <h3 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
                            {ms.title}
                          </h3>
                          <p className="text-xs text-[#475569]">
                            Author: {ms.authorName} ({ms.authorEmail}) · {ms.affiliation} ({ms.designation})
                          </p>
                          <p className="text-xs text-[#64748B]">
                            File: <span className="font-mono">{ms.fileName}</span>
                          </p>
                        </div>
                      </div>

                      <p className="text-sm text-[#334155] leading-relaxed">{ms.abstract}</p>

                      {ms.authorBio && (
                        <div className="bg-[#F4F3EE] border border-[#E6E3DA] p-4 text-xs text-[#334155] space-y-1">
                          <p className="text-[11px] uppercase tracking-wider text-[#8B6914] font-semibold">
                            Author / Publisher Bio (Visible to Editors Only — Concealed from Blind Reviewers)
                          </p>
                          <p className="leading-relaxed whitespace-pre-line">{ms.authorBio}</p>
                        </div>
                      )}

                      {/* Double-Blind Reviewer Assignment */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
                        <div className="border border-[#E6E3DA] p-4 space-y-3">
                          <h4 className="text-xs uppercase tracking-wider text-[#0B1F3A] font-semibold">
                            1. Assign Double-Blind Reviewer
                          </h4>
                          {activeReviewers.length === 0 ? (
                            <p className="text-xs text-[#64748B]">
                              No reviewers registered in Staff yet. Administrators can promote a
                              signed-in user to Reviewer under Journal Administration &rarr; Users.
                            </p>
                          ) : (
                            <div className="flex gap-2">
                              <select
                                value={assignReviewerChoice[ms.id] || activeReviewers[0]?.uid || ''}
                                onChange={(e) =>
                                  setAssignReviewerChoice((prev) => ({ ...prev, [ms.id]: e.target.value }))
                                }
                                className="flex-1 px-3 py-2 border border-[#D9D5C9] text-xs bg-white"
                              >
                                {activeReviewers.map((r) => (
                                  <option key={r.uid} value={r.uid}>
                                    {r.displayName} ({r.expertise.join(', ') || 'General Law'})
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={async () => {
                                  const revUid =
                                    assignReviewerChoice[ms.id] || activeReviewers[0]?.uid;
                                  if (!revUid) return;
                                  await assignBlindReviewer(ms, revUid);
                                  flashNotice(`Anonymized dossier dispatched for ${ms.trackingId}.`);
                                }}
                                className="px-4 py-2 bg-[#0B1F3A] text-white text-xs font-medium whitespace-nowrap"
                              >
                                Assign Blind Copy
                              </button>
                            </div>
                          )}

                          {reviewsForMs.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-[#E6E3DA]">
                              <p className="text-[11px] font-semibold text-[#0B1F3A]">
                                Blind Review Dossiers ({reviewsForMs.length}):
                              </p>
                              {reviewsForMs.map((r) => (
                                <div key={r.id} className="bg-[#FBFBF9] p-2.5 text-xs space-y-1">
                                  <p className="font-mono text-[11px]">
                                    Status: {r.reviewStatus} · Rec: {r.recommendation}
                                  </p>
                                  {r.commentsForAuthor && (
                                    <p className="text-[#334155]">
                                      <strong>For Author:</strong> {r.commentsForAuthor}
                                    </p>
                                  )}
                                  {r.confidentialCommentsForEditor && (
                                    <p className="text-[#8B6914]">
                                      <strong>Confidential:</strong> {r.confidentialCommentsForEditor}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Editorial Status & Decision */}
                        <div className="border border-[#E6E3DA] p-4 space-y-3">
                          <h4 className="text-xs uppercase tracking-wider text-[#0B1F3A] font-semibold">
                            2. Record Editorial Decision &amp; Notify Author
                          </h4>
                          <select
                            value={editorialStatusChoice[ms.id] || ms.status}
                            onChange={(e) =>
                              setEditorialStatusChoice((prev) => ({
                                ...prev,
                                [ms.id]: e.target.value as ManuscriptStatus,
                              }))
                            }
                            className="w-full px-3 py-2 border border-[#D9D5C9] text-xs bg-white"
                          >
                            {MANUSCRIPT_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <textarea
                            rows={3}
                            value={editorialNoteDraft[ms.id] ?? ms.editorialNotes}
                            onChange={(e) =>
                              setEditorialNoteDraft((prev) => ({ ...prev, [ms.id]: e.target.value }))
                            }
                            placeholder="Anonymized feedback or editorial decision note sent to author..."
                            className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                          />
                          <button
                            type="button"
                            disabled={publishingId === ms.id}
                            onClick={async () => {
                              setPublishError('');
                              const chosenStatus = editorialStatusChoice[ms.id] || ms.status;
                              const note = editorialNoteDraft[ms.id] ?? ms.editorialNotes;
                              if (chosenStatus === 'Published') {
                                await handleDirectApproveAndPublish(ms);
                                return;
                              }
                              try {
                                await updateManuscriptStatus(ms.id, chosenStatus, note);
                                flashNotice(`Status updated to "${chosenStatus}" and notice logged for ${ms.trackingId}.`);
                              } catch (err) {
                                setPublishError(
                                  err instanceof Error ? err.message : 'Unable to update manuscript status.'
                                );
                              }
                            }}
                            className="px-4 py-2 bg-[#0B1F3A] text-white text-xs font-medium disabled:opacity-60"
                          >
                            Save Decision &amp; Send Notice
                          </button>
                        </div>
                      </div>

                      {/* Direct Approve & Publish Live Controls (available for all non-rejected manuscripts) */}
                      {(() => {
                        const livePub = publicationByManuscriptId.get(ms.id);
                        if (livePub) {
                          return (
                            <div className="bg-emerald-50 border border-emerald-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="text-xs text-emerald-950">
                                <strong>Live on JNLR Website</strong> · Published {livePub.publicationDate}
                                {livePub.pageRange ? ` · pp. ${livePub.pageRange}` : ''}
                                {livePub.doi ? ` · DOI: ${livePub.doi}` : ''}
                              </div>
                              <button
                                type="button"
                                onClick={() => onNavigate('paper-detail', { paperId: livePub.id })}
                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132C50] shrink-0"
                              >
                                View Live Paper
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        }
                        if (ms.status === 'Rejected') return null;
                        return (
                          <div className="bg-[#F4F3EE] border border-[#C5A34E] p-4 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <h4 className="text-xs uppercase tracking-wider text-[#0B1F3A] font-semibold">
                                Direct Approval &amp; Instant Live Website Publication
                              </h4>
                              {ms.status === 'Published' && (
                                <span className="text-[11px] font-medium text-[#8B6914]">
                                  Not yet synced to public archive — click below to push live now
                                </span>
                              )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <select
                                value={publishIssueDraft[ms.id] ?? (issues.find((i) => i.status === 'current')?.id || issues[0]?.id || '')}
                                onChange={(e) =>
                                  setPublishIssueDraft((prev) => ({ ...prev, [ms.id]: e.target.value }))
                                }
                                className="px-3 py-2 bg-white border border-[#D9D5C9] text-xs"
                              >
                                <option value="">Online First / Unassigned Issue</option>
                                {issues.map((i) => (
                                  <option key={i.id} value={i.id}>
                                    Vol. {i.volume}, Issue {i.issueNumber} ({i.year})
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={publishPagesDraft[ms.id] || ''}
                                onChange={(e) =>
                                  setPublishPagesDraft((prev) => ({ ...prev, [ms.id]: e.target.value }))
                                }
                                placeholder="Page range (optional, e.g. 1-24)"
                                className="px-3 py-2 bg-white border border-[#D9D5C9] text-xs"
                              />
                              <input
                                type="text"
                                value={publishDoiDraft[ms.id] || ''}
                                onChange={(e) =>
                                  setPublishDoiDraft((prev) => ({ ...prev, [ms.id]: e.target.value }))
                                }
                                placeholder="Official DOI (optional)"
                                className="px-3 py-2 bg-white border border-[#D9D5C9] text-xs"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={publishingId === ms.id}
                              onClick={() => handleDirectApproveAndPublish(ms)}
                              className="px-5 py-2.5 bg-[#8B6914] text-white text-xs font-semibold hover:bg-[#75570f] disabled:opacity-60"
                            >
                              {publishingId === ms.id
                                ? 'Approving & Publishing Live...'
                                : 'Approve & Publish Live on Website'}
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 4: JOURNAL ADMINISTRATION (STRICTLY OWNER-ONLY)
         ===================================================================== */}
      {activeTab === 'admin' && isAdmin && (
        <div className="space-y-6">
          <div className="space-y-6">
              {/* Admin Sub-Navigation */}
              <div className="flex flex-wrap gap-2 border-b border-[#E6E3DA] pb-4">
                {(
                  [
                    ['founder-control', 'Founder Control & Governance'],
                    ['approvals', `Quick Publish Queue (${totalPendingApprovals})`],
                    [
                      'permissions',
                      `Editor Permissions${pendingPermissionRequests.length > 0 ? ` (${pendingPermissionRequests.length} Pending)` : ` (${editorAccessRequests.length})`}`,
                    ],
                    ['overview', 'Statistics & Backup'],
                    ['issues', 'Issues'],
                    ['publications', `Published Archive (${publications.length})`],
                    ['blogs', `Daily News & Blogs (${blogPosts.length})`],
                    ['board', 'Editorial Board'],
                    ['users', 'Authors & Roles'],
                    ['content', 'Settings, ISSN & Founder'],
                    ['inquiries', `Inquiries (${inquiries.length})`],
                    ['emails', `Author Notifications (${notifications.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAdminSubTab(key)}
                    className={`px-3.5 py-2 text-xs font-medium border transition-colors ${
                      adminSubTab === key
                        ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                        : (key === 'approvals' && totalPendingApprovals > 0) ||
                            (key === 'permissions' && pendingPermissionRequests.length > 0) ||
                            key === 'founder-control'
                          ? 'bg-[#F4F3EE] text-[#0B1F3A] border-[#C5A34E] font-semibold hover:bg-[#ECE9DE]'
                          : 'bg-white text-[#334155] border-[#E6E3DA] hover:bg-[#F4F3EE]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Founder Control & Governance Suite */}
              {adminSubTab === 'founder-control' && <FounderControlPanel />}

              {/* 0. Direct Admin Approval & Live Publication Queue */}
              {adminSubTab === 'approvals' && (
                <div className="space-y-8">
                  <div className="bg-[#F4F3EE] border border-[#C5A34E] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs uppercase tracking-wider text-[#8B6914] font-semibold">
                        Direct Admin Publishing Workflow
                      </p>
                      <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                        Manuscripts &amp; Dispatches Awaiting Live Approval ({totalPendingApprovals})
                      </h3>
                      <p className="text-xs text-[#475569] leading-relaxed max-w-2xl">
                        Every submitted manuscript routes directly here for Administrator approval.
                        Clicking <strong>Approve &amp; Publish Live on Website</strong> immediately
                        publishes the paper to the public Home Page, Published Research Papers /
                        Legal Articles archive, Search index, and notifies the author.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('published-papers')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#0B1F3A] text-[#0B1F3A] text-xs font-semibold hover:bg-[#0B1F3A] hover:text-white transition-colors shrink-0"
                    >
                      Open Live Website Archive
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Pending Manuscripts */}
                  <div className="space-y-4">
                    <h4 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                      Submitted Manuscripts Ready for Approval ({pendingApprovalManuscripts.length})
                    </h4>

                    {pendingApprovalManuscripts.length === 0 ? (
                      <div className="bg-white border border-[#E6E3DA] p-8 text-center space-y-2">
                        <p className="font-serif text-lg text-[#0B1F3A]">
                          No Manuscripts Pending Approval
                        </p>
                        <p className="text-xs text-[#64748B]">
                          All submitted manuscripts have already been published live or decided. New
                          author submissions will appear here automatically in real time.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {pendingApprovalManuscripts.map((ms) => (
                          <div
                            key={ms.id}
                            className="bg-white border border-[#E6E3DA] p-6 space-y-4"
                          >
                            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 border-b border-[#E6E3DA] pb-4">
                              <div className="space-y-1">
                                <p className="text-xs font-mono text-[#8B6914]">
                                  {ms.trackingId} ·{' '}
                                  {ms.submissionType === 'research_paper'
                                    ? 'Research Paper'
                                    : 'Legal Article'}{' '}
                                  · {ms.category} · Stage: {ms.status}
                                  {ms.status === 'Published' ? ' (Awaiting Live Website Sync)' : ''}
                                </p>
                                <h5 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
                                  {ms.title}
                                </h5>
                                <p className="text-xs text-[#475569]">
                                  <strong>Author:</strong> {ms.authorName} ({ms.authorEmail}) ·{' '}
                                  {ms.affiliation}
                                  {ms.designation ? ` (${ms.designation})` : ''}
                                </p>
                                {ms.coAuthors && (
                                  <p className="text-xs text-[#475569]">
                                    <strong>Co-Authors:</strong> {ms.coAuthors}
                                  </p>
                                )}
                                <p className="text-xs text-[#64748B]">
                                  Uploaded File: <span className="font-mono">{ms.fileName}</span>
                                </p>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <p className="text-[11px] uppercase tracking-wider text-[#64748B] font-semibold">
                                Abstract
                              </p>
                              <p className="text-sm text-[#334155] leading-relaxed">{ms.abstract}</p>
                            </div>

                            {ms.authorBio && (
                              <div className="bg-[#FBFBF9] border border-[#E6E3DA] p-3.5 text-xs text-[#334155]">
                                <strong className="text-[#0B1F3A]">Author / Publisher Bio: </strong>
                                {ms.authorBio}
                              </div>
                            )}

                            {/* Optional Issue / Pages / DOI before 1-click Publish */}
                            <div className="bg-[#F4F3EE] border border-[#E6E3DA] p-4 space-y-3">
                              <p className="text-[11px] uppercase tracking-wider text-[#0B1F3A] font-semibold">
                                Optional Citation Details (Leave Default for Instant Online-First Publication)
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <select
                                  value={
                                    publishIssueDraft[ms.id] ??
                                    (issues.find((i) => i.status === 'current')?.id ||
                                      issues[0]?.id ||
                                      '')
                                  }
                                  onChange={(e) =>
                                    setPublishIssueDraft((prev) => ({
                                      ...prev,
                                      [ms.id]: e.target.value,
                                    }))
                                  }
                                  className="px-3 py-2 bg-white border border-[#D9D5C9] text-xs"
                                >
                                  <option value="">Online First / Unassigned Issue</option>
                                  {issues.map((i) => (
                                    <option key={i.id} value={i.id}>
                                      Vol. {i.volume}, Issue {i.issueNumber} ({i.year})
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  value={publishPagesDraft[ms.id] || ''}
                                  onChange={(e) =>
                                    setPublishPagesDraft((prev) => ({
                                      ...prev,
                                      [ms.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Page range (optional, e.g. 1-24)"
                                  className="px-3 py-2 bg-white border border-[#D9D5C9] text-xs"
                                />
                                <input
                                  type="text"
                                  value={publishDoiDraft[ms.id] || ''}
                                  onChange={(e) =>
                                    setPublishDoiDraft((prev) => ({
                                      ...prev,
                                      [ms.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Official DOI (optional)"
                                  className="px-3 py-2 bg-white border border-[#D9D5C9] text-xs"
                                />
                              </div>

                              <div className="flex flex-wrap items-center gap-3 pt-1">
                                <button
                                  type="button"
                                  disabled={publishingId === ms.id}
                                  onClick={() => handleDirectApproveAndPublish(ms)}
                                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#8B6914] text-white text-xs font-semibold hover:bg-[#75570f] disabled:opacity-60"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                  {publishingId === ms.id
                                    ? 'Publishing Live...'
                                    : 'Approve & Publish Live on Website'}
                                </button>
                                <button
                                  type="button"
                                  disabled={publishingId === ms.id}
                                  onClick={async () => {
                                    setPublishError('');
                                    try {
                                      await updateManuscriptStatus(
                                        ms.id,
                                        'Revision Required',
                                        editorialNoteDraft[ms.id] ||
                                          'Please revise and resubmit your manuscript per JNLR formatting guidelines.'
                                      );
                                      flashNotice(`Revision requested for ${ms.trackingId}.`);
                                    } catch (err) {
                                      setPublishError(
                                        err instanceof Error ? err.message : 'Unable to request revision.'
                                      );
                                    }
                                  }}
                                  className="px-4 py-2.5 border border-[#0B1F3A] text-[#0B1F3A] text-xs font-medium hover:bg-white"
                                >
                                  Request Revision
                                </button>
                                <button
                                  type="button"
                                  disabled={publishingId === ms.id}
                                  onClick={async () => {
                                    setPublishError('');
                                    try {
                                      await updateManuscriptStatus(
                                        ms.id,
                                        'Rejected',
                                        editorialNoteDraft[ms.id] ||
                                          'Declined after administrative and editorial review.'
                                      );
                                      flashNotice(`Manuscript ${ms.trackingId} declined.`);
                                    } catch (err) {
                                      setPublishError(
                                        err instanceof Error ? err.message : 'Unable to decline manuscript.'
                                      );
                                    }
                                  }}
                                  className="px-4 py-2.5 border border-red-300 text-red-800 text-xs font-medium hover:bg-red-50"
                                >
                                  Reject
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Pending Draft Daily News & Blog Posts */}
                  {pendingDraftBlogs.length > 0 && (
                    <div className="space-y-3 pt-2 border-t border-[#E6E3DA]">
                      <h4 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                        Pending Daily News &amp; Blog Submissions ({pendingDraftBlogs.length})
                      </h4>
                      <div className="bg-white border border-[#E6E3DA] divide-y divide-[#E6E3DA]">
                        {pendingDraftBlogs.map((post) => (
                          <div
                            key={post.id}
                            className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="space-y-1 min-w-0">
                              <p className="text-xs font-mono text-[#8B6914]">
                                {post.postType} · {post.category} · {post.publishDate}
                              </p>
                              <p className="font-serif text-lg font-semibold text-[#0B1F3A]">
                                {post.title}
                              </p>
                              <p className="text-xs text-[#475569]">
                                By {post.authorName} — {post.summary}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                setPublishError('');
                                try {
                                  await updateBlogPost(post.id, {
                                    title: post.title,
                                    postType: post.postType,
                                    category: post.category,
                                    authorName: post.authorName,
                                    summary: post.summary,
                                    content: post.content,
                                    tagsText: post.tags.join(', '),
                                    publishDate: post.publishDate,
                                    sourceOrCitation: post.sourceOrCitation || '',
                                    featured: post.featured,
                                    status: 'Published',
                                  });
                                  flashNotice(`"${post.title}" is now live on the Daily News & Blog page.`);
                                } catch (err) {
                                  setPublishError(
                                    err instanceof Error ? err.message : 'Unable to publish blog post.'
                                  );
                                }
                              }}
                              className="px-4 py-2.5 bg-[#8B6914] text-white text-xs font-semibold hover:bg-[#75570f] shrink-0"
                            >
                              Approve &amp; Publish Live
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recently Published Live on Website */}
                  {publications.length > 0 && (
                    <div className="space-y-3 pt-2 border-t border-[#E6E3DA]">
                      <div className="flex items-center justify-between gap-3">
                        <h4 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                          Currently Live on Website ({publications.length})
                        </h4>
                        <button
                          type="button"
                          onClick={() => setAdminSubTab('publications')}
                          className="text-xs font-medium text-[#0B1F3A] underline underline-offset-4 hover:text-[#8B6914]"
                        >
                          Manage Full Archive
                        </button>
                      </div>
                      <div className="bg-white border border-[#E6E3DA] divide-y divide-[#E6E3DA]">
                        {publications.slice(0, 6).map((pub) => (
                          <div
                            key={pub.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#0B1F3A]">{pub.title}</p>
                              <p className="text-xs text-[#64748B]">
                                {pub.publicationType === 'research_paper'
                                  ? 'Research Paper'
                                  : 'Legal Article'}{' '}
                                · {pub.authors.join(', ')} · {pub.publicationDate}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onNavigate('paper-detail', { paperId: pub.id })}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0B1F3A] text-[#0B1F3A] text-xs font-medium hover:bg-[#0B1F3A] hover:text-white shrink-0"
                            >
                              View Live
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 0B. Owner-Only Editor & Reviewer Permission Requests Queue */}
              {adminSubTab === 'permissions' && (
                <div className="space-y-8">
                  <div className="bg-[#F4F3EE] border border-[#C5A34E] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs uppercase tracking-wider text-[#8B6914] font-semibold flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        Owner-Exclusive Access Control (Server Verified)
                      </p>
                      <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                        Editor &amp; Reviewer Portal Permission Requests ({pendingPermissionRequests.length} Pending)
                      </h3>
                      <p className="text-xs text-[#475569] leading-relaxed max-w-3xl">
                        Administrator authority is locked exclusively to your verified Owner account
                        on the server and cannot be granted to anyone else. Here you can approve,
                        decline, or instantly revoke <strong>Editorial Desk</strong> and{' '}
                        <strong>Peer Reviewer</strong> portal permissions.
                      </p>
                    </div>
                  </div>

                  {editorAccessRequests.length === 0 ? (
                    <div className="bg-white border border-[#E6E3DA] p-8 text-center space-y-2">
                      <p className="font-serif text-lg text-[#0B1F3A]">
                        No Editor Permission Requests Yet
                      </p>
                      <p className="text-xs text-[#64748B]">
                        When a registered user applies for Editorial Desk or Peer Reviewer access,
                        their request will appear here and notify the editorial office email.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {editorAccessRequests.map((req) => (
                        <div
                          key={req.id}
                          className="bg-white border border-[#E6E3DA] p-6 space-y-4"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#E6E3DA] pb-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-mono font-semibold text-[#8B6914] uppercase">
                                  {req.requestedRole === 'editor'
                                    ? 'Editorial Desk (Editor)'
                                    : 'Peer Reviewer'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`px-2 py-0.5 text-[11px] font-semibold border ${
                                    req.status === 'Pending'
                                      ? 'bg-amber-50 text-amber-900 border-amber-300'
                                      : req.status === 'Approved'
                                        ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                        : 'bg-red-50 text-red-900 border-red-300'
                                  }`}
                                >
                                  {req.status}
                                </span>
                              </div>
                              <h4 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                                {req.applicantName}
                              </h4>
                              <p className="text-xs text-[#475569]">
                                <span className="font-mono">{req.applicantEmail}</span> ·{' '}
                                {req.affiliation} ({req.designation})
                              </p>
                              <p className="text-xs text-[#64748B]">
                                Expertise: {req.expertise.join(', ')}
                              </p>
                            </div>
                          </div>

                          <div className="bg-[#FBFBF9] border border-[#E6E3DA] p-4 text-xs text-[#334155] whitespace-pre-line leading-relaxed">
                            <strong className="text-[#0B1F3A] block mb-1">
                              Applicant Credentials &amp; Statement:
                            </strong>
                            {req.statement}
                          </div>

                          <div className="space-y-3">
                            <input
                              type="text"
                              value={permOwnerNoteDraft[req.id] ?? req.reviewNote}
                              onChange={(e) =>
                                setPermOwnerNoteDraft((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional note to applicant (e.g., Welcome to the JNLR Editorial Desk)..."
                              className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                            />
                            <div className="flex flex-wrap items-center gap-3">
                              {req.status !== 'Approved' && (
                                <button
                                  type="button"
                                  disabled={permBusyId === req.id}
                                  onClick={async () => {
                                    setPermBusyId(req.id);
                                    try {
                                      await reviewEditorAccessRequest(
                                        req,
                                        'Approved',
                                        permOwnerNoteDraft[req.id] ?? req.reviewNote
                                      );
                                      flashNotice(
                                        `Permission granted! ${req.applicantName} now has ${req.requestedRole} portal access.`
                                      );
                                    } finally {
                                      setPermBusyId('');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#8B6914] text-white text-xs font-semibold hover:bg-[#75570f] disabled:opacity-60"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {permBusyId === req.id
                                    ? 'Granting...'
                                    : `Approve & Grant ${req.requestedRole === 'editor' ? 'Editor' : 'Reviewer'} Access`}
                                </button>
                              )}
                              {req.status === 'Pending' && (
                                <button
                                  type="button"
                                  disabled={permBusyId === req.id}
                                  onClick={async () => {
                                    setPermBusyId(req.id);
                                    try {
                                      await reviewEditorAccessRequest(
                                        req,
                                        'Declined',
                                        permOwnerNoteDraft[req.id] ?? req.reviewNote
                                      );
                                      flashNotice(`Permission request from ${req.applicantName} declined.`);
                                    } finally {
                                      setPermBusyId('');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-red-300 text-red-800 text-xs font-medium hover:bg-red-50 disabled:opacity-60"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  Decline
                                </button>
                              )}
                              {req.status === 'Approved' && (
                                <button
                                  type="button"
                                  disabled={permBusyId === req.id}
                                  onClick={async () => {
                                    setPermBusyId(req.id);
                                    try {
                                      await reviewEditorAccessRequest(
                                        req,
                                        'Revoked',
                                        permOwnerNoteDraft[req.id] ?? req.reviewNote
                                      );
                                      flashNotice(`Editorial portal access revoked for ${req.applicantName}.`);
                                    } finally {
                                      setPermBusyId('');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-red-300 text-red-800 text-xs font-semibold hover:bg-red-50 disabled:opacity-60"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  Revoke Portal Access
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Active Approved Editors & Reviewers Directory */}
                  <div className="bg-white border border-[#E6E3DA] p-6 space-y-4">
                    <h4 className="font-serif text-lg text-[#0B1F3A] font-semibold">
                      Currently Authorized Editors &amp; Reviewers (
                      {staffList.filter((s) => s.active).length})
                    </h4>
                    {staffList.filter((s) => s.active).length === 0 ? (
                      <p className="text-xs text-[#64748B]">
                        No external Editors or Peer Reviewers currently hold active portal
                        permission.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E6E3DA]">
                        {staffList
                          .filter((s) => s.active)
                          .map((member) => {
                            const matchedUser = usersList.find((u) => u.uid === member.uid);
                            return (
                              <div
                                key={member.uid}
                                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                              >
                                <div>
                                  <p className="text-sm font-semibold text-[#0B1F3A]">
                                    {member.displayName}
                                  </p>
                                  <p className="text-xs text-[#64748B]">
                                    <span className="uppercase font-mono text-[#8B6914]">
                                      {member.role}
                                    </span>
                                    {matchedUser ? ` · ${matchedUser.email}` : ''}
                                    {member.expertise.length > 0
                                      ? ` · ${member.expertise.join(', ')}`
                                      : ''}
                                  </p>
                                </div>
                                {matchedUser && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await assignStaffRole(
                                        matchedUser,
                                        'author',
                                        matchedUser.researchInterests || []
                                      );
                                      flashNotice(`Revoked ${member.role} access for ${member.displayName}.`);
                                    }}
                                    className="px-3 py-1.5 border border-red-300 text-red-800 text-xs font-medium hover:bg-red-50 shrink-0"
                                  >
                                    Revoke Access
                                  </button>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 1. Statistics & Backup */}
              {adminSubTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      ['Submitted Manuscripts', stats.totalManuscripts],
                      ['Under Screening / Review', stats.underReviewCount],
                      ['Published Research Papers', stats.publishedResearchPapers],
                      ['Published Legal Articles', stats.publishedLegalArticles],
                      ['Catalogued Issues', stats.totalIssues],
                      ['Verified Board Members', stats.verifiedBoardMembers],
                      ['Registered Users', usersList.length],
                      ['Newsletter Subscribers', stats.newsletterSubscribers],
                    ].map(([label, value]) => (
                      <div key={String(label)} className="bg-white border border-[#E6E3DA] p-5">
                        <p className="text-xs text-[#64748B]">{label}</p>
                        <p className="font-serif text-3xl text-[#0B1F3A] font-semibold mt-1 tabular-nums">
                          {value}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="bg-white border border-[#E6E3DA] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                        Archival Database Backup
                      </h3>
                      <p className="text-xs text-[#64748B] mt-1">
                        Export all journal settings, issues, publications, manuscripts, blind review
                        records, and board entries as a timestamped JSON archive.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadBackup}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50] shrink-0"
                    >
                      <Download className="w-4 h-4" />
                      Download JSON Backup
                    </button>
                  </div>
                </div>
              )}

              {/* 2. Publication Issue Management */}
              {adminSubTab === 'issues' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newIssueTitle.trim()) return;
                      await createIssue({
                        volume: Number(newIssueVol),
                        issueNumber: Number(newIssueNum),
                        year: Number(newIssueYear),
                        period: newIssuePeriod,
                        title: newIssueTitle,
                        status: 'current',
                        publishedDate: new Date().toLocaleDateString('en-GB', {
                          month: 'long',
                          year: 'numeric',
                        }),
                        editorialNote: newIssueNote,
                      });
                      setNewIssueTitle('');
                      setNewIssueNote('');
                      flashNotice('New journal issue created.');
                    }}
                    className="lg:col-span-5 bg-white border border-[#E6E3DA] p-6 space-y-4"
                  >
                    <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                      Create Journal Issue
                    </h3>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Volume</label>
                        <input
                          type="number"
                          min={1}
                          value={newIssueVol}
                          onChange={(e) => setNewIssueVol(Number(e.target.value))}
                          className="w-full px-3 py-2 border border-[#D9D5C9] text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Issue</label>
                        <input
                          type="number"
                          min={1}
                          value={newIssueNum}
                          onChange={(e) => setNewIssueNum(Number(e.target.value))}
                          className="w-full px-3 py-2 border border-[#D9D5C9] text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Year</label>
                        <input
                          type="number"
                          min={2024}
                          value={newIssueYear}
                          onChange={(e) => setNewIssueYear(Number(e.target.value))}
                          className="w-full px-3 py-2 border border-[#D9D5C9] text-xs font-mono"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Issue Title</label>
                      <input
                        type="text"
                        value={newIssueTitle}
                        onChange={(e) => setNewIssueTitle(e.target.value)}
                        placeholder="e.g., Inaugural Issue: Constitutional & Comparative Law"
                        className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Publication Period</label>
                      <input
                        type="text"
                        value={newIssuePeriod}
                        onChange={(e) => setNewIssuePeriod(e.target.value)}
                        className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Editorial Note</label>
                      <textarea
                        rows={3}
                        value={newIssueNote}
                        onChange={(e) => setNewIssueNote(e.target.value)}
                        className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-[#0B1F3A] text-white text-xs font-medium"
                    >
                      Create Issue
                    </button>
                  </form>

                  <div className="lg:col-span-7 bg-white border border-[#E6E3DA] p-6 space-y-4">
                    <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                      Catalogued Issues ({issues.length})
                    </h3>
                    {issues.length === 0 ? (
                      <p className="text-xs text-[#64748B]">No database issues created yet.</p>
                    ) : (
                      <div className="divide-y divide-[#E6E3DA]">
                        {issues.map((iss) => (
                          <div key={iss.id} className="py-3 flex items-center justify-between gap-4">
                            <div>
                              <p className="text-sm font-semibold text-[#0B1F3A]">{iss.title}</p>
                              <p className="text-xs text-[#64748B] font-mono">
                                Vol. {iss.volume}, Issue {iss.issueNumber} ({iss.year}) · {iss.status}
                              </p>
                            </div>
                            <select
                              value={iss.status}
                              onChange={async (e) => {
                                await updateIssueStatus(
                                  iss.id,
                                  e.target.value as 'forthcoming' | 'current' | 'archived'
                                );
                                flashNotice('Issue status updated.');
                              }}
                              className="px-2.5 py-1.5 border border-[#D9D5C9] text-xs bg-white"
                            >
                              <option value="forthcoming">Forthcoming</option>
                              <option value="current">Current</option>
                              <option value="archived">Archived</option>
                            </select>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 3. Direct Publication / Article Management */}
              {adminSubTab === 'publications' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setPublishError('');
                      const chosenIssue = issues.find((i) => i.id === newPubIssueId);
                      try {
                        const created = await createPublication(
                          {
                            title: newPubTitle,
                            publicationType: newPubType,
                            authors: parseKeywords(newPubAuthors),
                            affiliations: parseKeywords(newPubAffiliations),
                            authorBio: newPubAuthorBio.trim().slice(0, 2000),
                            abstract: newPubAbstract,
                            keywords: parseKeywords(newPubKeywords),
                            category: newPubCategory,
                            issueId: chosenIssue?.id || '',
                            volume: chosenIssue?.volume || (newPubType === 'research_paper' ? 1 : 0),
                            issueNumber:
                              chosenIssue?.issueNumber || (newPubType === 'research_paper' ? 1 : 0),
                            pageRange: newPubPages,
                            publicationDate: new Date().toLocaleDateString('en-GB', {
                              month: 'long',
                              year: 'numeric',
                            }),
                            doi: newPubDoi,
                            bodyText: newPubBody,
                            manuscriptId: '',
                          },
                          newPubPdfFile
                        );
                        setNewPubTitle('');
                        setNewPubAuthors('');
                        setNewPubAffiliations('');
                        setNewPubAuthorBio('');
                        setNewPubAbstract('');
                        setNewPubKeywords('');
                        setNewPubBody('');
                        setNewPubPages('');
                        setNewPubDoi('');
                        setNewPubPdfFile(null);
                        setLastPublishedPaper({ id: created.id, title: created.title });
                        flashNotice('Formal publication added live to the JNLR website.');
                      } catch (err) {
                        setPublishError(
                          err instanceof Error ? err.message : 'Unable to add publication right now.'
                        );
                      }
                    }}
                    className="lg:col-span-6 bg-white border border-[#E6E3DA] p-6 space-y-3"
                  >
                    <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                      Add Formally Published Paper or Legal Article
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      <select
                        value={newPubType}
                        onChange={(e) => setNewPubType(e.target.value as PublicationType)}
                        className="px-3 py-2 border border-[#D9D5C9] text-xs bg-white"
                      >
                        <option value="research_paper">Peer-Reviewed Research Paper</option>
                        <option value="legal_article">General Legal Article</option>
                      </select>
                      <select
                        value={newPubCategory}
                        onChange={(e) => setNewPubCategory(e.target.value)}
                        className="px-3 py-2 border border-[#D9D5C9] text-xs bg-white"
                      >
                        {LEGAL_CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      value={newPubTitle}
                      onChange={(e) => setNewPubTitle(e.target.value)}
                      placeholder="Full Publication Title *"
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                      required
                    />
                    <input
                      type="text"
                      value={newPubAuthors}
                      onChange={(e) => setNewPubAuthors(e.target.value)}
                      placeholder="Author Name(s), comma-separated *"
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                      required
                    />
                    <input
                      type="text"
                      value={newPubAffiliations}
                      onChange={(e) => setNewPubAffiliations(e.target.value)}
                      placeholder="Affiliation(s), comma-separated"
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={newPubAuthorBio}
                      onChange={(e) => setNewPubAuthorBio(e.target.value)}
                      placeholder="Author / Publisher Bio (optional — displayed on published paper)"
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={newPubIssueId}
                        onChange={(e) => setNewPubIssueId(e.target.value)}
                        className="px-2.5 py-2 border border-[#D9D5C9] text-xs bg-white"
                      >
                        <option value="">No Issue</option>
                        {issues.map((i) => (
                          <option key={i.id} value={i.id}>Vol {i.volume} No {i.issueNumber}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={newPubPages}
                        onChange={(e) => setNewPubPages(e.target.value)}
                        placeholder="Pages (e.g. 1-18)"
                        className="px-3 py-2 border border-[#D9D5C9] text-xs"
                      />
                      <input
                        type="text"
                        value={newPubDoi}
                        onChange={(e) => setNewPubDoi(e.target.value)}
                        placeholder="Official DOI (if assigned)"
                        className="px-3 py-2 border border-[#D9D5C9] text-xs"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={newPubAbstract}
                      onChange={(e) => setNewPubAbstract(e.target.value)}
                      placeholder="Abstract (min 20 chars) *"
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                      required
                    />
                    <input
                      type="text"
                      value={newPubKeywords}
                      onChange={(e) => setNewPubKeywords(e.target.value)}
                      placeholder="Keywords, comma-separated"
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                    <textarea
                      rows={5}
                      value={newPubBody}
                      onChange={(e) => setNewPubBody(e.target.value)}
                      placeholder="Full formatted text (use ## for section headings) *"
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                      required
                    />
                    <div className="bg-[#FBFBF9] border border-[#D9D5C9] p-3 space-y-1">
                      <label className="block text-[11px] font-semibold text-[#0B1F3A]">
                        Attach Publisher PDF File (Optional — Download option will serve this actual PDF)
                      </label>
                      <input
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={(e) => setNewPubPdfFile(e.target.files?.[0] || null)}
                        className="text-xs w-full"
                      />
                      {newPubPdfFile && (
                        <p className="text-[11px] font-mono text-[#8B6914]">
                          Selected PDF: {newPubPdfFile.name}
                        </p>
                      )}
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-[#0B1F3A] text-white text-xs font-medium"
                    >
                      Publish Entry
                    </button>
                  </form>

                  <div className="lg:col-span-6 bg-white border border-[#E6E3DA] p-6 space-y-4">
                    <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                      Published Archive ({publications.length})
                    </h3>
                    {publications.length === 0 ? (
                      <p className="text-xs text-[#64748B]">No live database publications yet.</p>
                    ) : (
                      <div className="divide-y divide-[#E6E3DA]">
                        {publications.map((p) => (
                          <div key={p.id} className="py-3 flex items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-[#0B1F3A]">{p.title}</p>
                              <p className="text-xs text-[#64748B]">
                                {p.publicationType === 'research_paper' ? 'Research Paper' : 'Legal Article'} · {p.authors.join(', ')}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onNavigate('paper-detail', { paperId: p.id })}
                                className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#D9D5C9] text-xs text-[#0B1F3A] hover:bg-[#F4F3EE]"
                              >
                                View Live
                                <ExternalLink className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${p.title}`}
                                onClick={async () => {
                                  await deletePublication(p.id);
                                  flashNotice('Publication removed.');
                                }}
                                className="p-1.5 text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 3B. Daily Legal News & Blog Publishing Desk */}
              {adminSubTab === 'blogs' && (
                <div className="space-y-8">
                  <BlogUploadComposer
                    editingPost={editingPortalBlog}
                    onSuccess={() => {
                      setEditingPortalBlog(null);
                      flashNotice('Daily news / blog post saved.');
                    }}
                    onCancelEdit={() => setEditingPortalBlog(null)}
                  />

                  <div className="bg-white border border-[#E6E3DA] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E3DA] pb-3">
                      <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                        Published &amp; Draft News / Blogs ({blogPosts.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => onNavigate('blog')}
                        className="text-xs font-medium text-[#0B1F3A] underline underline-offset-4 hover:text-[#8B6914]"
                      >
                        Open Public News &amp; Blog Page
                      </button>
                    </div>

                    {blogPosts.length === 0 ? (
                      <p className="text-sm text-[#64748B]">
                        No daily news or blog posts uploaded yet. Use the upload form above to
                        publish your first dispatch.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E6E3DA]">
                        {blogPosts.map((post) => (
                          <div
                            key={post.id}
                            className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#0B1F3A]">{post.title}</p>
                              <p className="text-xs text-[#64748B] mt-0.5">
                                <span className="text-[#8B6914] font-medium">{post.postType}</span> ·{' '}
                                {post.category} · {post.authorName} ·{' '}
                                <span className="font-mono">{post.publishDate}</span> ·{' '}
                                <strong className="text-[#0B1F3A]">{post.status}</strong>
                                {post.featured ? ' · Featured' : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  const nextStatus =
                                    post.status === 'Published' ? 'Draft' : 'Published';
                                  await updateBlogPost(post.id, {
                                    title: post.title,
                                    postType: post.postType,
                                    category: post.category,
                                    authorName: post.authorName,
                                    summary: post.summary,
                                    content: post.content,
                                    tagsText: post.tags.join(', '),
                                    publishDate: post.publishDate,
                                    sourceOrCitation: post.sourceOrCitation || '',
                                    featured: post.featured,
                                    status: nextStatus,
                                  });
                                  flashNotice(`Post status updated to ${nextStatus}.`);
                                }}
                                className="px-2.5 py-1.5 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE]"
                              >
                                {post.status === 'Published' ? 'Move to Draft' : 'Publish Live'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPortalBlog(post)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#D9D5C9] text-xs font-medium text-[#0B1F3A] hover:bg-[#F4F3EE]"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${post.title}`}
                                onClick={async () => {
                                  await deleteBlogPost(post.id);
                                  if (editingPortalBlog?.id === post.id) {
                                    setEditingPortalBlog(null);
                                  }
                                  flashNotice('Daily news / blog post removed.');
                                }}
                                className="p-1.5 text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 4. Editorial Board Management */}
              {adminSubTab === 'board' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newBoardName.trim() || !newBoardRole.trim()) return;
                      await addBoardMember({
                        name: newBoardName,
                        roleTitle: newBoardRole,
                        section: newBoardSection,
                        affiliation: newBoardAff,
                        bio: newBoardBio,
                        displayOrder: boardMembers.length + 1,
                      });
                      setNewBoardName('');
                      setNewBoardRole('');
                      setNewBoardAff('');
                      setNewBoardBio('');
                      flashNotice('Verified board member added.');
                    }}
                    className="lg:col-span-5 bg-white border border-[#E6E3DA] p-6 space-y-3"
                  >
                    <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                      Add Verified Editorial Board Member
                    </h3>
                    <input
                      type="text"
                      value={newBoardName}
                      onChange={(e) => setNewBoardName(e.target.value)}
                      placeholder="Full Verified Name *"
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                      required
                    />
                    <input
                      type="text"
                      value={newBoardRole}
                      onChange={(e) => setNewBoardRole(e.target.value)}
                      placeholder="Official Role Title (e.g., Associate Editor) *"
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                      required
                    />
                    <select
                      value={newBoardSection}
                      onChange={(e) =>
                        setNewBoardSection(
                          e.target.value as 'Leadership' | 'Editorial Board' | 'Peer Review Panel' | 'Advisory Board'
                        )
                      }
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs bg-white"
                    >
                      <option value="Leadership">Leadership</option>
                      <option value="Editorial Board">Editorial Board</option>
                      <option value="Peer Review Panel">Peer Review Panel</option>
                      <option value="Advisory Board">Advisory Board</option>
                    </select>
                    <input
                      type="text"
                      value={newBoardAff}
                      onChange={(e) => setNewBoardAff(e.target.value)}
                      placeholder="Verified Institutional Affiliation"
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                    <textarea
                      rows={3}
                      value={newBoardBio}
                      onChange={(e) => setNewBoardBio(e.target.value)}
                      placeholder="Short factual biography"
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-[#0B1F3A] text-white text-xs font-medium"
                    >
                      Add Board Member
                    </button>
                  </form>

                  <div className="lg:col-span-7 bg-white border border-[#E6E3DA] p-6 space-y-4">
                    <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                      Listed Board Members ({boardMembers.length})
                    </h3>
                    {boardMembers.length === 0 ? (
                      <p className="text-xs text-[#64748B]">
                        Only Founder &amp; Publisher {settings.founderName} is currently displayed.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E6E3DA]">
                        {boardMembers.map((m) => (
                          <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-[#0B1F3A]">{m.name}</p>
                              <p className="text-xs text-[#64748B]">
                                {m.roleTitle} · {m.section} {m.affiliation ? `· ${m.affiliation}` : ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove ${m.name}`}
                              onClick={async () => {
                                await deleteBoardMember(m.id);
                                flashNotice('Board member removed.');
                              }}
                              className="p-1.5 text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 5. Users, Authors, Reviewers & Editors RBAC Management (Owner-Exclusive Admin Lock) */}
              {adminSubTab === 'users' && (
                <div className="bg-white border border-[#E6E3DA] p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-5 h-5 text-[#8B6914]" />
                      <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                        Author, Reviewer &amp; Editor Role Management
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-[#8B6914] bg-[#F4F3EE] border border-[#C5A34E] px-2.5 py-1">
                      Owner / Super Admin Role Locked Server-Side
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E6E3DA] text-[#64748B]">
                        <tr>
                          <th className="py-2.5 pr-4">Name</th>
                          <th className="py-2.5 pr-4">Email</th>
                          <th className="py-2.5 pr-4">Affiliation</th>
                          <th className="py-2.5 pr-4">Current Role</th>
                          <th className="py-2.5">Portal Permission</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6E3DA]">
                        {usersList.map((u) => {
                          const isOwnerRow = u.role === 'owner';
                          const assignableRole: 'author' | 'reviewer' | 'editor' =
                            u.role === 'editor' || u.role === 'reviewer' ? u.role : 'author';
                          return (
                            <tr key={u.uid}>
                              <td className="py-3 pr-4 font-medium text-[#0B1F3A]">{u.displayName}</td>
                              <td className="py-3 pr-4 font-mono">{u.email}</td>
                              <td className="py-3 pr-4">{u.affiliation || '—'}</td>
                              <td className="py-3 pr-4 uppercase font-mono text-[#8B6914]">
                                {isOwnerRow ? 'OWNER (ADMIN)' : u.role}
                              </td>
                              <td className="py-3">
                                {isOwnerRow ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0B1F3A] text-white text-[11px] font-medium">
                                    <ShieldCheck className="w-3.5 h-3.5 text-[#C5A34E]" />
                                    Owner · Exclusive Admin
                                  </span>
                                ) : (
                                  <select
                                    value={assignableRole}
                                    onChange={async (e) => {
                                      await assignStaffRole(
                                        u,
                                        e.target.value as 'author' | 'reviewer' | 'editor',
                                        u.researchInterests || []
                                      );
                                      flashNotice(`Portal permission updated for ${u.displayName}.`);
                                    }}
                                    className="px-2.5 py-1.5 border border-[#D9D5C9] bg-white text-xs"
                                  >
                                    <option value="author">Author (Standard)</option>
                                    <option value="reviewer">Peer Reviewer (Permitted)</option>
                                    <option value="editor">Editor (Permitted)</option>
                                  </select>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 6. Website Content, Configurable ISSN & Founder Profile */}
              {adminSubTab === 'content' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await saveJournalSettings(settingsForm);
                    flashNotice('Journal settings, ISSN, and Founder profile updated.');
                  }}
                  className="bg-white border border-[#E6E3DA] p-6 space-y-5 max-w-3xl"
                >
                  <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold border-b border-[#E6E3DA] pb-3">
                    Configurable ISSN, Call for Papers &amp; Founder Profile
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Official ISSN (Keep &ldquo;To be assigned&rdquo; until allocated)
                      </label>
                      <input
                        type="text"
                        value={settingsForm.issn}
                        onChange={(e) => setSettingsForm({ ...settingsForm, issn: e.target.value })}
                        className="w-full px-3 py-2 border border-[#D9D5C9] text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Editorial Contact Email</label>
                      <input
                        type="email"
                        value={settingsForm.contactEmail}
                        onChange={(e) => setSettingsForm({ ...settingsForm, contactEmail: e.target.value })}
                        className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">Call for Papers Title</label>
                    <input
                      type="text"
                      value={settingsForm.callForPapersTitle}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, callForPapersTitle: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Call for Papers Deadline / Schedule</label>
                    <input
                      type="text"
                      value={settingsForm.callForPapersDeadline}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, callForPapersDeadline: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Founder Biography (Kunal Koko)</label>
                    <textarea
                      rows={4}
                      value={settingsForm.founderBio}
                      onChange={(e) => setSettingsForm({ ...settingsForm, founderBio: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Founder Academic Background</label>
                    <textarea
                      rows={2}
                      value={settingsForm.founderAcademicBackground}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, founderAcademicBackground: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Founder Author Profile Link</label>
                    <input
                      type="url"
                      value={settingsForm.founderProfileUrl}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, founderProfileUrl: e.target.value })
                      }
                      placeholder="https://..."
                      className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                    />
                  </div>

                  <div className="pt-4 border-t border-[#E6E3DA] space-y-4">
                    <div>
                      <h4 className="font-serif text-lg text-[#0B1F3A] font-semibold">
                        Payment Options Configuration (Optional External Platform Service — ₹399)
                      </h4>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        JNLR website publication remains free (₹0). Enter your official UPI ID below
                        to activate live scannable UPI QR codes and direct UPI app links on the
                        payment checkout step.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Beneficiary / Payee Name
                        </label>
                        <input
                          type="text"
                          value={settingsForm.paymentBeneficiaryName || ''}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              paymentBeneficiaryName: e.target.value,
                            })
                          }
                          placeholder="Koko Legal Publications"
                          className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          Official UPI ID (Activates Live ₹399 QR Code)
                        </label>
                        <input
                          type="text"
                          value={settingsForm.paymentUpiId || ''}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, paymentUpiId: e.target.value })
                          }
                          placeholder="e.g., kokolegal@upi"
                          className="w-full px-3 py-2 border border-[#D9D5C9] text-xs font-mono"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Bank Transfer Details (Optional — Account Name, Number, IFSC, Bank)
                      </label>
                      <textarea
                        rows={3}
                        value={settingsForm.paymentBankDetails || ''}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, paymentBankDetails: e.target.value })
                        }
                        placeholder="Account Name: Koko Legal Publications&#10;Account Number: ...&#10;IFSC Code: ...&#10;Bank & Branch: ..."
                        className="w-full px-3 py-2 border border-[#D9D5C9] text-xs font-mono"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50]"
                  >
                    Save Website &amp; Payment Configuration
                  </button>
                </form>
              )}

              {/* 7. Inquiries & Editorial Applications */}
              {adminSubTab === 'inquiries' && (
                <div className="bg-white border border-[#E6E3DA] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                      Contact Inquiries &amp; Editorial/Reviewer Applications
                    </h3>
                    <span className="text-xs text-[#64748B]">
                      Forwarded directly to{' '}
                      <strong className="font-mono text-[#0B1F3A]">kunal2005singhh@gmail.com</strong>
                    </span>
                  </div>
                  {inquiries.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No inquiries received yet.</p>
                  ) : (
                    <div className="divide-y divide-[#E6E3DA]">
                      {inquiries.map((inq) => (
                        <div key={inq.id} className="py-4 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-[#0B1F3A]">
                              {inq.subject}{' '}
                              <span className="text-xs font-normal text-[#8B6914]">
                                ({inq.inquiryType})
                              </span>
                            </p>
                            <div className="flex items-center gap-2">
                              <a
                                href={`mailto:${encodeURIComponent(inq.email)}?subject=${encodeURIComponent(`Re: ${inq.subject}`)}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#0B1F3A] text-[#0B1F3A] text-xs font-medium hover:bg-[#F4F3EE]"
                              >
                                <Mail className="w-3 h-3" aria-hidden="true" />
                                Reply via Email
                              </a>
                              <select
                                value={inq.status}
                                onChange={async (e) => {
                                  await updateInquiryStatus(
                                    inq.id,
                                    e.target.value as 'New' | 'Reviewed' | 'Responded'
                                  );
                                  flashNotice('Inquiry status updated.');
                                }}
                                className="px-2.5 py-1 border border-[#D9D5C9] text-xs bg-white"
                              >
                                <option value="New">New</option>
                                <option value="Reviewed">Reviewed</option>
                                <option value="Responded">Responded</option>
                              </select>
                            </div>
                          </div>
                          <p className="text-xs text-[#64748B]">
                            From: {inq.name} ({inq.email})
                          </p>
                          <p className="text-xs text-[#334155] leading-relaxed whitespace-pre-line">
                            {inq.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 8. Email Notifications Audit Log */}
              {adminSubTab === 'emails' && (
                <div className="bg-white border border-[#E6E3DA] p-6 space-y-4">
                  <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                    Automated Email Notification Log ({notifications.length})
                  </h3>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No automated emails dispatched yet.</p>
                  ) : (
                    <div className="divide-y divide-[#E6E3DA]">
                      {notifications.map((n) => (
                        <div key={n.id} className="py-3 space-y-1 text-xs">
                          <p className="font-semibold text-[#0B1F3A]">{n.subject}</p>
                          <p className="font-mono text-[#64748B]">
                            Recipient: {n.recipientEmail} · Event: {n.eventType} · Ref: {n.trackingId}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
        </div>
      )}

      {/* =====================================================================
          TAB 5: SEPARATE VISIBILITY ORDERS ADMIN DASHBOARD (STRICTLY OWNER-ONLY)
         ===================================================================== */}
      {activeTab === 'visibility-admin' && isAdmin && (
        <div className="space-y-6">
          <div className="space-y-6">
              <div className="bg-[#F4F3EE] border border-[#E6E3DA] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-widest text-[#8B6914] font-semibold">
                    Separate Administrative Console · Koko Legal Publications
                  </p>
                  <h2 className="font-serif text-2xl text-[#0B1F3A] font-semibold">
                    Research Visibility Assistance Orders Dashboard
                  </h2>
                  <p className="text-xs text-[#475569] max-w-2xl">
                    Verify ₹399 payment references, review uploaded PDF manuscript metadata and
                    abstracts, record platform links (SSRN, Academia.edu, Google Scholar readiness),
                    and dispatch status updates to authors. Completely separate from JNLR peer review.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50] shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Orders JSON
                </button>
              </div>

              {/* KPI Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Service Orders', value: visibilityOrders.length },
                  {
                    label: 'Pending Payment Verification',
                    value: visibilityOrders.filter((o) => o.paymentStatus === 'Pending Verification')
                      .length,
                  },
                  {
                    label: 'Verified / Paid Orders',
                    value: visibilityOrders.filter((o) => o.paymentStatus === 'Verified / Paid')
                      .length,
                  },
                  {
                    label: 'Completed Orders',
                    value: visibilityOrders.filter((o) => o.completionStatus === 'Completed')
                      .length,
                  },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white border border-[#E6E3DA] p-5">
                    <p className="text-xs text-[#64748B]">{kpi.label}</p>
                    <p className="font-serif text-3xl text-[#0B1F3A] font-semibold mt-1 tabular-nums">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Filters */}
              <div className="bg-white border border-[#E6E3DA] p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="search"
                  value={visSearch}
                  onChange={(e) => setVisSearch(e.target.value)}
                  placeholder="Search order ref, author, paper title, or UTR..."
                  aria-label="Filter visibility orders"
                  className="px-3 py-2 border border-[#D9D5C9] text-xs text-[#0F1B2D] focus:outline-none focus:border-[#0B1F3A]"
                />
                <select
                  value={visPaymentFilter}
                  onChange={(e) =>
                    setVisPaymentFilter(e.target.value as 'All' | VisibilityPaymentStatus)
                  }
                  aria-label="Filter by payment status"
                  className="px-3 py-2 border border-[#D9D5C9] text-xs bg-white"
                >
                  <option value="All">All Payment Statuses</option>
                  {VISIBILITY_PAYMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      Payment: {st}
                    </option>
                  ))}
                </select>
                <select
                  value={visCompletionFilter}
                  onChange={(e) =>
                    setVisCompletionFilter(e.target.value as 'All' | VisibilityCompletionStatus)
                  }
                  aria-label="Filter by completion status"
                  className="px-3 py-2 border border-[#D9D5C9] text-xs bg-white"
                >
                  <option value="All">All Completion Statuses</option>
                  {VISIBILITY_COMPLETION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      Completion: {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* Orders List */}
              {filteredVisibilityOrders.length === 0 ? (
                <div className="bg-white border border-[#E6E3DA] p-10 text-center text-sm text-[#64748B]">
                  No Research Visibility Assistance orders match the current filter.
                </div>
              ) : (
                <div className="space-y-5">
                  {filteredVisibilityOrders.map((order) => {
                    const paymentVal = visPaymentDraft[order.id] ?? order.paymentStatus;
                    const completionVal = visCompletionDraft[order.id] ?? order.completionStatus;
                    const linksVal = visLinksDraft[order.id] ?? order.platformLinks;
                    const notesVal = visNotesDraft[order.id] ?? order.adminNotes;

                    return (
                      <div
                        key={order.id}
                        className="bg-white border border-[#E6E3DA] p-6 space-y-5"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-[#E6E3DA] pb-4">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                              <span className="font-mono font-semibold text-[#8B6914]">
                                {order.orderRef}
                              </span>
                              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                              <span className="font-mono text-[#0B1F3A] font-medium">
                                ₹{order.serviceFeeInr}
                              </span>
                              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                              <span className="text-[#475569]">
                                Payment: <strong className="text-[#0B1F3A]">{order.paymentStatus}</strong>
                              </span>
                              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                              <span className="text-[#475569]">
                                Status: <strong className="text-[#8B6914]">{order.completionStatus}</strong>
                              </span>
                            </div>
                            <h3 className="font-serif text-xl text-[#0B1F3A] font-semibold">
                              {order.paperTitle}
                            </h3>
                            <p className="text-xs text-[#475569]">
                              Author: <strong className="text-[#0B1F3A]">{order.authorName}</strong>{' '}
                              ({order.authorEmail}) · Tel:{' '}
                              <span className="font-mono">{order.contactNumber}</span>
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={async () => {
                              await deleteVisibilityOrder(order.id);
                              flashNotice(`Order ${order.orderRef} deleted.`);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-xs text-red-700 hover:bg-red-50 shrink-0 self-start"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>

                        {/* Uploaded Paper, Platforms & Payment Audit */}
                        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs bg-[#FBFBF9] border border-[#E6E3DA] p-4">
                          <div>
                            <dt className="uppercase tracking-wider text-[#64748B] font-semibold">
                              Uploaded Research Paper (PDF)
                            </dt>
                            <dd className="font-mono text-[#0B1F3A] mt-1 break-all">
                              {order.pdfFileName} ({formatBytes(order.pdfFileSizeBytes)})
                            </dd>
                          </div>
                          <div>
                            <dt className="uppercase tracking-wider text-[#64748B] font-semibold">
                              Preferred Platforms
                            </dt>
                            <dd className="text-[#0B1F3A] mt-1">
                              {order.preferredPlatforms.join(' · ')}
                            </dd>
                          </div>
                          <div>
                            <dt className="uppercase tracking-wider text-[#64748B] font-semibold">
                              Payment UTR / Reference
                            </dt>
                            <dd className="font-mono text-[#0B1F3A] mt-1 break-all">
                              {order.paymentReference}
                            </dd>
                            <dd className="text-[11px] text-[#64748B] mt-0.5">
                              Consent: {order.authorConsent ? 'Verified' : 'Missing'} · Payment
                              Declared: {order.paymentConfirmed ? 'Yes' : 'No'}
                            </dd>
                          </div>
                        </dl>

                        <div className="space-y-1">
                          <p className="text-xs uppercase tracking-wider text-[#64748B] font-semibold">
                            Abstract
                          </p>
                          <p className="text-xs text-[#334155] leading-relaxed">{order.abstract}</p>
                        </div>

                        {/* Status Management Controls */}
                        <div className="border-t border-[#E6E3DA] pt-4 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label
                                htmlFor={`vis-pay-${order.id}`}
                                className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                              >
                                Payment Status
                              </label>
                              <select
                                id={`vis-pay-${order.id}`}
                                value={paymentVal}
                                onChange={(e) =>
                                  setVisPaymentDraft((prev) => ({
                                    ...prev,
                                    [order.id]: e.target.value as VisibilityPaymentStatus,
                                  }))
                                }
                                className="w-full px-3 py-2 border border-[#D9D5C9] text-xs bg-white"
                              >
                                {VISIBILITY_PAYMENT_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label
                                htmlFor={`vis-comp-${order.id}`}
                                className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                              >
                                Completion Status
                              </label>
                              <select
                                id={`vis-comp-${order.id}`}
                                value={completionVal}
                                onChange={(e) =>
                                  setVisCompletionDraft((prev) => ({
                                    ...prev,
                                    [order.id]: e.target.value as VisibilityCompletionStatus,
                                  }))
                                }
                                className="w-full px-3 py-2 border border-[#D9D5C9] text-xs bg-white"
                              >
                                {VISIBILITY_COMPLETION_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label
                                htmlFor={`vis-links-${order.id}`}
                                className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                              >
                                Platform Links &amp; Submission Confirmations
                              </label>
                              <textarea
                                id={`vis-links-${order.id}`}
                                rows={2}
                                value={linksVal}
                                onChange={(e) =>
                                  setVisLinksDraft((prev) => ({
                                    ...prev,
                                    [order.id]: e.target.value,
                                  }))
                                }
                                placeholder="SSRN confirmation ID / Academia.edu link / Scholar readiness check..."
                                className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`vis-notes-${order.id}`}
                                className="block text-xs font-semibold text-[#0B1F3A] mb-1"
                              >
                                Support Desk Notes for Author
                              </label>
                              <textarea
                                id={`vis-notes-${order.id}`}
                                rows={2}
                                value={notesVal}
                                onChange={(e) =>
                                  setVisNotesDraft((prev) => ({
                                    ...prev,
                                    [order.id]: e.target.value,
                                  }))
                                }
                                placeholder="Metadata guidance, profile update instructions, or status remarks..."
                                className="w-full px-3 py-2 border border-[#D9D5C9] text-xs"
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={async () => {
                              await updateVisibilityOrder(order.id, {
                                paymentStatus: paymentVal,
                                completionStatus: completionVal,
                                platformLinks: linksVal,
                                adminNotes: notesVal,
                              });
                              flashNotice(
                                `Updated ${order.orderRef} (${paymentVal} / ${completionVal}) and logged author notice.`
                              );
                            }}
                            className="px-5 py-2 bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#132C50]"
                          >
                            Save Status &amp; Notify Author
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
        </div>
      )}
      <AuthorAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        heading="Sign In or Register — JNLR Account"
        description="Sign in with a 6-digit email verification code or register with email & password to track submissions and manage your author profile."
      />
    </div>
  );
}
