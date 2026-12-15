import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_JOURNAL_SETTINGS } from '../src/data/journalContent.ts';

export type ServerUserRole = 'author' | 'reviewer' | 'editor' | 'managing_editor' | 'owner';

export interface DbContext {
  db: DatabaseSync;
  dbPath: string;
  uploadsDir: string;
}

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), 'data');
const DEFAULT_DB_PATH = path.join(DEFAULT_DATA_DIR, 'jurisnova.db');
const DEFAULT_UPLOADS_DIR = path.join(DEFAULT_DATA_DIR, 'uploads');

export function ensureDirectory(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function getColumnNames(db: DatabaseSync, tableName: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  return new Set(rows.map((r) => r.name));
}

function addColumnIfMissing(
  db: DatabaseSync,
  tableName: string,
  columnName: string,
  columnSql: string
): void {
  const cols = getColumnNames(db, tableName);
  if (!cols.has(columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnSql};`);
  }
}

function tableSqlContains(db: DatabaseSync, tableName: string, needle: string): boolean {
  const row = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(tableName) as { sql?: string } | undefined;
  return Boolean(row?.sql && row.sql.includes(needle));
}

export function createDatabase(
  dbPath = DEFAULT_DB_PATH,
  uploadsDir = DEFAULT_UPLOADS_DIR
): DbContext {
  if (dbPath !== ':memory:') {
    ensureDirectory(path.dirname(dbPath));
  }
  ensureDirectory(uploadsDir);

  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      uid TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      display_name TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL DEFAULT '',
      email_verified INTEGER NOT NULL DEFAULT 0,
      role TEXT NOT NULL DEFAULT 'author' CHECK(role IN ('author', 'reviewer', 'editor', 'managing_editor', 'owner')),
      editor_permissions_json TEXT NOT NULL DEFAULT '[]',
      account_status TEXT NOT NULL DEFAULT 'active' CHECK(account_status IN ('active', 'suspended', 'deactivated')),
      affiliation TEXT NOT NULL DEFAULT '',
      designation TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      orcid_url TEXT NOT NULL DEFAULT '',
      research_interests_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_uid TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_uid) REFERENCES users(uid) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_uid ON sessions(user_uid);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS email_tokens (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL COLLATE NOCASE,
      purpose TEXT NOT NULL CHECK(purpose IN ('auth_otp', 'password_reset')),
      code_hash TEXT NOT NULL,
      pending_name TEXT NOT NULL DEFAULT '',
      pending_bio TEXT NOT NULL DEFAULT '',
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_email_tokens_lookup ON email_tokens(email, purpose, used);

    CREATE TABLE IF NOT EXISTS staff (
      uid TEXT PRIMARY KEY,
      display_name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL CHECK(role IN ('managing_editor', 'editor', 'reviewer')),
      expertise_json TEXT NOT NULL DEFAULT '[]',
      permissions_json TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (uid) REFERENCES users(uid) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS journal_settings (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS board_members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role_title TEXT NOT NULL,
      section TEXT NOT NULL,
      affiliation TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 1,
      user_uid TEXT NOT NULL DEFAULT '',
      source_email TEXT NOT NULL DEFAULT '',
      expertise_json TEXT NOT NULL DEFAULT '[]',
      qualifications TEXT NOT NULL DEFAULT '',
      profile_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS issues (
      id TEXT PRIMARY KEY,
      volume INTEGER NOT NULL,
      issue_number INTEGER NOT NULL,
      year INTEGER NOT NULL,
      period TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'current',
      published_date TEXT NOT NULL DEFAULT '',
      editorial_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS publications (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      publication_type TEXT NOT NULL,
      authors_json TEXT NOT NULL DEFAULT '[]',
      affiliations_json TEXT NOT NULL DEFAULT '[]',
      author_bio TEXT NOT NULL DEFAULT '',
      abstract TEXT NOT NULL,
      keywords_json TEXT NOT NULL DEFAULT '[]',
      category TEXT NOT NULL,
      issue_id TEXT NOT NULL DEFAULT '',
      volume INTEGER NOT NULL DEFAULT 0,
      issue_number INTEGER NOT NULL DEFAULT 0,
      page_range TEXT NOT NULL DEFAULT '',
      publication_date TEXT NOT NULL DEFAULT '',
      doi TEXT NOT NULL DEFAULT '',
      body_text TEXT NOT NULL DEFAULT '',
      manuscript_id TEXT NOT NULL DEFAULT '',
      uploaded_file_name TEXT NOT NULL DEFAULT '',
      stored_file_name TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS blog_posts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      post_type TEXT NOT NULL,
      category TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_uid TEXT NOT NULL,
      summary TEXT NOT NULL,
      content TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      publish_date TEXT NOT NULL,
      source_or_citation TEXT NOT NULL DEFAULT '',
      featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Draft',
      assigned_editor_uid TEXT NOT NULL DEFAULT '',
      editor_recommendation TEXT NOT NULL DEFAULT '',
      editor_comments TEXT NOT NULL DEFAULT '',
      founder_notes TEXT NOT NULL DEFAULT '',
      scheduled_publish_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS manuscripts (
      id TEXT PRIMARY KEY,
      tracking_id TEXT NOT NULL UNIQUE,
      author_uid TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_email TEXT NOT NULL,
      affiliation TEXT NOT NULL DEFAULT '',
      designation TEXT NOT NULL DEFAULT '',
      co_authors TEXT NOT NULL DEFAULT '',
      author_bio TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      abstract TEXT NOT NULL,
      keywords_json TEXT NOT NULL DEFAULT '[]',
      category TEXT NOT NULL,
      submission_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      stored_file_name TEXT NOT NULL DEFAULT '',
      manuscript_content_text TEXT NOT NULL DEFAULT '',
      originality_declared INTEGER NOT NULL DEFAULT 1,
      copyright_consent INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'Submitted',
      approval_stage TEXT NOT NULL DEFAULT 'Submitted',
      assigned_editor_uid TEXT NOT NULL DEFAULT '',
      editor_accepted_responsibility INTEGER NOT NULL DEFAULT 0,
      editor_recommendation TEXT NOT NULL DEFAULT '',
      editor_comments TEXT NOT NULL DEFAULT '',
      scheduled_publish_at TEXT NOT NULL DEFAULT '',
      editorial_notes TEXT NOT NULL DEFAULT '',
      assigned_reviewer_uids_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_manuscripts_author_uid ON manuscripts(author_uid);

    CREATE TABLE IF NOT EXISTS blind_reviews (
      id TEXT PRIMARY KEY,
      manuscript_id TEXT NOT NULL,
      tracking_id TEXT NOT NULL,
      reviewer_uid TEXT NOT NULL,
      blind_title TEXT NOT NULL,
      blind_abstract TEXT NOT NULL,
      blind_keywords_json TEXT NOT NULL DEFAULT '[]',
      category TEXT NOT NULL,
      blind_content_text TEXT NOT NULL DEFAULT '',
      blind_file_name TEXT NOT NULL DEFAULT '',
      review_status TEXT NOT NULL DEFAULT 'Assigned',
      recommendation TEXT NOT NULL DEFAULT 'Pending',
      comments_for_author TEXT NOT NULL DEFAULT '',
      confidential_comments_for_editor TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_blind_reviews_reviewer ON blind_reviews(reviewer_uid);

    CREATE TABLE IF NOT EXISTS manuscript_messages (
      id TEXT PRIMARY KEY,
      manuscript_id TEXT NOT NULL,
      tracking_id TEXT NOT NULL,
      author_uid TEXT NOT NULL,
      sender_uid TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      sender_label TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_messages_author_uid ON manuscript_messages(author_uid);

    CREATE TABLE IF NOT EXISTS email_notifications (
      id TEXT PRIMARY KEY,
      recipient_uid TEXT NOT NULL,
      recipient_email TEXT NOT NULL,
      tracking_id TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      event_type TEXT NOT NULL,
      sent_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON email_notifications(recipient_uid);

    CREATE TABLE IF NOT EXISTS editor_access_requests (
      id TEXT PRIMARY KEY,
      tracking_ref TEXT NOT NULL DEFAULT '',
      uid TEXT NOT NULL,
      applicant_name TEXT NOT NULL,
      applicant_email TEXT NOT NULL,
      affiliation TEXT NOT NULL DEFAULT '',
      designation TEXT NOT NULL DEFAULT '',
      qualifications TEXT NOT NULL DEFAULT '',
      experience TEXT NOT NULL DEFAULT '',
      requested_role TEXT NOT NULL,
      expertise_json TEXT NOT NULL DEFAULT '[]',
      statement TEXT NOT NULL,
      cv_file_name TEXT NOT NULL DEFAULT '',
      cv_stored_file_name TEXT NOT NULL DEFAULT '',
      cv_file_size_bytes INTEGER NOT NULL DEFAULT 0,
      assigned_permissions_json TEXT NOT NULL DEFAULT '[]',
      activation_token_hash TEXT NOT NULL DEFAULT '',
      activation_expires_at INTEGER NOT NULL DEFAULT 0,
      activated_at TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending',
      reviewed_by_email TEXT NOT NULL DEFAULT '',
      review_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contact_inquiries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      inquiry_type TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'New',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS visibility_orders (
      id TEXT PRIMARY KEY,
      order_ref TEXT NOT NULL UNIQUE,
      user_uid TEXT NOT NULL DEFAULT 'guest',
      author_name TEXT NOT NULL,
      author_email TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      paper_title TEXT NOT NULL,
      abstract TEXT NOT NULL,
      pdf_file_name TEXT NOT NULL,
      pdf_file_size_bytes INTEGER NOT NULL DEFAULT 0,
      stored_pdf_name TEXT NOT NULL DEFAULT '',
      preferred_platforms_json TEXT NOT NULL DEFAULT '[]',
      author_consent INTEGER NOT NULL DEFAULT 1,
      payment_confirmed INTEGER NOT NULL DEFAULT 1,
      payment_reference TEXT NOT NULL,
      service_fee_inr INTEGER NOT NULL DEFAULT 399,
      payment_status TEXT NOT NULL DEFAULT 'Pending Verification',
      completion_status TEXT NOT NULL DEFAULT 'Received',
      platform_links TEXT NOT NULL DEFAULT '',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      subscribed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_uid TEXT NOT NULL DEFAULT '',
      actor_name TEXT NOT NULL DEFAULT '',
      actor_email TEXT NOT NULL DEFAULT '',
      actor_role TEXT NOT NULL DEFAULT '',
      action_type TEXT NOT NULL,
      target_type TEXT NOT NULL DEFAULT '',
      target_id TEXT NOT NULL DEFAULT '',
      target_title TEXT NOT NULL DEFAULT '',
      details_json TEXT NOT NULL DEFAULT '{}',
      ip_address TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_uid);

    CREATE TABLE IF NOT EXISTS founder_notification_settings (
      id TEXT PRIMARY KEY,
      founder_email TEXT NOT NULL,
      notify_registration INTEGER NOT NULL DEFAULT 1,
      notify_login INTEGER NOT NULL DEFAULT 1,
      notify_manuscript_submission INTEGER NOT NULL DEFAULT 1,
      notify_article_blog_submission INTEGER NOT NULL DEFAULT 1,
      notify_editor_application INTEGER NOT NULL DEFAULT 1,
      notify_editor_responsibility INTEGER NOT NULL DEFAULT 1,
      notify_revision_resubmission INTEGER NOT NULL DEFAULT 1,
      notify_editorial_decisions INTEGER NOT NULL DEFAULT 1,
      notify_published_content_changes INTEGER NOT NULL DEFAULT 1,
      notify_admin_activity INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_dispatch_logs (
      id TEXT PRIMARY KEY,
      recipient_email TEXT NOT NULL,
      recipient_role TEXT NOT NULL DEFAULT '',
      template_type TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      smtp_sent INTEGER NOT NULL DEFAULT 0,
      smtp_configured INTEGER NOT NULL DEFAULT 0,
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_email_dispatch_created ON email_dispatch_logs(created_at);

    CREATE TABLE IF NOT EXISTS website_announcements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link_route TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Draft',
      scheduled_publish_at TEXT NOT NULL DEFAULT '',
      created_by_uid TEXT NOT NULL DEFAULT '',
      created_by_name TEXT NOT NULL DEFAULT '',
      approved_by_email TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Backward-compatible schema migrations for pre-existing jurisnova.db files
  // 1. Upgrade users CHECK constraint if created before managing_editor support
  if (!tableSqlContains(db, 'users', 'managing_editor')) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec(`
      CREATE TABLE users_new (
        uid TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        display_name TEXT NOT NULL DEFAULT '',
        password_hash TEXT NOT NULL DEFAULT '',
        email_verified INTEGER NOT NULL DEFAULT 0,
        role TEXT NOT NULL DEFAULT 'author' CHECK(role IN ('author', 'reviewer', 'editor', 'managing_editor', 'owner')),
        editor_permissions_json TEXT NOT NULL DEFAULT '[]',
        account_status TEXT NOT NULL DEFAULT 'active' CHECK(account_status IN ('active', 'suspended', 'deactivated')),
        affiliation TEXT NOT NULL DEFAULT '',
        designation TEXT NOT NULL DEFAULT '',
        bio TEXT NOT NULL DEFAULT '',
        orcid_url TEXT NOT NULL DEFAULT '',
        research_interests_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      INSERT INTO users_new (
        uid, email, display_name, password_hash, email_verified, role,
        editor_permissions_json, account_status,
        affiliation, designation, bio, orcid_url, research_interests_json, created_at, updated_at
      )
      SELECT
        uid, email, display_name, password_hash, email_verified, role,
        '[]', 'active',
        affiliation, designation, bio, orcid_url, research_interests_json, created_at, updated_at
      FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
    `);
    db.exec('PRAGMA foreign_keys = ON;');
  } else {
    addColumnIfMissing(db, 'users', 'editor_permissions_json', "TEXT NOT NULL DEFAULT '[]'");
    addColumnIfMissing(db, 'users', 'account_status', "TEXT NOT NULL DEFAULT 'active'");
  }

  // 2. Upgrade staff CHECK constraint if created before managing_editor support
  if (!tableSqlContains(db, 'staff', 'managing_editor')) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec(`
      CREATE TABLE staff_new (
        uid TEXT PRIMARY KEY,
        display_name TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL CHECK(role IN ('managing_editor', 'editor', 'reviewer')),
        expertise_json TEXT NOT NULL DEFAULT '[]',
        permissions_json TEXT NOT NULL DEFAULT '[]',
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (uid) REFERENCES users(uid) ON DELETE CASCADE
      );
      INSERT INTO staff_new (uid, display_name, role, expertise_json, permissions_json, active, created_at, updated_at)
      SELECT uid, display_name, role, expertise_json, '[]', active, created_at, updated_at FROM staff;
      DROP TABLE staff;
      ALTER TABLE staff_new RENAME TO staff;
    `);
    db.exec('PRAGMA foreign_keys = ON;');
  } else {
    addColumnIfMissing(db, 'staff', 'permissions_json', "TEXT NOT NULL DEFAULT '[]'");
  }

  // 3. Add workflow columns to manuscripts
  addColumnIfMissing(db, 'manuscripts', 'approval_stage', "TEXT NOT NULL DEFAULT 'Submitted'");
  addColumnIfMissing(db, 'manuscripts', 'assigned_editor_uid', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'manuscripts', 'editor_accepted_responsibility', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing(db, 'manuscripts', 'editor_recommendation', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'manuscripts', 'editor_comments', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'manuscripts', 'scheduled_publish_at', "TEXT NOT NULL DEFAULT ''");

  // 4. Add workflow columns to blog_posts
  addColumnIfMissing(db, 'blog_posts', 'assigned_editor_uid', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'blog_posts', 'editor_recommendation', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'blog_posts', 'editor_comments', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'blog_posts', 'founder_notes', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'blog_posts', 'scheduled_publish_at', "TEXT NOT NULL DEFAULT ''");

  // 4b. Add team lobby auto-sync columns to board_members
  addColumnIfMissing(db, 'board_members', 'user_uid', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'board_members', 'source_email', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'board_members', 'expertise_json', "TEXT NOT NULL DEFAULT '[]'");
  addColumnIfMissing(db, 'board_members', 'qualifications', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'board_members', 'profile_url', "TEXT NOT NULL DEFAULT ''");

  // 5. Add full application + CV + activation columns to editor_access_requests
  addColumnIfMissing(db, 'editor_access_requests', 'tracking_ref', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'editor_access_requests', 'qualifications', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'editor_access_requests', 'experience', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'editor_access_requests', 'cv_file_name', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'editor_access_requests', 'cv_stored_file_name', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'editor_access_requests', 'cv_file_size_bytes', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing(db, 'editor_access_requests', 'assigned_permissions_json', "TEXT NOT NULL DEFAULT '[]'");
  addColumnIfMissing(db, 'editor_access_requests', 'activation_token_hash', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'editor_access_requests', 'activation_expires_at', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing(db, 'editor_access_requests', 'activated_at', "TEXT NOT NULL DEFAULT ''");

  // Seed default JurisNova Law Review settings if not already stored
  const existingSettings = db
    .prepare('SELECT id FROM journal_settings WHERE id = ?')
    .get('main') as { id: string } | undefined;

  if (!existingSettings) {
    const now = new Date().toISOString();
    db.prepare('INSERT INTO journal_settings (id, data_json, updated_at) VALUES (?, ?, ?)').run(
      'main',
      JSON.stringify(DEFAULT_JOURNAL_SETTINGS),
      now
    );
  }

  // Seed default Founder notification settings if not already stored
  const existingNotif = db
    .prepare('SELECT id FROM founder_notification_settings WHERE id = ?')
    .get('main') as { id: string } | undefined;

  if (!existingNotif) {
    const now = new Date().toISOString();
    const defaultFounderEmail = (
      process.env.OWNER_EMAIL?.trim() || 'kunal2005singhh@gmail.com'
    ).toLowerCase();
    db.prepare(
      `INSERT INTO founder_notification_settings (
        id, founder_email, notify_registration, notify_login, notify_manuscript_submission,
        notify_article_blog_submission, notify_editor_application, notify_editor_responsibility,
        notify_revision_resubmission, notify_editorial_decisions, notify_published_content_changes,
        notify_admin_activity, updated_at
      ) VALUES ('main', ?, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, ?)`
    ).run(defaultFounderEmail, now);
  }

  return { db, dbPath, uploadsDir };
}
