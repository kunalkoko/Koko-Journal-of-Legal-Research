import type { DatabaseSync } from 'node:sqlite';
import type { FounderNotificationSettings } from '../src/utils/journalLogic.ts';
import { generateId, sendTransactionalEmail } from './security.ts';

export type FounderNotificationPreferenceKey =
  | 'notifyRegistration'
  | 'notifyLogin'
  | 'notifyManuscriptSubmission'
  | 'notifyArticleBlogSubmission'
  | 'notifyEditorApplication'
  | 'notifyEditorResponsibility'
  | 'notifyRevisionResubmission'
  | 'notifyEditorialDecisions'
  | 'notifyPublishedContentChanges'
  | 'notifyAdminActivity';

export function getPublicAppBaseUrl(): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  return configured || 'http://localhost:3000';
}

export function formatEmailTimestamp(date = new Date()): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZoneName: 'short',
  }).format(date);
}

export function getFounderNotificationSettings(db: DatabaseSync): FounderNotificationSettings {
  const row = db
    .prepare('SELECT * FROM founder_notification_settings WHERE id = ?')
    .get('main') as Record<string, unknown> | undefined;

  const fallbackEmail = (process.env.OWNER_EMAIL?.trim() || 'kunal2005singhh@gmail.com').toLowerCase();

  if (!row) {
    return {
      founderEmail: fallbackEmail,
      notifyRegistration: true,
      notifyLogin: true,
      notifyManuscriptSubmission: true,
      notifyArticleBlogSubmission: true,
      notifyEditorApplication: true,
      notifyEditorResponsibility: true,
      notifyRevisionResubmission: true,
      notifyEditorialDecisions: true,
      notifyPublishedContentChanges: true,
      notifyAdminActivity: true,
    };
  }

  return {
    founderEmail: String(row.founder_email || fallbackEmail).toLowerCase(),
    notifyRegistration: Boolean(row.notify_registration),
    notifyLogin: Boolean(row.notify_login),
    notifyManuscriptSubmission: Boolean(row.notify_manuscript_submission),
    notifyArticleBlogSubmission: Boolean(row.notify_article_blog_submission),
    notifyEditorApplication: Boolean(row.notify_editor_application),
    notifyEditorResponsibility: Boolean(row.notify_editor_responsibility),
    notifyRevisionResubmission: Boolean(row.notify_revision_resubmission),
    notifyEditorialDecisions: Boolean(row.notify_editorial_decisions),
    notifyPublishedContentChanges: Boolean(row.notify_published_content_changes),
    notifyAdminActivity: Boolean(row.notify_admin_activity),
    updatedAt: String(row.updated_at || ''),
  };
}

export function recordAuditLog(
  db: DatabaseSync,
  params: {
    actorUid?: string;
    actorName?: string;
    actorEmail?: string;
    actorRole?: string;
    actionType: string;
    targetType?: string;
    targetId?: string;
    targetTitle?: string;
    details?: Record<string, unknown>;
    ipAddress?: string;
  }
): string {
  const id = generateId('aud');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO audit_logs (
      id, actor_uid, actor_name, actor_email, actor_role,
      action_type, target_type, target_id, target_title, details_json, ip_address, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    (params.actorUid || '').slice(0, 128),
    (params.actorName || '').slice(0, 160),
    (params.actorEmail || '').slice(0, 200),
    (params.actorRole || '').slice(0, 64),
    params.actionType.slice(0, 120),
    (params.targetType || '').slice(0, 80),
    (params.targetId || '').slice(0, 128),
    (params.targetTitle || '').slice(0, 320),
    JSON.stringify(params.details || {}),
    (params.ipAddress || '').slice(0, 64),
    now
  );
  return id;
}

