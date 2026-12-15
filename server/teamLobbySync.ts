import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  EDITOR_PERMISSION_LABELS,
  type EditorPermission,
} from '../src/utils/journalLogic.ts';

export type TeamMemberRole = 'managing_editor' | 'editor' | 'reviewer';

export interface TeamLobbySyncInput {
  userUid?: string;
  email: string;
  name: string;
  role: TeamMemberRole;
  permissions?: EditorPermission[];
  designation?: string;
  affiliation?: string;
  qualifications?: string;
  experience?: string;
  statement?: string;
  bio?: string;
  expertise?: string[];
  profileUrl?: string;
}

function resolveSectionAndRoleTitle(
  role: TeamMemberRole,
  permissions: EditorPermission[] = [],
  designation = ''
): { section: 'Leadership' | 'Editorial Board' | 'Peer Review Panel'; roleTitle: string; defaultOrder: number } {
  if (role === 'managing_editor') {
    return {
      section: 'Leadership',
      roleTitle: designation ? `Managing Editor · ${designation}` : 'Managing Editor',
      defaultOrder: 2,
    };
  }

  if (role === 'reviewer') {
    return {
      section: 'Peer Review Panel',
      roleTitle: designation ? `Peer Reviewer · ${designation}` : 'Peer Reviewer',
      defaultOrder: 20,
    };
  }

  // Editor — surface their specific assigned job scope cleanly
  const specificTrackPerms = permissions.filter(
    (p) =>
      p === 'research_paper_editor' ||
      p === 'legal_article_editor' ||
      p === 'blog_editor'
  );

  let baseTitle = 'Editor';
  if (specificTrackPerms.length === 1) {
    baseTitle = EDITOR_PERMISSION_LABELS[specificTrackPerms[0]];
  } else if (specificTrackPerms.length === 2) {
    baseTitle = specificTrackPerms
      .map((p) => EDITOR_PERMISSION_LABELS[p].replace(/\s+Editor$/, ''))
      .join(' & ') + ' Editor';
  } else if (specificTrackPerms.length >= 3) {
    baseTitle = 'Senior Editorial Board Member';
  }

  return {
    section: 'Editorial Board',
    roleTitle: designation ? `${baseTitle} · ${designation}` : baseTitle,
    defaultOrder: 10,
  };
}

export function buildEditorTeamBio(params: {
  bio?: string;
  qualifications?: string;
  experience?: string;
  statement?: string;
  designation?: string;
  affiliation?: string;
  expertise?: string[];
}): string {
  const directBio = (params.bio || '').trim();
  if (directBio.length >= 15) {
    return directBio.slice(0, 2000);
  }

  const parts: string[] = [];
  if (params.qualifications?.trim()) {
    parts.push(`Qualifications: ${params.qualifications.trim()}.`);
  }
  if (params.experience?.trim()) {
    parts.push(params.experience.trim());
  }
  if (params.statement?.trim()) {
    parts.push(params.statement.trim());
  }
  if (parts.length === 0) {
    const fallbackBits = [
      params.designation?.trim(),
      params.affiliation?.trim(),
      params.expertise && params.expertise.length > 0
        ? `Specialising in ${params.expertise.join(', ')}`
        : '',
    ].filter(Boolean);
    if (fallbackBits.length > 0) {
      parts.push(fallbackBits.join(' · ') + '.');
    }
  }

  return parts.join(' ').trim().slice(0, 2000);
}

/**
 * Automatically adds or updates an approved editor/reviewer's public profile & bio
 * inside `board_members` (the website's Editorial Board & Team Member Lobby).
 * Deduplicates safely by `user_uid` or `source_email` without touching manual entries.
 */
