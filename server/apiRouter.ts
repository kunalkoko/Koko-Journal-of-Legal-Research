import fs from 'node:fs';
import express, { type Request, type Response, type NextFunction, type Router } from 'express';
import multer from 'multer';
import type { DatabaseSync } from 'node:sqlite';
import { DEFAULT_JOURNAL_SETTINGS } from '../src/data/journalContent.ts';
import {
  buildPublicationPayloadFromManuscript,
  generateTrackingId,
  generateVisibilityOrderRef,
  getRoleDisplayLabel,
  isValidEmail,
  LEGAL_CATEGORIES,
  MANUSCRIPT_STATUSES,
  parseKeywords,
  RESEARCH_VISIBILITY_FEE_INR,
  sanitizePublicationInput,
  stripAuthorMetadataForBlindReview,
  validateBlogPostInput,
  validateEditorAccessRequest,
  validateVisibilityOrderInput,
  type AccountStatus,
  type ApprovalStage,
  type BlindReview,
  type BlogPost,
  type BoardMember,
  type ContactInquiry,
  type EditorAccessRequest,
  type EditorialRecommendationValue,
  type EditorPermission,
  type EmailNotification,
  type JournalIssue,
  type JournalSettings,
  type Manuscript,
  type ManuscriptMessage,
  type ManuscriptStatus,
  type Publication,
  type ReviewRecommendation,
  type StaffMember,
  type UserProfile,
  type VisibilityOrder,
} from '../src/utils/journalLogic.ts';
import {
  removeTeamLobbyMember,
  upsertTeamLobbyMember,
} from './teamLobbySync.ts';
import type { ServerUserRole } from './db.ts';
import {
  buildAccountActivationEmail,
  buildEditorialDecisionEmail,
  buildFinalPublicationEmail,
  buildLoginNotificationEmail,
  buildManuscriptSubmissionEmail,
  buildRegistrationWelcomeEmail,
  buildRevisionRequestEmail,
  dispatchEmailWithLog,
  getFounderNotificationSettings,
  notifyFounderActivity,
  recordAuditLog,
} from './emailTemplates.ts';
import {
  attachFounderGovernanceRoutes,
  editorCanHandleBlog,
  editorCanHandleManuscript,
  mapAnnouncementRow,
  mapAuditLogRow,
  mapEmailDispatchLogRow,
  sanitizeEditorPermissions,
} from './founderGovernanceRouter.ts';
import {
  createRateLimiter,
  generateId,
  generateSessionToken,
  generateSixDigitCode,
  getContentTypeForFilename,
  hashOtpCode,
  hashSecret,
  hashToken,
  isSmtpConfigured,
  resolveConfinedUploadPath,
  sendTransactionalEmail,
  timingSafeStringEqual,
  validateAndStoreUpload,
  verifyOtpCode,
  verifySecret,
} from './security.ts';

export interface AuthSessionUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  role: ServerUserRole;
  editorPermissions: EditorPermission[];
  accountStatus: AccountStatus;
}

