import crypto from 'node:crypto';
import fs from 'node:fs';
import express, { type Request, type Response, type NextFunction, type Router } from 'express';
import multer from 'multer';
import type { DatabaseSync } from 'node:sqlite';
import {
  buildPublicationPayloadFromManuscript,
  EDITOR_PERMISSIONS,
  EDITOR_PERMISSION_LABELS,
  generateEditorialApplicationRef,
  getRoleDisplayLabel,
  isValidEmail,
  parseKeywords,
  validateEditorAccessRequest,
  type AccountStatus,
  type AuditLogEntry,
  type BlogPost,
  type EditorAccessRequest,
  type EditorPermission,
  type EmailDispatchLog,
  type FounderNotificationSettings,
  type Manuscript,
  type WebsiteAnnouncement,
} from '../src/utils/journalLogic.ts';
import type { ServerUserRole } from './db.ts';
import {
  buildEditorTeamBio,
  removeTeamLobbyMember,
  upsertTeamLobbyMember,
} from './teamLobbySync.ts';
import {
  buildAccountActivationEmail,
  buildAccountSecurityNoticeEmail,
  buildEditorialApplicationDecisionEmail,
  buildEditorialApplicationReceivedEmail,
  buildEditorialDecisionEmail,
  buildFinalPublicationEmail,
  buildRevisionRequestEmail,
  dispatchEmailWithLog,
  getFounderNotificationSettings,
  notifyFounderActivity,
  recordAuditLog,
} from './emailTemplates.ts';
import {
  createRateLimiter,
  generateId,
  getContentTypeForFilename,
  hashSecret,
  hashToken,
  isSmtpConfigured,
  resolveConfinedUploadPath,
  validateAndStoreUpload,
} from './security.ts';

export interface GovernanceAuthUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  role: ServerUserRole;
  editorPermissions: EditorPermission[];
  accountStatus: AccountStatus;
}

export interface GovernanceAuthedRequest extends Request {
  authUser?: GovernanceAuthUser;
  authTokenHash?: string;
}

interface GovernanceHelpers {
  requireAuth: (req: GovernanceAuthedRequest, res: Response, next: NextFunction) => void;
  requireRole: (
    ...allowed: ServerUserRole[]
  ) => (req: GovernanceAuthedRequest, res: Response, next: NextFunction) => void;
  createSessionForUser: (uid: string) => string;
  buildAuthResponse: (userRow: Record<string, unknown>, token: string) => Record<string, unknown>;
  mapManuscriptRow: (row: Record<string, unknown>) => Manuscript;
  mapBlogPostRow: (row: Record<string, unknown>) => BlogPost;
  mapEditorRequestRow: (row: Record<string, unknown>) => EditorAccessRequest;
  isReservedOwnerEmail: (email: string) => boolean;
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapAuditLogRow(row: Record<string, unknown>): AuditLogEntry {
  return {
    id: String(row.id),
    actorUid: String(row.actor_uid || ''),
    actorName: String(row.actor_name || ''),
    actorEmail: String(row.actor_email || ''),
    actorRole: String(row.actor_role || ''),
    actionType: String(row.action_type || ''),
    targetType: String(row.target_type || ''),
    targetId: String(row.target_id || ''),
    targetTitle: String(row.target_title || ''),
    details: safeJsonParse<Record<string, unknown>>(row.details_json, {}),
    createdAt: String(row.created_at || ''),
  };
}

export function mapEmailDispatchLogRow(row: Record<string, unknown>): EmailDispatchLog {
  return {
    id: String(row.id),
    recipientEmail: String(row.recipient_email || ''),
    recipientRole: String(row.recipient_role || ''),
    templateType: String(row.template_type || ''),
    subject: String(row.subject || ''),
    body: String(row.body || ''),
    smtpSent: Boolean(row.smtp_sent),
    smtpConfigured: Boolean(row.smtp_configured),
    errorMessage: String(row.error_message || ''),
    createdAt: String(row.created_at || ''),
  };
}

export function mapAnnouncementRow(row: Record<string, unknown>): WebsiteAnnouncement {
  return {
    id: String(row.id),
    title: String(row.title || ''),
    message: String(row.message || ''),
    linkRoute: String(row.link_route || ''),
    status: (row.status as WebsiteAnnouncement['status']) || 'Draft',
    scheduledPublishAt: String(row.scheduled_publish_at || ''),
    createdByUid: String(row.created_by_uid || ''),
    createdByName: String(row.created_by_name || ''),
    approvedByEmail: String(row.approved_by_email || ''),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

export function sanitizeEditorPermissions(raw: unknown): EditorPermission[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set<string>(EDITOR_PERMISSIONS);
  return Array.from(new Set(raw.map((p) => String(p)).filter((p) => valid.has(p)))) as EditorPermission[];
}

export function editorCanHandleManuscript(
  user: GovernanceAuthUser,
  manuscriptRow: Record<string, unknown>
): boolean {
  if (user.role === 'owner') return true;
  if (user.role === 'managing_editor') return true;
  if (user.role !== 'editor') return false;
  if (String(manuscriptRow.assigned_editor_uid || '') === user.uid) return true;
  const perms = new Set(user.editorPermissions);
  if (perms.has('managing_editor')) return true;
  const subType = String(manuscriptRow.submission_type || 'research_paper');
  if (subType === 'legal_article') return perms.has('legal_article_editor');
  return perms.has('research_paper_editor');
}

export function editorCanHandleBlog(
  user: GovernanceAuthUser,
  blogRow?: Record<string, unknown>
): boolean {
  if (user.role === 'owner') return true;
  if (user.role === 'managing_editor') return true;
  if (user.role !== 'editor') return false;
  if (blogRow && String(blogRow.assigned_editor_uid || '') === user.uid) return true;
  const perms = new Set(user.editorPermissions);
  return perms.has('blog_editor') || perms.has('managing_editor');
}

export function attachFounderGovernanceRoutes(
  router: Router,
  db: DatabaseSync,
  uploadsDir: string,
  helpers: GovernanceHelpers
): void {
  const { requireRole, createSessionForUser, buildAuthResponse, mapManuscriptRow, mapBlogPostRow, mapEditorRequestRow, isReservedOwnerEmail } = helpers;

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 25 * 1024 * 1024 },
  });

