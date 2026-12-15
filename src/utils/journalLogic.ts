export const LEGAL_CATEGORIES = [
  'Constitutional Law',
  'Criminal Law',
  'Corporate Law',
  'Contract Law',
  'International Law',
  'Human Rights Law',
  'Intellectual Property Rights',
  'Environmental Law',
  'Cyber Law',
  'Administrative Law',
  'Family Law',
  'Jurisprudence',
  'Arbitration',
  'Comparative Law',
  'Civil and Criminal Procedure',
] as const;

export type LegalCategory = (typeof LEGAL_CATEGORIES)[number];

export const MANUSCRIPT_STATUSES = [
  'Submitted',
  'Under Initial Screening',
  'Under Peer Review',
  'Revision Required',
  'Accepted',
  'Rejected',
  'Published',
] as const;

export type ManuscriptStatus = (typeof MANUSCRIPT_STATUSES)[number];

export type PublicationType = 'research_paper' | 'legal_article';
export type UserRole = 'author' | 'reviewer' | 'editor' | 'managing_editor' | 'owner';
export type AccountStatus = 'active' | 'suspended' | 'deactivated';
export type CitationStyle = 'OSCOLA' | 'Bluebook' | 'APA';
export type ReviewRecommendation = 'Pending' | 'Accept' | 'Minor Revision' | 'Major Revision' | 'Reject';

export const EDITOR_PERMISSIONS = [
  'research_paper_editor',
  'legal_article_editor',
  'blog_editor',
  'reviewer',
  'managing_editor',
] as const;

export type EditorPermission = (typeof EDITOR_PERMISSIONS)[number];

export const EDITOR_PERMISSION_LABELS: Record<EditorPermission, string> = {
  research_paper_editor: 'Research Paper Editor',
  legal_article_editor: 'Legal Article Editor',
  blog_editor: 'Blog Editor',
  reviewer: 'Reviewer',
  managing_editor: 'Managing Editor',
};