interface AuthedRequest extends Request {
  authUser?: AuthSessionUser;
  authTokenHash?: string;
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const DEFAULT_OWNER_EMAIL = 'kunal2005singhh@gmail.com';

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getConfiguredOwnerEmail(): string {
  return (process.env.OWNER_EMAIL?.trim() || DEFAULT_OWNER_EMAIL).toLowerCase();
}

function getConfiguredOwnerPasscode(): string {
  return process.env.OWNER_PASSCODE?.trim() || '';
}

function mapUserProfileRow(row: Record<string, unknown>, effectiveRole: ServerUserRole): UserProfile {
  return {
    uid: String(row.uid),
    displayName: String(row.display_name || ''),
    email: String(row.email || ''),
    affiliation: String(row.affiliation || ''),
    designation: String(row.designation || ''),
    bio: String(row.bio || ''),
    orcidOrProfileUrl: String(row.orcid_url || ''),
    researchInterests: safeJsonParse<string[]>(row.research_interests_json, []),
    role: effectiveRole,
    editorPermissions: sanitizeEditorPermissions(safeJsonParse<string[]>(row.editor_permissions_json, [])),
    accountStatus: (row.account_status as AccountStatus) || 'active',
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapStaffRow(row: Record<string, unknown>): StaffMember {
  return {
    uid: String(row.uid),
    displayName: String(row.display_name || ''),
    role:
      row.role === 'managing_editor'
        ? 'managing_editor'
        : row.role === 'editor'
          ? 'editor'
          : 'reviewer',
    expertise: safeJsonParse<string[]>(row.expertise_json, []),
    permissions: sanitizeEditorPermissions(safeJsonParse<string[]>(row.permissions_json, [])),
    active: Boolean(row.active),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapBoardMemberRow(row: Record<string, unknown>): BoardMember {
  return {
    id: String(row.id),
    name: String(row.name),
    roleTitle: String(row.role_title),
    section: row.section as BoardMember['section'],
    affiliation: String(row.affiliation || ''),
    bio: String(row.bio || ''),
    qualifications: String(row.qualifications || ''),
    expertise: safeJsonParse<string[]>(row.expertise_json, []),
    profileUrl: String(row.profile_url || ''),
    userUid: String(row.user_uid || ''),
    displayOrder: Number(row.display_order) || 1,
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapIssueRow(row: Record<string, unknown>): JournalIssue {
  return {
    id: String(row.id),
    volume: Number(row.volume) || 1,
    issueNumber: Number(row.issue_number) || 1,
    year: Number(row.year) || new Date().getFullYear(),
    period: String(row.period || ''),
    title: String(row.title),
    status: (row.status as JournalIssue['status']) || 'current',
    publishedDate: String(row.published_date || ''),
    editorialNote: String(row.editorial_note || ''),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapPublicationRow(row: Record<string, unknown>): Publication {
  return {
    id: String(row.id),
    title: String(row.title),
    publicationType: row.publication_type === 'legal_article' ? 'legal_article' : 'research_paper',
    authors: safeJsonParse<string[]>(row.authors_json, []),
    affiliations: safeJsonParse<string[]>(row.affiliations_json, []),
    authorBio: String(row.author_bio || ''),
    abstract: String(row.abstract || ''),
    keywords: safeJsonParse<string[]>(row.keywords_json, []),
    category: String(row.category || ''),
    issueId: String(row.issue_id || ''),
    volume: Number(row.volume) || 0,
    issueNumber: Number(row.issue_number) || 0,
    pageRange: String(row.page_range || ''),
    publicationDate: String(row.publication_date || ''),
    doi: String(row.doi || ''),
    bodyText: String(row.body_text || ''),
    manuscriptId: String(row.manuscript_id || ''),
    uploadedFileName: String(row.uploaded_file_name || '') || undefined,
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapBlogPostRow(row: Record<string, unknown>): BlogPost {
  return {
    id: String(row.id),
    title: String(row.title),
    postType: row.post_type as BlogPost['postType'],
    category: String(row.category),
    authorName: String(row.author_name),
    authorUid: String(row.author_uid),
    summary: String(row.summary),
    content: String(row.content),
    tags: safeJsonParse<string[]>(row.tags_json, []),
    publishDate: String(row.publish_date),
    sourceOrCitation: String(row.source_or_citation || ''),
    featured: Boolean(row.featured),
    status: (row.status as BlogPost['status']) || 'Draft',
    assignedEditorUid: String(row.assigned_editor_uid || '') || undefined,
    editorRecommendation: (String(row.editor_recommendation || '') as EditorialRecommendationValue) || undefined,
    editorComments: String(row.editor_comments || '') || undefined,
    founderNotes: String(row.founder_notes || '') || undefined,
    scheduledPublishAt: String(row.scheduled_publish_at || '') || undefined,
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapManuscriptRow(row: Record<string, unknown>): Manuscript {
  return {
    id: String(row.id),
    trackingId: String(row.tracking_id),
    authorUid: String(row.author_uid),
    authorName: String(row.author_name),
    authorEmail: String(row.author_email),
    affiliation: String(row.affiliation || ''),
    designation: String(row.designation || ''),
    coAuthors: String(row.co_authors || ''),
    authorBio: String(row.author_bio || ''),
    title: String(row.title),
    abstract: String(row.abstract),
    keywords: safeJsonParse<string[]>(row.keywords_json, []),
    category: String(row.category),
    submissionType: row.submission_type === 'legal_article' ? 'legal_article' : 'research_paper',
    fileName: String(row.file_name),
    fileSizeBytes: Number(row.file_size_bytes) || 0,
    hasUploadedFile: Boolean(row.stored_file_name),
    manuscriptContentText: String(row.manuscript_content_text || ''),
    originalityDeclared: Boolean(row.originality_declared),
    copyrightConsent: Boolean(row.copyright_consent),
    status: row.status as ManuscriptStatus,
    approvalStage: (String(row.approval_stage || row.status || 'Submitted') as ApprovalStage),
    assignedEditorUid: String(row.assigned_editor_uid || '') || undefined,
    editorAcceptedResponsibility: Boolean(row.editor_accepted_responsibility),
    editorRecommendation: (String(row.editor_recommendation || '') as EditorialRecommendationValue) || undefined,
    editorComments: String(row.editor_comments || '') || undefined,
    scheduledPublishAt: String(row.scheduled_publish_at || '') || undefined,
    editorialNotes: String(row.editorial_notes || ''),
    assignedReviewerUids: safeJsonParse<string[]>(row.assigned_reviewer_uids_json, []),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapBlindReviewRow(row: Record<string, unknown>): BlindReview {
  return {
    id: String(row.id),
    manuscriptId: String(row.manuscript_id),
    trackingId: String(row.tracking_id),
    reviewerUid: String(row.reviewer_uid),
    blindTitle: String(row.blind_title),
    blindAbstract: String(row.blind_abstract),
    blindKeywords: safeJsonParse<string[]>(row.blind_keywords_json, []),
    category: String(row.category),
    blindContentText: String(row.blind_content_text || ''),
    blindFileName: String(row.blind_file_name || ''),
    reviewStatus: row.review_status === 'Completed' ? 'Completed' : 'Assigned',
    recommendation: (row.recommendation as ReviewRecommendation) || 'Pending',
    commentsForAuthor: String(row.comments_for_author || ''),
    confidentialCommentsForEditor: String(row.confidential_comments_for_editor || ''),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapMessageRow(row: Record<string, unknown>): ManuscriptMessage {
  return {
    id: String(row.id),
    manuscriptId: String(row.manuscript_id),
    trackingId: String(row.tracking_id),
    authorUid: String(row.author_uid),
    senderUid: String(row.sender_uid),
    senderRole: row.sender_role as ManuscriptMessage['senderRole'],
    senderLabel: String(row.sender_label),
    body: String(row.body),
    createdAt: String(row.created_at || ''),
  };
}

function mapNotificationRow(row: Record<string, unknown>): EmailNotification {
  return {
    id: String(row.id),
    recipientUid: String(row.recipient_uid),
    recipientEmail: String(row.recipient_email),
    trackingId: String(row.tracking_id),
    subject: String(row.subject),
    body: String(row.body),
    eventType: row.event_type as EmailNotification['eventType'],
    sentAt: String(row.sent_at || ''),
  };
}

function mapEditorRequestRow(row: Record<string, unknown>): EditorAccessRequest {
  return {
    id: String(row.id),
    trackingRef: String(row.tracking_ref || '') || undefined,
    uid: String(row.uid || ''),
    applicantName: String(row.applicant_name),
    applicantEmail: String(row.applicant_email),
    affiliation: String(row.affiliation || ''),
    designation: String(row.designation || ''),
    qualifications: String(row.qualifications || '') || undefined,
    experience: String(row.experience || '') || undefined,
    requestedRole:
      row.requested_role === 'managing_editor'
        ? 'managing_editor'
        : row.requested_role === 'editor'
          ? 'editor'
          : 'reviewer',
    expertise: safeJsonParse<string[]>(row.expertise_json, []),
    statement: String(row.statement || ''),
    cvFileName: String(row.cv_file_name || '') || undefined,
    cvFileSizeBytes: Number(row.cv_file_size_bytes) || 0,
    hasCvFile: Boolean(row.cv_stored_file_name),
    assignedPermissions: sanitizeEditorPermissions(
      safeJsonParse<string[]>(row.assigned_permissions_json, [])
    ),
    status: row.status as EditorAccessRequest['status'],
    reviewedByEmail: String(row.reviewed_by_email || ''),
    reviewNote: String(row.review_note || ''),
    activatedAt: String(row.activated_at || '') || undefined,
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

function mapInquiryRow(row: Record<string, unknown>): ContactInquiry {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    inquiryType: row.inquiry_type as ContactInquiry['inquiryType'],
    subject: String(row.subject),
    message: String(row.message),
    status: row.status as ContactInquiry['status'],
    createdAt: String(row.created_at || ''),
  };
}

function mapVisibilityOrderRow(row: Record<string, unknown>): VisibilityOrder {
  return {
    id: String(row.id),
    orderRef: String(row.order_ref),
    userUid: String(row.user_uid),
    authorName: String(row.author_name),
    authorEmail: String(row.author_email),
    contactNumber: String(row.contact_number),
    paperTitle: String(row.paper_title),
    abstract: String(row.abstract),
    pdfFileName: String(row.pdf_file_name),
    pdfFileSizeBytes: Number(row.pdf_file_size_bytes) || 0,
    preferredPlatforms: safeJsonParse(row.preferred_platforms_json, []),
    authorConsent: Boolean(row.author_consent),
    paymentConfirmed: Boolean(row.payment_confirmed),
    paymentReference: String(row.payment_reference),
    serviceFeeInr: Number(row.service_fee_inr) || RESEARCH_VISIBILITY_FEE_INR,
    paymentStatus: row.payment_status as VisibilityOrder['paymentStatus'],
    completionStatus: row.completion_status as VisibilityOrder['completionStatus'],
    platformLinks: String(row.platform_links || ''),
    adminNotes: String(row.admin_notes || ''),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

export function createApiRouter(db: DatabaseSync, uploadsDir: string): Router {
  const router = express.Router();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 25 * 1024 * 1024 },
  });

  const authRateLimit = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 30,
    message: 'Too many authentication attempts. Please wait a few minutes and try again.',
  });

  const ownerLoginRateLimit = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 12,
    message: 'Too many Owner sign-in attempts. Please wait before retrying.',
  });

  const publicFormRateLimit = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 25,
    message: 'Too many form submissions. Please wait a few minutes and try again.',
  });

  function resolveEffectiveRole(userRow: Record<string, unknown>): ServerUserRole {
    if (userRow.role === 'owner') return 'owner';
    if (String(userRow.account_status || 'active') !== 'active') return 'author';
    const staff = db
      .prepare('SELECT role, active FROM staff WHERE uid = ?')
      .get(String(userRow.uid)) as { role: string; active: number } | undefined;
    if (staff && staff.active) {
      if (staff.role === 'managing_editor') return 'managing_editor';
      if (staff.role === 'editor') return 'editor';
      if (staff.role === 'reviewer') return 'reviewer';
    }
    if (
      userRow.role === 'managing_editor' ||
      userRow.role === 'editor' ||
      userRow.role === 'reviewer'
    ) {
      return userRow.role;
    }
    return 'author';
  }

  function resolveEditorPermissions(userRow: Record<string, unknown>, effectiveRole: ServerUserRole): EditorPermission[] {
    if (effectiveRole === 'owner') {
      return ['managing_editor', 'research_paper_editor', 'legal_article_editor', 'blog_editor', 'reviewer'];
    }
    const fromUser = sanitizeEditorPermissions(
      safeJsonParse<string[]>(userRow.editor_permissions_json, [])
    );
    if (fromUser.length > 0) return fromUser;
    const staff = db
      .prepare('SELECT permissions_json, role, active FROM staff WHERE uid = ?')
      .get(String(userRow.uid)) as { permissions_json: string; role: string; active: number } | undefined;
    if (staff && staff.active) {
      const fromStaff = sanitizeEditorPermissions(safeJsonParse<string[]>(staff.permissions_json, []));
      if (fromStaff.length > 0) return fromStaff;
    }
    if (effectiveRole === 'managing_editor') {
      return ['managing_editor', 'research_paper_editor', 'legal_article_editor', 'blog_editor', 'reviewer'];
    }
    if (effectiveRole === 'editor') {
      return ['research_paper_editor', 'legal_article_editor', 'blog_editor'];
    }
    if (effectiveRole === 'reviewer') return ['reviewer'];
    return [];
  }

  function createSessionForUser(uid: string): string {
    const token = generateSessionToken();
    const tokenHash = hashToken(token);
    const nowIso = new Date().toISOString();
    const expiresAt = Date.now() + SESSION_TTL_MS;
    db.prepare(
      'INSERT INTO sessions (token_hash, user_uid, expires_at, created_at) VALUES (?, ?, ?, ?)'
    ).run(tokenHash, uid, expiresAt, nowIso);
    return token;
  }

  function getJournalSettings(): JournalSettings {
    const row = db
      .prepare('SELECT data_json FROM journal_settings WHERE id = ?')
      .get('main') as { data_json: string } | undefined;
    const parsed = safeJsonParse<Partial<JournalSettings>>(row?.data_json, {});
    return {
      ...DEFAULT_JOURNAL_SETTINGS,
      ...parsed,
    };
  }

  function isReservedOwnerEmail(email: string): boolean {
    const normalized = email.trim().toLowerCase();
    if (normalized === getConfiguredOwnerEmail()) return true;
    const dbOwner = db
      .prepare("SELECT uid FROM users WHERE role = 'owner' AND email = ? COLLATE NOCASE")
      .get(normalized) as { uid: string } | undefined;
    return Boolean(dbOwner);
  }

  function buildAuthResponse(userRow: Record<string, unknown>, token: string) {
    const effectiveRole = resolveEffectiveRole(userRow);
    const editorPermissions = resolveEditorPermissions(userRow, effectiveRole);
    const accountStatus = (String(userRow.account_status || 'active') as AccountStatus);
    const profile = {
      ...mapUserProfileRow(userRow, effectiveRole),
      editorPermissions,
      accountStatus,
    };
    const user: AuthSessionUser = {
      uid: profile.uid,
      email: profile.email,
      displayName: profile.displayName,
      emailVerified: Boolean(userRow.email_verified),
      role: effectiveRole,
      editorPermissions,
      accountStatus,
    };
    return { token, user, profile, smtpConfigured: isSmtpConfigured() };
  }

  // Attach authenticated user from Authorization: Bearer <token>
  const attachAuth = (req: AuthedRequest, _res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      next();
      return;
    }
    const rawToken = authHeader.slice('Bearer '.length).trim();
    if (!rawToken || rawToken.length < 20) {
      next();
      return;
    }
    const tokenHash = hashToken(rawToken);
    const sessionRow = db
      .prepare('SELECT user_uid, expires_at FROM sessions WHERE token_hash = ?')
      .get(tokenHash) as { user_uid: string; expires_at: number } | undefined;

    if (!sessionRow) {
      next();
      return;
    }
    if (sessionRow.expires_at < Date.now()) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
      next();
      return;
    }

    const userRow = db
      .prepare('SELECT * FROM users WHERE uid = ?')
      .get(sessionRow.user_uid) as Record<string, unknown> | undefined;

    if (!userRow) {
      next();
      return;
    }

    const accountStatus = String(userRow.account_status || 'active') as AccountStatus;
    if (accountStatus !== 'active' && userRow.role !== 'owner') {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
      next();
      return;
    }

    const effectiveRole = resolveEffectiveRole(userRow);
    const editorPermissions = resolveEditorPermissions(userRow, effectiveRole);
    req.authTokenHash = tokenHash;
    req.authUser = {
      uid: String(userRow.uid),
      email: String(userRow.email),
      displayName: String(userRow.display_name || ''),
      emailVerified: Boolean(userRow.email_verified),
      role: effectiveRole,
      editorPermissions,
      accountStatus,
    };
    next();
  };

  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
      return;
    }
    next();
  };

  const requireRole = (...allowed: ServerUserRole[]) => {
    return (req: AuthedRequest, res: Response, next: NextFunction) => {
      if (!req.authUser) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (!allowed.includes(req.authUser.role)) {
        res.status(403).json({
          error: 'Access denied. Your account does not hold permission for this action.',
        });
        return;
      }
      next();
    };
  };

  router.use(attachAuth);

  // ==========================================================================
  // 1. Authentication Routes (Simple Email OTP + Email/Password + Reset)
  // ==========================================================================

  router.get('/auth/me', (req: AuthedRequest, res: Response) => {
    if (!req.authUser) {
      res.json({ user: null, profile: null, smtpConfigured: isSmtpConfigured() });
      return;
    }
    const userRow = db
      .prepare('SELECT * FROM users WHERE uid = ?')
      .get(req.authUser.uid) as Record<string, unknown> | undefined;
    if (!userRow) {
      res.json({ user: null, profile: null, smtpConfigured: isSmtpConfigured() });
      return;
    }
    const effectiveRole = resolveEffectiveRole(userRow);
    const editorPermissions = resolveEditorPermissions(userRow, effectiveRole);
    const accountStatus = String(userRow.account_status || 'active') as AccountStatus;
    res.json({
      user: {
        uid: String(userRow.uid),
        email: String(userRow.email),
        displayName: String(userRow.display_name || ''),
        emailVerified: Boolean(userRow.email_verified),
        role: effectiveRole,
        editorPermissions,
        accountStatus,
      },
      profile: {
        ...mapUserProfileRow(userRow, effectiveRole),
        editorPermissions,
        accountStatus,
      },
      smtpConfigured: isSmtpConfigured(),
    });
  });

  // Simple Passwordless Email OTP: Request 6-digit code (works for both new & existing authors)
  router.post('/auth/request-otp', authRateLimit, async (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const fullName = String(req.body?.fullName || '').trim().slice(0, 160);
    const publisherBio = String(req.body?.publisherBio || '').trim().slice(0, 2000);

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    if (isReservedOwnerEmail(email)) {
      res.status(403).json({
        error: 'This account requires verified Owner sign-in and cannot use public author login.',
      });
      return;
    }

    const existing = db
      .prepare('SELECT uid FROM users WHERE email = ? COLLATE NOCASE')
      .get(email) as { uid: string } | undefined;

    const code = generateSixDigitCode();
    const codeHash = hashOtpCode(email, 'auth_otp', code);
    const nowIso = new Date().toISOString();
    const expiresAt = Date.now() + OTP_TTL_MS;

    db.prepare(
      "UPDATE email_tokens SET used = 1 WHERE email = ? COLLATE NOCASE AND purpose = 'auth_otp' AND used = 0"
    ).run(email);

    db.prepare(
      `INSERT INTO email_tokens
        (id, email, purpose, code_hash, pending_name, pending_bio, attempts, expires_at, used, created_at)
       VALUES (?, ?, 'auth_otp', ?, ?, ?, 0, ?, 0, ?)`
    ).run(generateId('otp'), email, codeHash, fullName, publisherBio, expiresAt, nowIso);

    const delivery = await sendTransactionalEmail({
      to: email,
      subject: `JurisNova Law Review (JNLR) — Your Verification Code: ${code}`,
      text: `Dear Researcher,\n\nYour 6-digit JurisNova Law Review (JNLR) sign-in code is: ${code}\n\nThis code expires in 10 minutes. If you did not request this code, you may safely ignore this email.\n\nEditorial Office,\nJurisNova Law Review (JNLR) — Koko Legal Publications`,
    });

    res.json({
      ok: true,
      isNewAccount: !existing,
      smtpConfigured: delivery.smtpConfigured,
      emailSent: delivery.sent,
      expiresInMinutes: 10,
      ...(delivery.smtpConfigured ? {} : { previewCode: code }),
    });
  });

  // Verify 6-digit Email OTP -> registers new 'author' account or signs in existing non-owner user
  router.post('/auth/verify-otp', authRateLimit, async (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();

    if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Enter your email address and the 6-digit verification code.' });
      return;
    }

    if (isReservedOwnerEmail(email)) {
      res.status(403).json({
        error: 'Founder accounts must authenticate through the private Founder Console.',
      });
      return;
    }

    const tokenRow = db
      .prepare(
        `SELECT * FROM email_tokens
         WHERE email = ? COLLATE NOCASE AND purpose = 'auth_otp' AND used = 0
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(email) as Record<string, unknown> | undefined;

    if (!tokenRow) {
      res.status(400).json({ error: 'No active verification code found. Please request a new code.' });
      return;
    }

    if (Number(tokenRow.expires_at) < Date.now()) {
      db.prepare('UPDATE email_tokens SET used = 1 WHERE id = ?').run(String(tokenRow.id));
      res.status(400).json({ error: 'Verification code has expired. Please request a new code.' });
      return;
    }

    const attempts = Number(tokenRow.attempts) || 0;
    if (attempts >= MAX_OTP_ATTEMPTS) {
      db.prepare('UPDATE email_tokens SET used = 1 WHERE id = ?').run(String(tokenRow.id));
      res.status(429).json({
        error: 'Maximum verification attempts exceeded. Please request a fresh 6-digit code.',
      });
      return;
    }

    const valid = verifyOtpCode(email, 'auth_otp', code, String(tokenRow.code_hash));
    if (!valid) {
      const nextAttempts = attempts + 1;
      db.prepare('UPDATE email_tokens SET attempts = ?, used = ? WHERE id = ?').run(
        nextAttempts,
        nextAttempts >= MAX_OTP_ATTEMPTS ? 1 : 0,
        String(tokenRow.id)
      );
      res.status(400).json({ error: 'Incorrect verification code. Please check and try again.' });
      return;
    }

    db.prepare('UPDATE email_tokens SET used = 1 WHERE id = ?').run(String(tokenRow.id));

    let userRow = db
      .prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE')
      .get(email) as Record<string, unknown> | undefined;

    const nowIso = new Date().toISOString();
    let isNewRegistration = false;

    if (!userRow) {
      isNewRegistration = true;
      const uid = generateId('usr');
      const displayName =
        String(tokenRow.pending_name || '').trim() || email.split('@')[0].slice(0, 160);
      const bio = String(tokenRow.pending_bio || '').trim().slice(0, 2000);
      db.prepare(
        `INSERT INTO users
          (uid, email, display_name, password_hash, email_verified, role, editor_permissions_json, account_status, affiliation, designation, bio, orcid_url, research_interests_json, created_at, updated_at)
         VALUES (?, ?, ?, '', 1, 'author', '[]', 'active', '', '', ?, '', '[]', ?, ?)`
      ).run(uid, email, displayName, bio, nowIso, nowIso);
      userRow = db.prepare('SELECT * FROM users WHERE uid = ?').get(uid) as Record<string, unknown>;
    } else {
      if (userRow.role === 'owner') {
        res.status(403).json({ error: 'Founder accounts require verified Founder sign-in.' });
        return;
      }
      if (String(userRow.account_status || 'active') !== 'active') {
        res.status(403).json({
          error: 'This account has been suspended or deactivated by the Founder. Contact the Editorial Office.',
        });
        return;
      }
      db.prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE uid = ?').run(
        nowIso,
        String(userRow.uid)
      );
      userRow = db
        .prepare('SELECT * FROM users WHERE uid = ?')
        .get(String(userRow.uid)) as Record<string, unknown>;
    }

    const effectiveRole = resolveEffectiveRole(userRow);
    const displayName = String(userRow.display_name || email);
    const sessionToken = createSessionForUser(String(userRow.uid));

    if (isNewRegistration) {
      const welcome = buildRegistrationWelcomeEmail({
        userName: displayName,
        userEmail: email,
        roleLabel: getRoleDisplayLabel(effectiveRole),
      });
      await dispatchEmailWithLog(db, {
        to: email,
        recipientRole: effectiveRole,
        templateType: 'user_registration_welcome',
        subject: welcome.subject,
        text: welcome.text,
      });
      await notifyFounderActivity(db, {
        preferenceKey: 'notifyRegistration',
        activityType: 'New User Registered (Email Verification Code)',
        userName: displayName,
        userEmail: email,
        summaryNote: 'New Author account verified and registered via passwordless Email OTP.',
      });
      recordAuditLog(db, {
        actorUid: String(userRow.uid),
        actorName: displayName,
        actorEmail: email,
        actorRole: effectiveRole,
        actionType: 'user_registered_otp',
        targetType: 'user',
        targetId: String(userRow.uid),
        targetTitle: `${displayName} (${email})`,
        ipAddress: req.ip || '',
      });
    } else {
      const loginMail = buildLoginNotificationEmail({
        userName: displayName,
        userEmail: email,
        roleLabel: getRoleDisplayLabel(effectiveRole),
      });
      await dispatchEmailWithLog(db, {
        to: email,
        recipientRole: effectiveRole,
        templateType: 'user_login_notice',
        subject: loginMail.subject,
        text: loginMail.text,
      });
      await notifyFounderActivity(db, {
        preferenceKey: 'notifyLogin',
        activityType: `User Signed In (${getRoleDisplayLabel(effectiveRole)})`,
        userName: displayName,
        userEmail: email,
        summaryNote: 'Successful passwordless Email OTP sign-in.',
      });
      recordAuditLog(db, {
        actorUid: String(userRow.uid),
        actorName: displayName,
        actorEmail: email,
        actorRole: effectiveRole,
        actionType: 'user_login_otp',
        targetType: 'user',
        targetId: String(userRow.uid),
        targetTitle: `${displayName} (${email})`,
        ipAddress: req.ip || '',
      });
    }

    res.json(buildAuthResponse(userRow, sessionToken));
  });

  // Email + Password Registration (strictly 'author' role — NEVER owner/admin)
  router.post('/auth/register', authRateLimit, async (req: Request, res: Response) => {
    const fullName = String(req.body?.fullName || '').trim().slice(0, 160);
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const publisherBio = String(req.body?.publisherBio || '').trim().slice(0, 2000);

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Enter your full name (2–160 characters).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    if (isReservedOwnerEmail(email)) {
      res.status(403).json({
        error: 'Founder accounts cannot be created via public author registration. Use the private Founder Console.',
      });
      return;
    }

    const existing = db
      .prepare('SELECT uid FROM users WHERE email = ? COLLATE NOCASE')
      .get(email) as { uid: string } | undefined;
    if (existing) {
      res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.',
      });
      return;
    }

    const uid = generateId('usr');
    const nowIso = new Date().toISOString();
    const passwordHash = hashSecret(password);

    db.prepare(
      `INSERT INTO users
        (uid, email, display_name, password_hash, email_verified, role, editor_permissions_json, account_status, affiliation, designation, bio, orcid_url, research_interests_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, 'author', '[]', 'active', '', '', ?, '', '[]', ?, ?)`
    ).run(uid, email, fullName, passwordHash, publisherBio, nowIso, nowIso);

    const userRow = db
      .prepare('SELECT * FROM users WHERE uid = ?')
      .get(uid) as Record<string, unknown>;
    const sessionToken = createSessionForUser(uid);

    const welcome = buildRegistrationWelcomeEmail({
      userName: fullName,
      userEmail: email,
      roleLabel: 'Author',
    });
    await dispatchEmailWithLog(db, {
      to: email,
      recipientRole: 'author',
      templateType: 'user_registration_welcome',
      subject: welcome.subject,
      text: welcome.text,
    });

    await notifyFounderActivity(db, {
      preferenceKey: 'notifyRegistration',
      activityType: 'New User Registered (Email & Password)',
      userName: fullName,
      userEmail: email,
      summaryNote: 'New Author account created via email & password registration.',
    });

    recordAuditLog(db, {
      actorUid: uid,
      actorName: fullName,
      actorEmail: email,
      actorRole: 'author',
      actionType: 'user_registered_password',
      targetType: 'user',
      targetId: uid,
      targetTitle: `${fullName} (${email})`,
      ipAddress: req.ip || '',
    });

    res.status(201).json(buildAuthResponse(userRow, sessionToken));
  });

  // Email + Password Login (standard non-owner users; sends notification ONLY on successful login!)
  router.post('/auth/login', authRateLimit, async (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Enter your registered email address and password.' });
      return;
    }

    if (isReservedOwnerEmail(email)) {
      res.status(403).json({
        error: 'Founder accounts must authenticate through the private Founder Console.',
      });
      return;
    }

    const userRow = db
      .prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE')
      .get(email) as Record<string, unknown> | undefined;

    if (!userRow) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    if (String(userRow.account_status || 'active') !== 'active') {
      res.status(403).json({
        error: 'This account has been suspended or deactivated by the Founder.',
      });
      return;
    }

    if (!userRow.password_hash) {
      res.status(400).json({
        error:
          'This account was created with Email Verification Code sign-in. Sign in using "Email Code" or set a password via "Forgot Password?".',
      });
      return;
    }

    if (!verifySecret(password, String(userRow.password_hash))) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    const effectiveRole = resolveEffectiveRole(userRow);
    const displayName = String(userRow.display_name || email);
    const sessionToken = createSessionForUser(String(userRow.uid));

    const loginMail = buildLoginNotificationEmail({
      userName: displayName,
      userEmail: email,
      roleLabel: getRoleDisplayLabel(effectiveRole),
    });
    await dispatchEmailWithLog(db, {
      to: email,
      recipientRole: effectiveRole,
      templateType: 'user_login_notice',
      subject: loginMail.subject,
      text: loginMail.text,
    });

    await notifyFounderActivity(db, {
      preferenceKey: 'notifyLogin',
      activityType: `User Signed In (${getRoleDisplayLabel(effectiveRole)})`,
      userName: displayName,
      userEmail: email,
      summaryNote: 'Successful email & password login.',
    });

    recordAuditLog(db, {
      actorUid: String(userRow.uid),
      actorName: displayName,
      actorEmail: email,
      actorRole: effectiveRole,
      actionType: 'user_login_password',
      targetType: 'user',
      targetId: String(userRow.uid),
      targetTitle: `${displayName} (${email})`,
      ipAddress: req.ip || '',
    });

    res.json(buildAuthResponse(userRow, sessionToken));
  });

  // Request 6-digit password reset code
  router.post('/auth/request-reset', authRateLimit, async (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    if (isReservedOwnerEmail(email)) {
      res.status(403).json({
        error: 'Owner credentials cannot be reset via the public author form.',
      });
      return;
    }

    const existing = db
      .prepare('SELECT uid FROM users WHERE email = ? COLLATE NOCASE')
      .get(email) as { uid: string } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'No registered author account was found for that email address.' });
      return;
    }

    const code = generateSixDigitCode();
    const codeHash = hashOtpCode(email, 'password_reset', code);
    const nowIso = new Date().toISOString();
    const expiresAt = Date.now() + OTP_TTL_MS;

    db.prepare(
      "UPDATE email_tokens SET used = 1 WHERE email = ? COLLATE NOCASE AND purpose = 'password_reset' AND used = 0"
    ).run(email);

    db.prepare(
      `INSERT INTO email_tokens
        (id, email, purpose, code_hash, pending_name, pending_bio, attempts, expires_at, used, created_at)
       VALUES (?, ?, 'password_reset', ?, '', '', 0, ?, 0, ?)`
    ).run(generateId('rst'), email, codeHash, expiresAt, nowIso);

    const delivery = await sendTransactionalEmail({
      to: email,
      subject: `JurisNova Law Review (JNLR) — Password Reset Code: ${code}`,
      text: `Your 6-digit password reset code for JurisNova Law Review (JNLR) is: ${code}\n\nThis code expires in 10 minutes.`,
    });

    res.json({
      ok: true,
      smtpConfigured: delivery.smtpConfigured,
      emailSent: delivery.sent,
      expiresInMinutes: 10,
      ...(delivery.smtpConfigured ? {} : { previewCode: code }),
    });
  });

  // Confirm 6-digit password reset code + set new password
  router.post('/auth/reset-password', authRateLimit, (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Enter your email address and the 6-digit reset code.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      return;
    }
    if (isReservedOwnerEmail(email)) {
      res.status(403).json({ error: 'Owner credentials cannot be reset via the public form.' });
      return;
    }

    const tokenRow = db
      .prepare(
        `SELECT * FROM email_tokens
         WHERE email = ? COLLATE NOCASE AND purpose = 'password_reset' AND used = 0
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(email) as Record<string, unknown> | undefined;

    if (!tokenRow || Number(tokenRow.expires_at) < Date.now()) {
      res.status(400).json({ error: 'Reset code is invalid or expired. Please request a new code.' });
      return;
    }

    const attempts = Number(tokenRow.attempts) || 0;
    if (attempts >= MAX_OTP_ATTEMPTS) {
      db.prepare('UPDATE email_tokens SET used = 1 WHERE id = ?').run(String(tokenRow.id));
      res.status(429).json({ error: 'Too many invalid attempts. Request a fresh reset code.' });
      return;
    }

    if (!verifyOtpCode(email, 'password_reset', code, String(tokenRow.code_hash))) {
      db.prepare('UPDATE email_tokens SET attempts = ? WHERE id = ?').run(
        attempts + 1,
        String(tokenRow.id)
      );
      res.status(400).json({ error: 'Incorrect reset code.' });
      return;
    }

    const userRow = db
      .prepare("SELECT * FROM users WHERE email = ? COLLATE NOCASE AND role != 'owner'")
      .get(email) as Record<string, unknown> | undefined;
    if (!userRow) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    db.prepare('UPDATE email_tokens SET used = 1 WHERE id = ?').run(String(tokenRow.id));
    db.prepare(
      'UPDATE users SET password_hash = ?, email_verified = 1, updated_at = ? WHERE uid = ?'
    ).run(hashSecret(newPassword), nowIso, String(userRow.uid));
    db.prepare('DELETE FROM sessions WHERE user_uid = ?').run(String(userRow.uid));

    const updatedUser = db
      .prepare('SELECT * FROM users WHERE uid = ?')
      .get(String(userRow.uid)) as Record<string, unknown>;
    const sessionToken = createSessionForUser(String(updatedUser.uid));
    res.json(buildAuthResponse(updatedUser, sessionToken));
  });

  router.post('/auth/logout', (req: AuthedRequest, res: Response) => {
    if (req.authTokenHash) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.authTokenHash);
    }
    res.json({ ok: true });
  });

  // ==========================================================================
  // 2. STRICTLY PRIVATE Owner / Super Admin Authentication
  // ==========================================================================

  router.get('/owner/status', (_req: Request, res: Response) => {
    const envManaged = Boolean(getConfiguredOwnerPasscode());
    const dbOwner = db
      .prepare("SELECT uid, password_hash FROM users WHERE role = 'owner' LIMIT 1")
      .get() as { uid: string; password_hash: string } | undefined;
    res.json({
      configured: envManaged || Boolean(dbOwner && dbOwner.password_hash),
      envManaged,
    });
  });

  // Atomic one-time first-run Founder activation (strictly designated Founder email, permanently locked once configured)
  router.post('/owner/setup', ownerLoginRateLimit, async (req: Request, res: Response) => {
    if (getConfiguredOwnerPasscode()) {
      res.status(403).json({
        error: 'Founder access is managed via server environment configuration. Use Founder Sign-In.',
      });
      return;
    }

    const email = String(req.body?.email || '').trim().toLowerCase();
    const displayName = String(req.body?.displayName || 'Kunal Koko').trim().slice(0, 160) || 'Kunal Koko';
    const password = String(req.body?.password || '');

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter the designated Founder email address.' });
      return;
    }
    const designatedFounderEmail = getConfiguredOwnerEmail();
    if (!timingSafeStringEqual(email, designatedFounderEmail)) {
      res.status(403).json({
        error: 'Only the designated Founder email address may activate the Founder Control account.',
      });
      return;
    }
    if (password.length < 10 || password.length > 128) {
      res.status(400).json({ error: 'Founder password must be at least 10 characters long.' });
      return;
    }

    let ownerUid = '';
    db.exec('BEGIN IMMEDIATE');
    try {
      const existingOwner = db
        .prepare("SELECT uid FROM users WHERE role = 'owner' LIMIT 1")
        .get() as { uid: string } | undefined;
      if (existingOwner) {
        db.exec('ROLLBACK');
        res.status(403).json({ error: 'Founder account has already been activated and locked.' });
        return;
      }

      const existingEmail = db
        .prepare('SELECT uid FROM users WHERE email = ? COLLATE NOCASE')
        .get(email) as { uid: string } | undefined;

      const nowIso = new Date().toISOString();
      const passwordHash = hashSecret(password);

      if (existingEmail) {
        ownerUid = existingEmail.uid;
        db.prepare(
          `UPDATE users
           SET display_name = ?, password_hash = ?, email_verified = 1, role = 'owner',
               account_status = 'active', updated_at = ?
           WHERE uid = ?`
        ).run(displayName, passwordHash, nowIso, ownerUid);
      } else {
        ownerUid = generateId('owner');
        db.prepare(
          `INSERT INTO users
            (uid, email, display_name, password_hash, email_verified, role, editor_permissions_json, account_status, affiliation, designation, bio, orcid_url, research_interests_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, 1, 'owner', '[]', 'active', 'Koko Legal Publications', 'Founder & Publisher', '', '', '[]', ?, ?)`
        ).run(ownerUid, email, displayName, passwordHash, nowIso, nowIso);
      }

      db.prepare(
        "UPDATE founder_notification_settings SET founder_email = ?, updated_at = ? WHERE id = 'main'"
      ).run(email, nowIso);

      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback error
      }
      throw err;
    }

    const actMail = buildAccountActivationEmail({
      userName: displayName,
      userEmail: email,
      roleLabel: 'Founder & Publisher',
      permissionsSummary: 'Complete Website & Editorial Control',
    });
    await dispatchEmailWithLog(db, {
      to: email,
      recipientRole: 'owner',
      templateType: 'founder_account_activated',
      subject: actMail.subject,
      text: actMail.text,
    });

    recordAuditLog(db, {
      actorUid: ownerUid,
      actorName: displayName,
      actorEmail: email,
      actorRole: 'owner',
      actionType: 'founder_account_activated',
      targetType: 'user',
      targetId: ownerUid,
      targetTitle: `${displayName} (${email})`,
      ipAddress: req.ip || '',
    });

    const ownerRow = db
      .prepare('SELECT * FROM users WHERE uid = ?')
      .get(ownerUid) as Record<string, unknown>;
    const sessionToken = createSessionForUser(ownerUid);
    res.status(201).json(buildAuthResponse(ownerRow, sessionToken));
  });

  // Private Founder Sign-In (verifies OWNER_PASSCODE env or stored scrypt hash in SQLite)
  router.post('/owner/login', ownerLoginRateLimit, async (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Enter the Founder email and password.' });
      return;
    }

    const envPasscode = getConfiguredOwnerPasscode();
    let ownerRow: Record<string, unknown> | undefined;

    if (envPasscode) {
      const expectedEmail = getConfiguredOwnerEmail();
      if (
        !timingSafeStringEqual(email, expectedEmail) ||
        !timingSafeStringEqual(password, envPasscode)
      ) {
        res.status(401).json({ error: 'Invalid Founder credentials.' });
        return;
      }

      const nowIso = new Date().toISOString();
      ownerRow = db
        .prepare("SELECT * FROM users WHERE role = 'owner' LIMIT 1")
        .get() as Record<string, unknown> | undefined;

      if (!ownerRow) {
        const ownerUid = generateId('owner');
        db.prepare(
          `INSERT INTO users
            (uid, email, display_name, password_hash, email_verified, role, editor_permissions_json, account_status, affiliation, designation, bio, orcid_url, research_interests_json, created_at, updated_at)
           VALUES (?, ?, 'Kunal Koko', '', 1, 'owner', '[]', 'active', 'Koko Legal Publications', 'Founder & Publisher', '', '', '[]', ?, ?)`
        ).run(ownerUid, expectedEmail, nowIso, nowIso);
        ownerRow = db
          .prepare('SELECT * FROM users WHERE uid = ?')
          .get(ownerUid) as Record<string, unknown>;
      }
    } else {
      ownerRow = db
        .prepare("SELECT * FROM users WHERE role = 'owner' AND email = ? COLLATE NOCASE")
        .get(email) as Record<string, unknown> | undefined;

      if (!ownerRow || !ownerRow.password_hash || !verifySecret(password, String(ownerRow.password_hash))) {
        res.status(401).json({ error: 'Invalid Founder credentials.' });
        return;
      }
    }

    const ownerUid = String(ownerRow.uid);
    const ownerName = String(ownerRow.display_name || 'Kunal Koko');
    const sessionToken = createSessionForUser(ownerUid);

    recordAuditLog(db, {
      actorUid: ownerUid,
      actorName: ownerName,
      actorEmail: String(ownerRow.email),
      actorRole: 'owner',
      actionType: 'founder_login',
      targetType: 'user',
      targetId: ownerUid,
      targetTitle: `${ownerName} (${ownerRow.email})`,
      ipAddress: req.ip || '',
    });

    await notifyFounderActivity(db, {
      preferenceKey: 'notifyLogin',
      activityType: 'Founder Signed In',
      userName: ownerName,
      userEmail: String(ownerRow.email),
      summaryNote: 'Successful authenticated sign-in to the Private Founder Control Panel.',
    });

    res.json(buildAuthResponse(ownerRow, sessionToken));
  });

  // ==========================================================================
  // 3. Public Catalog, File Downloads & Public Forms
  // ==========================================================================

  router.get('/public/catalog', (_req: Request, res: Response) => {
    // Auto-publish any scheduled blogs or announcements whose scheduled time has passed
    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE blog_posts
       SET status = 'Published', updated_at = ?
       WHERE status = 'Scheduled' AND scheduled_publish_at != '' AND scheduled_publish_at <= ?`
    ).run(nowIso, nowIso);
    db.prepare(
      `UPDATE website_announcements
       SET status = 'Published', updated_at = ?
       WHERE status = 'Scheduled' AND scheduled_publish_at != '' AND scheduled_publish_at <= ?`
    ).run(nowIso, nowIso);

    const settings = getJournalSettings();
    const boardMembers = (
      db
        .prepare('SELECT * FROM board_members ORDER BY display_order ASC, created_at ASC')
        .all() as Record<string, unknown>[]
    ).map(mapBoardMemberRow);
    const issues = (
      db
        .prepare('SELECT * FROM issues ORDER BY year DESC, volume DESC, issue_number DESC')
        .all() as Record<string, unknown>[]
    ).map(mapIssueRow);
    const publications = (
      db
        .prepare('SELECT * FROM publications ORDER BY created_at DESC')
        .all() as Record<string, unknown>[]
    ).map(mapPublicationRow);
    const blogPosts = (
      db
        .prepare("SELECT * FROM blog_posts WHERE status = 'Published' ORDER BY created_at DESC")
        .all() as Record<string, unknown>[]
    ).map(mapBlogPostRow);
    const announcements = (
      db
        .prepare("SELECT * FROM website_announcements WHERE status = 'Published' ORDER BY updated_at DESC")
        .all() as Record<string, unknown>[]
    ).map(mapAnnouncementRow);

    res.json({ settings, boardMembers, issues, publications, blogPosts, announcements });
  });

  // Serve actual uploaded PDF for a published research paper
  router.get('/publications/:id/file', (req: Request, res: Response) => {
    const pubId = String(req.params.id || '').trim();
    const row = db
      .prepare('SELECT stored_file_name, uploaded_file_name FROM publications WHERE id = ?')
      .get(pubId) as { stored_file_name: string; uploaded_file_name: string } | undefined;

    if (!row || !row.stored_file_name) {
      res.status(404).json({ error: 'No uploaded PDF file is attached to this publication.' });
      return;
    }

    try {
      const filePath = resolveConfinedUploadPath(uploadsDir, row.stored_file_name);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Uploaded PDF file not found on server.' });
        return;
      }
      const downloadName = row.uploaded_file_name || 'JNLR-Publication.pdf';
      res.setHeader('Content-Type', getContentTypeForFilename(downloadName));
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${downloadName.replace(/["\r\n]/g, '')}"`
      );
      fs.createReadStream(filePath).pipe(res);
    } catch {
      res.status(400).json({ error: 'Invalid file reference.' });
    }
  });

