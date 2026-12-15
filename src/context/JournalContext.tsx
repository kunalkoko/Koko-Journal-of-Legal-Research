import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_JOURNAL_SETTINGS,
  DEMO_INAUGURAL_ISSUE,
  DEMO_SPECIMEN_BLOG_POSTS,
  DEMO_SPECIMEN_PUBLICATIONS,
} from '../data/journalContent';
import {
  type AccountStatus,
  type AuditLogEntry,
  type BlindReview,
  type BlogPost,
  type BlogPostFormInput,
  type BoardMember,
  type ContactInquiry,
  type EditorAccessRequest,
  type EditorAccessRequestInput,
  type EditorPermission,
  type EmailDispatchLog,
  type EmailNotification,
  type FounderNotificationSettings,
  type JournalIssue,
  type JournalSettings,
  type Manuscript,
  type ManuscriptFormInput,
  type ManuscriptMessage,
  type ManuscriptStatus,
  type Publication,
  type PublishManuscriptParams,
  type ReviewRecommendation,
  type StaffMember,
  type UserProfile,
  type UserRole,
  type VisibilityCompletionStatus,
  type VisibilityOrder,
  type VisibilityOrderFormInput,
  type VisibilityPaymentStatus,
  type WebsiteAnnouncement,
} from '../utils/journalLogic';
import {
  OFFICIAL_INQUIRY_EMAIL,
  sendInquiryEmailDirect,
} from '../utils/inquiryMailer';
import { downloadPublicationPdf } from '../utils/pdfExport';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  role: UserRole;
  editorPermissions?: EditorPermission[];
  accountStatus?: AccountStatus;
}

export interface OtpRequestResult {
  ok: boolean;
  isNewAccount?: boolean;
  smtpConfigured: boolean;
  emailSent: boolean;
  expiresInMinutes: number;
  previewCode?: string;
}

export interface OwnerStatusResult {
  configured: boolean;
  envManaged: boolean;
}

