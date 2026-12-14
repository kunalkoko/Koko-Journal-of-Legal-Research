import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  handleFirestoreError,
  registerWithEmail,
  reloadCurrentUser,
  resendVerificationEmail,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './firebase';
import {
  DEFAULT_JOURNAL_SETTINGS,
  DEMO_INAUGURAL_ISSUE,
  DEMO_SPECIMEN_BLOG_POSTS,
  DEMO_SPECIMEN_PUBLICATIONS,
} from '../data/journalContent';
import {
  buildPublicationPayloadFromManuscript,
  generateTrackingId,
  generateVisibilityOrderRef,
  parseKeywords,
  RESEARCH_VISIBILITY_FEE_INR,
  sanitizePublicationInput,
  stripAuthorMetadataForBlindReview,
  type BlindReview,
  type BlogPost,
  type BlogPostFormInput,
  type BoardMember,
  type ContactInquiry,
  type EditorAccessRequest,
  type EditorAccessRequestInput,
  type EmailNotification,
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
} from '../utils/journalLogic';
import {
  OFFICIAL_INQUIRY_EMAIL,
  resolveInquiryRecipientEmail,
  sendInquiryEmailDirect,
} from '../utils/inquiryMailer';

interface JournalContextValue {
  user: User | null;
  authReady: boolean;
  userProfile: UserProfile | null;
  effectiveRole: UserRole;
  isAdmin: boolean;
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
  signIn: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  registerEmailAccount: (params: {
    fullName: string;
    email: string;
    password: string;
    publisherBio?: string;
  }) => Promise<void>;
  resendEmailVerificationLink: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  sendPasswordResetLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshPublicData: () => Promise<void>;
  refreshWorkspaceData: () => Promise<void>;
  saveUserProfile: (updates: Partial<UserProfile>) => Promise<void>;
  submitManuscript: (
    input: ManuscriptFormInput,
    options?: { syncBioToProfile?: boolean }
  ) => Promise<{ manuscript: Manuscript; ackEmail: EmailNotification; savedToCloud: boolean }>;
  resubmitRevision: (manuscriptId: string, fileName: string, fileSizeBytes: number, contentText: string) => Promise<void>;
  updateManuscriptStatus: (manuscriptId: string, status: ManuscriptStatus, editorialNotes: string) => Promise<void>;
  assignBlindReviewer: (manuscript: Manuscript, reviewerUid: string) => Promise<void>;
  submitBlindReview: (reviewId: string, recommendation: ReviewRecommendation, commentsForAuthor: string, confidentialCommentsForEditor: string) => Promise<void>;
  sendManuscriptMessage: (manuscript: Manuscript, body: string) => Promise<void>;
  publishManuscriptAsPublication: (manuscript: Manuscript, params?: PublishManuscriptParams) => Promise<Publication>;
  createPublication: (pub: Omit<Publication, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Publication>;
  deletePublication: (pubId: string) => Promise<void>;
  createBlogPost: (input: BlogPostFormInput) => Promise<BlogPost>;
  updateBlogPost: (postId: string, input: BlogPostFormInput) => Promise<void>;
  deleteBlogPost: (postId: string) => Promise<void>;
  createIssue: (issue: Omit<JournalIssue, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateIssueStatus: (issueId: string, status: 'forthcoming' | 'current' | 'archived') => Promise<void>;
  addBoardMember: (member: Omit<BoardMember, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  deleteBoardMember: (memberId: string) => Promise<void>;
  saveJournalSettings: (nextSettings: JournalSettings) => Promise<void>;
  assignStaffRole: (
    targetUser: UserProfile,
    role: Exclude<UserRole, 'admin'>,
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
  submitVisibilityOrder: (input: VisibilityOrderFormInput) => Promise<{ order: VisibilityOrder; ackEmail: EmailNotification; savedToCloud: boolean }>;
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

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

function extractCreatedAtMillis(item: { id: string; createdAt?: unknown }): number {
  const ts = item.createdAt as { toMillis?: () => number; seconds?: number } | undefined;
  if (ts && typeof ts.toMillis === 'function') return ts.toMillis();
  if (ts && typeof ts.seconds === 'number') return ts.seconds * 1000;
  const idMatch = item.id.match(/_(\d{13})_/);
  if (idMatch) return Number(idMatch[1]);
  return 0;
}

function sortNewestFirst<T extends { id: string; createdAt?: unknown }>(items: T[]): T[] {
  return [...items].sort((a, b) => extractCreatedAtMillis(b) - extractCreatedAtMillis(a));
}

export function JournalProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [staffRecord, setStaffRecord] = useState<StaffMember | null>(null);

  const [firestoreOnline, setFirestoreOnline] = useState(false);
  const [loadingPublic, setLoadingPublic] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const [settings, setSettings] = useState<JournalSettings>(DEFAULT_JOURNAL_SETTINGS);
  const [boardMembers, setBoardMembers] = useState<BoardMember[]>([]);
  const [issues, setIssues] = useState<JournalIssue[]>([]);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);

  // Authenticated workspace state (+ session-local fallback for unsigned visitors trying the submission flow)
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

  // Exclusive Owner-only Admin lock: ONLY kunal2005singhh@gmail.com (verified) holds Admin authority.
  const isBootstrappedAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
  const isAdmin = isBootstrappedAdmin;
  const isEditor = isAdmin || Boolean(staffRecord?.active && staffRecord.role === 'editor');
  const isReviewer = Boolean(staffRecord?.active && staffRecord.role === 'reviewer');

  const effectiveRole: UserRole = isAdmin
    ? 'admin'
    : isEditor
      ? 'editor'
      : isReviewer
        ? 'reviewer'
        : 'author';

  useEffect(() => {
    let mounted = true;
    testConnection().then((online) => {
      if (mounted) setFirestoreOnline(online);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const refreshPublicData = useCallback(async () => {
    const online = await testConnection();
    if (!online) {
      setLoadingPublic(false);
      return;
    }
    setLoadingPublic(true);
    try {
      const [settingsSnap, boardSnap, issuesSnap, pubsSnap, blogsSnap] = await Promise.all([
        getDoc(doc(db, 'journalSettings', 'main')).catch(() => null),
        getDocs(query(collection(db, 'boardMembers'), orderBy('displayOrder', 'asc'), limit(50))).catch(() => null),
        getDocs(query(collection(db, 'issues'), orderBy('year', 'desc'), limit(50))).catch(() => null),
        getDocs(query(collection(db, 'publications'), limit(100))).catch(() => null),
        getDocs(query(collection(db, 'blogPosts'), where('status', '==', 'Published'), limit(80))).catch(() => null),
      ]);

      if (settingsSnap && settingsSnap.exists()) {
        const remote = settingsSnap.data() as JournalSettings;
        setSettings({
          ...DEFAULT_JOURNAL_SETTINGS,
          ...remote,
          paymentUpiId: remote.paymentUpiId?.trim() || DEFAULT_JOURNAL_SETTINGS.paymentUpiId,
          paymentBeneficiaryName:
            remote.paymentBeneficiaryName?.trim() || DEFAULT_JOURNAL_SETTINGS.paymentBeneficiaryName,
        });
      }
      if (boardSnap) {
        setBoardMembers(boardSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BoardMember, 'id'>) })));
      }
      if (issuesSnap) {
        setIssues(issuesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JournalIssue, 'id'>) })));
      }
      if (pubsSnap) {
        setPublications(
          sortNewestFirst(pubsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Publication, 'id'>) })))
        );
      }
      if (blogsSnap) {
        setBlogPosts((prev) => {
          const remotePublished = blogsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BlogPost, 'id'>),
          }));
          const existingDrafts = prev.filter((p) => p.status === 'Draft');
          const seen = new Set(remotePublished.map((p) => p.id));
          return sortNewestFirst([...remotePublished, ...existingDrafts.filter((d) => !seen.has(d.id))]);
        });
      }
    } finally {
      setLoadingPublic(false);
    }
  }, []);

  useEffect(() => {
    if (!firestoreOnline) return;
    refreshPublicData();
  }, [firestoreOnline, refreshPublicData]);

  // Real-time live sync for public Publications & Published Daily News/Blogs
  // so Admin approvals show immediately live across the website without reloading.
  useEffect(() => {
    if (!firestoreOnline) return;

    const unsubPubs = onSnapshot(
      query(collection(db, 'publications'), limit(100)),
      (snap) => {
        setPublications(
          sortNewestFirst(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Publication, 'id'>) })))
        );
      },
      (err) => {
        console.warn('Live publications listener unavailable:', err);
      }
    );

    const unsubPublishedBlogs = onSnapshot(
      query(collection(db, 'blogPosts'), where('status', '==', 'Published'), limit(80)),
      (snap) => {
        const remotePublished = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BlogPost, 'id'>),
        }));
        setBlogPosts((prev) => {
          const existingDrafts = prev.filter((p) => p.status === 'Draft');
          const seen = new Set(remotePublished.map((p) => p.id));
          return sortNewestFirst([...remotePublished, ...existingDrafts.filter((d) => !seen.has(d.id))]);
        });
      },
      (err) => {
        console.warn('Live blogPosts listener unavailable:', err);
      }
    );

    return () => {
      unsubPubs();
      unsubPublishedBlogs();
    };
  }, [firestoreOnline]);

  // Auth listener (immediate local profile initialization so Firebase Auth never blocks on Firestore)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setUserProfile(null);
        setStaffRecord(null);
        setEditorAccessRequests([]);
        setAuthReady(true);
        return;
      }

      const adminMatch = Boolean(
        firebaseUser.emailVerified &&
          firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
      );
      if (firebaseUser.email) {
        let pendingBio = '';
        let pendingName = '';
        try {
          pendingBio = sessionStorage.getItem('kjlr_pending_registration_bio') || '';
          pendingName = sessionStorage.getItem('kjlr_pending_registration_name') || '';
        } catch {
          // Ignore restricted storage
        }
        const baselineProfile: UserProfile = {
          uid: firebaseUser.uid,
          displayName: (
            firebaseUser.displayName ||
            pendingName ||
            firebaseUser.email.split('@')[0]
          )
            .trim()
            .slice(0, 160),
          email: firebaseUser.email,
          affiliation: '',
          designation: '',
          bio: pendingBio.trim().slice(0, 2000),
          orcidOrProfileUrl: '',
          researchInterests: [],
          role: adminMatch ? 'admin' : 'author',
        };
        setUserProfile((prev) => (prev && prev.uid === firebaseUser.uid ? prev : baselineProfile));
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Sync user profile and Owner-granted staff role with Firestore once online
  useEffect(() => {
    if (!user || !firestoreOnline) return;
    let cancelled = false;

    (async () => {
      try {
        const [staffSnap, profileSnap] = await Promise.all([
          getDoc(doc(db, 'staff', user.uid)).catch(() => null),
          getDoc(doc(db, 'users', user.uid)).catch(() => null),
        ]);
        if (cancelled) return;

        const adminMatch = Boolean(
          user.emailVerified &&
            user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
        );
        setStaffRecord(staffSnap?.exists() ? (staffSnap.data() as StaffMember) : null);

        if (profileSnap && profileSnap.exists()) {
          setUserProfile(profileSnap.data() as UserProfile);
        } else if (user.email) {
          let pendingBio = '';
          let pendingName = '';
          try {
            pendingBio = sessionStorage.getItem('kjlr_pending_registration_bio') || '';
            pendingName = sessionStorage.getItem('kjlr_pending_registration_name') || '';
            if (pendingBio) sessionStorage.removeItem('kjlr_pending_registration_bio');
            if (pendingName) sessionStorage.removeItem('kjlr_pending_registration_name');
          } catch {
            // Ignore restricted storage
          }
          const newProfile: UserProfile = {
            uid: user.uid,
            displayName: (
              user.displayName ||
              pendingName ||
              user.email.split('@')[0]
            )
              .trim()
              .slice(0, 160),
            email: user.email,
            affiliation: '',
            designation: '',
            bio: pendingBio.trim().slice(0, 2000),
            orcidOrProfileUrl: '',
            researchInterests: [],
            role: adminMatch ? 'admin' : 'author',
          };
          await setDoc(doc(db, 'users', user.uid), {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch((err) => {
            console.warn('Firestore user profile sync deferred:', err);
          });
          if (!cancelled) {
            setUserProfile(newProfile);
          }
        }
      } catch (err) {
        console.warn('Firestore user profile sync unavailable:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, firestoreOnline]);

  const refreshWorkspaceData = useCallback(async () => {
    if (!authReady || !user || !firestoreOnline) return;
    setLoadingWorkspace(true);
    try {
      const uid = user.uid;

      // Manuscripts: Admin/Editor sees all, Author sees own, Reviewer sees NONE (double-blind isolation)
      if (isAdmin || isEditor) {
        try {
          const msSnap = await getDocs(query(collection(db, 'manuscripts'), limit(100)));
          setManuscripts(msSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Manuscript, 'id'>) })));
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'manuscripts');
        }
      } else if (!isReviewer) {
        try {
          const msSnap = await getDocs(
            query(collection(db, 'manuscripts'), where('authorUid', '==', uid), limit(50))
          );
          setManuscripts(msSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Manuscript, 'id'>) })));
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'manuscripts');
        }
      } else {
        setManuscripts([]);
      }

      // Blind reviews: Admin/Editor sees all, Reviewer sees assigned, Author sees NONE (double-blind isolation)
      if (isAdmin || isEditor) {
        try {
          const brSnap = await getDocs(query(collection(db, 'blindReviews'), limit(100)));
          setBlindReviews(brSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BlindReview, 'id'>) })));
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'blindReviews');
        }
      } else if (isReviewer) {
        try {
          const brSnap = await getDocs(
            query(collection(db, 'blindReviews'), where('reviewerUid', '==', uid), limit(50))
          );
          setBlindReviews(brSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BlindReview, 'id'>) })));
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'blindReviews');
        }
      } else {
        setBlindReviews([]);
      }

      // Messages
      if (isAdmin || isEditor) {
        const msgSnap = await getDocs(query(collection(db, 'manuscriptMessages'), limit(150))).catch(() => null);
        if (msgSnap) {
          setMessages(msgSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ManuscriptMessage, 'id'>) })));
        }
      } else if (!isReviewer) {
        const msgSnap = await getDocs(
          query(collection(db, 'manuscriptMessages'), where('authorUid', '==', uid), limit(100))
        ).catch(() => null);
        if (msgSnap) {
          setMessages(msgSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ManuscriptMessage, 'id'>) })));
        }
      }

      // Email notifications
      if (isAdmin || isEditor) {
        const notifSnap = await getDocs(query(collection(db, 'emailNotifications'), limit(100))).catch(() => null);
        if (notifSnap) {
          setNotifications(
            notifSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EmailNotification, 'id'>) }))
          );
        }
      } else {
        const notifSnap = await getDocs(
          query(collection(db, 'emailNotifications'), where('recipientUid', '==', uid), limit(50))
        ).catch(() => null);
        if (notifSnap) {
          setNotifications(
            notifSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EmailNotification, 'id'>) }))
          );
        }
      }

      // Staff, Inquiries & All Blog Posts (including Drafts) for Editors/Admins
      if (isAdmin || isEditor) {
        const [staffSnap, inqSnap, allBlogsSnap] = await Promise.all([
          getDocs(query(collection(db, 'staff'), limit(100))).catch(() => null),
          getDocs(query(collection(db, 'contactInquiries'), limit(100))).catch(() => null),
          getDocs(query(collection(db, 'blogPosts'), limit(100))).catch(() => null),
        ]);
        if (staffSnap) {
          setStaffList(staffSnap.docs.map((d) => d.data() as StaffMember));
        }
        if (inqSnap) {
          setInquiries(inqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactInquiry, 'id'>) })));
        }
        if (allBlogsSnap) {
          setBlogPosts(allBlogsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) })));
        }
      } else {
        const ownBlogsSnap = await getDocs(
          query(collection(db, 'blogPosts'), where('authorUid', '==', uid), limit(50))
        ).catch(() => null);
        if (ownBlogsSnap) {
          const ownPosts = ownBlogsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) }));
          setBlogPosts((prev) => {
            const byId = new Map<string, BlogPost>();
            for (const p of prev) byId.set(p.id, p);
            for (const p of ownPosts) byId.set(p.id, p);
            return Array.from(byId.values());
          });
        }
      }

      // Owner-only collections: Users, Newsletter subscriber count, all Visibility Orders & Editor Permission Requests
      if (isAdmin) {
        const [uSnap, subSnap, visSnap, reqSnap] = await Promise.all([
          getDocs(query(collection(db, 'users'), limit(150))).catch(() => null),
          getDocs(query(collection(db, 'newsletterSubscribers'), limit(200))).catch(() => null),
          getDocs(query(collection(db, 'visibilityOrders'), limit(150))).catch(() => null),
          getDocs(query(collection(db, 'editorAccessRequests'), limit(150))).catch(() => null),
        ]);
        if (uSnap) {
          setUsersList(uSnap.docs.map((d) => d.data() as UserProfile));
        }
        if (subSnap) {
          setSubscriberCount(subSnap.size);
        }
        if (visSnap) {
          setVisibilityOrders(
            visSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VisibilityOrder, 'id'>) }))
          );
        }
        if (reqSnap) {
          setEditorAccessRequests(
            sortNewestFirst(
              reqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EditorAccessRequest, 'id'>) }))
            )
          );
        }
      } else {
        const [visSnap, ownReqSnap] = await Promise.all([
          getDocs(query(collection(db, 'visibilityOrders'), where('userUid', '==', uid), limit(50))).catch(() => null),
          getDocs(query(collection(db, 'editorAccessRequests'), where('uid', '==', uid), limit(20))).catch(() => null),
        ]);
        if (visSnap) {
          setVisibilityOrders(
            visSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VisibilityOrder, 'id'>) }))
          );
        }
        if (ownReqSnap) {
          setEditorAccessRequests(
            sortNewestFirst(
              ownReqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EditorAccessRequest, 'id'>) }))
            )
          );
        }
      }
    } finally {
      setLoadingWorkspace(false);
    }
  }, [authReady, user, firestoreOnline, isAdmin, isEditor, isReviewer]);

  useEffect(() => {
    refreshWorkspaceData();
  }, [refreshWorkspaceData]);

  // Real-time live sync for Manuscripts, Staff permissions, and Editor Access Requests
  const activeUid = authReady && user ? user.uid : '';
  useEffect(() => {
    if (!activeUid || !firestoreOnline) return;

    const unsubscribers: Array<() => void> = [];

    // Live staff permission listener: unlocking or revoking Editor/Reviewer access applies immediately
    unsubscribers.push(
      onSnapshot(
        doc(db, 'staff', activeUid),
        (snap) => {
          setStaffRecord(snap.exists() ? (snap.data() as StaffMember) : null);
        },
        (err) => console.warn('Live staff permission listener unavailable:', err)
      )
    );

    if (isAdmin) {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'editorAccessRequests'), limit(150)),
          (snap) => {
            setEditorAccessRequests(
              sortNewestFirst(
                snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EditorAccessRequest, 'id'>) }))
              )
            );
          },
          (err) => console.warn('Live admin editorAccessRequests listener unavailable:', err)
        )
      );
    } else {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'editorAccessRequests'), where('uid', '==', activeUid), limit(20)),
          (snap) => {
            setEditorAccessRequests(
              sortNewestFirst(
                snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EditorAccessRequest, 'id'>) }))
              )
            );
          },
          (err) => console.warn('Live applicant editorAccessRequests listener unavailable:', err)
        )
      );
    }

    if (isAdmin || isEditor) {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'manuscripts'), limit(100)),
          (snap) => {
            setManuscripts(
              sortNewestFirst(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Manuscript, 'id'>) })))
            );
          },
          (err) => console.warn('Live manuscripts listener unavailable:', err)
        )
      );
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'blogPosts'), limit(100)),
          (snap) => {
            setBlogPosts(
              sortNewestFirst(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) })))
            );
          },
          (err) => console.warn('Live admin blogPosts listener unavailable:', err)
        )
      );
    } else if (!isReviewer) {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'manuscripts'), where('authorUid', '==', activeUid), limit(50)),
          (snap) => {
            setManuscripts(
              sortNewestFirst(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Manuscript, 'id'>) })))
            );
          },
          (err) => console.warn('Live author manuscripts listener unavailable:', err)
        )
      );
    }

    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [activeUid, firestoreOnline, isAdmin, isEditor, isReviewer]);

  const signIn = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const signInEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmail(email, password);
  }, []);

  const registerEmailAccount = useCallback(
    async (params: {
      fullName: string;
      email: string;
      password: string;
      publisherBio?: string;
    }) => {
      const cleanName = params.fullName.trim().slice(0, 160);
      const cleanBio = (params.publisherBio || '').trim().slice(0, 2000);
      try {
        if (cleanName) {
          sessionStorage.setItem('kjlr_pending_registration_name', cleanName);
        }
        if (cleanBio) {
          sessionStorage.setItem('kjlr_pending_registration_bio', cleanBio);
        }
      } catch {
        // Ignore storage error
      }
      const cred = await registerWithEmail({
        fullName: cleanName,
        email: params.email,
        password: params.password,
      });
      if (cred.user && cred.user.email) {
        const profileRef = doc(db, 'users', cred.user.uid);
        const existingSnap = await getDoc(profileRef).catch(() => null);
        if (!existingSnap || !existingSnap.exists()) {
          const newProfile: UserProfile = {
            uid: cred.user.uid,
            displayName: cleanName || cred.user.displayName || cred.user.email.split('@')[0],
            email: cred.user.email,
            affiliation: '',
            designation: '',
            bio: cleanBio,
            orcidOrProfileUrl: '',
            researchInterests: [],
            role: 'author',
          };
          await setDoc(profileRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => null);
          setUserProfile(newProfile);
        }
      }
    },
    []
  );

  const sendPasswordResetLink = useCallback(async (email: string) => {
    await sendPasswordReset(email);
  }, []);

  const resendEmailVerificationLink = useCallback(async () => {
    await resendVerificationEmail();
  }, []);

  const refreshVerificationStatus = useCallback(async () => {
    const refreshed = await reloadCurrentUser();
    if (!refreshed) return false;
    setUser({ ...refreshed } as User);
    if (refreshed.emailVerified && refreshed.email) {
      const profileRef = doc(db, 'users', refreshed.uid);
      const existingSnap = await getDoc(profileRef).catch(() => null);
      if (!existingSnap || !existingSnap.exists()) {
        let pendingBio = '';
        try {
          pendingBio = sessionStorage.getItem('kjlr_pending_registration_bio') || '';
          if (pendingBio) sessionStorage.removeItem('kjlr_pending_registration_bio');
        } catch {
          // Ignore
        }
        const newProfile: UserProfile = {
          uid: refreshed.uid,
          displayName: refreshed.displayName || refreshed.email.split('@')[0],
          email: refreshed.email,
          affiliation: '',
          designation: '',
          bio: pendingBio.trim().slice(0, 2000),
          orcidOrProfileUrl: '',
          researchInterests: [],
          role: 'author',
        };
        await setDoc(profileRef, {
          ...newProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => null);
        setUserProfile(newProfile);
      } else {
        setUserProfile(existingSnap.data() as UserProfile);
      }
    }
    return Boolean(refreshed.emailVerified);
  }, []);

  const signOut = useCallback(async () => {
    await signOutUser();
    setManuscripts([]);
    setBlindReviews([]);
    setMessages([]);
    setNotifications([]);
    setUsersList([]);
    setStaffList([]);
    setEditorAccessRequests([]);
    setInquiries([]);
    setVisibilityOrders([]);
  }, []);

  const saveUserProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (!user || !userProfile) return;
      const path = `users/${user.uid}`;
      const payload = {
        displayName: (updates.displayName ?? userProfile.displayName).trim().slice(0, 160),
        affiliation: (updates.affiliation ?? userProfile.affiliation).trim().slice(0, 240),
        designation: (updates.designation ?? userProfile.designation).trim().slice(0, 160),
        bio: (updates.bio ?? userProfile.bio).trim().slice(0, 2000),
        orcidOrProfileUrl: (updates.orcidOrProfileUrl ?? userProfile.orcidOrProfileUrl).trim().slice(0, 300),
        researchInterests: (updates.researchInterests ?? userProfile.researchInterests).slice(0, 10),
        updatedAt: serverTimestamp(),
      };
      try {
        await updateDoc(doc(db, 'users', user.uid), payload);
        setUserProfile({ ...userProfile, ...payload });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user, userProfile]
  );

  const submitManuscript = useCallback(
    async (input: ManuscriptFormInput, options?: { syncBioToProfile?: boolean }) => {
      if (!user) {
        throw new Error('Please sign in with Google or register an author account before uploading your manuscript.');
      }

      const trackingId = generateTrackingId();
      const msId = makeDocId('ms');
      const notifId = makeDocId('ack');
      const keywords = parseKeywords(input.keywordsText);
      const cleanAuthorBio = (input.authorBio || '').trim().slice(0, 2000);

      const manuscriptData: Manuscript = {
        id: msId,
        trackingId,
        authorUid: user.uid,
        authorName: input.authorName.trim().slice(0, 160),
        authorEmail: input.authorEmail.trim().slice(0, 200),
        affiliation: input.affiliation.trim().slice(0, 240),
        designation: input.designation.trim().slice(0, 160),
        coAuthors: input.coAuthors.trim().slice(0, 1000),
        authorBio: cleanAuthorBio,
        title: input.title.trim().slice(0, 320),
        abstract: input.abstract.trim().slice(0, 4000),
        keywords,
        category: input.category,
        submissionType: input.submissionType,
        fileName: input.fileName.trim().slice(0, 240),
        fileSizeBytes: Math.min(Math.max(0, input.fileSizeBytes), 25000000),
        manuscriptContentText: input.manuscriptContentText.trim().slice(0, 60000),
        originalityDeclared: true,
        copyrightConsent: true,
        status: 'Submitted',
        editorialNotes: '',
        assignedReviewerUids: [],
      };

      const ackEmail: EmailNotification = {
        id: notifId,
        recipientUid: manuscriptData.authorUid,
        recipientEmail: manuscriptData.authorEmail,
        trackingId,
        subject: `Manuscript Submission Acknowledgement — ${trackingId}`,
        body: `Dear ${manuscriptData.authorName},\n\nThank you for submitting "${manuscriptData.title}" to Koko Journal of Legal Research (KJLR). Your unique manuscript tracking ID is ${trackingId}. Your submission has been delivered directly to the KJLR Administration & Editorial Approval Queue. Once approved by the Administrator, your paper will be published live on the KJLR website immediately.\n\nWarm regards,\nEditorial Office, Koko Journal of Legal Research\nKoko Legal Publications`,
        eventType: 'submission_ack',
      };

      try {
        const { id: _msId, ...msFields } = manuscriptData;
        const { id: _nId, ...notifFields } = ackEmail;
        const batch = writeBatch(db);
        batch.set(doc(db, 'manuscripts', msId), {
          ...msFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'emailNotifications', notifId), {
          ...notifFields,
          sentAt: serverTimestamp(),
        });
        await batch.commit();

        // Sync publisher/author bio and academic metadata to the user's profile when requested
        if (options?.syncBioToProfile !== false && userProfile) {
          const nextAffiliation = userProfile.affiliation || manuscriptData.affiliation;
          const nextDesignation = userProfile.designation || manuscriptData.designation;
          const nextBio = cleanAuthorBio || userProfile.bio;
          if (
            nextBio !== userProfile.bio ||
            nextAffiliation !== userProfile.affiliation ||
            nextDesignation !== userProfile.designation
          ) {
            await updateDoc(doc(db, 'users', user.uid), {
              displayName: userProfile.displayName || manuscriptData.authorName,
              affiliation: nextAffiliation,
              designation: nextDesignation,
              bio: nextBio,
              orcidOrProfileUrl: userProfile.orcidOrProfileUrl,
              researchInterests: userProfile.researchInterests,
              updatedAt: serverTimestamp(),
            }).catch(() => {
              // Non-blocking profile sync
            });
            setUserProfile((prev) =>
              prev
                ? {
                    ...prev,
                    affiliation: nextAffiliation,
                    designation: nextDesignation,
                    bio: nextBio,
                  }
                : prev
            );
          }
        }

        setManuscripts((prev) => [manuscriptData, ...prev]);
        setNotifications((prev) => [ackEmail, ...prev]);
        return { manuscript: manuscriptData, ackEmail, savedToCloud: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `manuscripts/${msId}`);
      }
    },
    [user, userProfile]
  );

  const resubmitRevision = useCallback(
    async (manuscriptId: string, fileName: string, fileSizeBytes: number, contentText: string) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'manuscripts', manuscriptId), {
          fileName: fileName.trim().slice(0, 240),
          fileSizeBytes: Math.min(Math.max(0, fileSizeBytes), 25000000),
          manuscriptContentText: contentText.trim().slice(0, 60000),
          status: 'Under Peer Review',
          updatedAt: serverTimestamp(),
        });
        setManuscripts((prev) =>
          prev.map((m) =>
            m.id === manuscriptId
              ? { ...m, fileName, fileSizeBytes, manuscriptContentText: contentText, status: 'Under Peer Review' }
              : m
          )
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `manuscripts/${manuscriptId}`);
      }
    },
    [user]
  );

  const publishManuscriptAsPublication = useCallback(
    async (manuscript: Manuscript, params?: PublishManuscriptParams): Promise<Publication> => {
      if (!user || !(isAdmin || isEditor)) {
        throw new Error('Only the Journal Owner or an Owner-approved KJLR Editor can approve and publish manuscripts live.');
      }

      // Deduplicate: if a live publication already exists for this manuscript, ensure status is Published and return it
      const existingPub = publications.find((p) => p.manuscriptId === manuscript.id);
      if (existingPub) {
        if (manuscript.status !== 'Published') {
          try {
            await updateDoc(doc(db, 'manuscripts', manuscript.id), {
              status: 'Published',
              editorialNotes:
                params?.editorialNotes?.trim().slice(0, 4000) ||
                `Approved and published live on ${existingPub.publicationDate}.`,
              updatedAt: serverTimestamp(),
            });
            setManuscripts((prev) =>
              prev.map((m) => (m.id === manuscript.id ? { ...m, status: 'Published' } : m))
            );
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, `manuscripts/${manuscript.id}`);
          }
        }
        return existingPub;
      }

      const pubId = makeDocId('pub');
      const notifId = makeDocId('pub_notice');
      const defaultIssue = issues.find((i) => i.status === 'current') || issues[0];
      const pubFields = buildPublicationPayloadFromManuscript(manuscript, {
        issueId: params?.issueId ?? defaultIssue?.id ?? '',
        volume: params?.volume ?? defaultIssue?.volume ?? 1,
        issueNumber: params?.issueNumber ?? defaultIssue?.issueNumber ?? 1,
        pageRange: params?.pageRange ?? '',
        publicationDate: params?.publicationDate,
        doi: params?.doi ?? '',
        editorialNotes: params?.editorialNotes,
      });

      const newPub: Publication = {
        id: pubId,
        ...pubFields,
      };

      const approvalNote =
        (params?.editorialNotes || '').trim().slice(0, 4000) ||
        `Approved by KJLR Administration and published live on the website (${pubFields.publicationDate}).`;

      const emailPayload = {
        recipientUid: manuscript.authorUid,
        recipientEmail: manuscript.authorEmail,
        trackingId: manuscript.trackingId,
        subject: `Manuscript Approved & Published Live — ${manuscript.trackingId}`,
        body: `Dear ${manuscript.authorName},\n\nCongratulations! Your manuscript "${manuscript.title}" (${manuscript.trackingId}) has been approved by KJLR Administration and is now published live on the Koko Journal of Legal Research website.\n\nPublication Date: ${pubFields.publicationDate}\nCategory: ${pubFields.category}\n${pubFields.pageRange ? `Pages: ${pubFields.pageRange}\n` : ''}${pubFields.doi ? `DOI: ${pubFields.doi}\n` : ''}\n${approvalNote}\n\nWarm regards,\nKoko Journal of Legal Research (KJLR)\nKoko Legal Publications`,
        eventType: 'publication_notice' as const,
        sentAt: serverTimestamp(),
      };

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'publications', pubId), {
          ...pubFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'manuscripts', manuscript.id), {
          status: 'Published',
          editorialNotes: approvalNote,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'emailNotifications', notifId), emailPayload);
        await batch.commit();

        setPublications((prev) => [newPub, ...prev.filter((p) => p.id !== pubId)]);
        setManuscripts((prev) =>
          prev.map((m) =>
            m.id === manuscript.id
              ? { ...m, status: 'Published', editorialNotes: approvalNote }
              : m
          )
        );
        setNotifications((prev) => [{ id: notifId, ...emailPayload }, ...prev]);
        return newPub;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `publications/${pubId}`);
      }
    },
    [user, isAdmin, isEditor, publications, issues]
  );

  const updateManuscriptStatus = useCallback(
    async (manuscriptId: string, status: ManuscriptStatus, editorialNotes: string) => {
      const target = manuscripts.find((m) => m.id === manuscriptId);
      if (!target) return;
      if (user && (isEditor || isAdmin)) {
        // Selecting "Published" always creates the live publication on the website atomically
        if (status === 'Published') {
          await publishManuscriptAsPublication(target, { editorialNotes });
          return;
        }
        try {
          const notifId = makeDocId('status');
          const batch = writeBatch(db);
          batch.update(doc(db, 'manuscripts', manuscriptId), {
            status,
            editorialNotes: editorialNotes.trim().slice(0, 4000),
            updatedAt: serverTimestamp(),
          });
          const eventType: EmailNotification['eventType'] =
            status === 'Revision Required'
              ? 'revision_request'
              : status === 'Accepted' || status === 'Rejected'
                ? 'editorial_decision'
                : 'status_update';
          const emailPayload = {
            recipientUid: target.authorUid,
            recipientEmail: target.authorEmail,
            trackingId: target.trackingId,
            subject: `Editorial Status Update (${target.trackingId}): ${status}`,
            body: `Dear ${target.authorName},\n\nThe editorial status of your manuscript "${target.title}" (${target.trackingId}) has been updated to: ${status}.\n\n${editorialNotes ? `Editorial Note:\n${editorialNotes}\n\n` : ''}Editorial Office, Koko Journal of Legal Research (KJLR).`,
            eventType,
            sentAt: serverTimestamp(),
          };
          batch.set(doc(db, 'emailNotifications', notifId), emailPayload);
          await batch.commit();
          setManuscripts((prev) =>
            prev.map((m) => (m.id === manuscriptId ? { ...m, status, editorialNotes } : m))
          );
          setNotifications((prev) => [{ id: notifId, ...emailPayload }, ...prev]);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `manuscripts/${manuscriptId}`);
        }
      }
    },
    [user, isEditor, isAdmin, manuscripts, publishManuscriptAsPublication]
  );

  const assignBlindReviewer = useCallback(
    async (manuscript: Manuscript, reviewerUid: string) => {
      if (!user || !(isEditor || isAdmin)) return;
      const reviewId = makeDocId('rev');
      const blindCopy = stripAuthorMetadataForBlindReview(manuscript);
      const nextReviewers = Array.from(new Set([...manuscript.assignedReviewerUids, reviewerUid])).slice(0, 5);

      const blindDoc: Omit<BlindReview, 'id'> = {
        ...blindCopy,
        reviewerUid,
        reviewStatus: 'Assigned',
        recommendation: 'Pending',
        commentsForAuthor: '',
        confidentialCommentsForEditor: '',
      };

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'blindReviews', reviewId), {
          ...blindDoc,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'manuscripts', manuscript.id), {
          assignedReviewerUids: nextReviewers,
          status: 'Under Peer Review',
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setBlindReviews((prev) => [{ id: reviewId, ...blindDoc }, ...prev]);
        setManuscripts((prev) =>
          prev.map((m) =>
            m.id === manuscript.id
              ? { ...m, assignedReviewerUids: nextReviewers, status: 'Under Peer Review' }
              : m
          )
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `blindReviews/${reviewId}`);
      }
    },
    [user, isEditor, isAdmin]
  );

  const submitBlindReview = useCallback(
    async (
      reviewId: string,
      recommendation: ReviewRecommendation,
      commentsForAuthor: string,
      confidentialCommentsForEditor: string
    ) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'blindReviews', reviewId), {
          reviewStatus: 'Completed',
          recommendation,
          commentsForAuthor: commentsForAuthor.trim().slice(0, 6000),
          confidentialCommentsForEditor: confidentialCommentsForEditor.trim().slice(0, 6000),
          updatedAt: serverTimestamp(),
        });
        setBlindReviews((prev) =>
          prev.map((r) =>
            r.id === reviewId
              ? {
                  ...r,
                  reviewStatus: 'Completed',
                  recommendation,
                  commentsForAuthor,
                  confidentialCommentsForEditor,
                }
              : r
          )
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `blindReviews/${reviewId}`);
      }
    },
    [user]
  );

  const sendManuscriptMessage = useCallback(
    async (manuscript: Manuscript, body: string) => {
      if (!user || !body.trim()) return;
      const msgId = makeDocId('msg');
      const senderRole: 'author' | 'editor' | 'admin' = isAdmin
        ? 'admin'
        : isEditor
          ? 'editor'
          : 'author';
      const senderLabel =
        senderRole === 'author'
          ? manuscript.authorName
          : senderRole === 'admin'
            ? 'KJLR Administration'
            : 'KJLR Editorial Desk';
      const payload: Omit<ManuscriptMessage, 'id'> = {
        manuscriptId: manuscript.id,
        trackingId: manuscript.trackingId,
        authorUid: manuscript.authorUid,
        senderUid: user.uid,
        senderRole,
        senderLabel,
        body: body.trim().slice(0, 4000),
      };
      try {
        await setDoc(doc(db, 'manuscriptMessages', msgId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        setMessages((prev) => [...prev, { id: msgId, ...payload }]);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `manuscriptMessages/${msgId}`);
      }
    },
    [user, isAdmin, isEditor]
  );

  const createPublication = useCallback(
    async (pub: Omit<Publication, 'id' | 'createdAt' | 'updatedAt'>): Promise<Publication> => {
      if (!user || !(isAdmin || isEditor)) {
        throw new Error('Only the Journal Owner or an Owner-approved KJLR Editor can publish directly to the live archive.');
      }
      const pubId = makeDocId('pub');
      const sanitized = sanitizePublicationInput(pub);
      const created: Publication = { id: pubId, ...sanitized };
      try {
        await setDoc(doc(db, 'publications', pubId), {
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setPublications((prev) => [created, ...prev.filter((p) => p.id !== pubId)]);
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `publications/${pubId}`);
      }
    },
    [user, isAdmin, isEditor]
  );

  const deletePublication = useCallback(async (pubId: string) => {
    try {
      await deleteDoc(doc(db, 'publications', pubId));
      setPublications((prev) => prev.filter((p) => p.id !== pubId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `publications/${pubId}`);
    }
  }, []);

  const createIssue = useCallback(async (issue: Omit<JournalIssue, 'id' | 'createdAt' | 'updatedAt'>) => {
    const issueId = makeDocId('issue');
    try {
      await setDoc(doc(db, 'issues', issueId), {
        ...issue,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setIssues((prev) => [{ id: issueId, ...issue }, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `issues/${issueId}`);
    }
  }, []);

  const updateIssueStatus = useCallback(
    async (issueId: string, status: 'forthcoming' | 'current' | 'archived') => {
      try {
        await updateDoc(doc(db, 'issues', issueId), {
          status,
          updatedAt: serverTimestamp(),
        });
        setIssues((prev) => prev.map((i) => (i.id === issueId ? { ...i, status } : i)));
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `issues/${issueId}`);
      }
    },
    []
  );

  const addBoardMember = useCallback(async (member: Omit<BoardMember, 'id' | 'createdAt' | 'updatedAt'>) => {
    const memberId = makeDocId('board');
    try {
      await setDoc(doc(db, 'boardMembers', memberId), {
        ...member,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setBoardMembers((prev) => [...prev, { id: memberId, ...member }].sort((a, b) => a.displayOrder - b.displayOrder));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `boardMembers/${memberId}`);
    }
  }, []);

  const deleteBoardMember = useCallback(async (memberId: string) => {
    try {
      await deleteDoc(doc(db, 'boardMembers', memberId));
      setBoardMembers((prev) => prev.filter((b) => b.id !== memberId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `boardMembers/${memberId}`);
    }
  }, []);

  const saveJournalSettings = useCallback(async (nextSettings: JournalSettings) => {
    const payload = {
      issn: nextSettings.issn.trim() || 'To be assigned',
      journalName: nextSettings.journalName.trim().slice(0, 160),
      abbreviation: nextSettings.abbreviation.trim().slice(0, 24),
      publisher: nextSettings.publisher.trim().slice(0, 160),
      founderName: nextSettings.founderName.trim().slice(0, 120),
      founderBio: nextSettings.founderBio.trim().slice(0, 3000),
      founderAcademicBackground: nextSettings.founderAcademicBackground.trim().slice(0, 2000),
      founderResearchInterests: nextSettings.founderResearchInterests.slice(0, 10),
      founderProfileUrl: nextSettings.founderProfileUrl.trim().slice(0, 300),
      callForPapersOpen: Boolean(nextSettings.callForPapersOpen),
      callForPapersTitle: nextSettings.callForPapersTitle.trim().slice(0, 240),
      callForPapersDeadline: nextSettings.callForPapersDeadline.trim().slice(0, 120),
      callForPapersNote: nextSettings.callForPapersNote.trim().slice(0, 2000),
      contactEmail: nextSettings.contactEmail.trim().slice(0, 200),
      editorialOfficeLocation: nextSettings.editorialOfficeLocation.trim().slice(0, 240),
      paymentUpiId: (nextSettings.paymentUpiId || '').trim().slice(0, 120),
      paymentBeneficiaryName: (nextSettings.paymentBeneficiaryName || nextSettings.publisher).trim().slice(0, 160),
      paymentBankDetails: (nextSettings.paymentBankDetails || '').trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'journalSettings', 'main'), payload);
      setSettings(nextSettings);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'journalSettings/main');
    }
  }, []);

  const assignStaffRole = useCallback(
    async (targetUser: UserProfile, role: Exclude<UserRole, 'admin'>, expertise: string[]) => {
      if (!user || !isAdmin) return;
      if (targetUser.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
        return;
      }
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', targetUser.uid), {
          role,
          updatedAt: serverTimestamp(),
        });
        if (role === 'editor' || role === 'reviewer') {
          batch.set(doc(db, 'staff', targetUser.uid), {
            uid: targetUser.uid,
            displayName: targetUser.displayName,
            role,
            expertise: expertise.slice(0, 10),
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          // Demoting to author: deactivate staff doc if present
          const existingStaff = staffList.find((s) => s.uid === targetUser.uid);
          if (existingStaff) {
            batch.update(doc(db, 'staff', targetUser.uid), {
              active: false,
              updatedAt: serverTimestamp(),
            });
          }
        }
        await batch.commit();
        await refreshWorkspaceData();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `staff/${targetUser.uid}`);
      }
    },
    [user, isAdmin, staffList, refreshWorkspaceData]
  );

  const submitEditorAccessRequest = useCallback(
    async (input: EditorAccessRequestInput) => {
      if (!user) {
        throw new Error('Please sign in or register an account before requesting Editor Portal permission.');
      }
      const reqId = makeDocId('edreq');
      const expertise = parseKeywords(input.expertiseText).slice(0, 10);
      const roleLabel = input.requestedRole === 'editor' ? 'Editorial Desk (Editor)' : 'Double-Blind Peer Reviewer';

      const requestData: EditorAccessRequest = {
        id: reqId,
        uid: user.uid,
        applicantName: input.applicantName.trim().slice(0, 160),
        applicantEmail: input.applicantEmail.trim().slice(0, 200),
        affiliation: input.affiliation.trim().slice(0, 240),
        designation: input.designation.trim().slice(0, 160),
        requestedRole: input.requestedRole,
        expertise,
        statement: input.statement.trim().slice(0, 2000),
        status: 'Pending',
        reviewedByEmail: '',
        reviewNote: '',
      };

      const { id: _reqId, ...reqFields } = requestData;
      const recipientEmail = resolveInquiryRecipientEmail(OFFICIAL_INQUIRY_EMAIL);

      const [cloudResult, emailResult] = await Promise.allSettled([
        setDoc(doc(db, 'editorAccessRequests', reqId), {
          ...reqFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        sendInquiryEmailDirect(
          {
            name: requestData.applicantName,
            email: requestData.applicantEmail,
            inquiryType:
              input.requestedRole === 'editor'
                ? 'Editorial Board Application'
                : 'Peer Reviewer Application',
            subject: `Portal Permission Request: ${roleLabel} — ${requestData.applicantName}`,
            message: [
              `Applicant: ${requestData.applicantName} (${requestData.applicantEmail})`,
              `Requested Portal Access: ${roleLabel}`,
              `Affiliation: ${requestData.affiliation}`,
              `Designation: ${requestData.designation}`,
              `Legal Expertise: ${expertise.join(', ')}`,
              '',
              'Statement of Credentials & Purpose:',
              requestData.statement,
              '',
              'To approve or decline this permission request with 1 click, sign in as Journal Owner (kunal2005singhh@gmail.com) and open Portal -> Journal Administration -> Editor Permissions.',
            ].join('\n'),
          },
          reqId,
          recipientEmail
        ),
      ]);

      const savedToCloud = cloudResult.status === 'fulfilled';
      if (!savedToCloud) {
        handleFirestoreError(cloudResult.reason, OperationType.CREATE, `editorAccessRequests/${reqId}`);
      }

      const emailDispatch =
        emailResult.status === 'fulfilled'
          ? emailResult.value
          : {
              delivered: false,
              recipient: recipientEmail,
              activationRequired: false,
              message: 'Email notification could not be sent.',
            };

      setEditorAccessRequests((prev) => [requestData, ...prev.filter((r) => r.id !== reqId)]);

      return {
        request: requestData,
        emailDelivered: emailDispatch.delivered,
        activationRequired: emailDispatch.activationRequired,
        savedToCloud,
      };
    },
    [user]
  );

  const reviewEditorAccessRequest = useCallback(
    async (
      request: EditorAccessRequest,
      decision: 'Approved' | 'Declined' | 'Revoked',
      reviewNote = ''
    ) => {
      if (!user || !isAdmin) return;
      const cleanNote = reviewNote.trim().slice(0, 1000);
      const roleLabel = request.requestedRole === 'editor' ? 'Editorial Desk (Editor)' : 'Double-Blind Peer Reviewer';
      const notifId = makeDocId('edperm');

      try {
        const userDocSnap = await getDoc(doc(db, 'users', request.uid)).catch(() => null);
        const batch = writeBatch(db);

        batch.update(doc(db, 'editorAccessRequests', request.id), {
          status: decision,
          reviewedByEmail: BOOTSTRAPPED_ADMIN_EMAIL,
          reviewNote: cleanNote,
          updatedAt: serverTimestamp(),
        });

        if (decision === 'Approved') {
          batch.set(doc(db, 'staff', request.uid), {
            uid: request.uid,
            displayName: request.applicantName.trim().slice(0, 160),
            role: request.requestedRole,
            expertise: request.expertise.slice(0, 10),
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (userDocSnap?.exists()) {
            batch.update(doc(db, 'users', request.uid), {
              role: request.requestedRole,
              updatedAt: serverTimestamp(),
            });
          }
        } else if (decision === 'Revoked') {
          batch.set(doc(db, 'staff', request.uid), {
            uid: request.uid,
            displayName: request.applicantName.trim().slice(0, 160),
            role: request.requestedRole,
            expertise: request.expertise.slice(0, 10),
            active: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (userDocSnap?.exists()) {
            batch.update(doc(db, 'users', request.uid), {
              role: 'author',
              updatedAt: serverTimestamp(),
            });
          }
        }

        const notifSubject =
          decision === 'Approved'
            ? `KJLR Portal Permission Granted — ${roleLabel}`
            : decision === 'Revoked'
              ? `KJLR Portal Permission Revoked — ${roleLabel}`
              : `KJLR Portal Permission Update — ${roleLabel}`;
        const notifBody =
          decision === 'Approved'
            ? `Dear ${request.applicantName},\n\nThe Journal Owner (${BOOTSTRAPPED_ADMIN_EMAIL}) has approved your request for ${roleLabel} access on Koko Journal of Legal Research (KJLR). Your portal workspace is now unlocked.\n\n${cleanNote ? `Owner Note: ${cleanNote}\n\n` : ''}Warm regards,\nKoko Journal of Legal Research`
            : decision === 'Revoked'
              ? `Dear ${request.applicantName},\n\nYour ${roleLabel} portal access on Koko Journal of Legal Research (KJLR) has been revoked by the Journal Owner. Your account remains active as an Author.\n\n${cleanNote ? `Owner Note: ${cleanNote}\n\n` : ''}Koko Journal of Legal Research`
              : `Dear ${request.applicantName},\n\nYour request for ${roleLabel} access on Koko Journal of Legal Research (KJLR) was not approved at this time.\n\n${cleanNote ? `Owner Note: ${cleanNote}\n\n` : ''}Koko Journal of Legal Research`;

        const notifPayload = {
          recipientUid: request.uid,
          recipientEmail: request.applicantEmail,
          trackingId: request.id.slice(0, 40),
          subject: notifSubject.slice(0, 240),
          body: notifBody.slice(0, 4000),
          eventType: 'status_update' as const,
          sentAt: serverTimestamp(),
        };
        batch.set(doc(db, 'emailNotifications', notifId), notifPayload);

        await batch.commit();

        setEditorAccessRequests((prev) =>
          prev.map((r) =>
            r.id === request.id
              ? {
                  ...r,
                  status: decision,
                  reviewedByEmail: BOOTSTRAPPED_ADMIN_EMAIL,
                  reviewNote: cleanNote,
                }
              : r
          )
        );
        setNotifications((prev) => [{ id: notifId, ...notifPayload }, ...prev]);
        await refreshWorkspaceData();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `editorAccessRequests/${request.id}`);
      }
    },
    [user, isAdmin, refreshWorkspaceData]
  );

  const subscribeNewsletter = useCallback(async (email: string) => {
    const subId = makeDocId('sub');
    try {
      await setDoc(doc(db, 'newsletterSubscribers', subId), {
        email: email.trim().toLowerCase().slice(0, 200),
        subscribedAt: serverTimestamp(),
      });
      setSubscriberCount((c) => c + 1);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `newsletterSubscribers/${subId}`);
    }
  }, []);

  const submitContactInquiry = useCallback(
    async (data: {
      name: string;
      email: string;
      inquiryType: ContactInquiry['inquiryType'];
      subject: string;
      message: string;
    }) => {
      const inqId = makeDocId('inq');
      const recipientEmail = resolveInquiryRecipientEmail(OFFICIAL_INQUIRY_EMAIL);
      const payload = {
        name: data.name.trim().slice(0, 160),
        email: data.email.trim().slice(0, 200),
        inquiryType: data.inquiryType,
        subject: data.subject.trim().slice(0, 240),
        message: data.message.trim().slice(0, 4000),
        status: 'New' as const,
        createdAt: serverTimestamp(),
      };

      const [cloudResult, emailResult] = await Promise.allSettled([
        setDoc(doc(db, 'contactInquiries', inqId), payload),
        sendInquiryEmailDirect(
          {
            name: payload.name,
            email: payload.email,
            inquiryType: payload.inquiryType,
            subject: payload.subject,
            message: payload.message,
          },
          inqId,
          recipientEmail
        ),
      ]);

      const savedToCloud = cloudResult.status === 'fulfilled';
      const emailDispatch =
        emailResult.status === 'fulfilled'
          ? emailResult.value
          : {
              delivered: false,
              recipient: recipientEmail,
              activationRequired: false,
              message: 'Email relay could not be reached.',
            };

      if (!savedToCloud && !emailDispatch.delivered && !emailDispatch.activationRequired) {
        handleFirestoreError(
          cloudResult.status === 'rejected' ? cloudResult.reason : new Error(emailDispatch.message),
          OperationType.CREATE,
          `contactInquiries/${inqId}`
        );
      }

      return {
        inquiryId: inqId,
        recipientEmail: emailDispatch.recipient,
        emailDelivered: emailDispatch.delivered,
        activationRequired: emailDispatch.activationRequired,
        savedToCloud,
      };
    },
    []
  );

  const updateInquiryStatus = useCallback(async (inquiryId: string, status: ContactInquiry['status']) => {
    try {
      await updateDoc(doc(db, 'contactInquiries', inquiryId), { status });
      setInquiries((prev) => prev.map((i) => (i.id === inquiryId ? { ...i, status } : i)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contactInquiries/${inquiryId}`);
    }
  }, []);

  const submitVisibilityOrder = useCallback(
    async (input: VisibilityOrderFormInput) => {
      const orderRef = generateVisibilityOrderRef();
      const orderId = makeDocId('rva');
      const notifId = makeDocId('rva_ack');
      const signedInUser = Boolean(user);
      const userUid = signedInUser && user ? user.uid : 'guest';

      const orderData: VisibilityOrder = {
        id: orderId,
        orderRef,
        userUid,
        authorName: input.authorName.trim().slice(0, 160),
        authorEmail: input.authorEmail.trim().slice(0, 200),
        contactNumber: input.contactNumber.trim().slice(0, 32),
        paperTitle: input.paperTitle.trim().slice(0, 320),
        abstract: input.abstract.trim().slice(0, 4000),
        pdfFileName: input.pdfFileName.trim().slice(0, 240),
        pdfFileSizeBytes: Math.min(Math.max(0, input.pdfFileSizeBytes), 25_000_000),
        preferredPlatforms: input.preferredPlatforms.slice(0, 3),
        authorConsent: true,
        paymentConfirmed: true,
        paymentReference: input.paymentReference.trim().slice(0, 120),
        serviceFeeInr: RESEARCH_VISIBILITY_FEE_INR,
        paymentStatus: 'Pending Verification',
        completionStatus: 'In Progress',
        platformLinks: '',
        adminNotes: '',
      };

      const ackEmail: EmailNotification = {
        id: notifId,
        recipientUid: userUid,
        recipientEmail: orderData.authorEmail,
        trackingId: orderRef,
        subject: `Processing Activated — Research Visibility Assistance Order ${orderRef}`,
        body: `Dear ${orderData.authorName},\n\nYour ₹399 payment confirmation has been recorded and order processing has been activated for Koko Legal Publications' optional Research Visibility Assistance service. Your order reference number is ${orderRef}.\n\nPaper Title: ${orderData.paperTitle}\nUploaded PDF: ${orderData.pdfFileName}\nSelected Academic Platforms: ${orderData.preferredPlatforms.join(', ')}\nPayment Reference Recorded: ${orderData.paymentReference}\nOrder Status: In Progress (Processing Activated)\nPayment Verification: Pending Administrative Reconciliation\n\nOur support desk is now initiating metadata preparation and platform submission guidance for your selected platforms while verifying your ₹399 UTR reference. As stated in our transparency policy, all third-party submissions and indexing decisions remain subject to the independent policies of SSRN, Academia.edu, and Google Scholar, and this optional service is completely separate from KJLR's free website publication and peer-review process.\n\nWarm regards,\nKoko Legal Publications — Research Visibility Support Desk\nContact: ${settings.contactEmail}`,
        eventType: 'visibility_order_ack',
      };

      try {
        const { id: _orderId, ...orderFields } = orderData;
        if (signedInUser) {
          const { id: _nId, ...notifFields } = ackEmail;
          const batch = writeBatch(db);
          batch.set(doc(db, 'visibilityOrders', orderId), {
            ...orderFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'emailNotifications', notifId), {
            ...notifFields,
            sentAt: serverTimestamp(),
          });
          await batch.commit();
          setVisibilityOrders((prev) => [orderData, ...prev]);
          setNotifications((prev) => [ackEmail, ...prev]);
          return { order: orderData, ackEmail, savedToCloud: true };
        } else {
          await setDoc(doc(db, 'visibilityOrders', orderId), {
            ...orderFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setVisibilityOrders((prev) => [orderData, ...prev]);
          return { order: orderData, ackEmail, savedToCloud: true };
        }
      } catch (err) {
        console.error('Error persisting visibility order:', err);
        setVisibilityOrders((prev) => [orderData, ...prev]);
        return { order: orderData, ackEmail, savedToCloud: false };
      }
    },
    [user, settings.contactEmail]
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
      if (!user || !isAdmin) return;
      const target = visibilityOrders.find((o) => o.id === orderId);
      if (!target) return;

      const cleanLinks = updates.platformLinks.trim().slice(0, 2000);
      const cleanNotes = updates.adminNotes.trim().slice(0, 3000);
      const notifId = makeDocId('rva_upd');

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'visibilityOrders', orderId), {
          paymentStatus: updates.paymentStatus,
          completionStatus: updates.completionStatus,
          platformLinks: cleanLinks,
          adminNotes: cleanNotes,
          updatedAt: serverTimestamp(),
        });

        const emailPayload = {
          recipientUid: target.userUid,
          recipientEmail: target.authorEmail,
          trackingId: target.orderRef,
          subject: `Visibility Assistance Update (${target.orderRef}): ${updates.completionStatus}`,
          body: `Dear ${target.authorName},\n\nYour Research Visibility Assistance order (${target.orderRef}) for "${target.paperTitle}" has been updated.\n\nPayment Status: ${updates.paymentStatus}\nCompletion Status: ${updates.completionStatus}\n${cleanLinks ? `\nPlatform Links / Confirmation:\n${cleanLinks}\n` : ''}${cleanNotes ? `\nSupport Desk Notes:\n${cleanNotes}\n` : ''}\nKoko Legal Publications`,
          eventType: 'visibility_order_update' as const,
          sentAt: serverTimestamp(),
        };
        batch.set(doc(db, 'emailNotifications', notifId), emailPayload);
        await batch.commit();

        setVisibilityOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  paymentStatus: updates.paymentStatus,
                  completionStatus: updates.completionStatus,
                  platformLinks: cleanLinks,
                  adminNotes: cleanNotes,
                }
              : o
          )
        );
        setNotifications((prev) => [{ id: notifId, ...emailPayload }, ...prev]);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `visibilityOrders/${orderId}`);
      }
    },
    [user, isAdmin, visibilityOrders]
  );

  const deleteVisibilityOrder = useCallback(
    async (orderId: string) => {
      if (!user || !isAdmin) return;
      try {
        await deleteDoc(doc(db, 'visibilityOrders', orderId));
        setVisibilityOrders((prev) => prev.filter((o) => o.id !== orderId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `visibilityOrders/${orderId}`);
      }
    },
    [user, isAdmin]
  );

  const createBlogPost = useCallback(
    async (input: BlogPostFormInput): Promise<BlogPost> => {
      if (!user) {
        throw new Error('Please sign in with Google or your registered KJLR account to upload a blog or news post.');
      }
      const postId = makeDocId('blog');
      const canPublishDirectly = isAdmin || isEditor;
      const effectiveStatus = canPublishDirectly ? input.status : 'Draft';
      const effectiveFeatured = canPublishDirectly ? Boolean(input.featured) : false;

      const payload: Omit<BlogPost, 'id'> = {
        title: input.title.trim().slice(0, 240),
        postType: input.postType,
        category: input.category.trim().slice(0, 100),
        authorName: input.authorName.trim().slice(0, 160),
        authorUid: user.uid,
        summary: input.summary.trim().slice(0, 600),
        content: input.content.trim().slice(0, 40000),
        tags: parseKeywords(input.tagsText).slice(0, 10),
        publishDate: input.publishDate.trim().slice(0, 64),
        sourceOrCitation: input.sourceOrCitation.trim().slice(0, 300),
        featured: effectiveFeatured,
        status: effectiveStatus,
      };

      try {
        await setDoc(doc(db, 'blogPosts', postId), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const created: BlogPost = { id: postId, ...payload };
        setBlogPosts((prev) => [created, ...prev]);
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `blogPosts/${postId}`);
        throw err;
      }
    },
    [user, isAdmin, isEditor]
  );

  const updateBlogPost = useCallback(
    async (postId: string, input: BlogPostFormInput) => {
      if (!user) return;
      const canManageAll = isAdmin || isEditor;
      const cleanTags = parseKeywords(input.tagsText).slice(0, 10);
      const baseUpdates = {
        title: input.title.trim().slice(0, 240),
        postType: input.postType,
        category: input.category.trim().slice(0, 100),
        authorName: input.authorName.trim().slice(0, 160),
        summary: input.summary.trim().slice(0, 600),
        content: input.content.trim().slice(0, 40000),
        tags: cleanTags,
        publishDate: input.publishDate.trim().slice(0, 64),
        sourceOrCitation: input.sourceOrCitation.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      };
      const fullUpdates = canManageAll
        ? {
            ...baseUpdates,
            featured: Boolean(input.featured),
            status: input.status,
          }
        : baseUpdates;

      try {
        await updateDoc(doc(db, 'blogPosts', postId), fullUpdates);
        setBlogPosts((prev) =>
          prev.map((post) =>
            post.id === postId
              ? {
                  ...post,
                  ...baseUpdates,
                  ...(canManageAll ? { featured: Boolean(input.featured), status: input.status } : {}),
                }
              : post
          )
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `blogPosts/${postId}`);
        throw err;
      }
    },
    [user, isAdmin, isEditor]
  );

  const deleteBlogPost = useCallback(
    async (postId: string) => {
      if (!user || (!isAdmin && !isEditor)) return;
      try {
        await deleteDoc(doc(db, 'blogPosts', postId));
        setBlogPosts((prev) => prev.filter((p) => p.id !== postId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `blogPosts/${postId}`);
      }
    },
    [user, isAdmin, isEditor]
  );

  const exportBackupJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        journal: settings.journalName,
        settings,
        boardMembers,
        issues,
        publications,
        blogPosts,
        manuscripts,
        blindReviews,
        inquiries,
        visibilityOrders,
        subscriberCount,
      },
      null,
      2
    );
  }, [settings, boardMembers, issues, publications, blogPosts, manuscripts, blindReviews, inquiries, visibilityOrders, subscriberCount]);

  const allIssuesIncludingDemo = useMemo(
    () => (issues.length > 0 ? issues : [DEMO_INAUGURAL_ISSUE]),
    [issues]
  );

  const allPublicationsIncludingDemo = useMemo(
    () => (publications.length > 0 ? publications : DEMO_SPECIMEN_PUBLICATIONS),
    [publications]
  );

  const allBlogPostsIncludingDemo = useMemo(() => {
    const publishedLive = blogPosts.filter((p) => p.status === 'Published');
    return publishedLive.length > 0 ? blogPosts : [...blogPosts, ...DEMO_SPECIMEN_BLOG_POSTS];
  }, [blogPosts]);

  const value: JournalContextValue = {
    user,
    authReady,
    userProfile,
    effectiveRole,
    isAdmin,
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
    signIn,
    signInEmail,
    registerEmailAccount,
    resendEmailVerificationLink,
    refreshVerificationStatus,
    sendPasswordResetLink,
    signOut,
    refreshPublicData,
    refreshWorkspaceData,
    saveUserProfile,
    submitManuscript,
    resubmitRevision,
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
  if (!ctx) throw new Error('useJournal must be used within JournalProvider');
  return ctx;
}