  router.post('/newsletter', publicFormRateLimit, (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const existing = db
      .prepare('SELECT id FROM newsletter_subscribers WHERE email = ? COLLATE NOCASE')
      .get(email) as { id: string } | undefined;
    if (!existing) {
      db.prepare(
        'INSERT INTO newsletter_subscribers (id, email, subscribed_at) VALUES (?, ?, ?)'
      ).run(generateId('sub'), email, new Date().toISOString());
    }
    res.json({ ok: true });
  });

  router.post('/inquiries', publicFormRateLimit, async (req: Request, res: Response) => {
    const name = String(req.body?.name || '').trim().slice(0, 160);
    const email = String(req.body?.email || '').trim().slice(0, 200);
    const inquiryType = String(req.body?.inquiryType || 'General Inquiry').trim().slice(0, 80);
    const subject = String(req.body?.subject || '').trim().slice(0, 240);
    const message = String(req.body?.message || '').trim().slice(0, 5000);

    if (name.length < 2 || !isValidEmail(email) || subject.length < 3 || message.length < 10) {
      res.status(400).json({ error: 'Please fill in all required inquiry fields accurately.' });
      return;
    }

    const id = generateId('inq');
    const nowIso = new Date().toISOString();
    db.prepare(
      `INSERT INTO contact_inquiries (id, name, email, inquiry_type, subject, message, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'New', ?)`
    ).run(id, name, email, inquiryType, subject, message, nowIso);

    const settings = getJournalSettings();
    const recipientEmail = DEFAULT_OWNER_EMAIL;
    const delivery = await sendTransactionalEmail({
      to: recipientEmail,
      replyTo: email,
      subject: `[JNLR ${inquiryType}] ${subject}`,
      text: `New inquiry received via ${settings.journalName} (${settings.abbreviation})\n\nFrom: ${name} <${email}>\nCategory: ${inquiryType}\nSubject: ${subject}\n\nMessage:\n${message}\n\nInquiry ID: ${id}`,
    });

    res.status(201).json({
      inquiryId: id,
      recipientEmail,
      emailDelivered: delivery.sent,
      smtpConfigured: delivery.smtpConfigured,
      savedToCloud: true,
    });
  });