  const publicApplyLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: 'Too many editorial application requests. Please wait before trying again.',
  });

  const activationLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: 'Too many activation attempts. Please wait before trying again.',
  });

  // ==========================================================================
  // A. Public "Apply for Editorial Position" + CV Upload + Status Tracking
  // ==========================================================================

  router.post(
    '/editorial-applications',
    publicApplyLimiter,
    upload.single('cv'),
    async (req: GovernanceAuthedRequest, res: Response) => {
      const requestedRaw = String(req.body?.requestedRole || 'editor').trim();
      const requestedRole = (
        requestedRaw === 'managing_editor' || requestedRaw === 'reviewer' ? requestedRaw : 'editor'
      ) as 'managing_editor' | 'editor' | 'reviewer';

      const input = {
        applicantName: String(req.body?.applicantName || '').trim(),
        applicantEmail: String(req.body?.applicantEmail || req.authUser?.email || '')
          .trim()
          .toLowerCase(),
        affiliation: String(req.body?.affiliation || '').trim(),
        designation: String(req.body?.designation || '').trim(),
        qualifications: String(req.body?.qualifications || '').trim().slice(0, 500),
        experience: String(req.body?.experience || '').trim().slice(0, 2000),
        requestedRole,
        expertiseText: String(req.body?.expertiseText || '').trim(),
        statement: String(req.body?.statement || '').trim(),
      };

      const validation = validateEditorAccessRequest(input);
      if (!validation.valid) {
        res.status(400).json({ error: Object.values(validation.errors)[0] || 'Invalid application details.' });
        return;
      }

      if (input.qualifications.length < 2) {
        res.status(400).json({ error: 'Enter your educational qualifications (e.g., LL.M., Ph.D., B.A. LL.B.).' });
        return;
      }
      if (input.experience.length < 10) {
        res.status(400).json({ error: 'Provide a summary of your editorial or legal research experience (at least 10 characters).' });
        return;
      }

      if (isReservedOwnerEmail(input.applicantEmail)) {
        res.status(403).json({
          error: 'The Founder email cannot submit a public editorial application.',
        });
        return;
      }

      let cvFileName = '';
      let cvStoredFileName = '';
      let cvFileSizeBytes = 0;

      if (req.file) {
        try {
          const saved = validateAndStoreUpload({
            buffer: req.file.buffer,
            originalName: req.file.originalname,
            allowedExts: ['.pdf', '.doc', '.docx'],
            uploadsDir,
            prefix: 'cv',
          });
          cvFileName = saved.displayFileName;
          cvStoredFileName = saved.storedFileName;
          cvFileSizeBytes = saved.sizeBytes;
        } catch (err) {
          res.status(400).json({
            error: err instanceof Error ? err.message : 'Invalid CV/Resume upload.',
          });
          return;
        }
      }

      const id = generateId('edapp');
      const trackingRef = generateEditorialApplicationRef();
      const nowIso = new Date().toISOString();
      const expertise = parseKeywords(input.expertiseText);
      const applicantUid = req.authUser?.uid || '';

      db.prepare(
        `INSERT INTO editor_access_requests (
          id, tracking_ref, uid, applicant_name, applicant_email, affiliation, designation,
          qualifications, experience, requested_role, expertise_json, statement,
          cv_file_name, cv_stored_file_name, cv_file_size_bytes, assigned_permissions_json,
          activation_token_hash, activation_expires_at, activated_at,
          status, reviewed_by_email, review_note, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', '', 0, '', 'Pending', '', '', ?, ?)`
      ).run(
        id,
        trackingRef,
        applicantUid,
        input.applicantName.slice(0, 160),
        input.applicantEmail.slice(0, 200),
        input.affiliation.slice(0, 240),
        input.designation.slice(0, 160),
        input.qualifications,
        input.experience,
        requestedRole,
        JSON.stringify(expertise),
        input.statement.slice(0, 2000),
        cvFileName,
        cvStoredFileName,
        cvFileSizeBytes,
        nowIso,
        nowIso
      );

      recordAuditLog(db, {
        actorUid: applicantUid,
        actorName: input.applicantName,
        actorEmail: input.applicantEmail,
        actorRole: req.authUser?.role || 'applicant',
        actionType: 'editorial_application_submitted',
        targetType: 'editorial_application',
        targetId: id,
        targetTitle: `${input.applicantName} (${getRoleDisplayLabel(requestedRole)})`,
        details: { trackingRef, requestedRole, hasCv: Boolean(cvStoredFileName) },
        ipAddress: req.ip || '',
      });

      const applicantEmailTemplate = buildEditorialApplicationReceivedEmail({
        applicantName: input.applicantName,
        requestedRole: getRoleDisplayLabel(requestedRole),
        trackingRef,
      });
      await dispatchEmailWithLog(db, {
        to: input.applicantEmail,
        recipientRole: 'applicant',
        templateType: 'editorial_application_received',
        subject: applicantEmailTemplate.subject,
        text: applicantEmailTemplate.text,
      });

      const founderNotif = await notifyFounderActivity(db, {
        preferenceKey: 'notifyEditorApplication',
        activityType: 'New Editorial Position Application',
        userName: input.applicantName,
        userEmail: input.applicantEmail,
        itemTitle: `${getRoleDisplayLabel(requestedRole)} Application — ${input.affiliation}`,
        trackingRef,
        summaryNote: `Designation: ${input.designation}\nQualifications: ${input.qualifications}\nSpecialisation: ${expertise.join(', ')}\nCV Attached: ${cvFileName || 'None'}`,
        dashboardHash: '#/portal',
      });

      const row = db
        .prepare('SELECT * FROM editor_access_requests WHERE id = ?')
        .get(id) as Record<string, unknown>;

      res.status(201).json({
        application: mapEditorRequestRow(row),
        trackingRef,
        founderEmailSent: founderNotif.sent,
        smtpConfigured: isSmtpConfigured(),
      });
    }
  );

  // Public status lookup (requires BOTH trackingRef and email — exposes ZERO private editorial records)
  router.post('/editorial-applications/track', publicApplyLimiter, (req: Request, res: Response) => {
    const trackingRef = String(req.body?.trackingRef || '').trim().toUpperCase();
    const email = String(req.body?.email || '').trim().toLowerCase();

    if (!trackingRef || !isValidEmail(email)) {
      res.status(400).json({ error: 'Enter both your application reference ID and registered email address.' });
      return;
    }

    const row = db
      .prepare(
        `SELECT tracking_ref, applicant_name, requested_role, assigned_permissions_json,
                status, review_note, activated_at, created_at, updated_at
         FROM editor_access_requests
         WHERE UPPER(tracking_ref) = ? AND applicant_email = ? COLLATE NOCASE
         LIMIT 1`
      )
      .get(trackingRef, email) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'No editorial application matched that reference ID and email.' });
      return;
    }

    res.json({
      trackingRef: String(row.tracking_ref),
      applicantName: String(row.applicant_name),
      requestedRole: String(row.requested_role),
      assignedPermissions: safeJsonParse<EditorPermission[]>(row.assigned_permissions_json, []),
      status: String(row.status),
      reviewNote: String(row.review_note || ''),
      awaitingActivation: String(row.status) === 'Approved (Awaiting Activation)',
      activatedAt: String(row.activated_at || ''),
      createdAt: String(row.created_at || ''),
      updatedAt: String(row.updated_at || ''),
    });
  });

  // Founder downloads candidate CV securely
  router.get(
    '/owner/editorial-applications/:id/cv',
    requireRole('owner'),
    (req: GovernanceAuthedRequest, res: Response) => {
      const id = String(req.params.id || '').trim();
      const row = db
        .prepare('SELECT cv_file_name, cv_stored_file_name FROM editor_access_requests WHERE id = ?')
        .get(id) as { cv_file_name: string; cv_stored_file_name: string } | undefined;

      if (!row || !row.cv_stored_file_name) {
        res.status(404).json({ error: 'No CV file uploaded for this application.' });
        return;
      }

      try {
        const filePath = resolveConfinedUploadPath(uploadsDir, row.cv_stored_file_name);
        if (!fs.existsSync(filePath)) {
          res.status(404).json({ error: 'CV file not found on disk.' });
          return;
        }
        res.setHeader('Content-Type', getContentTypeForFilename(row.cv_file_name));
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${row.cv_file_name.replace(/["\r\n]/g, '')}"`
        );
        fs.createReadStream(filePath).pipe(res);
      } catch {
        res.status(400).json({ error: 'Invalid CV file path.' });
      }
    }
  );

  // Founder reviews editorial application (Approve -> sends 1-time activation invite; Reject; More Info; Revoke)
  router.post(
    '/owner/editorial-applications/:id/decision',
    requireRole('owner'),
    async (req: GovernanceAuthedRequest, res: Response) => {
      const id = String(req.params.id || '').trim();
      const decision = String(req.body?.decision || '');
      const reviewNote = String(req.body?.reviewNote || '').trim().slice(0, 1500);
      const assignedRoleRaw = String(req.body?.assignedRole || '').trim();
      const assignedPermissions = sanitizeEditorPermissions(req.body?.permissions);

      if (!['Approved', 'Rejected', 'More Info Requested', 'Revoked'].includes(decision)) {
        res.status(400).json({
          error: 'Decision must be Approved, Rejected, More Info Requested, or Revoked.',
        });
        return;
      }

      const row = db
        .prepare('SELECT * FROM editor_access_requests WHERE id = ?')
        .get(id) as Record<string, unknown> | undefined;
      if (!row) {
        res.status(404).json({ error: 'Editorial application not found.' });
        return;
      }

      const applicantEmail = String(row.applicant_email).toLowerCase();
      if (isReservedOwnerEmail(applicantEmail)) {
        res.status(403).json({ error: 'Cannot alter Founder account via editorial application.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const trackingRef = String(row.tracking_ref || row.id);
      const assignedRole: 'managing_editor' | 'editor' | 'reviewer' =
        assignedRoleRaw === 'managing_editor'
          ? 'managing_editor'
          : assignedRoleRaw === 'reviewer'
            ? 'reviewer'
            : assignedRoleRaw === 'editor'
              ? 'editor'
              : row.requested_role === 'managing_editor'
                ? 'managing_editor'
                : row.requested_role === 'reviewer'
                  ? 'reviewer'
                  : 'editor';

      const effectivePerms: EditorPermission[] =
        assignedPermissions.length > 0
          ? assignedPermissions
          : assignedRole === 'managing_editor'
            ? ['managing_editor', 'research_paper_editor', 'legal_article_editor', 'blog_editor', 'reviewer']
            : assignedRole === 'reviewer'
              ? ['reviewer']
              : ['research_paper_editor', 'legal_article_editor'];

      const permsSummary = effectivePerms.map((p) => EDITOR_PERMISSION_LABELS[p]).join(', ');

      let rawActivationToken = '';
      let nextStatus = decision;

      if (decision === 'Approved') {
        rawActivationToken = crypto.randomBytes(32).toString('base64url');
        const tokenHash = hashToken(rawActivationToken);
        const expiresAt = Date.now() + 72 * 60 * 60 * 1000; // 72 hours
        nextStatus = 'Approved (Awaiting Activation)';

        db.prepare(
          `UPDATE editor_access_requests
           SET status = ?, requested_role = ?, assigned_permissions_json = ?,
               activation_token_hash = ?, activation_expires_at = ?,
               reviewed_by_email = ?, review_note = ?, updated_at = ?
           WHERE id = ?`
        ).run(
          nextStatus,
          assignedRole,
          JSON.stringify(effectivePerms),
          tokenHash,
          expiresAt,
          req.authUser!.email,
          reviewNote,
          nowIso,
          id
        );

        // Automatically add the approved editor/reviewer profile & bio to the public Team Member Lobby
        const existingApplicantUser = db
          .prepare('SELECT uid, bio, orcid_url, affiliation, designation FROM users WHERE email = ? COLLATE NOCASE')
          .get(applicantEmail) as Record<string, unknown> | undefined;
        const appExpertise = safeJsonParse<string[]>(row.expertise_json, []);
        upsertTeamLobbyMember(db, {
          userUid: existingApplicantUser ? String(existingApplicantUser.uid) : String(row.uid || ''),
          email: applicantEmail,
          name: String(row.applicant_name || applicantEmail),
          role: assignedRole,
          permissions: effectivePerms,
          designation: String(row.designation || existingApplicantUser?.designation || ''),
          affiliation: String(row.affiliation || existingApplicantUser?.affiliation || ''),
          qualifications: String(row.qualifications || ''),
          experience: String(row.experience || ''),
          statement: String(row.statement || ''),
          bio: existingApplicantUser ? String(existingApplicantUser.bio || '') : '',
          expertise: appExpertise,
          profileUrl: existingApplicantUser ? String(existingApplicantUser.orcid_url || '') : '',
        });
      } else {
        db.prepare(
          `UPDATE editor_access_requests
           SET status = ?, activation_token_hash = '', activation_expires_at = 0,
               reviewed_by_email = ?, review_note = ?, updated_at = ?
           WHERE id = ?`
        ).run(nextStatus, req.authUser!.email, reviewNote, nowIso, id);

        if (decision === 'Revoked') {
          const userMatch = db
            .prepare("SELECT uid FROM users WHERE email = ? COLLATE NOCASE AND role != 'owner'")
            .get(applicantEmail) as { uid: string } | undefined;
          if (userMatch) {
            db.prepare(
              "UPDATE users SET role = 'author', editor_permissions_json = '[]', updated_at = ? WHERE uid = ?"
            ).run(nowIso, userMatch.uid);
            db.prepare('DELETE FROM staff WHERE uid = ?').run(userMatch.uid);
          }
          removeTeamLobbyMember(db, {
            userUid: userMatch?.uid || String(row.uid || ''),
            email: applicantEmail,
          });
        }
      }

      const emailPayload = buildEditorialApplicationDecisionEmail({
        applicantName: String(row.applicant_name),
        trackingRef,
        decision: decision as 'Approved' | 'Rejected' | 'More Info Requested' | 'Revoked',
        assignedRoleLabel: getRoleDisplayLabel(assignedRole),
        permissionsSummary: permsSummary,
        reviewNote,
        activationToken: rawActivationToken || undefined,
      });

      const emailRes = await dispatchEmailWithLog(db, {
        to: applicantEmail,
        recipientRole: assignedRole,
        templateType: `editorial_application_${decision.toLowerCase().replace(/\s+/g, '_')}`,
        subject: emailPayload.subject,
        text: emailPayload.text,
      });

      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: 'owner',
        actionType: `editorial_application_${decision.toLowerCase().replace(/\s+/g, '_')}`,
        targetType: 'editorial_application',
        targetId: id,
        targetTitle: `${row.applicant_name} (${applicantEmail})`,
        details: { decision: nextStatus, assignedRole, permissions: effectivePerms, reviewNote },
        ipAddress: req.ip || '',
      });

      await notifyFounderActivity(db, {
        preferenceKey: 'notifyAdminActivity',
        activityType: `Editorial Application ${decision}`,
        userName: req.authUser!.displayName,
        userEmail: req.authUser!.email,
        itemTitle: `${row.applicant_name} (${getRoleDisplayLabel(assignedRole)})`,
        trackingRef,
        summaryNote: `Status updated to: ${nextStatus}. Permissions: ${permsSummary}.`,
      });

      const updated = db
        .prepare('SELECT * FROM editor_access_requests WHERE id = ?')
        .get(id) as Record<string, unknown>;

      res.json({
        ok: true,
        application: mapEditorRequestRow(updated),
        emailSent: emailRes.sent,
        smtpConfigured: isSmtpConfigured(),
        ...(rawActivationToken && !isSmtpConfigured()
          ? { activationTokenPreview: rawActivationToken }
          : {}),
      });
    }
  );

  // Verify Editor Activation Invitation Token
  router.get('/editor-activation/verify', activationLimiter, (req: Request, res: Response) => {
    const rawToken = String(req.query.token || '').trim();
    if (!rawToken || rawToken.length < 20) {
      res.status(400).json({ error: 'Invalid or missing editorial activation token.' });
      return;
    }

    const tokenHash = hashToken(rawToken);
    const row = db
      .prepare(
        `SELECT tracking_ref, applicant_name, applicant_email, requested_role,
                assigned_permissions_json, activation_expires_at, status
         FROM editor_access_requests
         WHERE activation_token_hash = ? LIMIT 1`
      )
      .get(tokenHash) as Record<string, unknown> | undefined;

    if (!row || String(row.status) !== 'Approved (Awaiting Activation)') {
      res.status(404).json({ error: 'This activation invitation is invalid or has already been used.' });
      return;
    }

    if (Number(row.activation_expires_at) < Date.now()) {
      res.status(410).json({
        error: 'This activation link has expired. Please ask the Founder to re-approve and issue a fresh invitation.',
      });
      return;
    }

    res.json({
      valid: true,
      trackingRef: String(row.tracking_ref),
      applicantName: String(row.applicant_name),
      applicantEmail: String(row.applicant_email),
      assignedRole: String(row.requested_role),
      assignedPermissions: safeJsonParse<EditorPermission[]>(row.assigned_permissions_json, []),
    });
  });

  // Complete Editor Account Activation -> activates role & permissions atomically and signs editor in!
  router.post(
    '/editor-activation/complete',
    activationLimiter,
    async (req: Request, res: Response) => {
      const rawToken = String(req.body?.token || '').trim();
      const password = String(req.body?.password || '');

      if (!rawToken || rawToken.length < 20) {
        res.status(400).json({ error: 'Invalid activation token.' });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Create a strong password of at least 8 characters.' });
        return;
      }

      const tokenHash = hashToken(rawToken);
      const reqRow = db
        .prepare('SELECT * FROM editor_access_requests WHERE activation_token_hash = ? LIMIT 1')
        .get(tokenHash) as Record<string, unknown> | undefined;

      if (!reqRow || String(reqRow.status) !== 'Approved (Awaiting Activation)') {
        res.status(400).json({ error: 'This activation link is invalid or already redeemed.' });
        return;
      }
      if (Number(reqRow.activation_expires_at) < Date.now()) {
        res.status(410).json({ error: 'This activation link has expired.' });
        return;
      }

      const email = String(reqRow.applicant_email).trim().toLowerCase();
      if (isReservedOwnerEmail(email)) {
        res.status(403).json({ error: 'Cannot activate Founder email as editor.' });
        return;
      }

      const grantedRole = (
        reqRow.requested_role === 'managing_editor'
          ? 'managing_editor'
          : reqRow.requested_role === 'reviewer'
            ? 'reviewer'
            : 'editor'
      ) as 'managing_editor' | 'editor' | 'reviewer';
      const perms = sanitizeEditorPermissions(
        safeJsonParse<string[]>(reqRow.assigned_permissions_json, [])
      );
      const nowIso = new Date().toISOString();
      const passwordHash = hashSecret(password);

      const appExpertise = safeJsonParse<string[]>(reqRow.expertise_json, []);
      const defaultApplicationBio = buildEditorTeamBio({
        qualifications: String(reqRow.qualifications || ''),
        experience: String(reqRow.experience || ''),
        statement: String(reqRow.statement || ''),
        designation: String(reqRow.designation || ''),
        affiliation: String(reqRow.affiliation || ''),
        expertise: appExpertise,
      });

      let targetUid = '';
      db.exec('BEGIN IMMEDIATE');
      try {
        const existingUser = db
          .prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE')
          .get(email) as Record<string, unknown> | undefined;

        if (existingUser) {
          if (existingUser.role === 'owner') {
            db.exec('ROLLBACK');
            res.status(403).json({ error: 'Cannot modify Founder account.' });
            return;
          }
          targetUid = String(existingUser.uid);
          db.prepare(
            `UPDATE users
             SET display_name = ?, password_hash = ?, email_verified = 1, role = ?,
                 editor_permissions_json = ?, account_status = 'active',
                 affiliation = CASE WHEN affiliation = '' THEN ? ELSE affiliation END,
                 designation = CASE WHEN designation = '' THEN ? ELSE designation END,
                 bio = CASE WHEN bio = '' THEN ? ELSE bio END,
                 updated_at = ?
             WHERE uid = ?`
          ).run(
            String(reqRow.applicant_name),
            passwordHash,
            grantedRole,
            JSON.stringify(perms),
            String(reqRow.affiliation || ''),
            String(reqRow.designation || ''),
            defaultApplicationBio,
            nowIso,
            targetUid
          );
        } else {
          targetUid = generateId('usr');
          db.prepare(
            `INSERT INTO users (
              uid, email, display_name, password_hash, email_verified, role,
              editor_permissions_json, account_status, affiliation, designation,
              bio, orcid_url, research_interests_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, 1, ?, ?, 'active', ?, ?, ?, '', ?, ?, ?)`
          ).run(
            targetUid,
            email,
            String(reqRow.applicant_name),
            passwordHash,
            grantedRole,
            JSON.stringify(perms),
            String(reqRow.affiliation || ''),
            String(reqRow.designation || ''),
            defaultApplicationBio,
            String(reqRow.expertise_json || '[]'),
            nowIso,
            nowIso
          );
        }

        db.prepare(
          `INSERT OR REPLACE INTO staff (uid, display_name, role, expertise_json, permissions_json, active, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 1, COALESCE((SELECT created_at FROM staff WHERE uid = ?), ?), ?)`
        ).run(
          targetUid,
          String(reqRow.applicant_name),
          grantedRole,
          String(reqRow.expertise_json || '[]'),
          JSON.stringify(perms),
          targetUid,
          nowIso,
          nowIso
        );

        db.prepare(
          `UPDATE editor_access_requests
           SET uid = ?, status = 'Approved', activation_token_hash = '', activation_expires_at = 0,
               activated_at = ?, updated_at = ?
           WHERE id = ?`
        ).run(targetUid, nowIso, nowIso, String(reqRow.id));

        // Keep public Team Member Lobby linked & synced with the newly activated editor's uid and bio
        const refreshedUser = db
          .prepare('SELECT bio, affiliation, designation, orcid_url FROM users WHERE uid = ?')
          .get(targetUid) as Record<string, unknown> | undefined;
        upsertTeamLobbyMember(db, {
          userUid: targetUid,
          email,
          name: String(reqRow.applicant_name),
          role: grantedRole,
          permissions: perms,
          designation: String(refreshedUser?.designation || reqRow.designation || ''),
          affiliation: String(refreshedUser?.affiliation || reqRow.affiliation || ''),
          qualifications: String(reqRow.qualifications || ''),
          experience: String(reqRow.experience || ''),
          statement: String(reqRow.statement || ''),
          bio: String(refreshedUser?.bio || defaultApplicationBio),
          expertise: appExpertise,
          profileUrl: String(refreshedUser?.orcid_url || ''),
        });

        db.exec('COMMIT');
      } catch (err) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // Ignore rollback error
        }
        throw err;
      }

      const permsSummary = perms.map((p) => EDITOR_PERMISSION_LABELS[p]).join(', ');
      const actEmail = buildAccountActivationEmail({
        userName: String(reqRow.applicant_name),
        userEmail: email,
        roleLabel: getRoleDisplayLabel(grantedRole),
        permissionsSummary: permsSummary,
      });

      await dispatchEmailWithLog(db, {
        to: email,
        recipientRole: grantedRole,
        templateType: 'account_activation',
        subject: actEmail.subject,
        text: actEmail.text,
      });

      await notifyFounderActivity(db, {
        preferenceKey: 'notifyAdminActivity',
        activityType: 'Editor Account Activated',
        userName: String(reqRow.applicant_name),
        userEmail: email,
        itemTitle: `${getRoleDisplayLabel(grantedRole)} (${permsSummary})`,
        trackingRef: String(reqRow.tracking_ref || reqRow.id),
      });

      recordAuditLog(db, {
        actorUid: targetUid,
        actorName: String(reqRow.applicant_name),
        actorEmail: email,
        actorRole: grantedRole,
        actionType: 'editor_account_activated',
        targetType: 'user',
        targetId: targetUid,
        targetTitle: `${reqRow.applicant_name} (${getRoleDisplayLabel(grantedRole)})`,
        details: { permissions: perms, trackingRef: reqRow.tracking_ref },
        ipAddress: req.ip || '',
      });

      const userRow = db
        .prepare('SELECT * FROM users WHERE uid = ?')
        .get(targetUid) as Record<string, unknown>;
      const sessionToken = createSessionForUser(targetUid);
      res.json(buildAuthResponse(userRow, sessionToken));
    }
  );

  // ==========================================================================
  // B. Founder User Permissions, Account Suspension & Deactivation (OWNER ONLY)
  // ==========================================================================

  router.put(
    '/owner/users/:uid/permissions',
    requireRole('owner'),
    async (req: GovernanceAuthedRequest, res: Response) => {
      const targetUid = String(req.params.uid || '').trim();
      const role = String(req.body?.role || '') as ServerUserRole;
      const permissions = sanitizeEditorPermissions(req.body?.permissions);
      const expertise = Array.isArray(req.body?.expertise)
        ? req.body.expertise.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 10)
        : [];

      if (!['author', 'reviewer', 'editor', 'managing_editor'].includes(role)) {
        res.status(400).json({
          error: 'Role must be author, reviewer, editor, or managing_editor. Founder privileges cannot be assigned.',
        });
        return;
      }

      const targetUser = db.prepare('SELECT * FROM users WHERE uid = ?').get(targetUid) as
        | Record<string, unknown>
        | undefined;
      if (!targetUser) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }
      if (targetUser.role === 'owner') {
        res.status(403).json({ error: 'Cannot alter the Founder account role.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const finalPerms: EditorPermission[] =
        role === 'author'
          ? []
          : permissions.length > 0
            ? permissions
            : role === 'managing_editor'
              ? ['managing_editor', 'research_paper_editor', 'legal_article_editor', 'blog_editor', 'reviewer']
              : role === 'reviewer'
                ? ['reviewer']
                : ['research_paper_editor'];

      db.prepare(
        'UPDATE users SET role = ?, editor_permissions_json = ?, updated_at = ? WHERE uid = ?'
      ).run(role, JSON.stringify(finalPerms), nowIso, targetUid);

      if (role === 'author') {
        db.prepare('DELETE FROM staff WHERE uid = ?').run(targetUid);
        removeTeamLobbyMember(db, {
          userUid: targetUid,
          email: String(targetUser.email || ''),
        });
      } else {
        db.prepare(
          `INSERT OR REPLACE INTO staff (uid, display_name, role, expertise_json, permissions_json, active, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 1, COALESCE((SELECT created_at FROM staff WHERE uid = ?), ?), ?)`
        ).run(
          targetUid,
          String(targetUser.display_name || targetUser.email),
          role,
          JSON.stringify(expertise),
          JSON.stringify(finalPerms),
          targetUid,
          nowIso,
          nowIso
        );
        if (String(targetUser.account_status || 'active') === 'active') {
          const mergedExpertise =
            expertise.length > 0
              ? expertise
              : safeJsonParse<string[]>(targetUser.research_interests_json, []);
          upsertTeamLobbyMember(db, {
            userUid: targetUid,
            email: String(targetUser.email || ''),
            name: String(targetUser.display_name || targetUser.email),
            role: role as 'managing_editor' | 'editor' | 'reviewer',
            permissions: finalPerms,
            designation: String(targetUser.designation || ''),
            affiliation: String(targetUser.affiliation || ''),
            bio: String(targetUser.bio || ''),
            expertise: mergedExpertise,
            profileUrl: String(targetUser.orcid_url || ''),
          });
        }
      }

      const permsSummary = finalPerms.map((p) => EDITOR_PERMISSION_LABELS[p]).join(', ') || 'Author Only';
      const notice = buildAccountSecurityNoticeEmail({
        userName: String(targetUser.display_name || targetUser.email),
        userEmail: String(targetUser.email),
        actionSummary: `Your JurisNova Law Review role was updated to ${getRoleDisplayLabel(role)}`,
        details: `Assigned Permissions: ${permsSummary}`,
      });

      await dispatchEmailWithLog(db, {
        to: String(targetUser.email),
        recipientRole: role,
        templateType: 'account_role_updated',
        subject: notice.subject,
        text: notice.text,
      });

      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: 'owner',
        actionType: 'user_permissions_updated',
        targetType: 'user',
        targetId: targetUid,
        targetTitle: `${targetUser.display_name} (${targetUser.email})`,
        details: { previousRole: targetUser.role, newRole: role, permissions: finalPerms },
        ipAddress: req.ip || '',
      });

      await notifyFounderActivity(db, {
        preferenceKey: 'notifyAdminActivity',
        activityType: 'User Role & Permissions Updated',
        userName: req.authUser!.displayName,
        userEmail: req.authUser!.email,
        itemTitle: `${targetUser.display_name} -> ${getRoleDisplayLabel(role)}`,
        summaryNote: `Assigned permissions: ${permsSummary}`,
      });

      res.json({ ok: true, role, permissions: finalPerms });
    }
  );

  router.patch(
    '/owner/users/:uid/status',
    requireRole('owner'),
    async (req: GovernanceAuthedRequest, res: Response) => {
      const targetUid = String(req.params.uid || '').trim();
      const accountStatus = String(req.body?.accountStatus || '') as AccountStatus;
      const reason = String(req.body?.reason || '').trim().slice(0, 500);

      if (!['active', 'suspended', 'deactivated'].includes(accountStatus)) {
        res.status(400).json({ error: 'Account status must be active, suspended, or deactivated.' });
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
        res.status(403).json({ error: 'The Founder account cannot be suspended or deactivated.' });
        return;
      }

      const nowIso = new Date().toISOString();
      db.prepare('UPDATE users SET account_status = ?, updated_at = ? WHERE uid = ?').run(
        accountStatus,
        nowIso,
        targetUid
      );

      if (accountStatus !== 'active') {
        db.prepare('DELETE FROM sessions WHERE user_uid = ?').run(targetUid);
        db.prepare('UPDATE staff SET active = 0, updated_at = ? WHERE uid = ?').run(nowIso, targetUid);
        removeTeamLobbyMember(db, {
          userUid: targetUid,
          email: String(targetUser.email || ''),
        });
      } else {
        db.prepare('UPDATE staff SET active = 1, updated_at = ? WHERE uid = ?').run(nowIso, targetUid);
        const targetRole = String(targetUser.role || '');
        if (targetRole === 'managing_editor' || targetRole === 'editor' || targetRole === 'reviewer') {
          upsertTeamLobbyMember(db, {
            userUid: targetUid,
            email: String(targetUser.email || ''),
            name: String(targetUser.display_name || targetUser.email),
            role: targetRole,
            permissions: safeJsonParse<EditorPermission[]>(targetUser.editor_permissions_json, []),
            designation: String(targetUser.designation || ''),
            affiliation: String(targetUser.affiliation || ''),
            bio: String(targetUser.bio || ''),
            expertise: safeJsonParse<string[]>(targetUser.research_interests_json, []),
            profileUrl: String(targetUser.orcid_url || ''),
          });
        }
      }

      const notice = buildAccountSecurityNoticeEmail({
        userName: String(targetUser.display_name || targetUser.email),
        userEmail: String(targetUser.email),
        actionSummary: `Account status changed to: ${accountStatus.toUpperCase()}`,
        details: reason || undefined,
      });

      await dispatchEmailWithLog(db, {
        to: String(targetUser.email),
        recipientRole: String(targetUser.role),
        templateType: 'account_status_changed',
        subject: notice.subject,
        text: notice.text,
      });

      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: 'owner',
        actionType: `user_account_${accountStatus}`,
        targetType: 'user',
        targetId: targetUid,
        targetTitle: `${targetUser.display_name} (${targetUser.email})`,
        details: { accountStatus, reason },
        ipAddress: req.ip || '',
      });

      await notifyFounderActivity(db, {
        preferenceKey: 'notifyAdminActivity',
        activityType: `User Account ${accountStatus.toUpperCase()}`,
        userName: req.authUser!.displayName,
        userEmail: req.authUser!.email,
        itemTitle: `${targetUser.display_name} (${targetUser.email})`,
        summaryNote: reason || `Account status set to ${accountStatus}.`,
      });

      res.json({ ok: true, accountStatus });
    }
  );

  // ==========================================================================
  // C. Separate Editor Dashboard Workflow (Accept Responsibility, Review, Forward)
  // ==========================================================================

  router.post(
    '/editorial/manuscripts/:id/accept-responsibility',
    requireRole('editor', 'managing_editor', 'owner'),
    async (req: GovernanceAuthedRequest, res: Response) => {
      const msId = String(req.params.id || '').trim();
      const msRow = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as
        | Record<string, unknown>
        | undefined;
      if (!msRow) {
        res.status(404).json({ error: 'Manuscript not found.' });
        return;
      }

      const authUser = req.authUser!;
      if (!editorCanHandleManuscript(authUser, msRow)) {
        res.status(403).json({
          error: 'You do not hold editorial permission for this manuscript category/track.',
        });
        return;
      }

      const nowIso = new Date().toISOString();
      db.prepare(
        `UPDATE manuscripts
         SET assigned_editor_uid = ?, editor_accepted_responsibility = 1,
             approval_stage = 'Editor Review',
             status = CASE WHEN status = 'Submitted' THEN 'Under Initial Screening' ELSE status END,
             updated_at = ?
         WHERE id = ?`
      ).run(authUser.uid, nowIso, msId);

      recordAuditLog(db, {
        actorUid: authUser.uid,
        actorName: authUser.displayName,
        actorEmail: authUser.email,
        actorRole: authUser.role,
        actionType: 'editor_accepted_responsibility',
        targetType: 'manuscript',
        targetId: msId,
        targetTitle: String(msRow.title),
        details: { trackingId: msRow.tracking_id },
        ipAddress: req.ip || '',
      });

      await notifyFounderActivity(db, {
        preferenceKey: 'notifyEditorResponsibility',
        activityType: 'Editor Accepted Assigned Responsibility',
        userName: authUser.displayName || authUser.email,
        userEmail: authUser.email,
        itemTitle: String(msRow.title),
        trackingRef: String(msRow.tracking_id),
        summaryNote: `${authUser.displayName} accepted editorial responsibility and moved the manuscript to Editor Review.`,
      });

      const updated = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as Record<
        string,
        unknown
      >;
      res.json({ manuscript: mapManuscriptRow(updated) });
    }
  );

  // Editor reviews manuscript, adds comments, recommends acceptance/rejection/revision, or forwards to Founder
  router.post(
    '/editorial/manuscripts/:id/review-action',
    requireRole('editor', 'managing_editor', 'owner'),
    async (req: GovernanceAuthedRequest, res: Response) => {
      const msId = String(req.params.id || '').trim();
      const action = String(req.body?.action || '');
      const comments = String(req.body?.comments || '').trim().slice(0, 4000);
      const msRow = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as
        | Record<string, unknown>
        | undefined;
      if (!msRow) {
        res.status(404).json({ error: 'Manuscript not found.' });
        return;
      }

      const authUser = req.authUser!;
      if (!editorCanHandleManuscript(authUser, msRow)) {
        res.status(403).json({
          error: 'You do not hold permission to review this submission.',
        });
        return;
      }

      if (
        ![
          'recommend_accept',
          'recommend_revision',
          'recommend_reject',
          'forward_to_founder',
          'add_comment',
        ].includes(action)
      ) {
        res.status(400).json({ error: 'Invalid editorial review action.' });
        return;
      }

      const nowIso = new Date().toISOString();
      let nextStage = String(msRow.approval_stage || 'Editor Review');
      let nextStatus = String(msRow.status || 'Under Peer Review');
      let nextRec = String(msRow.editor_recommendation || '');

      if (action === 'recommend_accept') {
        nextRec = 'Recommend Acceptance';
        nextStage = 'Awaiting Founder Approval';
        nextStatus = 'Under Peer Review';
      } else if (action === 'recommend_reject') {
        nextRec = 'Recommend Rejection';
        nextStage = 'Awaiting Founder Approval';
      } else if (action === 'forward_to_founder') {
        nextRec = nextRec || 'Forwarded to Founder';
        nextStage = 'Awaiting Founder Approval';
      } else if (action === 'recommend_revision') {
        nextRec = 'Recommend Revision';
        nextStage = 'Revision Required';
        nextStatus = 'Revision Required';
      }

      const mergedComments = comments || String(msRow.editor_comments || '');
      db.prepare(
        `UPDATE manuscripts
         SET assigned_editor_uid = CASE WHEN assigned_editor_uid = '' THEN ? ELSE assigned_editor_uid END,
             editor_accepted_responsibility = 1,
             approval_stage = ?, status = ?, editor_recommendation = ?,
             editor_comments = ?, editorial_notes = CASE WHEN ? != '' THEN ? ELSE editorial_notes END,
             updated_at = ?
         WHERE id = ?`
      ).run(
        authUser.uid,
        nextStage,
        nextStatus,
        nextRec,
        mergedComments,
        comments,
        comments,
        nowIso,
        msId
      );

      if (action === 'recommend_revision') {
        const revEmail = buildRevisionRequestEmail({
          authorName: String(msRow.author_name),
          title: String(msRow.title),
          trackingId: String(msRow.tracking_id),
          notes: comments,
        });
        db.prepare(
          `INSERT INTO email_notifications (id, recipient_uid, recipient_email, tracking_id, subject, body, event_type, sent_at)
           VALUES (?, ?, ?, ?, ?, ?, 'revision_request', ?)`
        ).run(
          generateId('rev_req'),
          String(msRow.author_uid),
          String(msRow.author_email),
          String(msRow.tracking_id),
          revEmail.subject,
          revEmail.text,
          nowIso
        );
        await dispatchEmailWithLog(db, {
          to: String(msRow.author_email),
          recipientRole: 'author',
          templateType: 'manuscript_revision_request',
          subject: revEmail.subject,
          text: revEmail.text,
        });
      }

      recordAuditLog(db, {
        actorUid: authUser.uid,
        actorName: authUser.displayName,
        actorEmail: authUser.email,
        actorRole: authUser.role,
        actionType: `editor_manuscript_${action}`,
        targetType: 'manuscript',
        targetId: msId,
        targetTitle: String(msRow.title),
        details: { trackingId: msRow.tracking_id, nextStage, nextRec, comments },
        ipAddress: req.ip || '',
      });

      await notifyFounderActivity(db, {
        preferenceKey: 'notifyEditorialDecisions',
        activityType: `Editorial Review: ${nextRec || action}`,
        userName: authUser.displayName || authUser.email,
        userEmail: authUser.email,
        itemTitle: String(msRow.title),
        trackingRef: String(msRow.tracking_id),
        summaryNote: `Stage: ${nextStage}. Comments: ${comments || 'No additional notes.'}`,
      });

      const updated = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as Record<
        string,
        unknown
      >;
      res.json({ manuscript: mapManuscriptRow(updated) });
    }
  );

  // Editor reviews legal blog/news draft and forwards to Founder for Final Approval
  router.post(
    '/editorial/blogs/:id/review-action',
    requireRole('editor', 'managing_editor', 'owner'),
    async (req: GovernanceAuthedRequest, res: Response) => {
      const postId = String(req.params.id || '').trim();
      const action = String(req.body?.action || '');
      const comments = String(req.body?.comments || '').trim().slice(0, 3000);

      const postRow = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(postId) as
        | Record<string, unknown>
        | undefined;
      if (!postRow) {
        res.status(404).json({ error: 'Blog post not found.' });
        return;
      }

      const authUser = req.authUser!;
      if (!editorCanHandleBlog(authUser, postRow)) {
        res.status(403).json({ error: 'You do not hold Blog Editor permission for this action.' });
        return;
      }

      if (
        !['recommend_accept', 'recommend_revision', 'recommend_reject', 'forward_to_founder'].includes(
          action
        )
      ) {
        res.status(400).json({ error: 'Invalid blog review action.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const nextStatus =
        action === 'recommend_revision' ? 'Revision Required' : 'Awaiting Founder Approval';
      const nextRec =
        action === 'recommend_accept'
          ? 'Recommend Acceptance'
          : action === 'recommend_reject'
            ? 'Recommend Rejection'
            : action === 'recommend_revision'
              ? 'Recommend Revision'
              : 'Forwarded to Founder';

      db.prepare(
        `UPDATE blog_posts
         SET assigned_editor_uid = ?, status = ?, editor_recommendation = ?, editor_comments = ?, updated_at = ?
         WHERE id = ?`
      ).run(authUser.uid, nextStatus, nextRec, comments, nowIso, postId);

      recordAuditLog(db, {
        actorUid: authUser.uid,
        actorName: authUser.displayName,
        actorEmail: authUser.email,
        actorRole: authUser.role,
        actionType: `editor_blog_${action}`,
        targetType: 'blog_post',
        targetId: postId,
        targetTitle: String(postRow.title),
        details: { nextStatus, nextRec, comments },
        ipAddress: req.ip || '',
      });

      await notifyFounderActivity(db, {
        preferenceKey: 'notifyEditorialDecisions',
        activityType: `Blog Editor Review: ${nextRec}`,
        userName: authUser.displayName || authUser.email,
        userEmail: authUser.email,
        itemTitle: String(postRow.title),
        summaryNote: `Status: ${nextStatus}. Comments: ${comments || 'Forwarded for Founder Final Approval.'}`,
      });

      const updated = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(postId) as Record<
        string,
        unknown
      >;
      res.json({ post: mapBlogPostRow(updated) });
    }
  );

  // ==========================================================================
  // D. FOUNDER PUBLICATION APPROVAL CENTRE (OWNER ONLY — ALL 6 ACTIONS + OVERRIDE)
  // ==========================================================================

  router.post(
    '/owner/approval/manuscript/:id',
    requireRole('owner'),
    async (req: GovernanceAuthedRequest, res: Response) => {
      const msId = String(req.params.id || '').trim();
      const action = String(req.body?.action || '');
      const notes = String(req.body?.notes || '').trim().slice(0, 4000);
      const scheduledPublishAt = String(req.body?.scheduledPublishAt || '').trim().slice(0, 64);
      const assignedEditorUid = String(req.body?.assignedEditorUid || '').trim().slice(0, 128);

      if (
        ![
          'approve_publish',
          'approve_schedule',
          'request_revision',
          'reject',
          'return_to_editor',
          'save_draft',
          'assign_editor',
        ].includes(action)
      ) {
        res.status(400).json({ error: 'Invalid Founder approval action.' });
        return;
      }

      const msRow = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as
        | Record<string, unknown>
        | undefined;
      if (!msRow) {
        res.status(404).json({ error: 'Manuscript not found.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const manuscript = mapManuscriptRow(msRow);
      let createdPublicationId = '';

      if (action === 'assign_editor') {
        db.prepare(
          `UPDATE manuscripts
           SET assigned_editor_uid = ?, approval_stage = 'Editor Review',
               status = CASE WHEN status = 'Submitted' THEN 'Under Initial Screening' ELSE status END,
               editorial_notes = CASE WHEN ? != '' THEN ? ELSE editorial_notes END,
               updated_at = ?
           WHERE id = ?`
        ).run(assignedEditorUid, notes, notes, nowIso, msId);

        recordAuditLog(db, {
          actorUid: req.authUser!.uid,
          actorName: req.authUser!.displayName,
          actorEmail: req.authUser!.email,
          actorRole: 'owner',
          actionType: 'founder_assigned_editor',
          targetType: 'manuscript',
          targetId: msId,
          targetTitle: manuscript.title,
          details: { assignedEditorUid, notes },
          ipAddress: req.ip || '',
        });

        const updated = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as Record<
          string,
          unknown
        >;
        res.json({ manuscript: mapManuscriptRow(updated) });
        return;
      }

      if (action === 'approve_publish') {
        const existingPub = db
          .prepare('SELECT id FROM publications WHERE manuscript_id = ? LIMIT 1')
          .get(msId) as { id: string } | undefined;

        if (existingPub) {
          createdPublicationId = existingPub.id;
        } else {
          const currentIssue = db
            .prepare("SELECT * FROM issues WHERE status = 'current' ORDER BY year DESC LIMIT 1")
            .get() as Record<string, unknown> | undefined;

          const pubFields = buildPublicationPayloadFromManuscript(manuscript, {
            issueId: String(req.body?.issueId ?? currentIssue?.id ?? ''),
            volume:
              req.body?.volume !== undefined
                ? Number(req.body.volume)
                : Number(currentIssue?.volume ?? 1),
            issueNumber:
              req.body?.issueNumber !== undefined
                ? Number(req.body.issueNumber)
                : Number(currentIssue?.issue_number ?? 1),
            pageRange: String(req.body?.pageRange || ''),
            publicationDate: String(req.body?.publicationDate || ''),
            doi: String(req.body?.doi || ''),
            editorialNotes: notes,
          });

          createdPublicationId = generateId('pub');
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
            createdPublicationId,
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
        }

        const finalNote = notes || 'Founder Final Approval granted. Published live on JurisNova Law Review.';
        db.prepare(
          `UPDATE manuscripts
           SET status = 'Published', approval_stage = 'Published', scheduled_publish_at = '',
               editorial_notes = ?, updated_at = ?
           WHERE id = ?`
        ).run(finalNote, nowIso, msId);

        const pubMail = buildFinalPublicationEmail({
          authorName: manuscript.authorName,
          title: manuscript.title,
          trackingId: manuscript.trackingId,
          publicationId: createdPublicationId,
        });
        db.prepare(
          `INSERT INTO email_notifications (id, recipient_uid, recipient_email, tracking_id, subject, body, event_type, sent_at)
           VALUES (?, ?, ?, ?, ?, ?, 'publication_notice', ?)`
        ).run(
          generateId('pub_n'),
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
      } else if (action === 'approve_schedule') {
        if (!scheduledPublishAt) {
          res.status(400).json({ error: 'Select a scheduled publication date and time.' });
          return;
        }
        db.prepare(
          `UPDATE manuscripts
           SET status = 'Accepted', approval_stage = 'Scheduled', scheduled_publish_at = ?,
               editorial_notes = ?, updated_at = ?
           WHERE id = ?`
        ).run(
          scheduledPublishAt,
          notes || `Approved by Founder and scheduled for ${scheduledPublishAt}.`,
          nowIso,
          msId
        );

        const schedMail = buildFinalPublicationEmail({
          authorName: manuscript.authorName,
          title: manuscript.title,
          trackingId: manuscript.trackingId,
          scheduledFor: scheduledPublishAt,
        });
        db.prepare(
          `INSERT INTO email_notifications (id, recipient_uid, recipient_email, tracking_id, subject, body, event_type, sent_at)
           VALUES (?, ?, ?, ?, ?, ?, 'editorial_decision', ?)`
        ).run(
          generateId('sch_n'),
          manuscript.authorUid,
          manuscript.authorEmail,
          manuscript.trackingId,
          schedMail.subject,
          schedMail.text,
          nowIso
        );
        await dispatchEmailWithLog(db, {
          to: manuscript.authorEmail,
          recipientRole: 'author',
          templateType: 'publication_scheduled',
          subject: schedMail.subject,
          text: schedMail.text,
        });
      } else if (action === 'request_revision') {
        db.prepare(
          `UPDATE manuscripts
           SET status = 'Revision Required', approval_stage = 'Revision Required',
               editorial_notes = ?, updated_at = ?
           WHERE id = ?`
        ).run(notes || 'Revision requested by the Founder.', nowIso, msId);

        const revMail = buildRevisionRequestEmail({
          authorName: manuscript.authorName,
          title: manuscript.title,
          trackingId: manuscript.trackingId,
          notes,
        });
        db.prepare(
          `INSERT INTO email_notifications (id, recipient_uid, recipient_email, tracking_id, subject, body, event_type, sent_at)
           VALUES (?, ?, ?, ?, ?, ?, 'revision_request', ?)`
        ).run(
          generateId('f_rev'),
          manuscript.authorUid,
          manuscript.authorEmail,
          manuscript.trackingId,
          revMail.subject,
          revMail.text,
          nowIso
        );
        await dispatchEmailWithLog(db, {
          to: manuscript.authorEmail,
          recipientRole: 'author',
          templateType: 'manuscript_revision_request',
          subject: revMail.subject,
          text: revMail.text,
        });
      } else if (action === 'reject') {
        db.prepare(
          `UPDATE manuscripts
           SET status = 'Rejected', approval_stage = 'Rejected', scheduled_publish_at = '',
               editorial_notes = ?, updated_at = ?
           WHERE id = ?`
        ).run(notes || 'Submission declined after editorial and Founder review.', nowIso, msId);

        const rejMail = buildEditorialDecisionEmail({
          authorName: manuscript.authorName,
          title: manuscript.title,
          trackingId: manuscript.trackingId,
          decisionLabel: 'Rejected',
          notes,
        });
        db.prepare(
          `INSERT INTO email_notifications (id, recipient_uid, recipient_email, tracking_id, subject, body, event_type, sent_at)
           VALUES (?, ?, ?, ?, ?, ?, 'editorial_decision', ?)`
        ).run(
          generateId('f_rej'),
          manuscript.authorUid,
          manuscript.authorEmail,
          manuscript.trackingId,
          rejMail.subject,
          rejMail.text,
          nowIso
        );
        await dispatchEmailWithLog(db, {
          to: manuscript.authorEmail,
          recipientRole: 'author',
          templateType: 'manuscript_decision_rejected',
          subject: rejMail.subject,
          text: rejMail.text,
        });
      } else if (action === 'return_to_editor') {
        db.prepare(
          `UPDATE manuscripts
           SET status = 'Under Peer Review', approval_stage = 'Returned to Editor',
               assigned_editor_uid = CASE WHEN ? != '' THEN ? ELSE assigned_editor_uid END,
               editorial_notes = ?, updated_at = ?
           WHERE id = ?`
        ).run(
          assignedEditorUid,
          assignedEditorUid,
          notes || 'Returned to Editor by the Founder for further review.',
          nowIso,
          msId
        );
      } else if (action === 'save_draft') {
        db.prepare(
          `UPDATE manuscripts
           SET status = 'Under Initial Screening', approval_stage = 'Draft',
               editorial_notes = ?, updated_at = ?
           WHERE id = ?`
        ).run(notes || 'Saved as internal editorial draft by Founder.', nowIso, msId);
      }

      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: 'owner',
        actionType: `founder_manuscript_${action}`,
        targetType: 'manuscript',
        targetId: msId,
        targetTitle: manuscript.title,
        details: {
          trackingId: manuscript.trackingId,
          previousRecommendation: msRow.editor_recommendation || '',
          scheduledPublishAt,
          notes,
          publicationId: createdPublicationId,
        },
        ipAddress: req.ip || '',
      });

      await notifyFounderActivity(db, {
        preferenceKey: 'notifyEditorialDecisions',
        activityType: `Founder Final Action (${action.replace(/_/g, ' ')})`,
        userName: req.authUser!.displayName,
        userEmail: req.authUser!.email,
        itemTitle: manuscript.title,
        trackingRef: manuscript.trackingId,
        summaryNote: notes || `Action executed: ${action}`,
      });

      const updated = db.prepare('SELECT * FROM manuscripts WHERE id = ?').get(msId) as Record<
        string,
        unknown
      >;
      res.json({
        manuscript: mapManuscriptRow(updated),
        publicationId: createdPublicationId || undefined,
      });
    }
  );

  // Founder Publication Approval Centre for Legal Blogs & Daily News
  router.post(
    '/owner/approval/blog/:id',
    requireRole('owner'),
    async (req: GovernanceAuthedRequest, res: Response) => {
      const postId = String(req.params.id || '').trim();
      const action = String(req.body?.action || '');
      const notes = String(req.body?.notes || '').trim().slice(0, 3000);
      const scheduledPublishAt = String(req.body?.scheduledPublishAt || '').trim().slice(0, 64);

      if (
        ![
          'approve_publish',
          'approve_schedule',
          'request_revision',
          'reject',
          'return_to_editor',
          'save_draft',
        ].includes(action)
      ) {
        res.status(400).json({ error: 'Invalid Founder blog approval action.' });
        return;
      }

      const postRow = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(postId) as
        | Record<string, unknown>
        | undefined;
      if (!postRow) {
        res.status(404).json({ error: 'Blog post not found.' });
        return;
      }

      const nowIso = new Date().toISOString();
      let nextStatus: BlogPost['status'] = 'Draft';
      let nextSchedule = '';

      if (action === 'approve_publish') {
        nextStatus = 'Published';
      } else if (action === 'approve_schedule') {
        if (!scheduledPublishAt) {
          res.status(400).json({ error: 'Select a scheduled publication date and time.' });
          return;
        }
        nextStatus = 'Scheduled';
        nextSchedule = scheduledPublishAt;
      } else if (action === 'request_revision') {
        nextStatus = 'Revision Required';
      } else if (action === 'reject') {
        nextStatus = 'Rejected';
      } else if (action === 'return_to_editor') {
        nextStatus = 'Pending Review';
      } else {
        nextStatus = 'Draft';
      }

      db.prepare(
        `UPDATE blog_posts
         SET status = ?, founder_notes = ?, scheduled_publish_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(nextStatus, notes, nextSchedule, nowIso, postId);

      // Notify blog author by email when known
      const authorRow = db
        .prepare('SELECT email, display_name FROM users WHERE uid = ?')
        .get(String(postRow.author_uid || '')) as { email: string; display_name: string } | undefined;

      if (authorRow?.email) {
        if (action === 'approve_publish' || action === 'approve_schedule') {
          const mail = buildFinalPublicationEmail({
            authorName: authorRow.display_name || String(postRow.author_name),
            title: String(postRow.title),
            scheduledFor: nextSchedule || undefined,
          });
          await dispatchEmailWithLog(db, {
            to: authorRow.email,
            recipientRole: 'author',
            templateType: 'blog_publication_confirmation',
            subject: mail.subject,
            text: mail.text,
          });
        } else if (action === 'request_revision' || action === 'reject') {
          const mail = buildEditorialDecisionEmail({
            authorName: authorRow.display_name || String(postRow.author_name),
            title: String(postRow.title),
            trackingId: postId,
            decisionLabel: nextStatus,
            notes,
          });
          await dispatchEmailWithLog(db, {
            to: authorRow.email,
            recipientRole: 'author',
            templateType: `blog_${action}`,
            subject: mail.subject,
            text: mail.text,
          });
        }
      }

      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: 'owner',
        actionType: `founder_blog_${action}`,
        targetType: 'blog_post',
        targetId: postId,
        targetTitle: String(postRow.title),
        details: { nextStatus, scheduledPublishAt: nextSchedule, notes },
        ipAddress: req.ip || '',
      });

      await notifyFounderActivity(db, {
        preferenceKey: 'notifyEditorialDecisions',
        activityType: `Blog Decision: ${nextStatus}`,
        userName: req.authUser!.displayName,
        userEmail: req.authUser!.email,
        itemTitle: String(postRow.title),
        summaryNote: notes || `Blog post moved to ${nextStatus}.`,
      });

      const updated = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(postId) as Record<
        string,
        unknown
      >;
      res.json({ post: mapBlogPostRow(updated) });
    }
  );

  // ==========================================================================
  // E. Website Announcements (Founder Approval Control)
  // ==========================================================================

  router.post(
    '/owner/announcements',
    requireRole('owner'),
    async (req: GovernanceAuthedRequest, res: Response) => {
      const title = String(req.body?.title || '').trim().slice(0, 200);
      const message = String(req.body?.message || '').trim().slice(0, 1000);
      const linkRoute = String(req.body?.linkRoute || '').trim().slice(0, 80);
      const action = String(req.body?.action || 'save_draft');
      const scheduledPublishAt = String(req.body?.scheduledPublishAt || '').trim().slice(0, 64);

      if (title.length < 3 || message.length < 5) {
        res.status(400).json({ error: 'Announcement title and message are required.' });
        return;
      }

      const status =
        action === 'approve_publish'
          ? 'Published'
          : action === 'approve_schedule' && scheduledPublishAt
            ? 'Scheduled'
            : action === 'reject'
              ? 'Rejected'
              : 'Draft';

      const id = generateId('ann');
      const nowIso = new Date().toISOString();

      db.prepare(
        `INSERT INTO website_announcements (
          id, title, message, link_route, status, scheduled_publish_at,
          created_by_uid, created_by_name, approved_by_email, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        title,
        message,
        linkRoute,
        status,
        status === 'Scheduled' ? scheduledPublishAt : '',
        req.authUser!.uid,
        req.authUser!.displayName,
        status === 'Published' || status === 'Scheduled' ? req.authUser!.email : '',
        nowIso,
        nowIso
      );

      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: 'owner',
        actionType: `announcement_${status.toLowerCase()}`,
        targetType: 'announcement',
        targetId: id,
        targetTitle: title,
        details: { status, scheduledPublishAt },
        ipAddress: req.ip || '',
      });

      const row = db
        .prepare('SELECT * FROM website_announcements WHERE id = ?')
        .get(id) as Record<string, unknown>;
      res.status(201).json({ announcement: mapAnnouncementRow(row) });
    }
  );

  router.post(
    '/owner/approval/announcement/:id',
    requireRole('owner'),
    (req: GovernanceAuthedRequest, res: Response) => {
      const id = String(req.params.id || '').trim();
      const action = String(req.body?.action || '');
      const scheduledPublishAt = String(req.body?.scheduledPublishAt || '').trim().slice(0, 64);

      const existing = db
        .prepare('SELECT * FROM website_announcements WHERE id = ?')
        .get(id) as Record<string, unknown> | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Announcement not found.' });
        return;
      }

      const status =
        action === 'approve_publish'
          ? 'Published'
          : action === 'approve_schedule'
            ? 'Scheduled'
            : action === 'reject'
              ? 'Rejected'
              : 'Draft';

      if (status === 'Scheduled' && !scheduledPublishAt) {
        res.status(400).json({ error: 'Select a scheduled date and time.' });
        return;
      }

      const nowIso = new Date().toISOString();
      db.prepare(
        `UPDATE website_announcements
         SET status = ?, scheduled_publish_at = ?, approved_by_email = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        status,
        status === 'Scheduled' ? scheduledPublishAt : '',
        status === 'Published' || status === 'Scheduled' ? req.authUser!.email : '',
        nowIso,
        id
      );

      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: 'owner',
        actionType: `founder_announcement_${action}`,
        targetType: 'announcement',
        targetId: id,
        targetTitle: String(existing.title),
        details: { status, scheduledPublishAt },
        ipAddress: req.ip || '',
      });

      const updated = db
        .prepare('SELECT * FROM website_announcements WHERE id = ?')
        .get(id) as Record<string, unknown>;
      res.json({ announcement: mapAnnouncementRow(updated) });
    }
  );

  router.delete(
    '/owner/announcements/:id',
    requireRole('owner'),
    (req: GovernanceAuthedRequest, res: Response) => {
      const id = String(req.params.id || '').trim();
      db.prepare('DELETE FROM website_announcements WHERE id = ?').run(id);
      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: 'owner',
        actionType: 'founder_announcement_deleted',
        targetType: 'announcement',
        targetId: id,
        ipAddress: req.ip || '',
      });
      res.json({ ok: true });
    }
  );

  // ==========================================================================
  // F. Founder Notification Preferences, Audit Logs & Email Logs (OWNER ONLY)
  // ==========================================================================

  router.get(
    '/owner/notification-settings',
    requireRole('owner'),
    (_req: GovernanceAuthedRequest, res: Response) => {
      res.json({ settings: getFounderNotificationSettings(db), smtpConfigured: isSmtpConfigured() });
    }
  );

  router.put(
    '/owner/notification-settings',
    requireRole('owner'),
    (req: GovernanceAuthedRequest, res: Response) => {
      const current = getFounderNotificationSettings(db);
      const nextEmail = String(req.body?.founderEmail || current.founderEmail)
        .trim()
        .toLowerCase();
      if (!isValidEmail(nextEmail)) {
        res.status(400).json({ error: 'Enter a valid Founder notification email address.' });
        return;
      }

      const next: FounderNotificationSettings = {
        founderEmail: nextEmail,
        notifyRegistration:
          req.body?.notifyRegistration !== undefined
            ? Boolean(req.body.notifyRegistration)
            : current.notifyRegistration,
        notifyLogin:
          req.body?.notifyLogin !== undefined ? Boolean(req.body.notifyLogin) : current.notifyLogin,
        notifyManuscriptSubmission:
          req.body?.notifyManuscriptSubmission !== undefined
            ? Boolean(req.body.notifyManuscriptSubmission)
            : current.notifyManuscriptSubmission,
        notifyArticleBlogSubmission:
          req.body?.notifyArticleBlogSubmission !== undefined
            ? Boolean(req.body.notifyArticleBlogSubmission)
            : current.notifyArticleBlogSubmission,
        notifyEditorApplication:
          req.body?.notifyEditorApplication !== undefined
            ? Boolean(req.body.notifyEditorApplication)
            : current.notifyEditorApplication,
        notifyEditorResponsibility:
          req.body?.notifyEditorResponsibility !== undefined
            ? Boolean(req.body.notifyEditorResponsibility)
            : current.notifyEditorResponsibility,
        notifyRevisionResubmission:
          req.body?.notifyRevisionResubmission !== undefined
            ? Boolean(req.body.notifyRevisionResubmission)
            : current.notifyRevisionResubmission,
        notifyEditorialDecisions:
          req.body?.notifyEditorialDecisions !== undefined
            ? Boolean(req.body.notifyEditorialDecisions)
            : current.notifyEditorialDecisions,
        notifyPublishedContentChanges:
          req.body?.notifyPublishedContentChanges !== undefined
            ? Boolean(req.body.notifyPublishedContentChanges)
            : current.notifyPublishedContentChanges,
        notifyAdminActivity:
          req.body?.notifyAdminActivity !== undefined
            ? Boolean(req.body.notifyAdminActivity)
            : current.notifyAdminActivity,
      };

      const nowIso = new Date().toISOString();
      db.prepare(
        `INSERT OR REPLACE INTO founder_notification_settings (
          id, founder_email, notify_registration, notify_login, notify_manuscript_submission,
          notify_article_blog_submission, notify_editor_application, notify_editor_responsibility,
          notify_revision_resubmission, notify_editorial_decisions, notify_published_content_changes,
          notify_admin_activity, updated_at
        ) VALUES ('main', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        next.founderEmail,
        next.notifyRegistration ? 1 : 0,
        next.notifyLogin ? 1 : 0,
        next.notifyManuscriptSubmission ? 1 : 0,
        next.notifyArticleBlogSubmission ? 1 : 0,
        next.notifyEditorApplication ? 1 : 0,
        next.notifyEditorResponsibility ? 1 : 0,
        next.notifyRevisionResubmission ? 1 : 0,
        next.notifyEditorialDecisions ? 1 : 0,
        next.notifyPublishedContentChanges ? 1 : 0,
        next.notifyAdminActivity ? 1 : 0,
        nowIso
      );

      recordAuditLog(db, {
        actorUid: req.authUser!.uid,
        actorName: req.authUser!.displayName,
        actorEmail: req.authUser!.email,
        actorRole: 'owner',
        actionType: 'founder_notification_settings_updated',
        targetType: 'settings',
        targetId: 'founder_notification_settings',
        targetTitle: next.founderEmail,
        details: { ...next },
        ipAddress: req.ip || '',
      });

      res.json({ settings: { ...next, updatedAt: nowIso }, smtpConfigured: isSmtpConfigured() });
    }
  );

  router.get('/owner/audit-logs', requireRole('owner'), (_req: GovernanceAuthedRequest, res: Response) => {
    const logs = (
      db
        .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 300')
        .all() as Record<string, unknown>[]
    ).map(mapAuditLogRow);
    res.json({ logs });
  });

  router.get('/owner/email-logs', requireRole('owner'), (_req: GovernanceAuthedRequest, res: Response) => {
    const logs = (
      db
        .prepare('SELECT * FROM email_dispatch_logs ORDER BY created_at DESC LIMIT 200')
        .all() as Record<string, unknown>[]
    ).map(mapEmailDispatchLogRow);
    res.json({ logs, smtpConfigured: isSmtpConfigured() });
  });
}