export async function dispatchEmailWithLog(
  db: DatabaseSync,
  params: {
    to: string;
    recipientRole: string;
    templateType: string;
    subject: string;
    text: string;
    replyTo?: string;
  }
): Promise<{ sent: boolean; smtpConfigured: boolean; logId: string; error?: string }> {
  const result = await sendTransactionalEmail({
    to: params.to,
    subject: params.subject,
    text: params.text,
    replyTo: params.replyTo,
  });

  const logId = generateId('eml');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO email_dispatch_logs (
      id, recipient_email, recipient_role, template_type, subject, body,
      smtp_sent, smtp_configured, error_message, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    logId,
    params.to.trim().toLowerCase(),
    params.recipientRole,
    params.templateType,
    params.subject.slice(0, 260),
    params.text.slice(0, 8000),
    result.sent ? 1 : 0,
    result.smtpConfigured ? 1 : 0,
    (result.error || '').slice(0, 500),
    now
  );

  return {
    sent: result.sent,
    smtpConfigured: result.smtpConfigured,
    logId,
    error: result.error,
  };
}

export async function notifyFounderActivity(
  db: DatabaseSync,
  params: {
    preferenceKey: FounderNotificationPreferenceKey;
    activityType: string;
    userName: string;
    userEmail: string;
    itemTitle?: string;
    trackingRef?: string;
    summaryNote?: string;
    dashboardHash?: string;
  }
): Promise<{ skipped?: boolean; sent: boolean; smtpConfigured: boolean }> {
  const prefs = getFounderNotificationSettings(db);
  if (!prefs[params.preferenceKey]) {
    return { skipped: true, sent: false, smtpConfigured: false };
  }

  const timestamp = formatEmailTimestamp();
  const baseUrl = getPublicAppBaseUrl();
  const dashboardUrl = `${baseUrl}/${params.dashboardHash || '#/portal'}`;

  const lines = [
    'JURISNOVA LAW REVIEW (JNLR) — FOUNDER ACTIVITY NOTIFICATION',
    '============================================================',
    `Activity Type : ${params.activityType}`,
    `User Name     : ${params.userName || 'Registered User'}`,
    `User Email    : ${params.userEmail || 'N/A'}`,
    `Date & Time   : ${timestamp}`,
  ];
  if (params.itemTitle) {
    lines.push(`Title / Item  : ${params.itemTitle}`);
  }
  if (params.trackingRef) {
    lines.push(`Reference ID  : ${params.trackingRef}`);
  }
  if (params.summaryNote) {
    lines.push('', 'Details:', params.summaryNote);
  }
  lines.push(
    '',
    `Secure Dashboard Link: ${dashboardUrl}`,
    '',
    '— JurisNova Law Review (JNLR) | Koko Legal Publications'
  );

  const subject = `[JNLR Founder Alert] ${params.activityType}${
    params.itemTitle ? ` — ${params.itemTitle.slice(0, 80)}` : ''
  }`;

  const res = await dispatchEmailWithLog(db, {
    to: prefs.founderEmail,
    recipientRole: 'owner',
    templateType: `founder_${params.preferenceKey}`,
    subject,
    text: lines.join('\n'),
    replyTo: params.userEmail || undefined,
  });

  return { sent: res.sent, smtpConfigured: res.smtpConfigured };
}

// ============================================================================
// Automated User-Facing Email Templates (All 10 Required Templates)
// ============================================================================

export function buildRegistrationWelcomeEmail(params: {
  userName: string;
  userEmail: string;
  roleLabel?: string;
}): { subject: string; text: string } {
  const baseUrl = getPublicAppBaseUrl();
  return {
    subject: 'Welcome to JurisNova Law Review (JNLR) — Account Registered',
    text: [
      `Dear ${params.userName || 'Scholar'},`,
      '',
      'Your account on JurisNova Law Review (JNLR), published by Koko Legal Publications, has been registered successfully.',
      '',
      `Registered Email : ${params.userEmail}`,
      `Account Role     : ${params.roleLabel || 'Author'}`,
      `Registered On    : ${formatEmailTimestamp()}`,
      '',
      `Access your personal Author Dashboard to submit manuscripts and track peer-review updates: ${baseUrl}/#/portal`,
      '',
      'Warm regards,',
      'Editorial Office — JurisNova Law Review (JNLR)',
      'Koko Legal Publications | Advancing Law. Shaping Tomorrow.',
    ].join('\n'),
  };
}