export function upsertTeamLobbyMember(db: DatabaseSync, input: TeamLobbySyncInput): string {
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanUid = (input.userUid || '').trim();
  const cleanName = input.name.trim().slice(0, 160) || cleanEmail;
  const cleanAffiliation = (input.affiliation || '').trim().slice(0, 240);
  const cleanQualifications = (input.qualifications || '').trim().slice(0, 240);
  const cleanProfileUrl = (input.profileUrl || '').trim().slice(0, 300);
  const cleanExpertise = (input.expertise || [])
    .map((s) => String(s).trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 10);

  const { section, roleTitle, defaultOrder } = resolveSectionAndRoleTitle(
    input.role,
    input.permissions || [],
    (input.designation || '').trim().slice(0, 100)
  );

  const builtBio = buildEditorTeamBio({
    bio: input.bio,
    qualifications: cleanQualifications,
    experience: input.experience,
    statement: input.statement,
    designation: input.designation,
    affiliation: cleanAffiliation,
    expertise: cleanExpertise,
  });

  const nowIso = new Date().toISOString();

  // Look up existing auto-synced board entry by user_uid or source_email
  let existing: Record<string, unknown> | undefined;
  if (cleanUid) {
    existing = db
      .prepare('SELECT * FROM board_members WHERE user_uid = ? LIMIT 1')
      .get(cleanUid) as Record<string, unknown> | undefined;
  }
  if (!existing && cleanEmail) {
    existing = db
      .prepare('SELECT * FROM board_members WHERE source_email = ? COLLATE NOCASE LIMIT 1')
      .get(cleanEmail) as Record<string, unknown> | undefined;
  }

  if (existing) {
    const id = String(existing.id);
    const mergedUid = cleanUid || String(existing.user_uid || '');
    const mergedEmail = cleanEmail || String(existing.source_email || '');
    const mergedAffiliation = cleanAffiliation || String(existing.affiliation || '');
    const mergedQualifications = cleanQualifications || String(existing.qualifications || '');
    const mergedProfileUrl = cleanProfileUrl || String(existing.profile_url || '');
    const mergedBio = builtBio || String(existing.bio || '');
    const mergedExpertiseJson =
      cleanExpertise.length > 0
        ? JSON.stringify(cleanExpertise)
        : String(existing.expertise_json || '[]');

    db.prepare(
      `UPDATE board_members
       SET name = ?, role_title = ?, section = ?, affiliation = ?, bio = ?,
           user_uid = ?, source_email = ?, expertise_json = ?, qualifications = ?, profile_url = ?,
           updated_at = ?
       WHERE id = ?`
    ).run(
      cleanName,
      roleTitle.slice(0, 160),
      section,
      mergedAffiliation,
      mergedBio,
      mergedUid,
      mergedEmail,
      mergedExpertiseJson,
      mergedQualifications,
      mergedProfileUrl,
      nowIso,
      id
    );
    return id;
  }

  const id = `brd_${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(
    `INSERT INTO board_members (
       id, name, role_title, section, affiliation, bio, display_order,
       user_uid, source_email, expertise_json, qualifications, profile_url,
       created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    cleanName,
    roleTitle.slice(0, 160),
    section,
    cleanAffiliation,
    builtBio,
    defaultOrder,
    cleanUid,
    cleanEmail,
    JSON.stringify(cleanExpertise),
    cleanQualifications,
    cleanProfileUrl,
    nowIso,
    nowIso
  );

  return id;
}

/**
 * Removes an auto-synced editor/reviewer from the public Team Member Lobby when
 * revoked, demoted to author, suspended, or deactivated.
 */
export function removeTeamLobbyMember(
  db: DatabaseSync,
  target: { userUid?: string; email?: string }
): void {
  const cleanUid = (target.userUid || '').trim();
  const cleanEmail = (target.email || '').trim().toLowerCase();

  if (cleanUid) {
    db.prepare('DELETE FROM board_members WHERE user_uid = ?').run(cleanUid);
  }
  if (cleanEmail) {
    db.prepare('DELETE FROM board_members WHERE source_email = ? COLLATE NOCASE').run(cleanEmail);
  }
}