  // Optional ₹399 Research Visibility Assistance Order (supports optional uploaded PDF)
  router.post(
    '/visibility-orders',
    publicFormRateLimit,
    upload.single('file'),
    async (req: AuthedRequest, res: Response) => {
      const preferredPlatforms = Array.isArray(req.body?.preferredPlatforms)
        ? req.body.preferredPlatforms
        : safeJsonParse<string[]>(req.body?.preferredPlatforms, []);

      let storedPdfName = '';
      let pdfFileName = String(req.body?.pdfFileName || '').trim();
      let pdfFileSizeBytes = Number(req.body?.pdfFileSizeBytes) || 0;

      if (req.file) {
        try {
          const saved = validateAndStoreUpload({
            buffer: req.file.buffer,
            originalName: req.file.originalname,
            allowedExts: ['.pdf'],
            uploadsDir,
            prefix: 'rva',
          });
          storedPdfName = saved.storedFileName;
          pdfFileName = saved.displayFileName;
          pdfFileSizeBytes = saved.sizeBytes;
        } catch (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid PDF upload.' });
          return;
        }
      }

      const input = {
        authorName: String(req.body?.authorName || '').trim(),
        authorEmail: String(req.body?.authorEmail || '').trim(),
        contactNumber: String(req.body?.contactNumber || '').trim(),
        paperTitle: String(req.body?.paperTitle || '').trim(),
        abstract: String(req.body?.abstract || '').trim(),
        pdfFileName,
        pdfFileSizeBytes,
        preferredPlatforms,
        authorConsent: req.body?.authorConsent === true || req.body?.authorConsent === 'true',
        paymentConfirmed: req.body?.paymentConfirmed === true || req.body?.paymentConfirmed === 'true',
        paymentReference: String(req.body?.paymentReference || '').trim(),
      };

      const validation = validateVisibilityOrderInput(input);
      if (!validation.valid) {
        const firstErr = Object.values(validation.errors)[0] || 'Invalid visibility order details.';
        res.status(400).json({ error: firstErr, errors: validation.errors });
        return;
      }

      const id = generateId('rva');
      const orderRef = generateVisibilityOrderRef();
      const userUid = req.authUser?.uid || 'guest';
      const nowIso = new Date().toISOString();

      db.prepare(
        `INSERT INTO visibility_orders
          (id, order_ref, user_uid, author_name, author_email, contact_number, paper_title, abstract,
           pdf_file_name, pdf_file_size_bytes, stored_pdf_name, preferred_platforms_json, author_consent,
           payment_confirmed, payment_reference, service_fee_inr, payment_status, completion_status,
           platform_links, admin_notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, 'Pending Verification', 'Received', '', '', ?, ?)`
      ).run(
        id,
        orderRef,
        userUid,
        input.authorName.slice(0, 160),
        input.authorEmail.slice(0, 200),
        input.contactNumber.slice(0, 32),
        input.paperTitle.slice(0, 320),
        input.abstract.slice(0, 4000),
        input.pdfFileName.slice(0, 240),
        Math.min(Math.max(0, input.pdfFileSizeBytes), 25_000_000),
        storedPdfName,
        JSON.stringify(input.preferredPlatforms),
        input.paymentReference.slice(0, 120),
        RESEARCH_VISIBILITY_FEE_INR,
        nowIso,
        nowIso
      );

      const notifId = generateId('rva_ack');
      const ackSubject = `Research Visibility Assistance Order Received — ${orderRef}`;
      const ackBody = `Dear ${input.authorName},\n\nWe have received your optional Research Visibility Assistance order (${orderRef}) for "${input.paperTitle}" (₹${RESEARCH_VISIBILITY_FEE_INR} fee, Reference: ${input.paymentReference}).\n\nSelected platforms: ${input.preferredPlatforms.join(', ')}.\n\nKoko Legal Publications — JurisNova Law Review (JNLR)`;

      if (req.authUser) {
        db.prepare(
          `INSERT INTO email_notifications (id, recipient_uid, recipient_email, tracking_id, subject, body, event_type, sent_at)
           VALUES (?, ?, ?, ?, ?, ?, 'visibility_order_ack', ?)`
        ).run(notifId, req.authUser.uid, input.authorEmail, orderRef, ackSubject, ackBody, nowIso);
      }

      await sendTransactionalEmail({
        to: input.authorEmail,
        subject: ackSubject,
        text: ackBody,
      });

      const orderRow = db
        .prepare('SELECT * FROM visibility_orders WHERE id = ?')
        .get(id) as Record<string, unknown>;

      res.status(201).json({
        order: mapVisibilityOrderRow(orderRow),
        ackEmail: {
          id: notifId,
          recipientUid: userUid,
          recipientEmail: input.authorEmail,
          trackingId: orderRef,
          subject: ackSubject,
          body: ackBody,
          eventType: 'visibility_order_ack',
          sentAt: nowIso,
        },
        savedToCloud: true,
      });
    }
  );

  // ==========================================================================
  // 4. Role-Scoped Authenticated Workspace
  // ==========================================================================

  router.get('/workspace', requireAuth, (req: AuthedRequest, res: Response) => {
    const authUser = req.authUser!;
    const { uid, role } = authUser;
    const isOwner = role === 'owner';
    const isManagingOrEditor = role === 'editor' || role === 'managing_editor';
    const isEditorOrOwner = isOwner || isManagingOrEditor;
    const isReviewer = role === 'reviewer';

    const allManuscriptRows = db
      .prepare('SELECT * FROM manuscripts ORDER BY created_at DESC')
      .all() as Record<string, unknown>[];

    const manuscripts = isOwner
      ? allManuscriptRows.map(mapManuscriptRow)
      : isManagingOrEditor
        ? allManuscriptRows
            .filter(
              (row) => String(row.author_uid) === uid || editorCanHandleManuscript(authUser, row)
            )
            .map(mapManuscriptRow)
        : !isReviewer
          ? allManuscriptRows
              .filter((row) => String(row.author_uid) === uid)
              .map(mapManuscriptRow)
          : allManuscriptRows
              .filter((row) => String(row.author_uid) === uid)
              .map(mapManuscriptRow);

    const visibleMsIds = new Set(manuscripts.map((m) => m.id));

    const blindReviews = isOwner
      ? (db.prepare('SELECT * FROM blind_reviews ORDER BY created_at DESC').all() as Record<string, unknown>[]).map(
          mapBlindReviewRow
        )
      : isManagingOrEditor
        ? (db.prepare('SELECT * FROM blind_reviews ORDER BY created_at DESC').all() as Record<string, unknown>[])
            .filter((row) => visibleMsIds.has(String(row.manuscript_id)) || String(row.reviewer_uid) === uid)
            .map(mapBlindReviewRow)
        : isReviewer
          ? (
              db
                .prepare('SELECT * FROM blind_reviews WHERE reviewer_uid = ? ORDER BY created_at DESC')
                .all(uid) as Record<string, unknown>[]
            ).map(mapBlindReviewRow)
          : [];

    const messages = isOwner
      ? (
          db
            .prepare('SELECT * FROM manuscript_messages ORDER BY created_at ASC')
            .all() as Record<string, unknown>[]
        ).map(mapMessageRow)
      : isManagingOrEditor
        ? (
            db
              .prepare('SELECT * FROM manuscript_messages ORDER BY created_at ASC')
              .all() as Record<string, unknown>[]
          )
            .filter((row) => visibleMsIds.has(String(row.manuscript_id)) || String(row.author_uid) === uid)
            .map(mapMessageRow)
        : (
            db
              .prepare('SELECT * FROM manuscript_messages WHERE author_uid = ? ORDER BY created_at ASC')
              .all(uid) as Record<string, unknown>[]
          ).map(mapMessageRow);

    const notifications = isOwner
      ? (
          db
            .prepare('SELECT * FROM email_notifications ORDER BY sent_at DESC LIMIT 150')
            .all() as Record<string, unknown>[]
        ).map(mapNotificationRow)
      : (
          db
            .prepare(
              'SELECT * FROM email_notifications WHERE recipient_uid = ? ORDER BY sent_at DESC LIMIT 100'
            )
            .all(uid) as Record<string, unknown>[]
        ).map(mapNotificationRow);

    const staffList = isEditorOrOwner
      ? (db.prepare('SELECT * FROM staff ORDER BY created_at DESC').all() as Record<string, unknown>[]).map(
          mapStaffRow
        )
      : [];

    const inquiries = isOwner
      ? (
          db
            .prepare('SELECT * FROM contact_inquiries ORDER BY created_at DESC')
            .all() as Record<string, unknown>[]
        ).map(mapInquiryRow)
      : [];

    const allBlogRows = db
      .prepare('SELECT * FROM blog_posts ORDER BY created_at DESC')
      .all() as Record<string, unknown>[];

    const blogPosts = isOwner
      ? allBlogRows.map(mapBlogPostRow)
      : isManagingOrEditor && editorCanHandleBlog(authUser)
        ? allBlogRows.map(mapBlogPostRow)
        : allBlogRows
            .filter((row) => String(row.status) === 'Published' || String(row.author_uid) === uid)
            .map(mapBlogPostRow);

    const usersList = isOwner
      ? (
          db
            .prepare(
              `SELECT uid, email, display_name, email_verified, role, editor_permissions_json, account_status,
                      affiliation, designation, bio, orcid_url, research_interests_json, created_at, updated_at
               FROM users ORDER BY created_at DESC`
            )
            .all() as Record<string, unknown>[]
        ).map((row) => {
          const eff = resolveEffectiveRole(row);
          return {
            ...mapUserProfileRow(row, eff),
            editorPermissions: resolveEditorPermissions(row, eff),
          };
        })
      : [];

    const subscriberCount = isOwner
      ? Number(
          (db.prepare('SELECT COUNT(*) AS cnt FROM newsletter_subscribers').get() as { cnt: number })
            ?.cnt || 0
        )
      : 0;

    const visibilityOrders = isOwner
      ? (
          db
            .prepare('SELECT * FROM visibility_orders ORDER BY created_at DESC')
            .all() as Record<string, unknown>[]
        ).map(mapVisibilityOrderRow)
      : (
          db
            .prepare('SELECT * FROM visibility_orders WHERE user_uid = ? ORDER BY created_at DESC')
            .all(uid) as Record<string, unknown>[]
        ).map(mapVisibilityOrderRow);

    const editorAccessRequests = isOwner
      ? (
          db
            .prepare('SELECT * FROM editor_access_requests ORDER BY created_at DESC')
            .all() as Record<string, unknown>[]
        ).map(mapEditorRequestRow)
      : (
          db
            .prepare(
              'SELECT * FROM editor_access_requests WHERE uid = ? OR applicant_email = ? COLLATE NOCASE ORDER BY created_at DESC'
            )
            .all(uid, authUser.email) as Record<string, unknown>[]
        ).map(mapEditorRequestRow);

    const auditLogs = isOwner
      ? (
          db
            .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 250')
            .all() as Record<string, unknown>[]
        ).map(mapAuditLogRow)
      : [];

    const emailDispatchLogs = isOwner
      ? (
          db
            .prepare('SELECT * FROM email_dispatch_logs ORDER BY created_at DESC LIMIT 150')
            .all() as Record<string, unknown>[]
        ).map(mapEmailDispatchLogRow)
      : [];

    const announcements = isOwner
      ? (
          db
            .prepare('SELECT * FROM website_announcements ORDER BY updated_at DESC')
            .all() as Record<string, unknown>[]
        ).map(mapAnnouncementRow)
      : [];

    const founderNotificationSettings = isOwner ? getFounderNotificationSettings(db) : null;

    res.json({
      manuscripts,
      blindReviews,
      messages,
      notifications,
      staffList,
      inquiries,
      blogPosts,
      usersList,
      subscriberCount,
      visibilityOrders,
      editorAccessRequests,
      auditLogs,
      emailDispatchLogs,
      announcements,
      founderNotificationSettings,
    });
  });