export function buildAccountActivationEmail(params: {
  userName: string;
  userEmail: string;
  roleLabel: string;
  permissionsSummary?: string;
}): { subject: string; text: string } {
  const baseUrl = getPublicAppBaseUrl();
  return {
    subject: `JurisNova Law Review (JNLR) — ${params.roleLabel} Account Activated`,
    text: [
      `Dear ${params.userName},`,
      '',
      `Your ${params.roleLabel} account on JurisNova Law Review (JNLR) has been activated.`,
      '',
      `Account Email : ${params.userEmail}`,
      `Assigned Role : ${params.roleLabel}`,
      ...(params.permissionsSummary ? [`Permissions   : ${params.permissionsSummary}`] : []),
      `Activated On  : ${formatEmailTimestamp()}`,
      '',
      `Sign in to your dashboard: ${baseUrl}/#/portal`,
      '',
      'Warm regards,',
      'Kunal Koko — Founder & Publisher',
      'JurisNova Law Review (JNLR) | Koko Legal Publications',
    ].join('\n'),
  };
}

export function buildLoginNotificationEmail(params: {
  userName: string;
  userEmail: string;
  roleLabel: string;
}): { subject: string; text: string } {
  const baseUrl = getPublicAppBaseUrl();
  return {
    subject: 'JurisNova Law Review (JNLR) — New Account Sign-In Notice',
    text: [
      `Dear ${params.userName},`,
      '',
      'A successful sign-in to your JurisNova Law Review (JNLR) account was recorded.',
      '',
      `Account Email : ${params.userEmail}`,
      `Account Role  : ${params.roleLabel}`,
      `Date & Time   : ${formatEmailTimestamp()}`,
      '',
      `Dashboard: ${baseUrl}/#/portal`,
      'If you did not authorize this sign-in, please reset your password immediately or contact the Editorial Office.',
      '',
      'JurisNova Law Review (JNLR) | Koko Legal Publications',
    ].join('\n'),
  };
}

export function buildManuscriptSubmissionEmail(params: {
  authorName: string;
  title: string;
  trackingId: string;
  submissionType: string;
}): { subject: string; text: string } {
  const baseUrl = getPublicAppBaseUrl();
  const trackLabel = params.submissionType === 'legal_article' ? 'Legal Article' : 'Research Paper';
  return {
    subject: `[JNLR ${params.trackingId}] ${trackLabel} Submission Confirmed`,
    text: [
      `Dear ${params.authorName},`,
      '',
      `Thank you for submitting your ${trackLabel.toLowerCase()} to JurisNova Law Review (JNLR).`,
      '',
      `Title       : ${params.title}`,
      `Tracking ID : ${params.trackingId}`,
      `Track       : ${trackLabel}`,
      `Submitted   : ${formatEmailTimestamp()}`,
      'Status      : Submitted (Awaiting Initial Screening)',
      '',
      `Track editorial progress in your Author Dashboard: ${baseUrl}/#/portal`,
      '',
      'Editorial Office — JurisNova Law Review (JNLR)',
      'Koko Legal Publications',
    ].join('\n'),
  };
}