export function getRoleDisplayLabel(role: UserRole | string): string {
  switch (role) {
    case 'owner':
      return 'Founder';
    case 'managing_editor':
      return 'Managing Editor';
    case 'editor':
      return 'Editor';
    case 'reviewer':
      return 'Reviewer';
    default:
      return 'Author';
  }
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  affiliation: string;
  designation: string;
  bio: string;
  orcidOrProfileUrl: string;
  researchInterests: string[];
  role: UserRole;
  editorPermissions?: EditorPermission[];
  accountStatus?: AccountStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffMember {
  uid: string;
  displayName: string;
  role: 'managing_editor' | 'editor' | 'reviewer';
  expertise: string[];
  permissions?: EditorPermission[];
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JournalSettings {
  issn: string;
  journalName: string;
  abbreviation: string;
  publisher: string;
  founderName: string;
  founderBio: string;
  founderAcademicBackground: string;
  founderResearchInterests: string[];
  founderProfileUrl: string;
  callForPapersOpen: boolean;
  callForPapersTitle: string;
  callForPapersDeadline: string;
  callForPapersNote: string;
  contactEmail: string;
  editorialOfficeLocation: string;
  paymentUpiId?: string;
  paymentBeneficiaryName?: string;
  paymentBankDetails?: string;
  updatedAt?: unknown;
}

export interface BoardMember {
  id: string;
  name: string;
  roleTitle: string;
  section: 'Leadership' | 'Editorial Board' | 'Peer Review Panel' | 'Advisory Board';
  affiliation: string;
  bio: string;
  qualifications?: string;
  expertise?: string[];
  profileUrl?: string;
  userUid?: string;
  displayOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JournalIssue {
  id: string;
  volume: number;
  issueNumber: number;
  year: number;
  period: string;
  title: string;
  status: 'forthcoming' | 'current' | 'archived';
  publishedDate: string;
  editorialNote: string;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Publication {
  id: string;
  title: string;
  publicationType: PublicationType;
  authors: string[];
  affiliations: string[];
  authorBio?: string;
  abstract: string;
  keywords: string[];
  category: string;
  issueId: string;
  volume: number;
  issueNumber: number;
  pageRange: string;
  publicationDate: string;
  doi: string;
  bodyText: string;
  manuscriptId: string;
  uploadedFileName?: string;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ApprovalStage =
  | 'Submitted'
  | 'Initial Screening'
  | 'Editor Review'
  | 'Awaiting Founder Approval'
  | 'Scheduled'
  | 'Revision Required'
  | 'Returned to Editor'
  | 'Draft'
  | 'Rejected'
  | 'Published';

export type EditorialRecommendationValue =
  | ''
  | 'Recommend Acceptance'
  | 'Recommend Revision'
  | 'Recommend Rejection'
  | 'Forwarded to Founder';

export interface Manuscript {
  id: string;
  trackingId: string;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  affiliation: string;
  designation: string;
  coAuthors: string;
  authorBio?: string;
  title: string;
  abstract: string;
  keywords: string[];
  category: string;
  submissionType: PublicationType;
  fileName: string;
  fileSizeBytes: number;
  hasUploadedFile?: boolean;
  manuscriptContentText: string;
  originalityDeclared: boolean;
  copyrightConsent: boolean;
  status: ManuscriptStatus;
  approvalStage?: ApprovalStage;
  assignedEditorUid?: string;
  editorAcceptedResponsibility?: boolean;
  editorRecommendation?: EditorialRecommendationValue;
  editorComments?: string;
  scheduledPublishAt?: string;
  editorialNotes: string;
  assignedReviewerUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BlindReview {
  id: string;
  manuscriptId: string;
  trackingId: string;
  reviewerUid: string;
  blindTitle: string;
  blindAbstract: string;
  blindKeywords: string[];
  category: string;
  blindContentText: string;
  blindFileName: string;
  reviewStatus: 'Assigned' | 'Completed';
  recommendation: ReviewRecommendation;
  commentsForAuthor: string;
  confidentialCommentsForEditor: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ManuscriptMessage {
  id: string;
  manuscriptId: string;
  trackingId: string;
  authorUid: string;
  senderUid: string;
  senderRole: 'author' | 'editor' | 'admin';
  senderLabel: string;
  body: string;
  createdAt?: unknown;
}

export interface EmailNotification {
  id: string;
  recipientUid: string;
  recipientEmail: string;
  trackingId: string;
  subject: string;
  body: string;
  eventType:
    | 'submission_ack'
    | 'status_update'
    | 'revision_request'
    | 'editorial_decision'
    | 'publication_notice'
    | 'visibility_order_ack'
    | 'visibility_order_update';
  sentAt?: unknown;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  inquiryType: 'General Inquiry' | 'Editorial Board Application' | 'Peer Reviewer Application' | 'Manuscript Query' | 'Permissions & Copyright';
  subject: string;
  message: string;
  status: 'New' | 'Reviewed' | 'Responded';
  createdAt?: unknown;
}

export interface ManuscriptFormInput {
  authorName: string;
  authorEmail: string;
  affiliation: string;
  designation: string;
  coAuthors: string;
  authorBio?: string;
  title: string;
  abstract: string;
  keywordsText: string;
  category: string;
  submissionType: PublicationType;
  fileName: string;
  fileSizeBytes: number;
  manuscriptContentText: string;
  originalityDeclared: boolean;
  copyrightConsent: boolean;
  spamAnswer: string;
  expectedSpamAnswer: string;
  honeypot?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length >= 3 && trimmed.length <= 200 && EMAIL_RE.test(trimmed);
}

export function generateTrackingId(year = new Date().getFullYear(), rand = Math.random): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    const idx = Math.floor(rand() * alphabet.length) % alphabet.length;
    suffix += alphabet[idx];
  }
  return `JNLR-${year}-${suffix}`;
}

export function parseKeywords(keywordsText: string): string[] {
  return keywordsText
    .split(/[,;]+/)
    .map((k) => k.trim())
    .filter((k) => k.length > 0)
    .slice(0, 10);
}

export function isAcceptedManuscriptFilename(fileName: string): boolean {
  const lower = fileName.trim().toLowerCase();
  return lower.endsWith('.pdf') || lower.endsWith('.doc') || lower.endsWith('.docx');
}

export function validateManuscriptSubmission(input: ManuscriptFormInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (input.honeypot && input.honeypot.trim().length > 0) {
    errors.spamAnswer = 'Automated submission rejected.';
  }

  if (input.authorName.trim().length < 2 || input.authorName.trim().length > 160) {
    errors.authorName = 'Enter the full name of the corresponding author (2–160 characters).';
  }

  if (!isValidEmail(input.authorEmail)) {
    errors.authorEmail = 'Enter a valid email address for editorial correspondence.';
  }

  if (input.affiliation.trim().length < 2 || input.affiliation.trim().length > 240) {
    errors.affiliation = 'Provide institutional affiliation or state "Independent Researcher".';
  }

  if (input.designation.trim().length < 2 || input.designation.trim().length > 160) {
    errors.designation = 'Provide academic or professional designation.';
  }

  if (input.authorBio && input.authorBio.trim().length > 2000) {
    errors.authorBio = 'Author / Publisher Bio must not exceed 2,000 characters.';
  }

  if (input.title.trim().length < 5 || input.title.trim().length > 320) {
    errors.title = 'Paper title must be between 5 and 320 characters.';
  }

  if (input.abstract.trim().length < 30 || input.abstract.trim().length > 4000) {
    errors.abstract = 'Abstract must be at least 30 characters (maximum 4,000 characters).';
  }

  const keywords = parseKeywords(input.keywordsText);
  if (keywords.length === 0) {
    errors.keywordsText = 'Provide at least one keyword (comma-separated, up to 10).';
  }

  if (!LEGAL_CATEGORIES.includes(input.category as LegalCategory)) {
    errors.category = 'Select a valid legal research category.';
  }

  if (!input.fileName.trim() || !isAcceptedManuscriptFilename(input.fileName)) {
    errors.fileName = 'Attach a manuscript file in .pdf, .doc, or .docx format.';
  }

  if (input.fileSizeBytes > 25_000_000) {
    errors.fileName = 'Manuscript file size must not exceed 25 MB.';
  }

  if (!input.originalityDeclared) {
    errors.originalityDeclared = 'You must confirm originality and absence of concurrent submission.';
  }

  if (!input.copyrightConsent) {
    errors.copyrightConsent = 'You must confirm copyright and publication consent.';
  }

  if (input.spamAnswer.trim() !== input.expectedSpamAnswer.trim()) {
    errors.spamAnswer = 'Please solve the verification check accurately.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function stripAuthorMetadataForBlindReview(manuscript: Manuscript): {
  manuscriptId: string;
  trackingId: string;
  blindTitle: string;
  blindAbstract: string;
  blindKeywords: string[];
  category: string;
  blindContentText: string;
  blindFileName: string;
} {
  let sanitizedText = manuscript.manuscriptContentText || '';
  const redactionTargets = [
    manuscript.authorName,
    manuscript.authorEmail,
    manuscript.affiliation,
  ]
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);

  for (const target of redactionTargets) {
    const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    sanitizedText = sanitizedText.replace(new RegExp(escaped, 'gi'), '[REDACTED FOR BLIND REVIEW]');
  }

  const lowerName = manuscript.fileName.toLowerCase();
  const ext = lowerName.endsWith('.pdf') ? '.pdf' : lowerName.endsWith('.doc') ? '.doc' : '.docx';

  return {
    manuscriptId: manuscript.id,
    trackingId: manuscript.trackingId,
    blindTitle: manuscript.title,
    blindAbstract: manuscript.abstract,
    blindKeywords: manuscript.keywords.slice(0, 10),
    category: manuscript.category,
    blindContentText: sanitizedText,
    blindFileName: `${manuscript.trackingId}_BLIND_COPY${ext}`,
  };
}

function formatYear(dateStr: string): string {
  const match = dateStr.match(/\b(20\d{2})\b/);
  return match ? match[1] : String(new Date().getFullYear());
}

export function formatCitation(paper: Publication, style: CitationStyle, issnDisplay: string): string {
  const year = formatYear(paper.publicationDate);
  const authorsJoined = paper.authors.join(', ');
  const volIssue = paper.volume > 0 ? `${paper.volume}(${paper.issueNumber})` : 'Online First';
  const pages = paper.pageRange ? paper.pageRange : '';
  const doiPart = paper.doi.trim() ? ` https://doi.org/${paper.doi.trim().replace(/^https?:\/\/doi\.org\//i, '')}` : '';
  const issnNote = issnDisplay && issnDisplay.toLowerCase() !== 'to be assigned' ? ` (ISSN ${issnDisplay})` : '';

  if (style === 'OSCOLA') {
    const pagePart = pages ? ` ${pages.split('-')[0]}` : '';
    return `${authorsJoined}, '${paper.title}' (${year}) ${volIssue} JurisNova Law Review${pagePart}${doiPart}.${issnNote}`;
  }

  if (style === 'Bluebook') {
    const firstPage = pages ? ` ${pages.split('-')[0]}` : '';
    const volNum = paper.volume > 0 ? `${paper.volume} ` : '';
    return `${authorsJoined}, ${paper.title}, ${volNum}JurisNova L. Rev.${firstPage} (${year})${doiPart ? `,${doiPart}` : ''}.`;
  }

  // APA 7th Edition
  const apaAuthors = paper.authors
    .map((name) => {
      const parts = name.trim().split(/\s+/);
      if (parts.length < 2) return name;
      const surname = parts[parts.length - 1];
      const initials = parts
        .slice(0, -1)
        .map((p) => `${p[0].toUpperCase()}.`)
        .join(' ');
      return `${surname}, ${initials}`;
    })
    .join(', & ');
  const pageSuffix = pages ? `, ${pages}` : '';
  return `${apaAuthors} (${year}). ${paper.title}. JurisNova Law Review, ${volIssue}${pageSuffix}.${doiPart}`;
}

/**
 * Builds a permanent, descriptive URL slug for an individual research paper
 * combining a clean title slug with its immutable document identifier.
 */
export function buildPaperSlug(paper: Pick<Publication, 'id' | 'title'>): string {
  const titleSlug = paper.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return titleSlug ? `${titleSlug}--${paper.id}` : paper.id;
}

/**
 * Extracts the immutable publication ID from a permanent descriptive slug (`<slug>--<id>`)
 * or returns the raw ID directly for legacy `#/paper-detail?paper=<id>` links.
 */
export function extractPaperIdFromSlug(slugOrId: string): string {
  const cleaned = slugOrId.trim();
  const sepIndex = cleaned.lastIndexOf('--');
  if (sepIndex !== -1 && sepIndex + 2 < cleaned.length) {
    return cleaned.slice(sepIndex + 2);
  }
  return cleaned;
}

export function filterPublications(
  items: Publication[],
  filters: {
    query?: string;
    category?: string;
    type?: PublicationType | 'all';
    issueId?: string;
  }
): Publication[] {
  const q = (filters.query || '').trim().toLowerCase();
  return items.filter((item) => {
    if (filters.type && filters.type !== 'all' && item.publicationType !== filters.type) {
      return false;
    }
    if (filters.category && filters.category !== 'All' && item.category !== filters.category) {
      return false;
    }
    if (filters.issueId && item.issueId !== filters.issueId) {
      return false;
    }
    if (q) {
      const haystack = [
        item.title,
        item.abstract,
        item.category,
        item.authors.join(' '),
        item.keywords.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export interface PublicationStats {
  totalManuscripts: number;
  underReviewCount: number;
  acceptedCount: number;
  publishedResearchPapers: number;
  publishedLegalArticles: number;
  totalIssues: number;
  verifiedBoardMembers: number;
  newsletterSubscribers: number;
}

export function computePublicationStats(params: {
  manuscripts: Manuscript[];
  publications: Publication[];
  issues: JournalIssue[];
  boardMembers: BoardMember[];
  subscriberCount: number;
}): PublicationStats {
  const realPubs = params.publications.filter((p) => !p.isDemo);
  const realIssues = params.issues.filter((i) => !i.isDemo);
  return {
    totalManuscripts: params.manuscripts.length,
    underReviewCount: params.manuscripts.filter(
      (m) => m.status === 'Under Peer Review' || m.status === 'Under Initial Screening'
    ).length,
    acceptedCount: params.manuscripts.filter((m) => m.status === 'Accepted').length,
    publishedResearchPapers: realPubs.filter((p) => p.publicationType === 'research_paper').length,
    publishedLegalArticles: realPubs.filter((p) => p.publicationType === 'legal_article').length,
    totalIssues: realIssues.length,
    verifiedBoardMembers: params.boardMembers.length,
    newsletterSubscribers: params.subscriberCount,
  };
}

export type SearchScope =
  | 'all'
  | 'publications'
  | 'blogs'
  | 'categories'
  | 'issues'
  | 'policies'
  | 'people';

export interface SearchPolicyDoc {
  slug: string;
  title: string;
  subtitle: string;
  sections: Array<{ heading: string; paragraphs: string[]; bullets?: string[] }>;
}

export interface SearchResultItem {
  id: string;
  kind: Exclude<SearchScope, 'all'>;
  title: string;
  subtitle: string;
  snippet: string;
  meta: string[];
  score: number;
  targetPage: string;
  targetPaperId?: string;
  targetPostId?: string;
  targetCategory?: string;
  isDemo?: boolean;
  publication?: Publication;
}

export interface SearchCatalogResult {
  query: string;
  items: SearchResultItem[];
  counts: Record<SearchScope, number>;
}

function buildMatchSnippet(text: string, terms: string[], maxLength = 210): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const lower = clean.toLowerCase();
  let matchIndex = -1;
  for (const term of terms) {
    const idx = lower.indexOf(term);
    if (idx !== -1 && (matchIndex === -1 || idx < matchIndex)) {
      matchIndex = idx;
    }
  }
  if (matchIndex === -1 || clean.length <= maxLength) {
    return clean.length > maxLength ? `${clean.slice(0, maxLength - 1).trimEnd()}…` : clean;
  }
  let start = Math.max(0, matchIndex - 55);
  if (start > 0) {
    const nextSpace = clean.indexOf(' ', start);
    if (nextSpace !== -1 && nextSpace < matchIndex) {
      start = nextSpace + 1;
    }
  }
  let end = Math.min(clean.length, start + maxLength);
  if (end < clean.length) {
    const lastSpace = clean.lastIndexOf(' ', end);
    if (lastSpace > start + 40) {
      end = lastSpace;
    }
  }
  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

function scoreTextMatch(primary: string, secondary: string, fullQuery: string, terms: string[]): number {
  const p = primary.toLowerCase();
  const s = secondary.toLowerCase();
  const combined = `${p} ${s}`;

  if (!terms.every((t) => combined.includes(t))) {
    return 0;
  }

  let score = 10;
  if (p === fullQuery) score += 100;
  else if (p.includes(fullQuery)) score += 50;
  else if (s.includes(fullQuery)) score += 25;

  for (const term of terms) {
    if (p.includes(term)) score += 15;
    if (s.includes(term)) score += 5;
  }
  return score;
}

export function searchJournalCatalog(params: {
  query: string;
  scope?: SearchScope;
  categoryFilter?: string;
  publications: Publication[];
  blogPosts?: BlogPost[];
  issues: JournalIssue[];
  boardMembers: BoardMember[];
  policies: SearchPolicyDoc[];
  settings: JournalSettings;
}): SearchCatalogResult {
  const rawQuery = params.query.trim();
  const normalizedQuery = rawQuery.toLowerCase();
  const terms = normalizedQuery.split(/\s+/).filter((t) => t.length > 0);
  const scope = params.scope ?? 'all';
  const categoryFilter = params.categoryFilter && params.categoryFilter !== 'All' ? params.categoryFilter : '';

  const emptyCounts: Record<SearchScope, number> = {
    all: 0,
    publications: 0,
    blogs: 0,
    categories: 0,
    issues: 0,
    policies: 0,
    people: 0,
  };

  if (terms.length === 0) {
    return { query: rawQuery, items: [], counts: emptyCounts };
  }

  const allMatches: SearchResultItem[] = [];

  // 1. Publications (Research Papers & Legal Articles)
  for (const pub of params.publications) {
    if (categoryFilter && pub.category !== categoryFilter) continue;
    const secondary = [
      pub.authors.join(' '),
      pub.affiliations.join(' '),
      pub.authorBio || '',
      pub.category,
      pub.keywords.join(' '),
      pub.abstract,
      pub.bodyText,
      pub.publicationType === 'research_paper' ? 'research paper peer reviewed' : 'legal article commentary',
    ].join(' ');

    const score = scoreTextMatch(pub.title, secondary, normalizedQuery, terms);
    if (score > 0) {
      const meta: string[] = [
        pub.publicationType === 'research_paper' ? 'Peer-Reviewed Research Paper' : 'General Legal Article',
        pub.category,
        pub.publicationDate,
      ];
      if (pub.volume > 0) {
        meta.push(`Vol. ${pub.volume}, Issue ${pub.issueNumber}`);
      }
      if (pub.isDemo) {
        meta.push('Demo Layout Specimen');
      }
      allMatches.push({
        id: `pub-${pub.id}`,
        kind: 'publications',
        title: pub.title,
        subtitle: `${pub.authors.join(', ')}${pub.affiliations[0] ? ` · ${pub.affiliations[0]}` : ''}`,
        snippet: buildMatchSnippet(`${pub.abstract} ${pub.bodyText}`, terms),
        meta,
        score: score + (pub.isDemo ? 0 : 12),
        targetPage: 'paper-detail',
        targetPaperId: pub.id,
        isDemo: pub.isDemo,
        publication: pub,
      });
    }
  }

  // 1b. Daily Legal News & Blog Posts
  for (const post of params.blogPosts || []) {
    if (post.status !== 'Published') continue;
    if (categoryFilter && post.category !== categoryFilter) continue;
    const secondary = [
      post.postType,
      post.category,
      post.authorName,
      post.summary,
      post.content,
      post.tags.join(' '),
      post.sourceOrCitation,
      'daily news blog update',
    ].join(' ');
    const score = scoreTextMatch(post.title, secondary, normalizedQuery, terms);
    if (score > 0) {
      const meta: string[] = [post.postType, post.category, post.publishDate];
      if (post.isDemo) {
        meta.push('Sample Preview');
      }
      allMatches.push({
        id: `blog-${post.id}`,
        kind: 'blogs',
        title: post.title,
        subtitle: `${post.authorName}${post.sourceOrCitation ? ` · ${post.sourceOrCitation}` : ''}`,
        snippet: buildMatchSnippet(`${post.summary} ${post.content}`, terms),
        meta,
        score: score + (post.isDemo ? 0 : 10),
        targetPage: 'blog',
        targetPostId: post.id,
        isDemo: post.isDemo,
      });
    }
  }

  // 2. Legal Research Categories
  for (const cat of LEGAL_CATEGORIES) {
    if (categoryFilter && cat !== categoryFilter) continue;
    const secondary = `legal research category subject discipline archive ${cat}`;
    const score = scoreTextMatch(cat, secondary, normalizedQuery, terms);
    if (score > 0) {
      allMatches.push({
        id: `cat-${cat}`,
        kind: 'categories',
        title: cat,
        subtitle: 'Subject Discipline · 16 Legal Research Categories',
        snippet: `Browse published peer-reviewed research papers and submissions classified under ${cat}.`,
        meta: ['Research Category', 'Subject Index'],
        score: score + 5,
        targetPage: 'published-papers',
        targetCategory: cat,
      });
    }
  }

  // 3. Journal Issues
  if (!categoryFilter) {
    for (const issue of params.issues) {
      const volLabel = `Volume ${issue.volume} Issue ${issue.issueNumber} Vol ${issue.volume} ${issue.year}`;
      const secondary = `${volLabel} ${issue.period} ${issue.publishedDate} ${issue.editorialNote} ${issue.status}`;
      const score = scoreTextMatch(issue.title, secondary, normalizedQuery, terms);
      if (score > 0) {
        const meta = [`Vol. ${issue.volume}, Issue ${issue.issueNumber}`, `${issue.year}`, issue.period];
        if (issue.isDemo) meta.push('Inaugural Preview');
        allMatches.push({
          id: `issue-${issue.id}`,
          kind: 'issues',
          title: issue.title,
          subtitle: `Volume ${issue.volume}, Issue ${issue.issueNumber} · ${issue.publishedDate}`,
          snippet: buildMatchSnippet(issue.editorialNote, terms),
          meta,
          score,
          targetPage: issue.status === 'archived' ? 'previous-issues' : 'current-issue',
          isDemo: issue.isDemo,
        });
      }
    }
  }

  // 4. Policy & Information Pages
  if (!categoryFilter) {
    for (const doc of params.policies) {
      const bodyParts = doc.sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.bullets || [])]);
      const fullBody = bodyParts.join(' ');
      const score = scoreTextMatch(doc.title, `${doc.subtitle} ${fullBody}`, normalizedQuery, terms);
      if (score > 0) {
        allMatches.push({
          id: `policy-${doc.slug}`,
          kind: 'policies',
          title: doc.title,
          subtitle: doc.subtitle,
          snippet: buildMatchSnippet(fullBody, terms),
          meta: ['Journal Policy & Information'],
          score,
          targetPage: doc.slug,
        });
      }
    }

    const rvaSecondary = [
      'SSRN Elsevier Academia.edu Google Scholar 399 ₹399 optional research visibility assistance',
      'academic platform submission metadata preparation author profile guidance searchable PDF indexing readiness discoverability',
      RESEARCH_VISIBILITY_DISCLAIMER,
    ].join(' ');
    const rvaScore = scoreTextMatch(
      'Research Visibility & Academic Platform Assistance (₹399 / Paper)',
      rvaSecondary,
      normalizedQuery,
      terms
    );
    if (rvaScore > 0) {
      allMatches.push({
        id: 'service-research-visibility',
        kind: 'policies',
        title: 'Research Visibility & Academic Platform Assistance (₹399 / Paper)',
        subtitle: 'Optional Author Support · SSRN – Elsevier, Academia.edu & Google Scholar Readiness',
        snippet: buildMatchSnippet(
          `Expand the visibility of your legal research and academic work through established scholarly platforms. ${RESEARCH_VISIBILITY_DISCLAIMER}`,
          terms
        ),
        meta: ['Optional Author Service', '₹399 / Paper'],
        score: rvaScore + 6,
        targetPage: 'research-visibility',
      });
    }

    const internshipSecondary =
      'internship internships legal research editorial intern copy editing daily news desk law students LL.B LL.M remote coming soon waitlist notification mentorship certificate';
    const internshipScore = scoreTextMatch(
      'JurisNova Legal Research & Editorial Internship Program (Coming Soon)',
      internshipSecondary,
      normalizedQuery,
      terms
    );
    if (internshipScore > 0) {
      allMatches.push({
        id: 'program-internships',
        kind: 'policies',
        title: 'JurisNova Legal Research & Editorial Internship Program (Coming Soon)',
        subtitle: 'Upcoming Remote Academic Cohorts · Legal Research, Editorial & Daily News Desk',
        snippet: buildMatchSnippet(
          'Applications are coming soon for law students and early-career legal researchers. Zero application fee; register for launch notification when cohort intake opens.',
          terms
        ),
        meta: ['Academic Program', 'Coming Soon'],
        score: internshipScore + 6,
        targetPage: 'internships',
      });
    }
  }

  // 5. Founder & Verified Editorial Board Members
  if (!categoryFilter) {
    const founderSecondary = [
      'Founder Publisher Editorial Governance',
      params.settings.publisher,
      params.settings.founderBio,
      params.settings.founderAcademicBackground,
      params.settings.founderResearchInterests.join(' '),
      params.settings.editorialOfficeLocation,
      '@wordsbykoko @realkunal___',
    ].join(' ');
    const founderScore = scoreTextMatch(params.settings.founderName, founderSecondary, normalizedQuery, terms);
    if (founderScore > 0) {
      allMatches.push({
        id: 'person-founder',
        kind: 'people',
        title: params.settings.founderName,
        subtitle: `Founder & Publisher · ${params.settings.publisher}`,
        snippet: buildMatchSnippet(`${params.settings.founderBio} ${params.settings.founderAcademicBackground}`, terms),
        meta: ['Founder & Publisher', 'Editorial Governance'],
        score: founderScore + 8,
        targetPage: 'editorial-board',
      });
    }

    for (const member of params.boardMembers) {
      const secondary = `${member.roleTitle} ${member.section} ${member.affiliation} ${member.bio}`;
      const score = scoreTextMatch(member.name, secondary, normalizedQuery, terms);
      if (score > 0) {
        allMatches.push({
          id: `person-${member.id}`,
          kind: 'people',
          title: member.name,
          subtitle: `${member.roleTitle} · ${member.affiliation}`,
          snippet: buildMatchSnippet(member.bio || `${member.roleTitle} at ${member.affiliation}`, terms),
          meta: [member.section, 'Verified Appointment'],
          score,
          targetPage: 'editorial-board',
        });
      }
    }
  }

  allMatches.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));

  const counts: Record<SearchScope, number> = {
    all: allMatches.length,
    publications: allMatches.filter((m) => m.kind === 'publications').length,
    blogs: allMatches.filter((m) => m.kind === 'blogs').length,
    categories: allMatches.filter((m) => m.kind === 'categories').length,
    issues: allMatches.filter((m) => m.kind === 'issues').length,
    policies: allMatches.filter((m) => m.kind === 'policies').length,
    people: allMatches.filter((m) => m.kind === 'people').length,
  };

  const items = scope === 'all' ? allMatches : allMatches.filter((m) => m.kind === scope);

  return {
    query: rawQuery,
    items,
    counts,
  };
}

export const ACADEMIC_VISIBILITY_PLATFORMS = [
  'SSRN – Elsevier',
  'Academia.edu',
  'Google Scholar',
] as const;

export type AcademicVisibilityPlatform = (typeof ACADEMIC_VISIBILITY_PLATFORMS)[number];

export const VISIBILITY_PAYMENT_STATUSES = [
  'Pending Verification',
  'Verified / Paid',
  'Refunded',
] as const;

export type VisibilityPaymentStatus = (typeof VISIBILITY_PAYMENT_STATUSES)[number];

export const VISIBILITY_COMPLETION_STATUSES = [
  'Received',
  'In Progress',
  'Submitted to Platforms',
  'Completed',
  'Cancelled',
] as const;

export type VisibilityCompletionStatus = (typeof VISIBILITY_COMPLETION_STATUSES)[number];

export const RESEARCH_VISIBILITY_FEE_INR = 399;

export const RESEARCH_VISIBILITY_DISCLAIMER =
  "The ₹399 fee is charged by Koko Legal Publications for optional research visibility assistance and administrative support. It is not a fee charged by SSRN, Elsevier, Academia.edu or Google Scholar. All third-party submissions and indexing decisions remain subject to the respective platforms' independent policies, eligibility criteria and approval processes. No acceptance, publication, indexing or visibility outcome is guaranteed.";

export interface VisibilityOrder {
  id: string;
  orderRef: string;
  userUid: string;
  authorName: string;
  authorEmail: string;
  contactNumber: string;
  paperTitle: string;
  abstract: string;
  pdfFileName: string;
  pdfFileSizeBytes: number;
  preferredPlatforms: AcademicVisibilityPlatform[];
  authorConsent: boolean;
  paymentConfirmed: boolean;
  paymentReference: string;
  serviceFeeInr: number;
  paymentStatus: VisibilityPaymentStatus;
  completionStatus: VisibilityCompletionStatus;
  platformLinks: string;
  adminNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VisibilityOrderFormInput {
  authorName: string;
  authorEmail: string;
  contactNumber: string;
  paperTitle: string;
  abstract: string;
  pdfFileName: string;
  pdfFileSizeBytes: number;
  preferredPlatforms: AcademicVisibilityPlatform[];
  authorConsent: boolean;
  paymentConfirmed: boolean;
  paymentReference: string;
}

export function generateVisibilityOrderRef(year = new Date().getFullYear(), rand = Math.random): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    const idx = Math.floor(rand() * alphabet.length) % alphabet.length;
    suffix += alphabet[idx];
  }
  return `JNLR-RVA-${year}-${suffix}`;
}

export function isAcceptedPdfFilename(fileName: string): boolean {
  return fileName.trim().toLowerCase().endsWith('.pdf');
}

export function isValidContactNumber(phone: string): boolean {
  const cleaned = phone.trim();
  const digits = cleaned.replace(/\D/g, '');
  return cleaned.length >= 7 && cleaned.length <= 32 && digits.length >= 7 && digits.length <= 15;
}

export function buildUpiPaymentUri(params: {
  upiId: string;
  payeeName: string;
  amountInr: number;
  transactionNote: string;
}): string {
  const pa = params.upiId.trim();
  if (!pa || !pa.includes('@')) return '';
  const pn = (params.payeeName.trim() || 'Koko Legal Publications').slice(0, 80);
  const am = Number(params.amountInr).toFixed(2);
  const tn = params.transactionNote.trim().slice(0, 80) || 'JNLR Research Visibility Assistance';
  return `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(pn)}&am=${encodeURIComponent(am)}&cu=INR&tn=${encodeURIComponent(tn)}`;
}

export function validateVisibilityOrderStepOne(
  input: Omit<VisibilityOrderFormInput, 'paymentConfirmed' | 'paymentReference'>
): ValidationResult {
  const full = validateVisibilityOrderInput({
    ...input,
    paymentConfirmed: true,
    paymentReference: 'STEP1-PENDING',
  });
  return full;
}

export function validateVisibilityOrderInput(input: VisibilityOrderFormInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (input.authorName.trim().length < 2 || input.authorName.trim().length > 160) {
    errors.authorName = 'Enter the full name of the author (2–160 characters).';
  }

  if (!isValidEmail(input.authorEmail)) {
    errors.authorEmail = 'Enter a valid email address for order acknowledgement and updates.';
  }

  if (!isValidContactNumber(input.contactNumber)) {
    errors.contactNumber = 'Enter a valid contact phone number (7–15 digits).';
  }

  if (input.paperTitle.trim().length < 5 || input.paperTitle.trim().length > 320) {
    errors.paperTitle = 'Research paper title must be between 5 and 320 characters.';
  }

  if (input.abstract.trim().length < 30 || input.abstract.trim().length > 4000) {
    errors.abstract = 'Abstract must be at least 30 characters (maximum 4,000 characters).';
  }

  if (!input.pdfFileName.trim() || !isAcceptedPdfFilename(input.pdfFileName)) {
    errors.pdfFileName = 'Upload your research paper in PDF (.pdf) format.';
  } else if (input.pdfFileSizeBytes > 25_000_000) {
    errors.pdfFileName = 'Uploaded PDF must not exceed 25 MB.';
  }

  const validPlatforms = input.preferredPlatforms.filter((p) =>
    ACADEMIC_VISIBILITY_PLATFORMS.includes(p)
  );
  if (validPlatforms.length === 0) {
    errors.preferredPlatforms = 'Select at least one preferred academic platform.';
  }

  if (!input.authorConsent) {
    errors.authorConsent =
      'Explicit author permission, copyright compliance, and disclaimer acknowledgement are required.';
  }

  if (input.paymentReference.trim().length < 4 || input.paymentReference.trim().length > 120) {
    errors.paymentReference =
      'Enter your ₹399 payment transaction reference / UTR ID (at least 4 characters).';
  }

  if (!input.paymentConfirmed) {
    errors.paymentConfirmed =
      'Confirm that the ₹399 optional assistance fee payment has been completed.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

// ============================================================================
// Daily Legal News, Blogs & Live Clock Utilities
// ============================================================================

export const BLOG_POST_TYPES = [
  'Daily News',
  'Legal Blog',
  'Case Update',
  'Editorial Note',
  'Other',
] as const;

export type BlogPostType = (typeof BLOG_POST_TYPES)[number];

export const BLOG_POST_STATUSES = [
  'Published',
  'Draft',
  'Pending Review',
  'Awaiting Founder Approval',
  'Revision Required',
  'Scheduled',
  'Rejected',
] as const;
export type BlogPostStatus = (typeof BLOG_POST_STATUSES)[number];

export interface BlogPost {
  id: string;
  title: string;
  postType: BlogPostType;
  category: string;
  authorName: string;
  authorUid: string;
  summary: string;
  content: string;
  tags: string[];
  publishDate: string;
  sourceOrCitation: string;
  featured: boolean;
  status: BlogPostStatus;
  assignedEditorUid?: string;
  editorRecommendation?: EditorialRecommendationValue;
  editorComments?: string;
  founderNotes?: string;
  scheduledPublishAt?: string;
  isDemo?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BlogPostFormInput {
  title: string;
  postType: BlogPostType;
  category: string;
  authorName: string;
  summary: string;
  content: string;
  tagsText: string;
  publishDate: string;
  sourceOrCitation: string;
  featured: boolean;
  status: BlogPostStatus;
}

export function getTodayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatLiveDateTime(now: Date): {
  dateLabel: string;
  timeLabel: string;
  shortDateLabel: string;
} {
  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(now);

  const shortDateLabel = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(now);

  const timeLabel = new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZoneName: 'short',
  }).format(now);

  return { dateLabel, timeLabel, shortDateLabel };
}

export function estimateReadTimeMinutes(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function validateBlogPostInput(input: BlogPostFormInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (input.title.trim().length < 5 || input.title.trim().length > 240) {
    errors.title = 'Headline / title must be between 5 and 240 characters.';
  }

  if (!BLOG_POST_TYPES.includes(input.postType)) {
    errors.postType = 'Select a valid post type (Daily News, Legal Blog, Case Update, Editorial Note, or Other).';
  }

  if (input.category.trim().length < 2 || input.category.trim().length > 100) {
    errors.category = 'Select a legal category or news desk topic.';
  }

  if (input.authorName.trim().length < 2 || input.authorName.trim().length > 160) {
    errors.authorName = 'Author / Desk name must be between 2 and 160 characters.';
  }

  if (input.summary.trim().length < 20 || input.summary.trim().length > 600) {
    errors.summary = 'Summary / lead paragraph must be between 20 and 600 characters.';
  }

  if (input.content.trim().length < 40 || input.content.trim().length > 40000) {
    errors.content = 'Full post body must be at least 40 characters (maximum 40,000 characters).';
  }

  if (input.publishDate.trim().length < 4 || input.publishDate.trim().length > 64) {
    errors.publishDate = 'Provide a valid publication date.';
  }

  if (input.sourceOrCitation.trim().length > 300) {
    errors.sourceOrCitation = 'Source or citation note must not exceed 300 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function filterBlogPosts(
  posts: BlogPost[],
  opts: {
    query?: string;
    postType?: BlogPostType | 'All';
    category?: string;
    includeDrafts?: boolean;
  }
): BlogPost[] {
  const q = (opts.query || '').trim().toLowerCase();
  const postType = opts.postType || 'All';
  const category = opts.category || 'All';

  return posts
    .filter((post) => {
      if (!opts.includeDrafts && post.status !== 'Published') return false;
      if (postType !== 'All' && post.postType !== postType) return false;
      if (category !== 'All' && post.category !== category) return false;
      if (!q) return true;
      const haystack = [
        post.title,
        post.postType,
        post.category,
        post.authorName,
        post.summary,
        post.content,
        post.publishDate,
        post.tags.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    })
    .sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return b.publishDate.localeCompare(a.publishDate);
    });
}

// ============================================================================
// Author Account Registration & Authentication Validation Helpers
// ============================================================================

export interface RegistrationFormInput {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  publisherBio?: string;
}

export interface EmailSignInFormInput {
  email: string;
  password: string;
}

export function validateRegistrationInput(input: RegistrationFormInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (input.fullName.trim().length < 2 || input.fullName.trim().length > 160) {
    errors.fullName = 'Enter your full legal or academic name (2–160 characters).';
  }

  if (!isValidEmail(input.email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (input.password.length < 6) {
    errors.password = 'Password must be at least 6 characters long.';
  } else if (input.password.length > 128) {
    errors.password = 'Password must not exceed 128 characters.';
  }

  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  if (input.publisherBio && input.publisherBio.trim().length > 2000) {
    errors.publisherBio = 'Author / Publisher Bio must not exceed 2,000 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateEmailSignInInput(input: EmailSignInFormInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (!isValidEmail(input.email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (input.password.length < 1) {
    errors.password = 'Enter your account password.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function formatAuthError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error || '');
  return msg.trim() || 'Authentication could not be completed. Please try again.';
}

// ============================================================================
// Direct Admin Approval -> Live Publication Payload Builders (Schema-Safe)
// ============================================================================

export interface PublishManuscriptParams {
  issueId?: string;
  volume?: number;
  issueNumber?: number;
  pageRange?: string;
  publicationDate?: string;
  doi?: string;
  editorialNotes?: string;
}

function clampBoundedStringList(items: string[], maxItems = 10, maxItemLen = 160): string[] {
  return items
    .map((s) => s.trim().slice(0, maxItemLen))
    .filter((s) => s.length > 0)
    .slice(0, maxItems);
}

/**
 * Converts a submitted Manuscript into a strictly schema-compliant Publication record
 * so Founder approval publishes the manuscript live cleanly without field-length mismatches.
 */
export function buildPublicationPayloadFromManuscript(
  manuscript: Manuscript,
  params: PublishManuscriptParams = {}
): Omit<Publication, 'id' | 'createdAt' | 'updatedAt'> {
  const rawAuthors: string[] = [manuscript.authorName];
  if (manuscript.coAuthors && manuscript.coAuthors.trim()) {
    manuscript.coAuthors
      .split(/[,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((c) => rawAuthors.push(c));
  }
  const authors = clampBoundedStringList(rawAuthors, 10, 160);
  const safeAuthors = authors.length > 0 ? authors : ['JNLR Contributor'];

  const affiliations = clampBoundedStringList(
    manuscript.affiliation ? [manuscript.affiliation] : [],
    10,
    160
  );

  const keywords = clampBoundedStringList(manuscript.keywords || [], 10, 160);

  const safeTitle = manuscript.title.trim().slice(0, 320);
  const rawAbstract = manuscript.abstract.trim().slice(0, 4000);
  const safeAbstract =
    rawAbstract.length >= 20
      ? rawAbstract
      : `${rawAbstract} — Published in JurisNova Law Review (JNLR).`.slice(0, 4000);

  const rawBody = (manuscript.manuscriptContentText || '').trim();
  const safeBodyText =
    rawBody.length >= 20
      ? rawBody.slice(0, 60000)
      : `## Abstract & Overview\n\n${safeAbstract}`.slice(0, 60000);

  const defaultDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const rawDate = (params.publicationDate || '').trim();
  const safeDate = (rawDate.length >= 4 ? rawDate : defaultDate).slice(0, 64);

  const defaultVol = manuscript.submissionType === 'research_paper' ? 1 : 0;
  const defaultIssue = manuscript.submissionType === 'research_paper' ? 1 : 0;
  const volume = Math.min(
    500,
    Math.max(0, Number.isFinite(params.volume) ? Number(params.volume) : defaultVol)
  );
  const issueNumber = Math.min(
    52,
    Math.max(0, Number.isFinite(params.issueNumber) ? Number(params.issueNumber) : defaultIssue)
  );

  return {
    title: safeTitle.length >= 5 ? safeTitle : `${safeTitle} (JNLR)`.slice(0, 320),
    publicationType: manuscript.submissionType,
    authors: safeAuthors,
    affiliations,
    authorBio: (manuscript.authorBio || '').trim().slice(0, 2000),
    abstract: safeAbstract,
    keywords,
    category: (manuscript.category || 'Constitutional Law').trim().slice(0, 100),
    issueId: (params.issueId || '').trim().slice(0, 128),
    volume,
    issueNumber,
    pageRange: (params.pageRange || '').trim().slice(0, 40),
    publicationDate: safeDate,
    doi: (params.doi || '').trim().slice(0, 160),
    bodyText: safeBodyText,
    manuscriptId: (manuscript.id || '').trim().slice(0, 128),
  };
}

/**
 * Sanitizes direct publication form input to guarantee schema bounds.
 */
export function sanitizePublicationInput(
  pub: Omit<Publication, 'id' | 'createdAt' | 'updatedAt'>
): Omit<Publication, 'id' | 'createdAt' | 'updatedAt'> {
  const safeAuthors = clampBoundedStringList(pub.authors || [], 10, 160);
  const safeAbstract = pub.abstract.trim().slice(0, 4000);
  const safeBody = pub.bodyText.trim().slice(0, 60000);
  return {
    title: pub.title.trim().slice(0, 320),
    publicationType: pub.publicationType,
    authors: safeAuthors.length > 0 ? safeAuthors : ['JNLR Contributor'],
    affiliations: clampBoundedStringList(pub.affiliations || [], 10, 160),
    authorBio: (pub.authorBio || '').trim().slice(0, 2000),
    abstract: safeAbstract,
    keywords: clampBoundedStringList(pub.keywords || [], 10, 160),
    category: pub.category.trim().slice(0, 100),
    issueId: (pub.issueId || '').trim().slice(0, 128),
    volume: Math.min(500, Math.max(0, Number(pub.volume) || 0)),
    issueNumber: Math.min(52, Math.max(0, Number(pub.issueNumber) || 0)),
    pageRange: (pub.pageRange || '').trim().slice(0, 40),
    publicationDate: (pub.publicationDate || '').trim().slice(0, 64),
    doi: (pub.doi || '').trim().slice(0, 160),
    bodyText: safeBody,
    manuscriptId: (pub.manuscriptId || '').trim().slice(0, 128),
  };
}

// ============================================================================
// Permission-Based Editorial & Reviewer Portal Access Requests
// ============================================================================

export const EDITOR_ACCESS_REQUEST_STATUSES = [
  'Pending',
  'More Info Requested',
  'Approved (Awaiting Activation)',
  'Approved',
  'Rejected',
  'Declined',
  'Revoked',
] as const;

export type EditorAccessRequestStatus = (typeof EDITOR_ACCESS_REQUEST_STATUSES)[number];
export type EditorAccessRequestedRole = 'managing_editor' | 'editor' | 'reviewer';

export interface EditorAccessRequest {
  id: string;
  trackingRef?: string;
  uid: string;
  applicantName: string;
  applicantEmail: string;
  affiliation: string;
  designation: string;
  qualifications?: string;
  experience?: string;
  requestedRole: EditorAccessRequestedRole;
  expertise: string[];
  statement: string;
  cvFileName?: string;
  cvFileSizeBytes?: number;
  hasCvFile?: boolean;
  assignedPermissions?: EditorPermission[];
  status: EditorAccessRequestStatus;
  reviewedByEmail: string;
  reviewNote: string;
  activatedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EditorAccessRequestInput {
  applicantName: string;
  applicantEmail: string;
  affiliation: string;
  designation: string;
  qualifications?: string;
  experience?: string;
  requestedRole: EditorAccessRequestedRole;
  expertiseText: string;
  statement: string;
}

export function generateEditorialApplicationRef(
  year = new Date().getFullYear(),
  rand = Math.random
): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    const idx = Math.floor(rand() * alphabet.length) % alphabet.length;
    suffix += alphabet[idx];
  }
  return `JNLR-ED-${year}-${suffix}`;
}

export function validateEditorAccessRequest(input: EditorAccessRequestInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (input.applicantName.trim().length < 2 || input.applicantName.trim().length > 160) {
    errors.applicantName = 'Enter your full name (2–160 characters).';
  }

  if (!isValidEmail(input.applicantEmail)) {
    errors.applicantEmail = 'Enter a valid email address.';
  }

  if (input.affiliation.trim().length < 2 || input.affiliation.trim().length > 240) {
    errors.affiliation = 'Enter your institution, university, chamber, or organization.';
  }

  if (input.designation.trim().length < 2 || input.designation.trim().length > 160) {
    errors.designation = 'Enter your academic or legal designation.';
  }

  if (
    input.requestedRole !== 'editor' &&
    input.requestedRole !== 'reviewer' &&
    input.requestedRole !== 'managing_editor'
  ) {
    errors.requestedRole =
      'Select Managing Editor, Editorial Desk (Editor), or Peer Reviewer access.';
  }

  const expertise = parseKeywords(input.expertiseText);
  if (expertise.length === 0) {
    errors.expertiseText = 'List at least one area of legal expertise (comma-separated, up to 10).';
  }

  if (input.statement.trim().length < 15 || input.statement.trim().length > 2000) {
    errors.statement =
      'Provide a brief statement of credentials and editorial purpose (15–2,000 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

// ============================================================================
// Founder Control System: Audit Logs, Notification Settings & Announcements
// ============================================================================

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  actionType: string;
  targetType: string;
  targetId: string;
  targetTitle: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface FounderNotificationSettings {
  founderEmail: string;
  notifyRegistration: boolean;
  notifyLogin: boolean;
  notifyManuscriptSubmission: boolean;
  notifyArticleBlogSubmission: boolean;
  notifyEditorApplication: boolean;
  notifyEditorResponsibility: boolean;
  notifyRevisionResubmission: boolean;
  notifyEditorialDecisions: boolean;
  notifyPublishedContentChanges: boolean;
  notifyAdminActivity: boolean;
  updatedAt?: string;
}

export interface EmailDispatchLog {
  id: string;
  recipientEmail: string;
  recipientRole: string;
  templateType: string;
  subject: string;
  body: string;
  smtpSent: boolean;
  smtpConfigured: boolean;
  errorMessage: string;
  createdAt: string;
}

export type AnnouncementStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Scheduled'
  | 'Published'
  | 'Rejected';

export interface WebsiteAnnouncement {
  id: string;
  title: string;
  message: string;
  linkRoute: string;
  status: AnnouncementStatus;
  scheduledPublishAt: string;
  createdByUid: string;
  createdByName: string;
  approvedByEmail: string;
  createdAt: string;
  updatedAt: string;
}