export interface PublicApplicationTrackResult {
  trackingRef: string;
  applicantName: string;
  requestedRole: string;
  assignedPermissions: EditorPermission[];
  status: string;
  reviewNote: string;
  awaitingActivation: boolean;
  activatedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface EditorActivationPreview {
  valid: boolean;
  trackingRef: string;
  applicantName: string;
  applicantEmail: string;
  assignedRole: string;
  assignedPermissions: EditorPermission[];
}

interface JournalContextValue {
  user: AuthUser | null;
  authReady: boolean;
  smtpConfigured: boolean;
  userProfile: UserProfile | null;
  effectiveRole: UserRole;
  editorPermissions: EditorPermission[];
  isAdmin: boolean;
  isManagingEditor: boolean;
  isEditor: boolean;
  isReviewer: boolean;
  loadingPublic: boolean;
  loadingWorkspace: boolean;
  settings: JournalSettings;
  boardMembers: BoardMember[];
  issues: JournalIssue[];
  publications: Publication[];
  blogPosts: BlogPost[];
  allIssuesIncludingDemo: JournalIssue[];
  allPublicationsIncludingDemo: Publication[];
  allBlogPostsIncludingDemo: BlogPost[];
  manuscripts: Manuscript[];
  blindReviews: BlindReview[];
  messages: ManuscriptMessage[];
  notifications: EmailNotification[];
  usersList: UserProfile[];
  staffList: StaffMember[];
  editorAccessRequests: EditorAccessRequest[];
  inquiries: ContactInquiry[];
  visibilityOrders: VisibilityOrder[];
  subscriberCount: number;
  announcements: WebsiteAnnouncement[];
  allAnnouncements: WebsiteAnnouncement[];
  auditLogs: AuditLogEntry[];
  emailDispatchLogs: EmailDispatchLog[];
  founderNotificationSettings: FounderNotificationSettings | null;
  requestEmailOtp: (params: {
    email: string;
    fullName?: string;
    publisherBio?: string;
  }) => Promise<OtpRequestResult>;
  verifyEmailOtp: (params: { email: string; code: string }) => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  registerEmailAccount: (params: {
    fullName: string;
    email: string;
    password: string;
    publisherBio?: string;
  }) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<OtpRequestResult>;
  confirmPasswordReset: (params: {
    email: string;
    code: string;
    newPassword: string;
  }) => Promise<void>;
  getOwnerStatus: () => Promise<OwnerStatusResult>;
  setupOwnerAccount: (params: {
    email: string;
    displayName: string;
    password: string;
  }) => Promise<void>;
  loginOwnerAccount: (params: { email: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
  refreshPublicData: () => Promise<void>;
  refreshWorkspaceData: () => Promise<void>;
  saveUserProfile: (updates: Partial<UserProfile>) => Promise<void>;
  submitManuscript: (
    input: ManuscriptFormInput,
    options?: { syncBioToProfile?: boolean; file?: File | null }
  ) => Promise<{ manuscript: Manuscript; ackEmail: EmailNotification; savedToCloud: boolean }>;
  resubmitRevision: (
    manuscriptId: string,
    fileName: string,
    fileSizeBytes: number,
    contentText: string,
    file?: File | null
  ) => Promise<void>;
  downloadManuscriptFile: (manuscriptId: string, fallbackFileName: string) => Promise<void>;
  downloadPublishedPaperFile: (paper: Publication) => Promise<void>;
  updateManuscriptStatus: (
    manuscriptId: string,
    status: ManuscriptStatus,
    editorialNotes: string
  ) => Promise<void>;
  assignBlindReviewer: (manuscript: Manuscript, reviewerUid: string) => Promise<void>;
  submitBlindReview: (
    reviewId: string,
    recommendation: ReviewRecommendation,
    commentsForAuthor: string,
    confidentialCommentsForEditor: string
  ) => Promise<void>;
  sendManuscriptMessage: (manuscript: Manuscript, body: string) => Promise<void>;
  publishManuscriptAsPublication: (
    manuscript: Manuscript,
    params?: PublishManuscriptParams
  ) => Promise<Publication>;
  createPublication: (
    pub: Omit<Publication, 'id' | 'createdAt' | 'updatedAt'>,
    file?: File | null
  ) => Promise<Publication>;
  deletePublication: (pubId: string) => Promise<void>;
  createBlogPost: (input: BlogPostFormInput) => Promise<BlogPost>;
  updateBlogPost: (postId: string, input: BlogPostFormInput) => Promise<void>;
  deleteBlogPost: (postId: string) => Promise<void>;
  createIssue: (issue: Omit<JournalIssue, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateIssueStatus: (
    issueId: string,
    status: 'forthcoming' | 'current' | 'archived'
  ) => Promise<void>;
  addBoardMember: (member: Omit<BoardMember, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  deleteBoardMember: (memberId: string) => Promise<void>;
  saveJournalSettings: (nextSettings: JournalSettings) => Promise<void>;
  assignStaffRole: (
    targetUser: UserProfile,
    role: Exclude<UserRole, 'owner'>,
    expertise: string[]
  ) => Promise<void>;
  submitEditorAccessRequest: (input: EditorAccessRequestInput) => Promise<{
    request: EditorAccessRequest;
    emailDelivered: boolean;
    activationRequired: boolean;
    savedToCloud: boolean;
  }>;
  reviewEditorAccessRequest: (
    request: EditorAccessRequest,
    decision: 'Approved' | 'Declined' | 'Revoked',
    reviewNote?: string
  ) => Promise<void>;
  // New Founder Control, Editor Workflow & Editorial Application APIs
  submitPublicEditorialApplication: (
    input: EditorAccessRequestInput & { qualifications: string; experience: string },
    cvFile?: File | null
  ) => Promise<{ application: EditorAccessRequest; trackingRef: string; founderEmailSent: boolean }>;
  trackEditorialApplication: (
    trackingRef: string,
    email: string
  ) => Promise<PublicApplicationTrackResult>;
  downloadApplicationCv: (applicationId: string, fallbackFileName: string) => Promise<void>;
  decideEditorialApplication: (params: {
    applicationId: string;
    decision: 'Approved' | 'Rejected' | 'More Info Requested' | 'Revoked';
    assignedRole?: 'managing_editor' | 'editor' | 'reviewer';
    permissions?: EditorPermission[];
    reviewNote?: string;
  }) => Promise<{ application: EditorAccessRequest; activationTokenPreview?: string }>;
  verifyEditorActivationToken: (token: string) => Promise<EditorActivationPreview>;
  completeEditorActivation: (params: { token: string; password: string }) => Promise<void>;
  updateUserPermissions: (params: {
    uid: string;
    role: 'author' | 'reviewer' | 'editor' | 'managing_editor';
    permissions: EditorPermission[];
    expertise?: string[];
  }) => Promise<void>;
  updateUserAccountStatus: (params: {
    uid: string;
    accountStatus: AccountStatus;
    reason?: string;
  }) => Promise<void>;
  acceptEditorialResponsibility: (manuscriptId: string) => Promise<void>;
  editorReviewManuscript: (params: {
    manuscriptId: string;
    action:
      | 'recommend_accept'
      | 'recommend_revision'
      | 'recommend_reject'
      | 'forward_to_founder'
      | 'add_comment';
    comments: string;
  }) => Promise<void>;
  editorReviewBlog: (params: {
    postId: string;
    action: 'recommend_accept' | 'recommend_revision' | 'recommend_reject' | 'forward_to_founder';
    comments: string;
  }) => Promise<void>;
  founderApproveManuscript: (params: {
    manuscriptId: string;
    action:
      | 'approve_publish'
      | 'approve_schedule'
      | 'request_revision'
      | 'reject'
      | 'return_to_editor'
      | 'save_draft'
      | 'assign_editor';
    notes?: string;
    scheduledPublishAt?: string;
    assignedEditorUid?: string;
    issueId?: string;
    volume?: number;
    issueNumber?: number;
    pageRange?: string;
    doi?: string;
  }) => Promise<{ manuscript: Manuscript; publicationId?: string }>;
  founderApproveBlog: (params: {
    postId: string;
    action:
      | 'approve_publish'
      | 'approve_schedule'
      | 'request_revision'
      | 'reject'
      | 'return_to_editor'
      | 'save_draft';
    notes?: string;
    scheduledPublishAt?: string;
  }) => Promise<void>;
  createAnnouncement: (params: {
    title: string;
    message: string;
    linkRoute?: string;
    action: 'approve_publish' | 'approve_schedule' | 'save_draft';
    scheduledPublishAt?: string;
  }) => Promise<void>;
  approveAnnouncement: (params: {
    id: string;
    action: 'approve_publish' | 'approve_schedule' | 'reject' | 'save_draft';
    scheduledPublishAt?: string;
  }) => Promise<void>;
  deleteAnnouncement: (id: string) => Promise<void>;
  saveFounderNotificationSettings: (
    next: Partial<FounderNotificationSettings>
  ) => Promise<FounderNotificationSettings>;
  subscribeNewsletter: (email: string) => Promise<void>;
  submitContactInquiry: (data: {
    name: string;
    email: string;
    inquiryType: ContactInquiry['inquiryType'];
    subject: string;
    message: string;
  }) => Promise<{
    inquiryId: string;
    recipientEmail: string;
    emailDelivered: boolean;
    activationRequired: boolean;
    savedToCloud: boolean;
  }>;
  updateInquiryStatus: (inquiryId: string, status: ContactInquiry['status']) => Promise<void>;
  submitVisibilityOrder: (
    input: VisibilityOrderFormInput,
    file?: File | null
  ) => Promise<{ order: VisibilityOrder; ackEmail: EmailNotification; savedToCloud: boolean }>;
  updateVisibilityOrder: (
    orderId: string,
    updates: {
      paymentStatus: VisibilityPaymentStatus;
      completionStatus: VisibilityCompletionStatus;
      platformLinks: string;
      adminNotes: string;
    }
  ) => Promise<void>;
  deleteVisibilityOrder: (orderId: string) => Promise<void>;
  exportBackupJson: () => string;
}

const JournalContext = createContext<JournalContextValue | null>(null);

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function JournalProvider({ children }: { children: React.ReactNode }) {
  // Bearer session token is kept strictly in memory (never localStorage or sessionStorage)
  const tokenRef = useRef<string>('');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [loadingPublic, setLoadingPublic] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const [settings, setSettings] = useState<JournalSettings>(DEFAULT_JOURNAL_SETTINGS);
  const [boardMembers, setBoardMembers] = useState<BoardMember[]>([]);
  const [issues, setIssues] = useState<JournalIssue[]>([]);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);

  const [manuscripts, setManuscripts] = useState<Manuscript[]>([]);
  const [blindReviews, setBlindReviews] = useState<BlindReview[]>([]);
  const [messages, setMessages] = useState<ManuscriptMessage[]>([]);
  const [notifications, setNotifications] = useState<EmailNotification[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [editorAccessRequests, setEditorAccessRequests] = useState<EditorAccessRequest[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [visibilityOrders, setVisibilityOrders] = useState<VisibilityOrder[]>([]);
  const [subscriberCount, setSubscriberCount] = useState(0);
  const [announcements, setAnnouncements] = useState<WebsiteAnnouncement[]>([]);
  const [allAnnouncements, setAllAnnouncements] = useState<WebsiteAnnouncement[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [emailDispatchLogs, setEmailDispatchLogs] = useState<EmailDispatchLog[]>([]);
  const [founderNotificationSettings, setFounderNotificationSettings] =
    useState<FounderNotificationSettings | null>(null);

  const effectiveRole: UserRole = user?.role || 'author';
  const editorPermissions: EditorPermission[] = useMemo(
    () => user?.editorPermissions || userProfile?.editorPermissions || [],
    [user?.editorPermissions, userProfile?.editorPermissions]
  );
  const isAdmin = effectiveRole === 'owner';
  const isManagingEditor = effectiveRole === 'managing_editor';
  const isEditor =
    effectiveRole === 'owner' || effectiveRole === 'managing_editor' || effectiveRole === 'editor';
  const isReviewer = effectiveRole === 'reviewer';

  const apiFetch = useCallback(async <T,>(url: string, init: RequestInit = {}): Promise<T> => {
    const headers = new Headers(init.headers);
    if (tokenRef.current) {
      headers.set('Authorization', `Bearer ${tokenRef.current}`);
    }
    if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(url, { ...init, headers });
    const text = await res.text();
    let payload: Record<string, unknown> = {};
    try {
      payload = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      payload = {};
    }

    if (!res.ok) {
      const msg =
        typeof payload.error === 'string' && payload.error.trim()
          ? payload.error
          : `Request failed (${res.status}).`;
      throw new Error(msg);
    }

    return payload as T;
  }, []);

  const refreshPublicData = useCallback(async () => {
    setLoadingPublic(true);
    try {
      const data = await apiFetch<{
        settings: JournalSettings;
        boardMembers: BoardMember[];
        issues: JournalIssue[];
        publications: Publication[];
        blogPosts: BlogPost[];
        announcements?: WebsiteAnnouncement[];
      }>('/api/public/catalog');

      if (data.settings) {
        setSettings({ ...DEFAULT_JOURNAL_SETTINGS, ...data.settings });
      }
      setBoardMembers(data.boardMembers || []);
      setIssues(data.issues || []);
      setPublications(data.publications || []);
      setAnnouncements(data.announcements || []);
      setBlogPosts((prev) => {
        const published = data.blogPosts || [];
        const nonPublished = prev.filter((p) => p.status !== 'Published');
        const seen = new Set(published.map((p) => p.id));
        return [...published, ...nonPublished.filter((d) => !seen.has(d.id))];
      });
    } catch (err) {
      console.warn('Public catalog refresh failed:', err);
    } finally {
      setLoadingPublic(false);
    }
  }, [apiFetch]);

  const refreshWorkspaceData = useCallback(async () => {
    if (!tokenRef.current) return;
    setLoadingWorkspace(true);
    try {
      const data = await apiFetch<{
        manuscripts: Manuscript[];
        blindReviews: BlindReview[];
        messages: ManuscriptMessage[];
        notifications: EmailNotification[];
        staffList: StaffMember[];
        inquiries: ContactInquiry[];
        blogPosts: BlogPost[];
        usersList: UserProfile[];
        subscriberCount: number;
        visibilityOrders: VisibilityOrder[];
        editorAccessRequests: EditorAccessRequest[];
        auditLogs?: AuditLogEntry[];
        emailDispatchLogs?: EmailDispatchLog[];
        announcements?: WebsiteAnnouncement[];
        founderNotificationSettings?: FounderNotificationSettings | null;
      }>('/api/workspace');

      setManuscripts(data.manuscripts || []);
      setBlindReviews(data.blindReviews || []);
      setMessages(data.messages || []);
      setNotifications(data.notifications || []);
      setStaffList(data.staffList || []);
      setInquiries(data.inquiries || []);
      setBlogPosts(data.blogPosts || []);
      setUsersList(data.usersList || []);
      setSubscriberCount(Number(data.subscriberCount) || 0);
      setVisibilityOrders(data.visibilityOrders || []);
      setEditorAccessRequests(data.editorAccessRequests || []);
      setAuditLogs(data.auditLogs || []);
      setEmailDispatchLogs(data.emailDispatchLogs || []);
      setAllAnnouncements(data.announcements || []);
      setFounderNotificationSettings(data.founderNotificationSettings || null);
    } catch (err) {
      console.warn('Workspace refresh failed:', err);
    } finally {
      setLoadingWorkspace(false);
    }
  }, [apiFetch]);

  const applyAuthenticatedSession = useCallback(
    async (payload: {
      token: string;
      user: AuthUser;
      profile: UserProfile;
      smtpConfigured?: boolean;
    }) => {
      tokenRef.current = payload.token;
      setUser(payload.user);
      setUserProfile(payload.profile);
      if (typeof payload.smtpConfigured === 'boolean') {
        setSmtpConfigured(payload.smtpConfigured);
      }
      setAuthReady(true);
      await refreshWorkspaceData();
    },
    [refreshWorkspaceData]
  );

  // Initial load: fetch public catalog & auth status
  useEffect(() => {
    let active = true;
    (async () => {
      await refreshPublicData();
      try {
        const me = await apiFetch<{
          user: AuthUser | null;
          profile: UserProfile | null;
          smtpConfigured: boolean;
        }>('/api/auth/me');
        if (!active) return;
        setSmtpConfigured(Boolean(me.smtpConfigured));
        setUser(me.user);
        setUserProfile(me.profile);
      } catch {
        // Unauthenticated initial state
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [apiFetch, refreshPublicData]);

  // Auth Actions
  const requestEmailOtp = useCallback(
    async (params: { email: string; fullName?: string; publisherBio?: string }) => {
      const res = await apiFetch<OtpRequestResult>('/api/auth/request-otp', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      setSmtpConfigured(Boolean(res.smtpConfigured));
      return res;
    },
    [apiFetch]
  );

  const verifyEmailOtp = useCallback(
    async (params: { email: string; code: string }) => {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        profile: UserProfile;
        smtpConfigured: boolean;
      }>('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      await applyAuthenticatedSession(res);
    },
    [apiFetch, applyAuthenticatedSession]
  );

  const registerEmailAccount = useCallback(
    async (params: {
      fullName: string;
      email: string;
      password: string;
      publisherBio?: string;
    }) => {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        profile: UserProfile;
        smtpConfigured: boolean;
      }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      await applyAuthenticatedSession(res);
    },
    [apiFetch, applyAuthenticatedSession]
  );

  const signInEmail = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        profile: UserProfile;
        smtpConfigured: boolean;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      await applyAuthenticatedSession(res);
    },
    [apiFetch, applyAuthenticatedSession]
  );

  const requestPasswordReset = useCallback(
    async (email: string) => {
      const res = await apiFetch<OtpRequestResult>('/api/auth/request-reset', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSmtpConfigured(Boolean(res.smtpConfigured));
      return res;
    },
    [apiFetch]
  );

  const confirmPasswordReset = useCallback(
    async (params: { email: string; code: string; newPassword: string }) => {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        profile: UserProfile;
        smtpConfigured: boolean;
      }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      await applyAuthenticatedSession(res);
    },
    [apiFetch, applyAuthenticatedSession]
  );

  const getOwnerStatus = useCallback(async () => {
    return apiFetch<OwnerStatusResult>('/api/owner/status');
  }, [apiFetch]);

  const setupOwnerAccount = useCallback(
    async (params: { email: string; displayName: string; password: string }) => {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        profile: UserProfile;
        smtpConfigured: boolean;
      }>('/api/owner/setup', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      await applyAuthenticatedSession(res);
    },
    [apiFetch, applyAuthenticatedSession]
  );

  const loginOwnerAccount = useCallback(
    async (params: { email: string; password: string }) => {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        profile: UserProfile;
        smtpConfigured: boolean;
      }>('/api/owner/login', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      await applyAuthenticatedSession(res);
    },
    [apiFetch, applyAuthenticatedSession]
  );

  const signOut = useCallback(async () => {
    try {
      if (tokenRef.current) {
        await apiFetch('/api/auth/logout', { method: 'POST' });
      }
    } catch {
      // Ignore logout network error
    }
    tokenRef.current = '';
    setUser(null);
    setUserProfile(null);
    setManuscripts([]);
    setBlindReviews([]);
    setMessages([]);
    setNotifications([]);
    setUsersList([]);
    setStaffList([]);
    setEditorAccessRequests([]);
    setInquiries([]);
    setVisibilityOrders([]);
    setSubscriberCount(0);
    setAuditLogs([]);
    setEmailDispatchLogs([]);
    setAllAnnouncements([]);
    setFounderNotificationSettings(null);
    await refreshPublicData();
  }, [apiFetch, refreshPublicData]);

  // Profile & Manuscripts
  const saveUserProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      const res = await apiFetch<{ profile: UserProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
      setUserProfile(res.profile);
      setUser((prev) =>
        prev ? { ...prev, displayName: res.profile.displayName } : prev
      );
      await refreshPublicData();
    },
    [apiFetch, refreshPublicData]
  );

  const submitManuscript = useCallback(
    async (
      input: ManuscriptFormInput,
      options?: { syncBioToProfile?: boolean; file?: File | null }
    ) => {
      if (!user) {
        throw new Error('Please sign in or register an author account before submitting a manuscript.');
      }
      const fd = new FormData();
      fd.append('authorName', input.authorName);
      fd.append('authorEmail', input.authorEmail);
      fd.append('affiliation', input.affiliation);
      fd.append('designation', input.designation);
      fd.append('coAuthors', input.coAuthors);
      fd.append('authorBio', input.authorBio || '');
      fd.append('title', input.title);
      fd.append('abstract', input.abstract);
      fd.append('keywordsText', input.keywordsText);
      fd.append('category', input.category);
      fd.append('submissionType', input.submissionType);
      fd.append('fileName', input.fileName);
      fd.append('fileSizeBytes', String(input.fileSizeBytes));
      fd.append('manuscriptContentText', input.manuscriptContentText);
      fd.append('originalityDeclared', String(input.originalityDeclared));
      fd.append('copyrightConsent', String(input.copyrightConsent));
      fd.append('spamAnswer', input.spamAnswer);
      fd.append('expectedSpamAnswer', input.expectedSpamAnswer);
      fd.append('honeypot', input.honeypot || '');
      fd.append('syncBioToProfile', String(options?.syncBioToProfile !== false));
      if (options?.file) {
        fd.append('file', options.file);
      }

      const res = await apiFetch<{
        manuscript: Manuscript;
        ackEmail: EmailNotification;
        savedToCloud: boolean;
      }>('/api/manuscripts', {
        method: 'POST',
        body: fd,
      });

      setManuscripts((prev) => [res.manuscript, ...prev]);
      setNotifications((prev) => [res.ackEmail, ...prev]);
      if (options?.syncBioToProfile !== false) {
        setUserProfile((prev) =>
          prev
            ? {
                ...prev,
                affiliation: prev.affiliation || res.manuscript.affiliation,
                designation: prev.designation || res.manuscript.designation,
                bio: res.manuscript.authorBio || prev.bio,
              }
            : prev
        );
      }
      return res;
    },
    [user, apiFetch]
  );

  const resubmitRevision = useCallback(
    async (
      manuscriptId: string,
      fileName: string,
      fileSizeBytes: number,
      contentText: string,
      file?: File | null
    ) => {
      const fd = new FormData();
      fd.append('fileName', fileName);
      fd.append('fileSizeBytes', String(fileSizeBytes));
      fd.append('contentText', contentText);
      if (file) {
        fd.append('file', file);
      }

      const res = await apiFetch<{ manuscript: Manuscript }>(
        `/api/manuscripts/${encodeURIComponent(manuscriptId)}/revise`,
        {
          method: 'POST',
          body: fd,
        }
      );

      setManuscripts((prev) =>
        prev.map((m) => (m.id === manuscriptId ? res.manuscript : m))
      );
    },
    [apiFetch]
  );

  const downloadManuscriptFile = useCallback(
    async (manuscriptId: string, fallbackFileName: string) => {
      const headers = new Headers();
      if (tokenRef.current) {
        headers.set('Authorization', `Bearer ${tokenRef.current}`);
      }
      const res = await fetch(`/api/manuscripts/${encodeURIComponent(manuscriptId)}/file`, {
        headers,
      });
      if (!res.ok) {
        const text = await res.text();
        let message = 'Unable to download manuscript file.';
        try {
          const parsed = JSON.parse(text) as { error?: string };
          if (parsed.error) message = parsed.error;
        } catch {
          // Ignore
        }
        throw new Error(message);
      }
      const blob = await res.blob();
      triggerBlobDownload(blob, fallbackFileName || 'manuscript.pdf');
    },
    []
  );

  const downloadPublishedPaperFile = useCallback(
    async (paper: Publication) => {
      if (paper.uploadedFileName && !paper.isDemo) {
        try {
          const res = await fetch(`/api/publications/${encodeURIComponent(paper.id)}/file`);
          if (res.ok) {
            const blob = await res.blob();
            triggerBlobDownload(blob, paper.uploadedFileName);
            return;
          }
        } catch {
          // Fall back to formatted offprint if network fails
        }
      }
      downloadPublicationPdf(paper, settings.issn);
    },
    [settings.issn]
  );

  // Editorial & Peer Review Actions
  const publishManuscriptAsPublication = useCallback(
    async (manuscript: Manuscript, params?: PublishManuscriptParams): Promise<Publication> => {
      const res = await apiFetch<{
        publication: Publication;
        notification?: EmailNotification;
      }>(`/api/editorial/manuscripts/${encodeURIComponent(manuscript.id)}/publish`, {
        method: 'POST',
        body: JSON.stringify(params || {}),
      });

      setPublications((prev) => [
        res.publication,
        ...prev.filter((p) => p.id !== res.publication.id),
      ]);
      setManuscripts((prev) =>
        prev.map((m) =>
          m.id === manuscript.id
            ? {
                ...m,
                status: 'Published',
                editorialNotes:
                  params?.editorialNotes || m.editorialNotes || 'Approved and published live.',
              }
            : m
        )
      );
      if (res.notification) {
        setNotifications((prev) => [res.notification!, ...prev]);
      }
      return res.publication;
    },
    [apiFetch]
  );

  const updateManuscriptStatus = useCallback(
    async (manuscriptId: string, status: ManuscriptStatus, editorialNotes: string) => {
      const target = manuscripts.find((m) => m.id === manuscriptId);
      if (!target) return;
      if (status === 'Published') {
        await publishManuscriptAsPublication(target, { editorialNotes });
        return;
      }

      const res = await apiFetch<{
        manuscript: Manuscript;
        notification: EmailNotification;
      }>(`/api/editorial/manuscripts/${encodeURIComponent(manuscriptId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, editorialNotes }),
      });

      setManuscripts((prev) =>
        prev.map((m) => (m.id === manuscriptId ? res.manuscript : m))
      );
      if (res.notification) {
        setNotifications((prev) => [res.notification, ...prev]);
      }
    },
    [apiFetch, manuscripts, publishManuscriptAsPublication]
  );

  const assignBlindReviewer = useCallback(
    async (manuscript: Manuscript, reviewerUid: string) => {
      const res = await apiFetch<{
        review: BlindReview;
        manuscript: Manuscript;
      }>(`/api/editorial/manuscripts/${encodeURIComponent(manuscript.id)}/assign-reviewer`, {
        method: 'POST',
        body: JSON.stringify({ reviewerUid }),
      });

      setBlindReviews((prev) => [res.review, ...prev]);
      setManuscripts((prev) =>
        prev.map((m) => (m.id === manuscript.id ? res.manuscript : m))
      );
    },
    [apiFetch]
  );

  const submitBlindReview = useCallback(
    async (
      reviewId: string,
      recommendation: ReviewRecommendation,
      commentsForAuthor: string,
      confidentialCommentsForEditor: string
    ) => {
      const res = await apiFetch<{ review: BlindReview }>(
        `/api/blind-reviews/${encodeURIComponent(reviewId)}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({
            recommendation,
            commentsForAuthor,
            confidentialCommentsForEditor,
          }),
        }
      );

      setBlindReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? res.review : r))
      );
    },
    [apiFetch]
  );

  const sendManuscriptMessage = useCallback(
    async (manuscript: Manuscript, body: string) => {
      const res = await apiFetch<{ message: ManuscriptMessage }>(
        `/api/manuscripts/${encodeURIComponent(manuscript.id)}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ body }),
        }
      );
      setMessages((prev) => [...prev, res.message]);
    },
    [apiFetch]
  );

  // Publications & Blog Posts
  const createPublication = useCallback(
    async (
      pub: Omit<Publication, 'id' | 'createdAt' | 'updatedAt'>,
      file?: File | null
    ): Promise<Publication> => {
      let body: BodyInit;
      if (file) {
        const fd = new FormData();
        fd.append('title', pub.title);
        fd.append('publicationType', pub.publicationType);
        fd.append('authors', JSON.stringify(pub.authors));
        fd.append('affiliations', JSON.stringify(pub.affiliations));
        fd.append('authorBio', pub.authorBio || '');
        fd.append('abstract', pub.abstract);
        fd.append('keywords', JSON.stringify(pub.keywords));
        fd.append('category', pub.category);
        fd.append('issueId', pub.issueId);
        fd.append('volume', String(pub.volume));
        fd.append('issueNumber', String(pub.issueNumber));
        fd.append('pageRange', pub.pageRange);
        fd.append('publicationDate', pub.publicationDate);
        fd.append('doi', pub.doi);
        fd.append('bodyText', pub.bodyText);
        fd.append('manuscriptId', pub.manuscriptId);
        fd.append('file', file);
        body = fd;
      } else {
        body = JSON.stringify(pub);
      }

      const res = await apiFetch<{ publication: Publication }>('/api/publications', {
        method: 'POST',
        body,
      });

      setPublications((prev) => [res.publication, ...prev]);
      return res.publication;
    },
    [apiFetch]
  );

  const deletePublication = useCallback(
    async (pubId: string) => {
      await apiFetch(`/api/publications/${encodeURIComponent(pubId)}`, {
        method: 'DELETE',
      });
      setPublications((prev) => prev.filter((p) => p.id !== pubId));
    },
    [apiFetch]
  );

  const createBlogPost = useCallback(
    async (input: BlogPostFormInput): Promise<BlogPost> => {
      const res = await apiFetch<{ post: BlogPost }>('/api/blog-posts', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setBlogPosts((prev) => [res.post, ...prev]);
      return res.post;
    },
    [apiFetch]
  );

  const updateBlogPost = useCallback(
    async (postId: string, input: BlogPostFormInput) => {
      const res = await apiFetch<{ post: BlogPost }>(
        `/api/blog-posts/${encodeURIComponent(postId)}`,
        {
          method: 'PUT',
          body: JSON.stringify(input),
        }
      );
      setBlogPosts((prev) => prev.map((p) => (p.id === postId ? res.post : p)));
    },
    [apiFetch]
  );

  const deleteBlogPost = useCallback(
    async (postId: string) => {
      await apiFetch(`/api/blog-posts/${encodeURIComponent(postId)}`, {
        method: 'DELETE',
      });
      setBlogPosts((prev) => prev.filter((p) => p.id !== postId));
    },
    [apiFetch]
  );

  // Owner Administration Actions
  const createIssue = useCallback(
    async (issue: Omit<JournalIssue, 'id' | 'createdAt' | 'updatedAt'>) => {
      const res = await apiFetch<{ issue: JournalIssue }>('/api/owner/issues', {
        method: 'POST',
        body: JSON.stringify(issue),
      });
      setIssues((prev) => [res.issue, ...prev]);
    },
    [apiFetch]
  );

  const updateIssueStatus = useCallback(
    async (issueId: string, status: 'forthcoming' | 'current' | 'archived') => {
      await apiFetch(`/api/owner/issues/${encodeURIComponent(issueId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setIssues((prev) =>
        prev.map((i) => (i.id === issueId ? { ...i, status } : i))
      );
    },
    [apiFetch]
  );

  const addBoardMember = useCallback(
    async (member: Omit<BoardMember, 'id' | 'createdAt' | 'updatedAt'>) => {
      const res = await apiFetch<{ member: BoardMember }>('/api/owner/board-members', {
        method: 'POST',
        body: JSON.stringify(member),
      });
      setBoardMembers((prev) =>
        [...prev, res.member].sort((a, b) => a.displayOrder - b.displayOrder)
      );
    },
    [apiFetch]
  );

  const deleteBoardMember = useCallback(
    async (memberId: string) => {
      await apiFetch(`/api/owner/board-members/${encodeURIComponent(memberId)}`, {
        method: 'DELETE',
      });
      setBoardMembers((prev) => prev.filter((m) => m.id !== memberId));
    },
    [apiFetch]
  );

  const saveJournalSettings = useCallback(
    async (nextSettings: JournalSettings) => {
      const res = await apiFetch<{ settings: JournalSettings }>('/api/owner/settings', {
        method: 'PUT',
        body: JSON.stringify(nextSettings),
      });
      setSettings(res.settings);
    },
    [apiFetch]
  );

  const assignStaffRole = useCallback(
    async (
      targetUser: UserProfile,
      role: Exclude<UserRole, 'owner'>,
      expertise: string[]
    ) => {
      await apiFetch(`/api/owner/users/${encodeURIComponent(targetUser.uid)}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role, expertise }),
      });
      await Promise.all([refreshWorkspaceData(), refreshPublicData()]);
    },
    [apiFetch, refreshWorkspaceData, refreshPublicData]
  );

  const submitEditorAccessRequest = useCallback(
    async (input: EditorAccessRequestInput) => {
      const res = await apiFetch<{
        request: EditorAccessRequest;
        emailDelivered: boolean;
        activationRequired: boolean;
        savedToCloud: boolean;
      }>('/api/editor-access-requests', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setEditorAccessRequests((prev) => [res.request, ...prev]);

      // Fallback email forward to kunal2005singhh@gmail.com if SMTP is not configured
      let emailDelivered = res.emailDelivered;
      let activationRequired = res.activationRequired;
      if (!emailDelivered) {
        const fallback = await sendInquiryEmailDirect(
          {
            name: input.applicantName,
            email: input.applicantEmail,
            inquiryType:
              input.requestedRole === 'editor'
                ? 'Editorial Board Application'
                : 'Peer Reviewer Application',
            subject: `Portal Access Request (${input.requestedRole}) — ${input.applicantName}`,
            message: `Affiliation: ${input.affiliation}\nDesignation: ${input.designation}\nExpertise: ${input.expertiseText}\n\n${input.statement}`,
          },
          res.request.id,
          OFFICIAL_INQUIRY_EMAIL
        );
        emailDelivered = fallback.delivered;
        activationRequired = fallback.activationRequired;
      }

      return {
        request: res.request,
        emailDelivered,
        activationRequired,
        savedToCloud: true,
      };
    },
    [apiFetch, settings.journalName]
  );

  const reviewEditorAccessRequest = useCallback(
    async (
      request: EditorAccessRequest,
      decision: 'Approved' | 'Declined' | 'Revoked',
      reviewNote = ''
    ) => {
      await apiFetch(
        `/api/owner/editor-access-requests/${encodeURIComponent(request.id)}/review`,
        {
          method: 'POST',
          body: JSON.stringify({ decision, reviewNote }),
        }
      );
      await Promise.all([refreshWorkspaceData(), refreshPublicData()]);
    },
    [apiFetch, refreshWorkspaceData, refreshPublicData]
  );

  // Public Forms & Visibility Orders
  const subscribeNewsletter = useCallback(
    async (email: string) => {
      await apiFetch('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
    },
    [apiFetch]
  );

  const submitContactInquiry = useCallback(
    async (data: {
      name: string;
      email: string;
      inquiryType: ContactInquiry['inquiryType'];
      subject: string;
      message: string;
    }) => {
      const res = await apiFetch<{
        inquiryId: string;
        recipientEmail: string;
        emailDelivered: boolean;
        smtpConfigured: boolean;
        savedToCloud: boolean;
      }>('/api/inquiries', {
        method: 'POST',
        body: JSON.stringify(data),
      });

      let emailDelivered = res.emailDelivered;
      let activationRequired = false;

      if (!emailDelivered) {
        const direct = await sendInquiryEmailDirect(
          {
            name: data.name,
            email: data.email,
            inquiryType: data.inquiryType,
            subject: data.subject,
            message: data.message,
          },
          res.inquiryId,
          OFFICIAL_INQUIRY_EMAIL
        );
        emailDelivered = direct.delivered;
        activationRequired = direct.activationRequired;
      }

      return {
        inquiryId: res.inquiryId,
        recipientEmail: res.recipientEmail || OFFICIAL_INQUIRY_EMAIL,
        emailDelivered,
        activationRequired,
        savedToCloud: res.savedToCloud,
      };
    },
    [apiFetch, settings.journalName]
  );

  const updateInquiryStatus = useCallback(
    async (inquiryId: string, status: ContactInquiry['status']) => {
      await apiFetch(`/api/editorial/inquiries/${encodeURIComponent(inquiryId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setInquiries((prev) =>
        prev.map((i) => (i.id === inquiryId ? { ...i, status } : i))
      );
    },
    [apiFetch]
  );

  const submitVisibilityOrder = useCallback(
    async (input: VisibilityOrderFormInput, file?: File | null) => {
      let body: BodyInit;
      if (file) {
        const fd = new FormData();
        fd.append('authorName', input.authorName);
        fd.append('authorEmail', input.authorEmail);
        fd.append('contactNumber', input.contactNumber);
        fd.append('paperTitle', input.paperTitle);
        fd.append('abstract', input.abstract);
        fd.append('pdfFileName', input.pdfFileName);
        fd.append('pdfFileSizeBytes', String(input.pdfFileSizeBytes));
        fd.append('preferredPlatforms', JSON.stringify(input.preferredPlatforms));
        fd.append('authorConsent', String(input.authorConsent));
        fd.append('paymentConfirmed', String(input.paymentConfirmed));
        fd.append('paymentReference', input.paymentReference);
        fd.append('file', file);
        body = fd;
      } else {
        body = JSON.stringify(input);
      }

      const res = await apiFetch<{
        order: VisibilityOrder;
        ackEmail: EmailNotification;
        savedToCloud: boolean;
      }>('/api/visibility-orders', {
        method: 'POST',
        body,
      });

      setVisibilityOrders((prev) => [res.order, ...prev]);
      if (user) {
        setNotifications((prev) => [res.ackEmail, ...prev]);
      }
      return res;
    },
    [apiFetch, user]
  );

  const updateVisibilityOrder = useCallback(
    async (
      orderId: string,
      updates: {
        paymentStatus: VisibilityPaymentStatus;
        completionStatus: VisibilityCompletionStatus;
        platformLinks: string;
        adminNotes: string;
      }
    ) => {
      await apiFetch(`/api/owner/visibility-orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      setVisibilityOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o))
      );
    },
    [apiFetch]
  );

  const deleteVisibilityOrder = useCallback(
    async (orderId: string) => {
      await apiFetch(`/api/owner/visibility-orders/${encodeURIComponent(orderId)}`, {
        method: 'DELETE',
      });
      setVisibilityOrders((prev) => prev.filter((o) => o.id !== orderId));
    },
    [apiFetch]
  );

  const exportBackupJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        journal: 'JurisNova Law Review (JNLR)',
        publisher: 'Koko Legal Publications',
        settings,
        issues,
        publications,
        boardMembers,
        manuscripts,
        blogPosts,
        visibilityOrders,
        inquiries,
      },
      null,
      2
    );
  }, [
    settings,
    issues,
    publications,
    boardMembers,
    manuscripts,
    blogPosts,
    visibilityOrders,
    inquiries,
  ]);

  // ============================================================================
  // Founder Governance, Editorial Applications & Approval Centre Actions
  // ============================================================================

  const submitPublicEditorialApplication = useCallback(
    async (
      input: EditorAccessRequestInput & { qualifications: string; experience: string },
      cvFile?: File | null
    ) => {
      const fd = new FormData();
      fd.append('applicantName', input.applicantName);
      fd.append('applicantEmail', input.applicantEmail);
      fd.append('affiliation', input.affiliation);
      fd.append('designation', input.designation);
      fd.append('qualifications', input.qualifications);
      fd.append('experience', input.experience);
      fd.append('requestedRole', input.requestedRole);
      fd.append('expertiseText', input.expertiseText);
      fd.append('statement', input.statement);
      if (cvFile) {
        fd.append('cv', cvFile, cvFile.name);
      }
      const res = await apiFetch<{
        application: EditorAccessRequest;
        trackingRef: string;
        founderEmailSent: boolean;
      }>('/api/editorial-applications', {
        method: 'POST',
        body: fd,
      });
      if (tokenRef.current) {
        await refreshWorkspaceData();
      }
      return res;
    },
    [apiFetch, refreshWorkspaceData]
  );

  const trackEditorialApplication = useCallback(
    async (trackingRef: string, email: string) => {
      return apiFetch<PublicApplicationTrackResult>('/api/editorial-applications/track', {
        method: 'POST',
        body: JSON.stringify({ trackingRef, email }),
      });
    },
    [apiFetch]
  );

  const downloadApplicationCv = useCallback(
    async (applicationId: string, fallbackFileName: string) => {
      const headers = new Headers();
      if (tokenRef.current) {
        headers.set('Authorization', `Bearer ${tokenRef.current}`);
      }
      const res = await fetch(
        `/api/owner/editorial-applications/${encodeURIComponent(applicationId)}/cv`,
        { headers }
      );
      if (!res.ok) {
        let msg = 'Could not download candidate CV.';
        try {
          const data = (await res.json()) as { error?: string };
          if (data.error) msg = data.error;
        } catch {
          // ignore
        }
        throw new Error(msg);
      }
      const blob = await res.blob();
      triggerBlobDownload(blob, fallbackFileName || 'candidate_cv.pdf');
    },
    []
  );

  const decideEditorialApplication = useCallback(
    async (params: {
      applicationId: string;
      decision: 'Approved' | 'Rejected' | 'More Info Requested' | 'Revoked';
      assignedRole?: 'managing_editor' | 'editor' | 'reviewer';
      permissions?: EditorPermission[];
      reviewNote?: string;
    }) => {
      const res = await apiFetch<{
        application: EditorAccessRequest;
        activationTokenPreview?: string;
      }>(
        `/api/owner/editorial-applications/${encodeURIComponent(params.applicationId)}/decision`,
        {
          method: 'POST',
          body: JSON.stringify({
            decision: params.decision,
            assignedRole: params.assignedRole,
            permissions: params.permissions,
            reviewNote: params.reviewNote || '',
          }),
        }
      );
      await Promise.all([refreshWorkspaceData(), refreshPublicData()]);
      return res;
    },
    [apiFetch, refreshWorkspaceData, refreshPublicData]
  );

  const verifyEditorActivationToken = useCallback(
    async (token: string) => {
      return apiFetch<EditorActivationPreview>(
        `/api/editor-activation/verify?token=${encodeURIComponent(token)}`
      );
    },
    [apiFetch]
  );

  const completeEditorActivation = useCallback(
    async (params: { token: string; password: string }) => {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        profile: UserProfile;
        smtpConfigured: boolean;
      }>('/api/editor-activation/complete', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      await applyAuthenticatedSession(res);
      await refreshPublicData();
    },
    [apiFetch, applyAuthenticatedSession, refreshPublicData]
  );

  const updateUserPermissions = useCallback(
    async (params: {
      uid: string;
      role: 'author' | 'reviewer' | 'editor' | 'managing_editor';
      permissions: EditorPermission[];
      expertise?: string[];
    }) => {
      await apiFetch(`/api/owner/users/${encodeURIComponent(params.uid)}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({
          role: params.role,
          permissions: params.permissions,
          expertise: params.expertise || [],
        }),
      });
      await Promise.all([refreshWorkspaceData(), refreshPublicData()]);
    },
    [apiFetch, refreshWorkspaceData, refreshPublicData]
  );

  const updateUserAccountStatus = useCallback(
    async (params: { uid: string; accountStatus: AccountStatus; reason?: string }) => {
      await apiFetch(`/api/owner/users/${encodeURIComponent(params.uid)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          accountStatus: params.accountStatus,
          reason: params.reason || '',
        }),
      });
      await Promise.all([refreshWorkspaceData(), refreshPublicData()]);
    },
    [apiFetch, refreshWorkspaceData, refreshPublicData]
  );

  const acceptEditorialResponsibility = useCallback(
    async (manuscriptId: string) => {
      await apiFetch(
        `/api/editorial/manuscripts/${encodeURIComponent(manuscriptId)}/accept-responsibility`,
        { method: 'POST' }
      );
      await refreshWorkspaceData();
    },
    [apiFetch, refreshWorkspaceData]
  );

  const editorReviewManuscript = useCallback(
    async (params: {
      manuscriptId: string;
      action:
        | 'recommend_accept'
        | 'recommend_revision'
        | 'recommend_reject'
        | 'forward_to_founder'
        | 'add_comment';
      comments: string;
    }) => {
      await apiFetch(
        `/api/editorial/manuscripts/${encodeURIComponent(params.manuscriptId)}/review-action`,
        {
          method: 'POST',
          body: JSON.stringify({ action: params.action, comments: params.comments }),
        }
      );
      await refreshWorkspaceData();
    },
    [apiFetch, refreshWorkspaceData]
  );

  const editorReviewBlog = useCallback(
    async (params: {
      postId: string;
      action: 'recommend_accept' | 'recommend_revision' | 'recommend_reject' | 'forward_to_founder';
      comments: string;
    }) => {
      await apiFetch(`/api/editorial/blogs/${encodeURIComponent(params.postId)}/review-action`, {
        method: 'POST',
        body: JSON.stringify({ action: params.action, comments: params.comments }),
      });
      await refreshWorkspaceData();
    },
    [apiFetch, refreshWorkspaceData]
  );

  const founderApproveManuscript = useCallback(
    async (params: {
      manuscriptId: string;
      action:
        | 'approve_publish'
        | 'approve_schedule'
        | 'request_revision'
        | 'reject'
        | 'return_to_editor'
        | 'save_draft'
        | 'assign_editor';
      notes?: string;
      scheduledPublishAt?: string;
      assignedEditorUid?: string;
      issueId?: string;
      volume?: number;
      issueNumber?: number;
      pageRange?: string;
      doi?: string;
    }) => {
      const res = await apiFetch<{ manuscript: Manuscript; publicationId?: string }>(
        `/api/owner/approval/manuscript/${encodeURIComponent(params.manuscriptId)}`,
        {
          method: 'POST',
          body: JSON.stringify(params),
        }
      );
      await Promise.all([refreshWorkspaceData(), refreshPublicData()]);
      return res;
    },
    [apiFetch, refreshWorkspaceData, refreshPublicData]
  );

  const founderApproveBlog = useCallback(
    async (params: {
      postId: string;
      action:
        | 'approve_publish'
        | 'approve_schedule'
        | 'request_revision'
        | 'reject'
        | 'return_to_editor'
        | 'save_draft';
      notes?: string;
      scheduledPublishAt?: string;
    }) => {
      await apiFetch(`/api/owner/approval/blog/${encodeURIComponent(params.postId)}`, {
        method: 'POST',
        body: JSON.stringify(params),
      });
      await Promise.all([refreshWorkspaceData(), refreshPublicData()]);
    },
    [apiFetch, refreshWorkspaceData, refreshPublicData]
  );

  const createAnnouncement = useCallback(
    async (params: {
      title: string;
      message: string;
      linkRoute?: string;
      action: 'approve_publish' | 'approve_schedule' | 'save_draft';
      scheduledPublishAt?: string;
    }) => {
      await apiFetch('/api/owner/announcements', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      await Promise.all([refreshWorkspaceData(), refreshPublicData()]);
    },
    [apiFetch, refreshWorkspaceData, refreshPublicData]
  );

  const approveAnnouncement = useCallback(
    async (params: {
      id: string;
      action: 'approve_publish' | 'approve_schedule' | 'reject' | 'save_draft';
      scheduledPublishAt?: string;
    }) => {
      await apiFetch(`/api/owner/approval/announcement/${encodeURIComponent(params.id)}`, {
        method: 'POST',
        body: JSON.stringify(params),
      });
      await Promise.all([refreshWorkspaceData(), refreshPublicData()]);
    },
    [apiFetch, refreshWorkspaceData, refreshPublicData]
  );

  const deleteAnnouncement = useCallback(
    async (id: string) => {
      await apiFetch(`/api/owner/announcements/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      await Promise.all([refreshWorkspaceData(), refreshPublicData()]);
    },
    [apiFetch, refreshWorkspaceData, refreshPublicData]
  );

  const saveFounderNotificationSettings = useCallback(
    async (next: Partial<FounderNotificationSettings>) => {
      const res = await apiFetch<{ settings: FounderNotificationSettings }>(
        '/api/owner/notification-settings',
        {
          method: 'PUT',
          body: JSON.stringify(next),
        }
      );
      setFounderNotificationSettings(res.settings);
      await refreshWorkspaceData();
      return res.settings;
    },
    [apiFetch, refreshWorkspaceData]
  );

  const allIssuesIncludingDemo = useMemo(
    () => (issues.length > 0 ? issues : [DEMO_INAUGURAL_ISSUE]),
    [issues]
  );

  const allPublicationsIncludingDemo = useMemo(
    () => (publications.length > 0 ? publications : DEMO_SPECIMEN_PUBLICATIONS),
    [publications]
  );

  const allBlogPostsIncludingDemo = useMemo(
    () =>
      blogPosts.some((p) => p.status === 'Published')
        ? blogPosts
        : [...blogPosts, ...DEMO_SPECIMEN_BLOG_POSTS],
    [blogPosts]
  );

  const value: JournalContextValue = {
    user,
    authReady,
    smtpConfigured,
    userProfile,
    effectiveRole,
    editorPermissions,
    isAdmin,
    isManagingEditor,
    isEditor,
    isReviewer,
    loadingPublic,
    loadingWorkspace,
    settings,
    boardMembers,
    issues,
    publications,
    blogPosts,
    allIssuesIncludingDemo,
    allPublicationsIncludingDemo,
    allBlogPostsIncludingDemo,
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
    announcements,
    allAnnouncements,
    auditLogs,
    emailDispatchLogs,
    founderNotificationSettings,
    requestEmailOtp,
    verifyEmailOtp,
    signInEmail,
    registerEmailAccount,
    requestPasswordReset,
    confirmPasswordReset,
    getOwnerStatus,
    setupOwnerAccount,
    loginOwnerAccount,
    signOut,
    refreshPublicData,
    refreshWorkspaceData,
    saveUserProfile,
    submitManuscript,
    resubmitRevision,
    downloadManuscriptFile,
    downloadPublishedPaperFile,
    updateManuscriptStatus,
    assignBlindReviewer,
    submitBlindReview,
    sendManuscriptMessage,
    publishManuscriptAsPublication,
    createPublication,
    deletePublication,
    createBlogPost,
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
    submitPublicEditorialApplication,
    trackEditorialApplication,
    downloadApplicationCv,
    decideEditorialApplication,
    verifyEditorActivationToken,
    completeEditorActivation,
    updateUserPermissions,
    updateUserAccountStatus,
    acceptEditorialResponsibility,
    editorReviewManuscript,
    editorReviewBlog,
    founderApproveManuscript,
    founderApproveBlog,
    createAnnouncement,
    approveAnnouncement,
    deleteAnnouncement,
    saveFounderNotificationSettings,
    subscribeNewsletter,
    submitContactInquiry,
    updateInquiryStatus,
    submitVisibilityOrder,
    updateVisibilityOrder,
    deleteVisibilityOrder,
    exportBackupJson,
  };

  return <JournalContext.Provider value={value}>{children}</JournalContext.Provider>;
}

export function useJournal(): JournalContextValue {
  const ctx = useContext(JournalContext);
  if (!ctx) {
    throw new Error('useJournal must be used within a JournalProvider');
  }
  return ctx;
}