  // Update own profile (never allows modifying role!)
  router.put('/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.authUser!.uid;
    const current = db.prepare('SELECT * FROM users WHERE uid = ?').get(uid) as Record<
      string,
      unknown
    >;
    if (!current) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }

    const displayName = String(req.body?.displayName ?? current.display_name).trim().slice(0, 160);
    const affiliation = String(req.body?.affiliation ?? current.affiliation).trim().slice(0, 240);
    const designation = String(req.body?.designation ?? current.designation).trim().slice(0, 160);
    const bio = String(req.body?.bio ?? current.bio).trim().slice(0, 2000);
    const orcidOrProfileUrl = String(req.body?.orcidOrProfileUrl ?? current.orcid_url)
      .trim()
      .slice(0, 300);
    const interestsRaw = Array.isArray(req.body?.researchInterests)
      ? req.body.researchInterests.map((s: unknown) => String(s).trim().slice(0, 80)).filter(Boolean).slice(0, 10)
      : safeJsonParse<string[]>(current.research_interests_json, []);

    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE users
       SET display_name = ?, affiliation = ?, designation = ?, bio = ?, orcid_url = ?, research_interests_json = ?, updated_at = ?
       WHERE uid = ?`
    ).run(
      displayName || String(current.display_name),
      affiliation,
      designation,
      bio,
      orcidOrProfileUrl,
      JSON.stringify(interestsRaw),
      nowIso,
      uid
    );

    const updated = db.prepare('SELECT * FROM users WHERE uid = ?').get(uid) as Record<
      string,
      unknown
    >;
    const updatedRole = resolveEffectiveRole(updated);
    if (
      (updatedRole === 'managing_editor' ||
        updatedRole === 'editor' ||
        updatedRole === 'reviewer') &&
      String(updated.account_status || 'active') === 'active'
    ) {
      upsertTeamLobbyMember(db, {
        userUid: uid,
        email: String(updated.email || ''),
        name: String(updated.display_name || updated.email),
        role: updatedRole,
        permissions: safeJsonParse<EditorPermission[]>(updated.editor_permissions_json, []),
        designation: String(updated.designation || ''),
        affiliation: String(updated.affiliation || ''),
        bio: String(updated.bio || ''),
        expertise: interestsRaw,
        profileUrl: String(updated.orcid_url || ''),
      });
    }
    res.json({ profile: mapUserProfileRow(updated, updatedRole) });
  });

  // ==========================================================================
  // 5. Manuscripts (Submit PDF/DOC/DOCX, Revise, Private Download, Messages)
  // ==========================================================================

  router.post(
    '/manuscripts',
    requireAuth,
    publicFormRateLimit,
    upload.single('file'),
    async (req: AuthedRequest, res: Response) => {
      const authUser = req.authUser!;
      const honeypot = String(req.body?.honeypot || '').trim();
      if (honeypot) {
        res.status(400).json({ error: 'Automated submission rejected.' });
        return;
      }

      const spamAnswer = String(req.body?.spamAnswer || '').trim();
      const expectedSpamAnswer = String(req.body?.expectedSpamAnswer || '7').trim();
      if (spamAnswer !== expectedSpamAnswer) {
        res.status(400).json({ error: 'Please solve the human verification check accurately.' });
        return;
      }

      const authorName = String(req.body?.authorName || '').trim().slice(0, 160);
      const authorEmail = String(req.body?.authorEmail || authUser.email).trim().slice(0, 200);
      const affiliation = String(req.body?.affiliation || '').trim().slice(0, 240);
      const designation = String(req.body?.designation || '').trim().slice(0, 160);
      const coAuthors = String(req.body?.coAuthors || '').trim().slice(0, 1000);
      const authorBio = String(req.body?.authorBio || '').trim().slice(0, 2000);
      const title = String(req.body?.title || '').trim().slice(0, 320);
      const abstract = String(req.body?.abstract || '').trim().slice(0, 4000);
      const keywordsText = String(req.body?.keywordsText || '').trim();
      const keywords = parseKeywords(keywordsText);
      const category = String(req.body?.category || '').trim();
      const submissionType =
        req.body?.submissionType === 'legal_article' ? 'legal_article' : 'research_paper';
      const manuscriptContentText = String(req.body?.manuscriptContentText || '')
        .trim()
        .slice(0, 60000);
      const originalityDeclared =
        req.body?.originalityDeclared === true || req.body?.originalityDeclared === 'true';
      const copyrightConsent =
        req.body?.copyrightConsent === true || req.body?.copyrightConsent === 'true';
      const syncBioToProfile =
        req.body?.syncBioToProfile !== false && req.body?.syncBioToProfile !== 'false';

      if (authorName.length < 2 || !isValidEmail(authorEmail)) {
        res.status(400).json({ error: 'Provide a valid author name and email address.' });
        return;
      }
      if (affiliation.length < 2 || designation.length < 2) {
        res.status(400).json({ error: 'Provide institutional affiliation and designation.' });
        return;
      }
      if (title.length < 5 || abstract.length < 30 || keywords.length === 0) {
        res.status(400).json({ error: 'Provide paper title, abstract (min 30 chars), and keywords.' });
        return;
      }
      if (!LEGAL_CATEGORIES.includes(category as (typeof LEGAL_CATEGORIES)[number])) {
        res.status(400).json({ error: 'Select a valid legal research category.' });
        return;
      }
      if (!originalityDeclared || !copyrightConsent) {
        res.status(400).json({ error: 'Originality and copyright declarations are required.' });
        return;
      }

      let storedFileName = '';
      let fileName = String(req.body?.fileName || '').trim().slice(0, 240);
      let fileSizeBytes = Number(req.body?.fileSizeBytes) || 0;

      if (!req.file) {
        res.status(400).json({
          error: 'Please upload your manuscript file in PDF (.pdf) or Word (.doc, .docx) format.',
        });
        return;
      }

      try {
        const saved = validateAndStoreUpload({
          buffer: req.file.buffer,
          originalName: req.file.originalname,
          allowedExts: ['.pdf', '.doc', '.docx'],
          uploadsDir,
          prefix: 'ms',
        });
        storedFileName = saved.storedFileName;
        fileName = saved.displayFileName;
        fileSizeBytes = saved.sizeBytes;
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid file upload.' });
        return;
      }

      const id = generateId('ms');
      const trackingId = generateTrackingId();
      const nowIso = new Date().toISOString();

      db.prepare(
        `INSERT INTO manuscripts
          (id, tracking_id, author_uid, author_name, author_email, affiliation, designation, co_authors,
           author_bio, title, abstract, keywords_json, category, submission_type, file_name,
           file_size_bytes, stored_file_name, manuscript_content_text, originality_declared,
           copyright_consent, status, editorial_notes, assigned_reviewer_uids_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 'Submitted', '', '[]', ?, ?)`
      ).run(
        id,
        trackingId,
        authUser.uid,
        authorName,
        authorEmail,
        affiliation,
        designation,
        coAuthors,
        authorBio,
        title,
        abstract,
        JSON.stringify(keywords),
        category,
        submissionType,
        fileName,
        fileSizeBytes,
        storedFileName,
        manuscriptContentText,
        nowIso,
        nowIso
      );

      const notifId = generateId('ack');
      const subMail = buildManuscriptSubmissionEmail({
        authorName,
        title,
        trackingId,
        submissionType,
      });

      db.prepare(
        `INSERT INTO email_notifications (id, recipient_uid, recipient_email, tracking_id, subject, body, event_type, sent_at)
         VALUES (?, ?, ?, ?, ?, ?, 'submission_ack', ?)`
      ).run(notifId, authUser.uid, authorEmail, trackingId, subMail.subject, subMail.text, nowIso);

      if (syncBioToProfile) {
        const userRow = db
          .prepare('SELECT affiliation, designation, bio FROM users WHERE uid = ?')
          .get(authUser.uid) as { affiliation: string; designation: string; bio: string } | undefined;
        if (userRow) {
          db.prepare(
            'UPDATE users SET affiliation = ?, designation = ?, bio = ?, updated_at = ? WHERE uid = ?'
          ).run(
            userRow.affiliation || affiliation,
            userRow.designation || designation,
            authorBio || userRow.bio,
            nowIso,
            authUser.uid
          );
        }
      }

      await dispatchEmailWithLog(db, {
        to: authorEmail,
        recipientRole: 'author',
        templateType: 'manuscript_submission_confirmation',
        subject: subMail.subject,
        text: subMail.text,
      });

      await notifyFounderActivity(db, {
        preferenceKey:
          submissionType === 'legal_article'
            ? 'notifyArticleBlogSubmission'
            : 'notifyManuscriptSubmission',
        activityType:
          submissionType === 'legal_article'
            ? 'New Legal Article Submitted'
            : 'New Research Paper Manuscript Submitted',
        userName: authorName,
        userEmail: authorEmail,
        itemTitle: title,
        trackingRef: trackingId,
        summaryNote: `Category: ${category} | Affiliation: ${affiliation} | Uploaded File: ${fileName}`,
      });

      recordAuditLog(db, {
        actorUid: authUser.uid,
        actorName: authorName,
        actorEmail: authorEmail,
        actorRole: authUser.role,
        actionType:
          submissionType === 'legal_article'
            ? 'legal_article_submitted'
            : 'research_paper_submitted',
        targetType: 'manuscript',
        targetId: id,
        targetTitle: title,
        details: { trackingId, category, submissionType, fileName },
        ipAddress: req.ip || '',
      });

      const msRow = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(id) as Record<
        string,
        unknown
      >;
      const notifRow = db
        .prepare('SELECT * FROM email_notifications WHERE id = ?')
        .get(notifId) as Record<string, unknown>;

      res.status(201).json({
        manuscript: mapManuscriptRow(msRow),
        ackEmail: mapNotificationRow(notifRow),
        savedToCloud: true,
      });
    }
  );

  // Author revises and resubmits manuscript ONLY when owned by author AND status is 'Revision Required'
  router.post(
    '/manuscripts/:id/revise',
    requireAuth,
    upload.single('file'),
    async (req: AuthedRequest, res: Response) => {
      const msId = String(req.params.id || '').trim();
      const msRow = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as
        | Record<string, unknown>
        | undefined;

      if (!msRow) {
        res.status(404).json({ error: 'Manuscript not found.' });
        return;
      }
      if (String(msRow.author_uid) !== req.authUser!.uid) {
        res.status(403).json({ error: 'You may only revise your own submitted manuscripts.' });
        return;
      }
      if (msRow.status !== 'Revision Required') {
        res.status(400).json({
          error: 'Revisions may only be uploaded when the editor requests a revision.',
        });
        return;
      }

      let storedFileName = String(msRow.stored_file_name || '');
      let fileName = String(req.body?.fileName || msRow.file_name || '').trim().slice(0, 240);
      let fileSizeBytes = Number(req.body?.fileSizeBytes) || Number(msRow.file_size_bytes) || 0;

      if (req.file) {
        try {
          const saved = validateAndStoreUpload({
            buffer: req.file.buffer,
            originalName: req.file.originalname,
            allowedExts: ['.pdf', '.doc', '.docx'],
            uploadsDir,
            prefix: 'ms_rev',
          });
          storedFileName = saved.storedFileName;
          fileName = saved.displayFileName;
          fileSizeBytes = saved.sizeBytes;
        } catch (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid file upload.' });
          return;
        }
      }

      const contentText = String(req.body?.contentText ?? msRow.manuscript_content_text ?? '')
        .trim()
        .slice(0, 60000);
      const nowIso = new Date().toISOString();

      db.prepare(
        `UPDATE manuscripts
         SET file_name = ?, file_size_bytes = ?, stored_file_name = ?, manuscript_content_text = ?,
             status = 'Under Peer Review', approval_stage = 'Editor Review', updated_at = ?
         WHERE id = ?`
      ).run(fileName, fileSizeBytes, storedFileName, contentText, nowIso, msId);

      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        actionType: 'manuscript_revised_resubmitted',
        targetType: 'manuscript',
        targetId: msId,
        targetTitle: String(msRow.title),
        details: { trackingId: msRow.tracking_id, fileName },
        ipAddress: req.ip || '',
      });

      await notifyFounderActivity(db, {
        preferenceKey: 'notifyRevisionResubmission',
        activityType: 'Manuscript Revised & Resubmitted',
        userName: String(msRow.author_name || req.authUser!.displayName),
        userEmail: String(msRow.author_email || req.authUser!.email),
        itemTitle: String(msRow.title),
        trackingRef: String(msRow.tracking_id),
        summaryNote: `Updated manuscript file: ${fileName}`,
      });

      const updated = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as Record<
        string,
        unknown
      >;
      res.json({ manuscript: mapManuscriptRow(updated) });
    }
  );

  // Protected manuscript file download (author owner, permitted editor, or Founder ONLY — never other authors or blind reviewers)
  router.get('/manuscripts/:id/file', requireAuth, (req: AuthedRequest, res: Response) => {
    const msId = String(req.params.id || '').trim();
    const msRow = db
      .prepare('SELECT * FROM manuscripts WHERE id = ?')
      .get(msId) as Record<string, unknown> | undefined;

    if (!msRow) {
      res.status(404).json({ error: 'Manuscript not found.' });
      return;
    }

    const authUser = req.authUser!;
    const allowed =
      String(msRow.author_uid) === authUser.uid ||
      editorCanHandleManuscript(authUser, msRow);

    if (!allowed) {
      res.status(403).json({ error: 'You do not have permission to access this manuscript file.' });
      return;
    }

    const storedFileName = String(msRow.stored_file_name || '');
    const fileName = String(msRow.file_name || 'manuscript.pdf');
    if (!storedFileName) {
      res.status(404).json({ error: 'No uploaded file stored for this manuscript.' });
      return;
    }

    try {
      const filePath = resolveConfinedUploadPath(uploadsDir, storedFileName);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Manuscript file could not be located on disk.' });
        return;
      }
      res.setHeader('Content-Type', getContentTypeForFilename(fileName));
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${fileName.replace(/["\r\n]/g, '')}"`
      );
      fs.createReadStream(filePath).pipe(res);
    } catch {
      res.status(400).json({ error: 'Invalid manuscript file reference.' });
    }
  });

  // Author <-> Editorial correspondence message
  router.post('/manuscripts/:id/messages', requireAuth, (req: AuthedRequest, res: Response) => {
    const msId = String(req.params.id || '').trim();
    const body = String(req.body?.body || '').trim().slice(0, 3000);
    if (!body) {
      res.status(400).json({ error: 'Message body cannot be empty.' });
      return;
    }

    const msRow = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as
      | Record<string, unknown>
      | undefined;
    if (!msRow) {
      res.status(404).json({ error: 'Manuscript not found.' });
      return;
    }

    const authUser = req.authUser!;
    const canStaffMessage = editorCanHandleManuscript(authUser, msRow);
    if (!canStaffMessage && String(msRow.author_uid) !== authUser.uid) {
      res.status(403).json({ error: 'You may only message regarding your own or assigned manuscripts.' });
      return;
    }

    const senderRole =
      authUser.role === 'owner'
        ? 'admin'
        : authUser.role === 'editor' || authUser.role === 'managing_editor'
          ? 'editor'
          : 'author';
    const senderLabel =
      authUser.role === 'owner'
        ? 'Founder & Publisher (Kunal Koko)'
        : authUser.role === 'managing_editor'
          ? `Managing Editor (${authUser.displayName || authUser.email})`
          : authUser.role === 'editor'
            ? `Editor (${authUser.displayName || authUser.email})`
            : String(msRow.author_name || authUser.displayName || 'Author');

    const msgId = generateId('msg');
    const nowIso = new Date().toISOString();
    db.prepare(
      `INSERT INTO manuscript_messages
        (id, manuscript_id, tracking_id, author_uid, sender_uid, sender_role, sender_label, body, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      msgId,
      msId,
      String(msRow.tracking_id),
      String(msRow.author_uid),
      authUser.uid,
      senderRole,
      senderLabel.slice(0, 160),
      body,
      nowIso
    );

    const row = db.prepare('SELECT * FROM manuscript_messages WHERE id = ?').get(msgId) as Record<
      string,
      unknown
    >;
    res.status(201).json({ message: mapMessageRow(row) });
  });

  // ==========================================================================
  // 6. Editor Access Requests & Blind Peer Reviews
  // ==========================================================================

  router.post(
    '/editor-access-requests',
    requireAuth,
    publicFormRateLimit,
    async (req: AuthedRequest, res: Response) => {
      const authUser = req.authUser!;
      const input = {
        applicantName: String(req.body?.applicantName || '').trim(),
        applicantEmail: String(req.body?.applicantEmail || authUser.email).trim(),
        affiliation: String(req.body?.affiliation || '').trim(),
        designation: String(req.body?.designation || '').trim(),
        requestedRole: (req.body?.requestedRole === 'editor' ? 'editor' : 'reviewer') as
          | 'editor'
          | 'reviewer',
        expertiseText: String(req.body?.expertiseText || '').trim(),
        statement: String(req.body?.statement || '').trim(),
      };

      const validation = validateEditorAccessRequest(input);
      if (!validation.valid) {
        res.status(400).json({ error: Object.values(validation.errors)[0] || 'Invalid application.' });
        return;
      }

      const id = generateId('edreq');
      const nowIso = new Date().toISOString();
      const expertise = parseKeywords(input.expertiseText);

      db.prepare(
        `INSERT INTO editor_access_requests
          (id, uid, applicant_name, applicant_email, affiliation, designation, requested_role,
           expertise_json, statement, status, reviewed_by_email, review_note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', '', '', ?, ?)`
      ).run(
        id,
        authUser.uid,
        input.applicantName.slice(0, 160),
        input.applicantEmail.slice(0, 200),
        input.affiliation.slice(0, 240),
        input.designation.slice(0, 160),
        input.requestedRole,
        JSON.stringify(expertise),
        input.statement.slice(0, 2000),
        nowIso,
        nowIso
      );

      const delivery = await sendTransactionalEmail({
        to: DEFAULT_OWNER_EMAIL,
        replyTo: input.applicantEmail,
        subject: `[JNLR Portal Access Request] ${input.requestedRole.toUpperCase()} — ${input.applicantName}`,
        text: `Applicant: ${input.applicantName} <${input.applicantEmail}>\nRole Requested: ${input.requestedRole}\nAffiliation: ${input.affiliation}\nDesignation: ${input.designation}\nExpertise: ${expertise.join(', ')}\n\nStatement:\n${input.statement}`,
      });

      const row = db
        .prepare('SELECT * FROM editor_access_requests WHERE id = ?')
        .get(id) as Record<string, unknown>;

      res.status(201).json({
        request: mapEditorRequestRow(row),
        emailDelivered: delivery.sent,
        activationRequired: false,
        savedToCloud: true,
      });
    }
  );

  router.post(
    '/blind-reviews/:id/submit',
    requireRole('reviewer', 'editor', 'owner'),
    (req: AuthedRequest, res: Response) => {
      const reviewId = String(req.params.id || '').trim();
      const row = db.prepare('SELECT * FROM blind_reviews WHERE id = ?').get(reviewId) as
        | Record<string, unknown>
        | undefined;
      if (!row) {
        res.status(404).json({ error: 'Blind review assignment not found.' });
        return;
      }

      const authUser = req.authUser!;
      if (authUser.role === 'reviewer' && String(row.reviewer_uid) !== authUser.uid) {
        res.status(403).json({ error: 'You may only submit reviews assigned to you.' });
        return;
      }

      const recommendation = String(req.body?.recommendation || 'Pending') as ReviewRecommendation;
      const commentsForAuthor = String(req.body?.commentsForAuthor || '').trim().slice(0, 5000);
      const confidentialCommentsForEditor = String(req.body?.confidentialCommentsForEditor || '')
        .trim()
        .slice(0, 5000);
      const nowIso = new Date().toISOString();

      db.prepare(
        `UPDATE blind_reviews
         SET review_status = 'Completed', recommendation = ?, comments_for_author = ?,
             confidential_comments_for_editor = ?, updated_at = ?
         WHERE id = ?`
      ).run(recommendation, commentsForAuthor, confidentialCommentsForEditor, nowIso, reviewId);

      const updated = db
        .prepare('SELECT * FROM blind_reviews WHERE id = ?')
        .get(reviewId) as Record<string, unknown>;
      res.json({ review: mapBlindReviewRow(updated) });
    }
  );

  // ==========================================================================
  // 7. Blog Posts (No post goes publicly live until Founder Final Approval!)
  // ==========================================================================

  router.post('/blog-posts', requireAuth, async (req: AuthedRequest, res: Response) => {
    const authUser = req.authUser!;
    const isFounder = authUser.role === 'owner';
    const isBlogEditor = editorCanHandleBlog(authUser);
    const requestedStatus = String(req.body?.status || 'Draft');
    const resolvedStatus: BlogPost['status'] = isFounder
      ? requestedStatus === 'Published'
        ? 'Published'
        : 'Draft'
      : isBlogEditor && requestedStatus === 'Awaiting Founder Approval'
        ? 'Awaiting Founder Approval'
        : requestedStatus === 'Draft'
          ? 'Draft'
          : 'Pending Review';

    const input = {
      title: String(req.body?.title || '').trim(),
      postType: String(req.body?.postType || 'Legal Blog') as BlogPost['postType'],
      category: String(req.body?.category || 'Constitutional Law').trim(),
      authorName: String(req.body?.authorName || authUser.displayName || authUser.email).trim(),
      summary: String(req.body?.summary || '').trim(),
      content: String(req.body?.content || '').trim(),
      tagsText: String(req.body?.tagsText || '').trim(),
      publishDate: String(req.body?.publishDate || new Date().toISOString().slice(0, 10)).trim(),
      sourceOrCitation: String(req.body?.sourceOrCitation || '').trim(),
      featured: isFounder ? Boolean(req.body?.featured) : false,
      status: resolvedStatus,
    };

    const validation = validateBlogPostInput(input);
    if (!validation.valid) {
      res.status(400).json({ error: Object.values(validation.errors)[0] || 'Invalid blog post.' });
      return;
    }

    const id = generateId('blog');
    const nowIso = new Date().toISOString();
    const tags = parseKeywords(input.tagsText);

    db.prepare(
      `INSERT INTO blog_posts
        (id, title, post_type, category, author_name, author_uid, summary, content, tags_json,
         publish_date, source_or_citation, featured, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      input.title.slice(0, 240),
      input.postType,
      input.category.slice(0, 100),
      input.authorName.slice(0, 160),
      authUser.uid,
      input.summary.slice(0, 600),
      input.content.slice(0, 40000),
      JSON.stringify(tags),
      input.publishDate.slice(0, 64),
      input.sourceOrCitation.slice(0, 300),
      input.featured ? 1 : 0,
      input.status,
      nowIso,
      nowIso
    );

    recordAuditLog(db, {
      actorUid: authUser.uid,
      actorName: authUser.displayName,
      actorEmail: authUser.email,
      actorRole: authUser.role,
      actionType: 'blog_post_created',
      targetType: 'blog_post',
      targetId: id,
      targetTitle: input.title,
      details: { postType: input.postType, status: input.status },
      ipAddress: req.ip || '',
    });

    await notifyFounderActivity(db, {
      preferenceKey: 'notifyArticleBlogSubmission',
      activityType: `New ${input.postType} Submitted (${input.status})`,
      userName: input.authorName,
      userEmail: authUser.email,
      itemTitle: input.title,
      summaryNote: `Category: ${input.category}. Status: ${input.status}.`,
    });

    const row = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(id) as Record<
      string,
      unknown
    >;
    res.status(201).json({ post: mapBlogPostRow(row) });
  });

  router.put('/blog-posts/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
    const postId = String(req.params.id || '').trim();
    const existing = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(postId) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Blog post not found.' });
      return;
    }

    const authUser = req.authUser!;
    const isFounder = authUser.role === 'owner';
    const isBlogEditor = editorCanHandleBlog(authUser, existing);
    if (!isFounder && !isBlogEditor && String(existing.author_uid) !== authUser.uid) {
      res.status(403).json({ error: 'You do not have permission to edit this post.' });
      return;
    }

    const wasPublished = String(existing.status) === 'Published';
    const requestedStatus = String(req.body?.status || existing.status);
    // Only Founder can publish or keep a non-Founder edit directly published
    const nextStatus: BlogPost['status'] = isFounder
      ? (requestedStatus as BlogPost['status'])
      : wasPublished && isBlogEditor
        ? 'Published'
        : requestedStatus === 'Draft'
          ? 'Draft'
          : isBlogEditor
            ? 'Awaiting Founder Approval'
            : 'Pending Review';

    const input = {
      title: String(req.body?.title || existing.title).trim(),
      postType: String(req.body?.postType || existing.post_type) as BlogPost['postType'],
      category: String(req.body?.category || existing.category).trim(),
      authorName: String(req.body?.authorName || existing.author_name).trim(),
      summary: String(req.body?.summary || existing.summary).trim(),
      content: String(req.body?.content || existing.content).trim(),
      tagsText: String(req.body?.tagsText || '').trim(),
      publishDate: String(req.body?.publishDate || existing.publish_date).trim(),
      sourceOrCitation: String(req.body?.sourceOrCitation ?? existing.source_or_citation ?? '').trim(),
      featured: isFounder ? Boolean(req.body?.featured) : Boolean(existing.featured),
      status: nextStatus,
    };

    const validation = validateBlogPostInput(input);
    if (!validation.valid) {
      res.status(400).json({ error: Object.values(validation.errors)[0] || 'Invalid blog post.' });
      return;
    }

    const tags = parseKeywords(input.tagsText);
    const nowIso = new Date().toISOString();

    db.prepare(
      `UPDATE blog_posts
       SET title = ?, post_type = ?, category = ?, author_name = ?, summary = ?, content = ?,
           tags_json = ?, publish_date = ?, source_or_citation = ?, featured = ?, status = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      input.title.slice(0, 240),
      input.postType,
      input.category.slice(0, 100),
      input.authorName.slice(0, 160),
      input.summary.slice(0, 600),
      input.content.slice(0, 40000),
      JSON.stringify(tags),
      input.publishDate.slice(0, 64),
      input.sourceOrCitation.slice(0, 300),
      input.featured ? 1 : 0,
      input.status,
      nowIso,
      postId
    );

    recordAuditLog(db, {
      actorUid: authUser.uid,
      actorName: authUser.displayName,
      actorEmail: authUser.email,
      actorRole: authUser.role,
      actionType: wasPublished ? 'published_blog_edited' : 'blog_post_updated',
      targetType: 'blog_post',
      targetId: postId,
      targetTitle: input.title,
      details: { previousStatus: existing.status, newStatus: input.status },
      ipAddress: req.ip || '',
    });

    if (wasPublished || !isFounder) {
      await notifyFounderActivity(db, {
        preferenceKey: wasPublished ? 'notifyPublishedContentChanges' : 'notifyArticleBlogSubmission',
        activityType: wasPublished
          ? 'Published Blog/News Content Modified'
          : 'Blog Draft Updated & Submitted for Review',
        userName: authUser.displayName || authUser.email,
        userEmail: authUser.email,
        itemTitle: input.title,
        summaryNote: `Updated status: ${input.status}`,
      });
    }

    const row = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(postId) as Record<
      string,
      unknown
    >;
    res.json({ post: mapBlogPostRow(row) });
  });

  router.delete(
    '/blog-posts/:id',
    requireRole('owner'),
    async (req: AuthedRequest, res: Response) => {
      const postId = String(req.params.id || '').trim();
      const existing = db.prepare('SELECT title FROM blog_posts WHERE id = ?').get(postId) as
        | { title: string }
        | undefined;
      db.prepare('DELETE FROM blog_posts WHERE id = ?').run(postId);
      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: 'owner',
        actionType: 'blog_post_deleted',
        targetType: 'blog_post',
        targetId: postId,
        targetTitle: existing?.title || postId,
        ipAddress: req.ip || '',
      });
      res.json({ ok: true });
    }
  );

  // ==========================================================================
  // 8. Editorial Desk Endpoints (Permission-Scoped; Final Publish = Founder ONLY)
  // ==========================================================================

  router.patch(
    '/editorial/manuscripts/:id/status',
    requireRole('editor', 'managing_editor', 'owner'),
    async (req: AuthedRequest, res: Response) => {
      const msId = String(req.params.id || '').trim();
      const status = String(req.body?.status || '') as ManuscriptStatus;
      const editorialNotes = String(req.body?.editorialNotes || '').trim().slice(0, 4000);

      if (!MANUSCRIPT_STATUSES.includes(status)) {
        res.status(400).json({ error: 'Invalid manuscript status.' });
        return;
      }

      const authUser = req.authUser!;
      if (authUser.role !== 'owner' && (status === 'Published' || status === 'Accepted')) {
        res.status(403).json({
          error:
            'Only the Founder may grant final acceptance or publish manuscripts. Use "Forward to Founder for Final Approval".',
        });
        return;
      }

      const msRow = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as
        | Record<string, unknown>
        | undefined;
      if (!msRow) {
        res.status(404).json({ error: 'Manuscript not found.' });
        return;
      }

      if (!editorCanHandleManuscript(authUser, msRow)) {
        res.status(403).json({ error: 'You do not hold editorial permission for this submission.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const approvalStage =
        status === 'Under Initial Screening'
          ? 'Initial Screening'
          : status === 'Under Peer Review'
            ? 'Editor Review'
            : status === 'Revision Required'
              ? 'Revision Required'
              : status === 'Rejected'
                ? 'Rejected'
                : status === 'Published'
                  ? 'Published'
                  : 'Submitted';

      db.prepare(
        'UPDATE manuscripts SET status = ?, approval_stage = ?, editorial_notes = ?, updated_at = ? WHERE id = ?'
      ).run(status, approvalStage, editorialNotes, nowIso, msId);

      const eventType: EmailNotification['eventType'] =
        status === 'Revision Required'
          ? 'revision_request'
          : status === 'Accepted' || status === 'Rejected'
            ? 'editorial_decision'
            : 'status_update';

      const notifId = generateId('status');
      const mailPayload =
        status === 'Revision Required'
          ? buildRevisionRequestEmail({
              authorName: String(msRow.author_name),
              title: String(msRow.title),
              trackingId: String(msRow.tracking_id),
              notes: editorialNotes,
            })
          : buildEditorialDecisionEmail({
              authorName: String(msRow.author_name),
              title: String(msRow.title),
              trackingId: String(msRow.tracking_id),
              decisionLabel: status,
              notes: editorialNotes,
            });

      db.prepare(
        `INSERT INTO email_notifications (id, recipient_uid, recipient_email, tracking_id, subject, body, event_type, sent_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        notifId,
        String(msRow.author_uid),
        String(msRow.author_email),
        String(msRow.tracking_id),
        mailPayload.subject,
        mailPayload.text,
        eventType,
        nowIso
      );

      await dispatchEmailWithLog(db, {
        to: String(msRow.author_email),
        recipientRole: 'author',
        templateType: `manuscript_status_${status.toLowerCase().replace(/\s+/g, '_')}`,
        subject: mailPayload.subject,
        text: mailPayload.text,
      });

      recordAuditLog(db, {
        actorUid: authUser.uid,
        actorName: authUser.displayName,
        actorEmail: authUser.email,
        actorRole: authUser.role,
        actionType: 'manuscript_status_updated',
        targetType: 'manuscript',
        targetId: msId,
        targetTitle: String(msRow.title),
        details: { trackingId: msRow.tracking_id, status, editorialNotes },
        ipAddress: req.ip || '',
      });

      await notifyFounderActivity(db, {
        preferenceKey: 'notifyEditorialDecisions',
        activityType: `Manuscript Status Updated to ${status}`,
        userName: authUser.displayName || authUser.email,
        userEmail: authUser.email,
        itemTitle: String(msRow.title),
        trackingRef: String(msRow.tracking_id),
        summaryNote: editorialNotes || `Status updated to ${status}.`,
      });

      const updated = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as Record<
        string,
        unknown
      >;
      const notifRow = db
        .prepare('SELECT * FROM email_notifications WHERE id = ?')
        .get(notifId) as Record<string, unknown>;

      res.json({
        manuscript: mapManuscriptRow(updated),
        notification: mapNotificationRow(notifRow),
      });
    }
  );

  router.post(
    '/editorial/manuscripts/:id/assign-reviewer',
    requireRole('editor', 'managing_editor', 'owner'),
    (req: AuthedRequest, res: Response) => {
      const msId = String(req.params.id || '').trim();
      const reviewerUid = String(req.body?.reviewerUid || '').trim();
      if (!reviewerUid) {
        res.status(400).json({ error: 'Select a peer reviewer to assign.' });
        return;
      }

      const msRow = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as
        | Record<string, unknown>
        | undefined;
      if (!msRow) {
        res.status(404).json({ error: 'Manuscript not found.' });
        return;
      }

      if (!editorCanHandleManuscript(req.authUser!, msRow)) {
        res.status(403).json({ error: 'You do not hold permission to assign reviewers to this manuscript.' });
        return;
      }

      const manuscript = mapManuscriptRow(msRow);
      const blindCopy = stripAuthorMetadataForBlindReview(manuscript);
      const nextReviewers = Array.from(
        new Set([...manuscript.assignedReviewerUids, reviewerUid])
      ).slice(0, 5);

      const reviewId = generateId('rev');
      const nowIso = new Date().toISOString();

      db.prepare(
        `INSERT INTO blind_reviews
          (id, manuscript_id, tracking_id, reviewer_uid, blind_title, blind_abstract,
           blind_keywords_json, category, blind_content_text, blind_file_name, review_status,
           recommendation, comments_for_author, confidential_comments_for_editor, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Assigned', 'Pending', '', '', ?, ?)`
      ).run(
        reviewId,
        manuscript.id,
        manuscript.trackingId,
        reviewerUid,
        blindCopy.blindTitle,
        blindCopy.blindAbstract,
        JSON.stringify(blindCopy.blindKeywords),
        blindCopy.category,
        blindCopy.blindContentText,
        blindCopy.blindFileName,
        nowIso,
        nowIso
      );

      db.prepare(
        `UPDATE manuscripts
         SET assigned_reviewer_uids_json = ?, status = 'Under Peer Review', approval_stage = 'Editor Review', updated_at = ?
         WHERE id = ?`
      ).run(JSON.stringify(nextReviewers), nowIso, msId);

      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: req.authUser!.role,
        actionType: 'reviewer_assigned',
        targetType: 'manuscript',
        targetId: msId,
        targetTitle: manuscript.title,
        details: { reviewerUid, trackingId: manuscript.trackingId },
        ipAddress: req.ip || '',
      });

      const reviewRow = db
        .prepare('SELECT * FROM blind_reviews WHERE id = ?')
        .get(reviewId) as Record<string, unknown>;
      const updatedMs = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as Record<
        string,
        unknown
      >;

      res.status(201).json({
        review: mapBlindReviewRow(reviewRow),
        manuscript: mapManuscriptRow(updatedMs),
      });
    }
  );

  // STRICTLY FOUNDER-ONLY FINAL APPROVAL & LIVE PUBLICATION
  router.post(
    '/editorial/manuscripts/:id/publish',
    requireRole('owner'),
    async (req: AuthedRequest, res: Response) => {
      const msId = String(req.params.id || '').trim();
      const msRow = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as
        | Record<string, unknown>
        | undefined;
      if (!msRow) {
        res.status(404).json({ error: 'Manuscript not found.' });
        return;
      }

      const existingPub = db
        .prepare('SELECT * FROM publications WHERE manuscript_id = ? LIMIT 1')
        .get(msId) as Record<string, unknown> | undefined;
      if (existingPub) {
        db.prepare(
          "UPDATE manuscripts SET status = 'Published', approval_stage = 'Published', updated_at = ? WHERE id = ?"
        ).run(new Date().toISOString(), msId);
        res.json({ publication: mapPublicationRow(existingPub) });
        return;
      }

      const manuscript = mapManuscriptRow(msRow);
      const currentIssue = db
        .prepare("SELECT * FROM issues WHERE status = 'current' ORDER BY year DESC LIMIT 1")
        .get() as Record<string, unknown> | undefined;

      const pubFields = buildPublicationPayloadFromManuscript(manuscript, {
        issueId: String(req.body?.issueId ?? currentIssue?.id ?? ''),
        volume:
          req.body?.volume !== undefined ? Number(req.body.volume) : Number(currentIssue?.volume ?? 1),
        issueNumber:
          req.body?.issueNumber !== undefined
            ? Number(req.body.issueNumber)
            : Number(currentIssue?.issue_number ?? 1),
        pageRange: String(req.body?.pageRange || ''),
        publicationDate: String(req.body?.publicationDate || ''),
        doi: String(req.body?.doi || ''),
        editorialNotes: String(req.body?.editorialNotes || ''),
      });

      const pubId = generateId('pub');
      const nowIso = new Date().toISOString();
      const storedFileName = String(msRow.stored_file_name || '');
      const isPdfFile = storedFileName.toLowerCase().endsWith('.pdf');
      const uploadedFileName = isPdfFile ? String(msRow.file_name || '') : '';

      db.prepare(
        `INSERT INTO publications
          (id, title, publication_type, authors_json, affiliations_json, author_bio, abstract,
           keywords_json, category, issue_id, volume, issue_number, page_range, publication_date,
           doi, body_text, manuscript_id, uploaded_file_name, stored_file_name, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        pubId,
        pubFields.title,
        pubFields.publicationType,
        JSON.stringify(pubFields.authors),
        JSON.stringify(pubFields.affiliations),
        pubFields.authorBio || '',
        pubFields.abstract,
        JSON.stringify(pubFields.keywords),
        pubFields.category,
        pubFields.issueId,
        pubFields.volume,
        pubFields.issueNumber,
        pubFields.pageRange,
        pubFields.publicationDate,
        pubFields.doi,
        pubFields.bodyText,
        manuscript.id,
        uploadedFileName,
        isPdfFile ? storedFileName : '',
        nowIso,
        nowIso
      );

      const approvalNote =
        String(req.body?.editorialNotes || '').trim().slice(0, 4000) ||
        `Founder Final Approval granted. Published live on JurisNova Law Review (${pubFields.publicationDate}).`;

      db.prepare(
        "UPDATE manuscripts SET status = 'Published', approval_stage = 'Published', editorial_notes = ?, updated_at = ? WHERE id = ?"
      ).run(approvalNote, nowIso, msId);

      const notifId = generateId('pub_notice');
      const pubMail = buildFinalPublicationEmail({
        authorName: manuscript.authorName,
        title: manuscript.title,
        trackingId: manuscript.trackingId,
        publicationId: pubId,
      });

      db.prepare(
        `INSERT INTO email_notifications (id, recipient_uid, recipient_email, tracking_id, subject, body, event_type, sent_at)
         VALUES (?, ?, ?, ?, ?, ?, 'publication_notice', ?)`
      ).run(
        notifId,
        manuscript.authorUid,
        manuscript.authorEmail,
        manuscript.trackingId,
        pubMail.subject,
        pubMail.text,
        nowIso
      );

      await dispatchEmailWithLog(db, {
        to: manuscript.authorEmail,
        recipientRole: 'author',
        templateType: 'final_publication_confirmation',
        subject: pubMail.subject,
        text: pubMail.text,
      });

      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: 'owner',
        actionType: 'manuscript_published_live',
        targetType: 'publication',
        targetId: pubId,
        targetTitle: manuscript.title,
        details: { manuscriptId: msId, trackingId: manuscript.trackingId },
        ipAddress: req.ip || '',
      });

      await notifyFounderActivity(db, {
        preferenceKey: 'notifyEditorialDecisions',
        activityType: 'Manuscript Published Live',
        userName: req.authUser!.displayName,
        userEmail: req.authUser!.email,
        itemTitle: manuscript.title,
        trackingRef: manuscript.trackingId,
      });

      const pubRow = db.prepare('SELECT * FROM publications WHERE id = ?').get(pubId) as Record<
        string,
        unknown
      >;
      const notifRow = db
        .prepare('SELECT * FROM email_notifications WHERE id = ?')
        .get(notifId) as Record<string, unknown>;

      res.status(201).json({
        publication: mapPublicationRow(pubRow),
        notification: mapNotificationRow(notifRow),
      });
    }
  );

  // Direct publication creation (FOUNDER ONLY — supports JSON OR multipart with optional uploaded PDF!)
  router.post(
    '/publications',
    requireRole('owner'),
    upload.single('file'),
    (req: AuthedRequest, res: Response) => {
      let storedFileName = '';
      let uploadedFileName = '';

      if (req.file) {
        try {
          const saved = validateAndStoreUpload({
            buffer: req.file.buffer,
            originalName: req.file.originalname,
            allowedExts: ['.pdf'],
            uploadsDir,
            prefix: 'pub_pdf',
          });
          storedFileName = saved.storedFileName;
          uploadedFileName = saved.displayFileName;
        } catch (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid PDF file.' });
          return;
        }
      }

      const rawAuthors = Array.isArray(req.body?.authors)
        ? req.body.authors
        : safeJsonParse<string[]>(req.body?.authors, String(req.body?.authors || '').split(',').map((s) => s.trim()).filter(Boolean));
      const rawAffiliations = Array.isArray(req.body?.affiliations)
        ? req.body.affiliations
        : safeJsonParse<string[]>(req.body?.affiliations, String(req.body?.affiliations || '').split(';').map((s) => s.trim()).filter(Boolean));
      const rawKeywords = Array.isArray(req.body?.keywords)
        ? req.body.keywords
        : safeJsonParse<string[]>(req.body?.keywords, parseKeywords(String(req.body?.keywords || '')));

      const clean = sanitizePublicationInput({
        title: String(req.body?.title || ''),
        publicationType: req.body?.publicationType === 'legal_article' ? 'legal_article' : 'research_paper',
        authors: rawAuthors,
        affiliations: rawAffiliations,
        authorBio: String(req.body?.authorBio || ''),
        abstract: String(req.body?.abstract || ''),
        keywords: rawKeywords,
        category: String(req.body?.category || 'Constitutional Law'),
        issueId: String(req.body?.issueId || ''),
        volume: Number(req.body?.volume) || 0,
        issueNumber: Number(req.body?.issueNumber) || 0,
        pageRange: String(req.body?.pageRange || ''),
        publicationDate: String(req.body?.publicationDate || ''),
        doi: String(req.body?.doi || ''),
        bodyText: String(req.body?.bodyText || ''),
        manuscriptId: String(req.body?.manuscriptId || ''),
      });

      if (clean.title.length < 5 || clean.abstract.length < 20) {
        res.status(400).json({ error: 'Publication title (min 5 chars) and abstract (min 20 chars) are required.' });
        return;
      }

      const pubId = generateId('pub');
      const nowIso = new Date().toISOString();

      db.prepare(
        `INSERT INTO publications
          (id, title, publication_type, authors_json, affiliations_json, author_bio, abstract,
           keywords_json, category, issue_id, volume, issue_number, page_range, publication_date,
           doi, body_text, manuscript_id, uploaded_file_name, stored_file_name, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        pubId,
        clean.title,
        clean.publicationType,
        JSON.stringify(clean.authors),
        JSON.stringify(clean.affiliations),
        clean.authorBio || '',
        clean.abstract,
        JSON.stringify(clean.keywords),
        clean.category,
        clean.issueId,
        clean.volume,
        clean.issueNumber,
        clean.pageRange,
        clean.publicationDate,
        clean.doi,
        clean.bodyText || `## Abstract\n\n${clean.abstract}`,
        clean.manuscriptId,
        uploadedFileName,
        storedFileName,
        nowIso,
        nowIso
      );

      const row = db.prepare('SELECT * FROM publications WHERE id = ?').get(pubId) as Record<
        string,
        unknown
      >;
      res.status(201).json({ publication: mapPublicationRow(row) });
    }
  );

  router.delete(
    '/publications/:id',
    requireRole('owner'),
    (req: AuthedRequest, res: Response) => {
      const pubId = String(req.params.id || '').trim();
      const existing = db.prepare('SELECT title FROM publications WHERE id = ?').get(pubId) as
        | { title: string }
        | undefined;
      db.prepare('DELETE FROM publications WHERE id = ?').run(pubId);
      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: 'owner',
        actionType: 'publication_deleted',
        targetType: 'publication',
        targetId: pubId,
        targetTitle: existing?.title || pubId,
        ipAddress: req.ip || '',
      });
      res.json({ ok: true });
    }
  );

  router.patch(
    '/editorial/inquiries/:id',
    requireRole('editor', 'owner'),
    (req: AuthedRequest, res: Response) => {
      const id = String(req.params.id || '').trim();
      const status = String(req.body?.status || '');
      if (!['New', 'Reviewed', 'Responded'].includes(status)) {
        res.status(400).json({ error: 'Invalid inquiry status.' });
        return;
      }
      db.prepare('UPDATE contact_inquiries SET status = ? WHERE id = ?').run(status, id);
      res.json({ ok: true });
    }
  );

  // ==========================================================================
  // 9. STRICTLY OWNER-ONLY Administration Endpoints
  // ==========================================================================

  router.post('/owner/issues', requireRole('owner'), (req: AuthedRequest, res: Response) => {
    const title = String(req.body?.title || '').trim().slice(0, 240);
    if (title.length < 3) {
      res.status(400).json({ error: 'Issue title is required.' });
      return;
    }
    const id = generateId('iss');
    const nowIso = new Date().toISOString();
    const status = ['forthcoming', 'current', 'archived'].includes(String(req.body?.status))
      ? String(req.body.status)
      : 'current';

    db.prepare(
      `INSERT INTO issues
        (id, volume, issue_number, year, period, title, status, published_date, editorial_note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      Number(req.body?.volume) || 1,
      Number(req.body?.issueNumber) || 1,
      Number(req.body?.year) || new Date().getFullYear(),
      String(req.body?.period || '').trim().slice(0, 80),
      title,
      status,
      String(req.body?.publishedDate || '').trim().slice(0, 64),
      String(req.body?.editorialNote || '').trim().slice(0, 4000),
      nowIso,
      nowIso
    );

    const row = db.prepare('SELECT * FROM issues WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ issue: mapIssueRow(row) });
  });

  router.patch(
    '/owner/issues/:id/status',
    requireRole('owner'),
    (req: AuthedRequest, res: Response) => {
      const id = String(req.params.id || '').trim();
      const status = String(req.body?.status || '');
      if (!['forthcoming', 'current', 'archived'].includes(status)) {
        res.status(400).json({ error: 'Invalid issue status.' });
        return;
      }
      db.prepare('UPDATE issues SET status = ?, updated_at = ? WHERE id = ?').run(
        status,
        new Date().toISOString(),
        id
      );
      res.json({ ok: true });
    }
  );

  router.post(
    '/owner/board-members',
    requireRole('owner'),
    (req: AuthedRequest, res: Response) => {
      const name = String(req.body?.name || '').trim().slice(0, 160);
      const roleTitle = String(req.body?.roleTitle || '').trim().slice(0, 160);
      const section = String(req.body?.section || 'Editorial Board');
      if (name.length < 2 || roleTitle.length < 2) {
        res.status(400).json({ error: 'Board member name and role title are required.' });
        return;
      }
      const id = generateId('bm');
      const nowIso = new Date().toISOString();
      db.prepare(
        `INSERT INTO board_members (id, name, role_title, section, affiliation, bio, display_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        name,
        roleTitle,
        section,
        String(req.body?.affiliation || '').trim().slice(0, 240),
        String(req.body?.bio || '').trim().slice(0, 2000),
        Number(req.body?.displayOrder) || 1,
        nowIso,
        nowIso
      );
      const row = db.prepare('SELECT * FROM board_members WHERE id = ?').get(id) as Record<
        string,
        unknown
      >;
      res.status(201).json({ member: mapBoardMemberRow(row) });
    }
  );

  router.delete(
    '/owner/board-members/:id',
    requireRole('owner'),
    (req: AuthedRequest, res: Response) => {
      db.prepare('DELETE FROM board_members WHERE id = ?').run(String(req.params.id || '').trim());
      res.json({ ok: true });
    }
  );

  router.put('/owner/settings', requireRole('owner'), async (req: AuthedRequest, res: Response) => {
    const current = getJournalSettings();
    const next: JournalSettings = {
      ...current,
      ...req.body,
      journalName: String(req.body?.journalName || current.journalName).trim().slice(0, 200),
      abbreviation: String(req.body?.abbreviation || current.abbreviation).trim().slice(0, 32),
      publisher: String(req.body?.publisher || current.publisher).trim().slice(0, 200),
      founderName: String(req.body?.founderName || current.founderName).trim().slice(0, 160),
      issn: String(req.body?.issn || current.issn).trim().slice(0, 64),
      contactEmail: String(req.body?.contactEmail || current.contactEmail).trim().slice(0, 200),
    };
    const nowIso = new Date().toISOString();
    db.prepare(
      'INSERT OR REPLACE INTO journal_settings (id, data_json, updated_at) VALUES (?, ?, ?)'
    ).run('main', JSON.stringify(next), nowIso);

    recordAuditLog(db, {
      actorUid: req.authUser!.uid,
      actorName: req.authUser!.displayName,
      actorEmail: req.authUser!.email,
      actorRole: 'owner',
      actionType: 'journal_settings_updated',
      targetType: 'settings',
      targetId: 'main',
      targetTitle: next.journalName,
      ipAddress: req.ip || '',
    });

    await notifyFounderActivity(db, {
      preferenceKey: 'notifyAdminActivity',
      activityType: 'Website Settings Updated',
      userName: req.authUser!.displayName,
      userEmail: req.authUser!.email,
      itemTitle: next.journalName,
    });

    res.json({ settings: next });
  });

  // Owner assigns/revokes Author, Reviewer, or Editor roles (NEVER Owner!)
  router.put(
    '/owner/users/:uid/role',
    requireRole('owner'),
    (req: AuthedRequest, res: Response) => {
      const targetUid = String(req.params.uid || '').trim();
      const role = String(req.body?.role || '');
      const expertise = Array.isArray(req.body?.expertise)
        ? req.body.expertise.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 10)
        : [];

      if (!['author', 'reviewer', 'editor'].includes(role)) {
        res.status(400).json({
          error: 'Role must be author, reviewer, or editor. Owner privileges cannot be assigned.',
        });
        return;
      }

      const targetUser = db.prepare('SELECT * FROM users WHERE uid = ?').get(targetUid) as
        | Record<string, unknown>
        | undefined;
      if (!targetUser) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      if (targetUser.role === 'owner') {
        res.status(403).json({ error: 'Cannot modify the Owner account role.' });
        return;
      }

      const nowIso = new Date().toISOString();
      db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE uid = ?').run(
        role,
        nowIso,
        targetUid
      );

      if (role === 'author') {
        db.prepare('DELETE FROM staff WHERE uid = ?').run(targetUid);
        removeTeamLobbyMember(db, {
          userUid: targetUid,
          email: String(targetUser.email || ''),
        });
      } else {
        db.prepare(
          `INSERT OR REPLACE INTO staff (uid, display_name, role, expertise_json, active, created_at, updated_at)
           VALUES (?, ?, ?, ?, 1, COALESCE((SELECT created_at FROM staff WHERE uid = ?), ?), ?)`
        ).run(
          targetUid,
          String(targetUser.display_name || targetUser.email),
          role,
          JSON.stringify(expertise),
          targetUid,
          nowIso,
          nowIso
        );
        upsertTeamLobbyMember(db, {
          userUid: targetUid,
          email: String(targetUser.email || ''),
          name: String(targetUser.display_name || targetUser.email),
          role: role as 'editor' | 'reviewer',
          permissions: safeJsonParse<EditorPermission[]>(targetUser.editor_permissions_json, []),
          designation: String(targetUser.designation || ''),
          affiliation: String(targetUser.affiliation || ''),
          bio: String(targetUser.bio || ''),
          expertise:
            expertise.length > 0
              ? expertise
              : safeJsonParse<string[]>(targetUser.research_interests_json, []),
          profileUrl: String(targetUser.orcid_url || ''),
        });
      }

      res.json({ ok: true });
    }
  );

  router.post(
    '/owner/editor-access-requests/:id/review',
    requireRole('owner'),
    (req: AuthedRequest, res: Response) => {
      const reqId = String(req.params.id || '').trim();
      const decision = String(req.body?.decision || '');
      const reviewNote = String(req.body?.reviewNote || '').trim().slice(0, 1000);

      if (!['Approved', 'Declined', 'Revoked'].includes(decision)) {
        res.status(400).json({ error: 'Decision must be Approved, Declined, or Revoked.' });
        return;
      }

      const reqRow = db
        .prepare('SELECT * FROM editor_access_requests WHERE id = ?')
        .get(reqId) as Record<string, unknown> | undefined;
      if (!reqRow) {
        res.status(404).json({ error: 'Access request not found.' });
        return;
      }

      const targetUid = String(reqRow.uid);
      const targetUser = db.prepare('SELECT role FROM users WHERE uid = ?').get(targetUid) as
        | { role: string }
        | undefined;
      if (targetUser?.role === 'owner') {
        res.status(403).json({ error: 'Cannot alter Owner privileges via access request.' });
        return;
      }

      const nowIso = new Date().toISOString();
      db.prepare(
        `UPDATE editor_access_requests
         SET status = ?, reviewed_by_email = ?, review_note = ?, updated_at = ?
         WHERE id = ?`
      ).run(decision, req.authUser!.email, reviewNote, nowIso, reqId);

      if (decision === 'Approved') {
        const grantedRole = reqRow.requested_role === 'editor' ? 'editor' : 'reviewer';
        db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE uid = ?').run(
          grantedRole,
          nowIso,
          targetUid
        );
        db.prepare(
          `INSERT OR REPLACE INTO staff (uid, display_name, role, expertise_json, active, created_at, updated_at)
           VALUES (?, ?, ?, ?, 1, COALESCE((SELECT created_at FROM staff WHERE uid = ?), ?), ?)`
        ).run(
          targetUid,
          String(reqRow.applicant_name || reqRow.applicant_email),
          grantedRole,
          String(reqRow.expertise_json || '[]'),
          targetUid,
          nowIso,
          nowIso
        );
        const matchedUser = db
          .prepare('SELECT bio, orcid_url, affiliation, designation FROM users WHERE uid = ?')
          .get(targetUid) as Record<string, unknown> | undefined;
        upsertTeamLobbyMember(db, {
          userUid: targetUid,
          email: String(reqRow.applicant_email || ''),
          name: String(reqRow.applicant_name || reqRow.applicant_email),
          role: grantedRole,
          designation: String(reqRow.designation || matchedUser?.designation || ''),
          affiliation: String(reqRow.affiliation || matchedUser?.affiliation || ''),
          qualifications: String(reqRow.qualifications || ''),
          experience: String(reqRow.experience || ''),
          statement: String(reqRow.statement || ''),
          bio: matchedUser ? String(matchedUser.bio || '') : '',
          expertise: safeJsonParse<string[]>(reqRow.expertise_json, []),
          profileUrl: matchedUser ? String(matchedUser.orcid_url || '') : '',
        });
      } else if (decision === 'Revoked') {
        db.prepare("UPDATE users SET role = 'author', updated_at = ? WHERE uid = ?").run(
          nowIso,
          targetUid
        );
        db.prepare('DELETE FROM staff WHERE uid = ?').run(targetUid);
        removeTeamLobbyMember(db, {
          userUid: targetUid,
          email: String(reqRow.applicant_email || ''),
        });
      }

      res.json({ ok: true });
    }
  );

  router.patch(
    '/owner/visibility-orders/:id',
    requireRole('owner'),
    async (req: AuthedRequest, res: Response) => {
      const id = String(req.params.id || '').trim();
      const orderRow = db.prepare('SELECT * FROM visibility_orders WHERE id = ?').get(id) as
        | Record<string, unknown>
        | undefined;
      if (!orderRow) {
        res.status(404).json({ error: 'Visibility order not found.' });
        return;
      }

      const paymentStatus = String(req.body?.paymentStatus || orderRow.payment_status);
      const completionStatus = String(req.body?.completionStatus || orderRow.completion_status);
      const platformLinks = String(req.body?.platformLinks ?? orderRow.platform_links ?? '')
        .trim()
        .slice(0, 2000);
      const adminNotes = String(req.body?.adminNotes ?? orderRow.admin_notes ?? '')
        .trim()
        .slice(0, 2000);
      const nowIso = new Date().toISOString();

      db.prepare(
        `UPDATE visibility_orders
         SET payment_status = ?, completion_status = ?, platform_links = ?, admin_notes = ?, updated_at = ?
         WHERE id = ?`
      ).run(paymentStatus, completionStatus, platformLinks, adminNotes, nowIso, id);

      if (orderRow.user_uid && orderRow.user_uid !== 'guest') {
        const subject = `Research Visibility Order Update (${orderRow.order_ref}): ${completionStatus}`;
        const body = `Dear ${orderRow.author_name},\n\nPayment Status: ${paymentStatus}\nService Status: ${completionStatus}\n${platformLinks ? `Platform Links:\n${platformLinks}\n` : ''}${adminNotes ? `Notes: ${adminNotes}\n` : ''}\nKoko Legal Publications — JurisNova Law Review (JNLR)`;
        db.prepare(
          `INSERT INTO email_notifications (id, recipient_uid, recipient_email, tracking_id, subject, body, event_type, sent_at)
           VALUES (?, ?, ?, ?, ?, ?, 'visibility_order_update', ?)`
        ).run(
          generateId('rva_upd'),
          String(orderRow.user_uid),
          String(orderRow.author_email),
          String(orderRow.order_ref),
          subject,
          body,
          nowIso
        );
        await sendTransactionalEmail({
          to: String(orderRow.author_email),
          subject,
          text: body,
        });
      }

      res.json({ ok: true });
    }
  );

  router.delete(
    '/owner/visibility-orders/:id',
    requireRole('owner'),
    (req: AuthedRequest, res: Response) => {
      db.prepare('DELETE FROM visibility_orders WHERE id = ?').run(String(req.params.id || '').trim());
      res.json({ ok: true });
    }
  );

  router.get('/owner/backup', requireRole('owner'), (_req: AuthedRequest, res: Response) => {
    const settings = getJournalSettings();
    const issues = (db.prepare('SELECT * FROM issues').all() as Record<string, unknown>[]).map(
      mapIssueRow
    );
    const publications = (
      db.prepare('SELECT * FROM publications').all() as Record<string, unknown>[]
    ).map(mapPublicationRow);
    const boardMembers = (
      db.prepare('SELECT * FROM board_members').all() as Record<string, unknown>[]
    ).map(mapBoardMemberRow);
    const manuscripts = (
      db.prepare('SELECT * FROM manuscripts').all() as Record<string, unknown>[]
    ).map(mapManuscriptRow);
    const blogPosts = (
      db.prepare('SELECT * FROM blog_posts').all() as Record<string, unknown>[]
    ).map(mapBlogPostRow);
    const visibilityOrders = (
      db.prepare('SELECT * FROM visibility_orders').all() as Record<string, unknown>[]
    ).map(mapVisibilityOrderRow);
    const inquiries = (
      db.prepare('SELECT * FROM contact_inquiries').all() as Record<string, unknown>[]
    ).map(mapInquiryRow);

    res.json({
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
    });
  });

  // Mount Founder Governance, Approval Centre, Editor Workflow, Public Editorial Applications & Audit Logs
  attachFounderGovernanceRoutes(router, db, uploadsDir, {
    requireAuth,
    requireRole,
    createSessionForUser,
    buildAuthResponse,
    mapManuscriptRow,
    mapBlogPostRow,
    mapEditorRequestRow,
    isReservedOwnerEmail,
  });

  // Multer & API error handler
  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({
        error:
          err.code === 'LIMIT_FILE_SIZE'
            ? 'Uploaded file exceeds the 25 MB maximum size limit.'
            : err.message,
      });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'An unexpected server error occurred.',
    });
  });

  return router;
}