export function buildEditorialApplicationReceivedEmail(params: {
  applicantName: string;
  requestedRole: string;
  trackingRef: string;
}): { subject: string; text: string } {
  const baseUrl = getPublicAppBaseUrl();
  return {
    subject: `[JNLR ${params.trackingRef}] Editorial Position Application Received`,
    text: [
      `Dear ${params.applicantName},`,
      '',
      'We have received your application to join the JurisNova Law Review (JNLR) Editorial Team.',
      '',
      `Application Reference : ${params.trackingRef}`,
      `Position Applied For  : ${params.requestedRole}`,
      `Submitted On          : ${formatEmailTimestamp()}`,
      'Current Status        : Pending Founder Review',
      '',
      `Track your application status at any time: ${baseUrl}/#/apply-editor`,
      '',
      'Thank you for your interest in JurisNova Law Review.',
      'Kunal Koko — Founder & Publisher | Koko Legal Publications',
    ].join('\n'),
  };
}

export function buildEditorialApplicationDecisionEmail(params: {
  applicantName: string;
  trackingRef: string;
  decision: 'Approved' | 'Rejected' | 'More Info Requested' | 'Revoked';
  assignedRoleLabel?: string;
  permissionsSummary?: string;
  reviewNote?: string;
  activationToken?: string;
}): { subject: string; text: string } {
  const baseUrl = getPublicAppBaseUrl();
  const activationLink = params.activationToken
    ? `${baseUrl}/#/activate-editor?token=${encodeURIComponent(params.activationToken)}`
    : '';

  if (params.decision === 'Approved') {
    return {
      subject: `[JNLR ${params.trackingRef}] Editorial Application Approved — Activate Your Account`,
      text: [
        `Dear ${params.applicantName},`,
        '',
        'Congratulations! The Founder & Publisher of JurisNova Law Review (JNLR) has approved your editorial application.',
        '',
        `Application Reference : ${params.trackingRef}`,
        `Assigned Role         : ${params.assignedRoleLabel || 'Editor'}`,
        ...(params.permissionsSummary ? [`Assigned Permissions  : ${params.permissionsSummary}`] : []),
        ...(params.reviewNote ? [`Founder Note          : ${params.reviewNote}`] : []),
        '',
        'Your Editor account will become active only after you complete secure account activation using the private one-time invitation link below (valid for 72 hours):',
        '',
        activationLink,
        '',
        'Welcome to the JurisNova Law Review Editorial Team.',
        'Kunal Koko — Founder & Publisher | Koko Legal Publications',
      ].join('\n'),
    };
  }

  if (params.decision === 'More Info Requested') {
    return {
      subject: `[JNLR ${params.trackingRef}] Additional Information Requested — Editorial Application`,
      text: [
        `Dear ${params.applicantName},`,
        '',
        'Thank you for applying to the JurisNova Law Review (JNLR) Editorial Team. The Founder has requested additional information regarding your application.',
        '',
        `Application Reference : ${params.trackingRef}`,
        `Founder Message       : ${params.reviewNote || 'Please provide additional academic or editorial details via the Contact page or by replying to this email.'}`,
        '',
        `Track your status: ${baseUrl}/#/apply-editor`,
        '',
        'Kunal Koko — Founder & Publisher | JurisNova Law Review (JNLR)',
      ].join('\n'),
    };
  }

  return {
    subject: `[JNLR ${params.trackingRef}] Update on Your Editorial Application`,
    text: [
      `Dear ${params.applicantName},`,
      '',
      params.decision === 'Revoked'
        ? 'Your editorial portal permissions on JurisNova Law Review (JNLR) have been revoked by the Founder.'
        : 'Thank you for your interest in JurisNova Law Review (JNLR). After careful review, we are unable to approve your editorial application at this time.',
      '',
      `Application Reference : ${params.trackingRef}`,
      ...(params.reviewNote ? [`Note                  : ${params.reviewNote}`] : []),
      '',
      'We sincerely appreciate your scholarly engagement with JurisNova Law Review.',
      'Kunal Koko — Founder & Publisher | Koko Legal Publications',
    ].join('\n'),
  };
}

export function buildRevisionRequestEmail(params: {
  authorName: string;
  title: string;
  trackingId: string;
  notes: string;
}): { subject: string; text: string } {
  const baseUrl = getPublicAppBaseUrl();
  return {
    subject: `[JNLR ${params.trackingId}] Revision Requested for Your Submission`,
    text: [
      `Dear ${params.authorName},`,
      '',
      `The JurisNova Law Review (JNLR) editorial desk has requested revisions for your submission "${params.title}" (${params.trackingId}).`,
      '',
      'Editorial & Revision Notes:',
      params.notes || 'Please review editorial comments inside your Author Dashboard and upload a revised manuscript.',
      '',
      `Upload your revised manuscript in your Author Dashboard: ${baseUrl}/#/portal`,
      '',
      'Editorial Office — JurisNova Law Review (JNLR)',
    ].join('\n'),
  };
}

export function buildEditorialDecisionEmail(params: {
  authorName: string;
  title: string;
  trackingId: string;
  decisionLabel: string;
  notes?: string;
}): { subject: string; text: string } {
  const baseUrl = getPublicAppBaseUrl();
  return {
    subject: `[JNLR ${params.trackingId}] Editorial Decision: ${params.decisionLabel}`,
    text: [
      `Dear ${params.authorName},`,
      '',
      `An editorial decision has been recorded for your submission "${params.title}" (${params.trackingId}).`,
      '',
      `Decision  : ${params.decisionLabel}`,
      `Date/Time : ${formatEmailTimestamp()}`,
      ...(params.notes ? ['', 'Editorial Notes:', params.notes] : []),
      '',
      `View details in your Author Dashboard: ${baseUrl}/#/portal`,
      '',
      'Editorial Office — JurisNova Law Review (JNLR) | Koko Legal Publications',
    ].join('\n'),
  };
}

export function buildFinalPublicationEmail(params: {
  authorName: string;
  title: string;
  trackingId?: string;
  publicationId?: string;
  scheduledFor?: string;
}): { subject: string; text: string } {
  const baseUrl = getPublicAppBaseUrl();
  const isScheduled = Boolean(params.scheduledFor);
  const paperLink = params.publicationId
    ? `${baseUrl}/#/paper-detail?paper=${encodeURIComponent(params.publicationId)}`
    : `${baseUrl}/#/published-papers`;

  return {
    subject: isScheduled
      ? `[JNLR] Approved & Scheduled for Publication — ${params.title.slice(0, 80)}`
      : `[JNLR] Published Live — ${params.title.slice(0, 80)}`,
    text: [
      `Dear ${params.authorName},`,
      '',
      isScheduled
        ? `Your work "${params.title}" has received Founder Final Approval and is scheduled for publication on ${params.scheduledFor}.`
        : `Congratulations! Your work "${params.title}" has received Founder Final Approval and is now published live on JurisNova Law Review (JNLR).`,
      '',
      ...(params.trackingId ? [`Tracking ID : ${params.trackingId}`] : []),
      `Timestamp   : ${formatEmailTimestamp()}`,
      `Link        : ${paperLink}`,
      '',
      'Warm regards,',
      'Kunal Koko — Founder & Publisher',
      'JurisNova Law Review (JNLR) | Koko Legal Publications',
    ].join('\n'),
  };
}

export function buildAccountSecurityNoticeEmail(params: {
  userName: string;
  userEmail: string;
  actionSummary: string;
  details?: string;
}): { subject: string; text: string } {
  return {
    subject: `JurisNova Law Review (JNLR) — Account & Security Notification`,
    text: [
      `Dear ${params.userName},`,
      '',
      `This is an automated security and account update for your JurisNova Law Review (JNLR) account (${params.userEmail}).`,
      '',
      `Update    : ${params.actionSummary}`,
      ...(params.details ? [`Details   : ${params.details}`] : []),
      `Date/Time : ${formatEmailTimestamp()}`,
      '',
      'If you have questions, please contact the JurisNova Law Review Editorial Office.',
      'Koko Legal Publications',
    ].join('\n'),
  };
}
