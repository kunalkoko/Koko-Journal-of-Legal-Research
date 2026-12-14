import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEGAL_CATEGORIES,
  generateTrackingId,
  validateManuscriptSubmission,
  stripAuthorMetadataForBlindReview,
  formatCitation,
  filterPublications,
  computePublicationStats,
  searchJournalCatalog,
  generateVisibilityOrderRef,
  validateVisibilityOrderInput,
  validateVisibilityOrderStepOne,
  buildUpiPaymentUri,
  getTodayIsoDate,
  formatLiveDateTime,
  estimateReadTimeMinutes,
  validateBlogPostInput,
  filterBlogPosts,
  validateRegistrationInput,
  validateEmailSignInInput,
  mapFirebaseAuthError,
  buildPublicationPayloadFromManuscript,
  sanitizePublicationInput,
  validateEditorAccessRequest,
  type BlogPost,
  type Manuscript,
  type Publication,
} from './journalLogic';
import {
  DEFAULT_JOURNAL_SETTINGS,
  DEMO_INAUGURAL_ISSUE,
  DEMO_SPECIMEN_BLOG_POSTS,
  DEMO_SPECIMEN_PUBLICATIONS,
  POLICY_PAGES,
} from '../data/journalContent';

test('includes all 16 required legal research categories', () => {
  assert.equal(LEGAL_CATEGORIES.length, 16);
  assert.ok(LEGAL_CATEGORIES.includes('Constitutional Law'));
  assert.ok(LEGAL_CATEGORIES.includes('Arbitration and Alternative Dispute Resolution'));
  assert.ok(LEGAL_CATEGORIES.includes('Comparative Law'));
});

test('generateTrackingId matches schema pattern', () => {
  const id = generateTrackingId(2026, () => 0.25);
  assert.match(id, /^KJLR-2026-[A-Z0-9]{6}$/);
});

test('validateManuscriptSubmission rejects missing fields and invalid file formats', () => {
  const result = validateManuscriptSubmission({
    authorName: '',
    authorEmail: 'not-an-email',
    affiliation: '',
    designation: '',
    coAuthors: '',
    title: 'Hi',
    abstract: 'Too short',
    keywordsText: '',
    category: 'Unknown Law',
    submissionType: 'research_paper',
    fileName: 'paper.pdf',
    fileSizeBytes: 1024,
    manuscriptContentText: '',
    originalityDeclared: false,
    copyrightConsent: false,
    spamAnswer: '99',
    expectedSpamAnswer: '7',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.authorName);
  assert.ok(result.errors.authorEmail);
  assert.ok(result.errors.fileName);
  assert.ok(result.errors.originalityDeclared);
  assert.ok(result.errors.copyrightConsent);
  assert.ok(result.errors.spamAnswer);
});

test('validateManuscriptSubmission accepts valid .docx submission', () => {
  const result = validateManuscriptSubmission({
    authorName: 'Aarav Menon',
    authorEmail: 'aarav.menon@example.edu',
    affiliation: 'Independent Legal Researcher',
    designation: 'Research Scholar',
    coAuthors: '',
    title: 'Constitutional Safeguards in Administrative Adjudication',
    abstract:
      'This doctrinal study examines procedural fairness, reasoned decision-making, and judicial review standards across administrative tribunals.',
    keywordsText: 'Administrative Law, Natural Justice, Judicial Review',
    category: 'Administrative Law',
    submissionType: 'research_paper',
    fileName: 'administrative_adjudication.docx',
    fileSizeBytes: 245000,
    manuscriptContentText: 'Full manuscript text...',
    originalityDeclared: true,
    copyrightConsent: true,
    spamAnswer: '7',
    expectedSpamAnswer: '7',
  });
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, {});
});

test('stripAuthorMetadataForBlindReview removes author PII and redacts body text', () => {
  const manuscript: Manuscript = {
    id: 'ms-1',
    trackingId: 'KJLR-2026-AB12CD',
    authorUid: 'uid-author-1',
    authorName: 'Meera Krishnan',
    authorEmail: 'meera@law.edu',
    affiliation: 'National Law Study Centre',
    designation: 'LL.M. Candidate',
    coAuthors: 'Rohan Das',
    title: 'Proportionality and Digital Privacy',
    abstract: 'An analytical review of proportionality doctrine in constitutional privacy jurisprudence.',
    keywords: ['Privacy', 'Constitutional Law'],
    category: 'Constitutional Law',
    submissionType: 'research_paper',
    fileName: 'Meera_Krishnan_Draft.docx',
    fileSizeBytes: 12000,
    manuscriptContentText:
      'Prepared by Meera Krishnan (meera@law.edu) at National Law Study Centre. This paper examines proportionality.',
    originalityDeclared: true,
    copyrightConsent: true,
    status: 'Under Peer Review',
    editorialNotes: '',
    assignedReviewerUids: ['rev-1'],
  };

  const blind = stripAuthorMetadataForBlindReview(manuscript);
  assert.equal('authorName' in blind, false);
  assert.equal('authorEmail' in blind, false);
  assert.equal('authorUid' in blind, false);
  assert.equal(blind.blindFileName, 'KJLR-2026-AB12CD_BLIND_COPY.docx');
  assert.equal(blind.blindContentText.includes('Meera Krishnan'), false);
  assert.equal(blind.blindContentText.includes('meera@law.edu'), false);
  assert.equal(blind.blindContentText.includes('National Law Study Centre'), false);
  assert.ok(blind.blindContentText.includes('[REDACTED FOR BLIND REVIEW]'));
});

test('formatCitation produces OSCOLA, Bluebook, and APA without fabricating DOI or ISSN', () => {
  const pub: Publication = {
    id: 'pub-1',
    title: 'Doctrinal Foundations of Judicial Independence',
    publicationType: 'research_paper',
    authors: ['Ananya Sen'],
    affiliations: ['Independent Researcher'],
    abstract: 'Abstract text exceeding twenty characters for testing.',
    keywords: ['Constitutional Law', 'Judiciary'],
    category: 'Constitutional Law',
    issueId: 'vol1-issue1',
    volume: 1,
    issueNumber: 1,
    pageRange: '12-34',
    publicationDate: 'June 2026',
    doi: '',
    bodyText: 'Body text exceeding twenty characters.',
    manuscriptId: 'ms-1',
  };

  const oscola = formatCitation(pub, 'OSCOLA', 'To be assigned');
  const bluebook = formatCitation(pub, 'Bluebook', 'To be assigned');
  const apa = formatCitation(pub, 'APA', 'To be assigned');

  assert.ok(oscola.includes("Ananya Sen, 'Doctrinal Foundations of Judicial Independence' (2026) 1(1) Koko Journal of Legal Research 12"));
  assert.equal(oscola.includes('doi.org'), false);
  assert.equal(oscola.includes('ISSN'), false);
  assert.ok(bluebook.includes('1 Koko J. Legal Rsch. 12 (2026)'));
  assert.ok(apa.includes('Sen, A. (2026). Doctrinal Foundations of Judicial Independence.'));
});

test('filterPublications filters by type, category, and search query', () => {
  const pubs: Publication[] = [
    {
      id: 'p1',
      title: 'Environmental Liability and Precautionary Principle',
      publicationType: 'research_paper',
      authors: ['Author One'],
      affiliations: ['Affiliation'],
      abstract: 'Examination of environmental liability doctrines.',
      keywords: ['Environment', 'Tort'],
      category: 'Environmental Law',
      issueId: 'v1i1',
      volume: 1,
      issueNumber: 1,
      pageRange: '1-20',
      publicationDate: '2026',
      doi: '',
      bodyText: 'Full text of environmental paper.',
      manuscriptId: '',
    },
    {
      id: 'p2',
      title: 'Recent Trends in Commercial Arbitration Seats',
      publicationType: 'legal_article',
      authors: ['Author Two'],
      affiliations: ['Affiliation'],
      abstract: 'Practical legal article on commercial arbitration.',
      keywords: ['Arbitration'],
      category: 'Arbitration and Alternative Dispute Resolution',
      issueId: '',
      volume: 0,
      issueNumber: 0,
      pageRange: '',
      publicationDate: '2026',
      doi: '',
      bodyText: 'Full text of arbitration article.',
      manuscriptId: '',
    },
  ];

  assert.equal(filterPublications(pubs, { type: 'research_paper' }).length, 1);
  assert.equal(filterPublications(pubs, { category: 'Environmental Law' }).length, 1);
  assert.equal(filterPublications(pubs, { query: 'arbitration' }).length, 1);
});

test('computePublicationStats excludes demo specimens from real publication counts', () => {
  const stats = computePublicationStats({
    manuscripts: [],
    publications: [
      {
        id: 'demo-1',
        title: 'Demo Specimen',
        publicationType: 'research_paper',
        authors: ['Specimen'],
        affiliations: ['Template'],
        abstract: 'Specimen abstract text for layout demonstration.',
        keywords: ['Demo'],
        category: 'Constitutional Law',
        issueId: 'demo-issue',
        volume: 1,
        issueNumber: 1,
        pageRange: '1-10',
        publicationDate: 'Forthcoming',
        doi: '',
        bodyText: 'Specimen text content for layout preview.',
        manuscriptId: '',
        isDemo: true,
      },
    ],
    issues: [],
    boardMembers: [],
    subscriberCount: 3,
  });

  assert.equal(stats.publishedResearchPapers, 0);
  assert.equal(stats.newsletterSubscribers, 3);
});

test('searchJournalCatalog returns empty results for blank query', () => {
  const res = searchJournalCatalog({
    query: '   ',
    publications: DEMO_SPECIMEN_PUBLICATIONS,
    issues: [DEMO_INAUGURAL_ISSUE],
    boardMembers: [],
    policies: Object.values(POLICY_PAGES),
    settings: DEFAULT_JOURNAL_SETTINGS,
  });
  assert.equal(res.items.length, 0);
  assert.equal(res.counts.all, 0);
});

test('searchJournalCatalog matches publications, categories, issues, policies, and founder profile', () => {
  const policies = Object.values(POLICY_PAGES);

  const copyrightRes = searchJournalCatalog({
    query: 'copyright',
    publications: DEMO_SPECIMEN_PUBLICATIONS,
    issues: [DEMO_INAUGURAL_ISSUE],
    boardMembers: [],
    policies,
    settings: DEFAULT_JOURNAL_SETTINGS,
  });
  assert.ok(copyrightRes.counts.policies >= 1);
  assert.ok(copyrightRes.counts.people === 1);
  assert.ok(copyrightRes.items.some((i) => i.targetPage === 'copyright-policy'));
  assert.ok(copyrightRes.items.some((i) => i.id === 'person-founder'));

  const scopedPolicies = searchJournalCatalog({
    query: 'copyright',
    scope: 'policies',
    publications: DEMO_SPECIMEN_PUBLICATIONS,
    issues: [DEMO_INAUGURAL_ISSUE],
    boardMembers: [],
    policies,
    settings: DEFAULT_JOURNAL_SETTINGS,
  });
  assert.ok(scopedPolicies.items.length >= 1);
  assert.ok(scopedPolicies.items.every((i) => i.kind === 'policies'));

  const constitutionalRes = searchJournalCatalog({
    query: 'Constitutional',
    publications: DEMO_SPECIMEN_PUBLICATIONS,
    issues: [DEMO_INAUGURAL_ISSUE],
    boardMembers: [],
    policies,
    settings: DEFAULT_JOURNAL_SETTINGS,
  });
  assert.ok(constitutionalRes.counts.publications >= 1);
  assert.ok(constitutionalRes.counts.categories >= 1);
  assert.ok(constitutionalRes.items.some((i) => i.targetCategory === 'Constitutional Law'));

  const founderRes = searchJournalCatalog({
    query: 'PIMR Gwalior',
    publications: DEMO_SPECIMEN_PUBLICATIONS,
    issues: [DEMO_INAUGURAL_ISSUE],
    boardMembers: [],
    policies,
    settings: DEFAULT_JOURNAL_SETTINGS,
  });
  assert.equal(founderRes.counts.people, 1);
  assert.equal(founderRes.items[0]?.title, 'Kunal Koko');

  const noneRes = searchJournalCatalog({
    query: 'xyznonexistentterm987',
    publications: DEMO_SPECIMEN_PUBLICATIONS,
    issues: [DEMO_INAUGURAL_ISSUE],
    boardMembers: [],
    policies,
    settings: DEFAULT_JOURNAL_SETTINGS,
  });
  assert.equal(noneRes.items.length, 0);
  assert.equal(noneRes.counts.all, 0);
});

test('generateVisibilityOrderRef matches KJLR-RVA schema pattern', () => {
  const ref = generateVisibilityOrderRef(2026, () => 0.4);
  assert.match(ref, /^KJLR-RVA-2026-[A-Z0-9]{6}$/);
});

test('validateVisibilityOrderInput enforces PDF upload, consent, platforms, and payment confirmation', () => {
  const invalid = validateVisibilityOrderInput({
    authorName: 'A',
    authorEmail: 'bad-email',
    contactNumber: '123',
    paperTitle: 'Law',
    abstract: 'Too short',
    pdfFileName: 'paper.docx',
    pdfFileSizeBytes: 2048,
    preferredPlatforms: [],
    authorConsent: false,
    paymentConfirmed: false,
    paymentReference: '12',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.authorName);
  assert.ok(invalid.errors.authorEmail);
  assert.ok(invalid.errors.contactNumber);
  assert.ok(invalid.errors.paperTitle);
  assert.ok(invalid.errors.abstract);
  assert.ok(invalid.errors.pdfFileName);
  assert.ok(invalid.errors.preferredPlatforms);
  assert.ok(invalid.errors.authorConsent);
  assert.ok(invalid.errors.paymentReference);
  assert.ok(invalid.errors.paymentConfirmed);

  const valid = validateVisibilityOrderInput({
    authorName: 'Riya Sharma',
    authorEmail: 'riya.sharma@law.edu',
    contactNumber: '+91 9876543210',
    paperTitle: 'Digital Copyright Enforcement and Intermediary Safe Harbours in India',
    abstract:
      'This legal research paper critically analyzes copyright enforcement norms, notice-and-takedown duties, and intermediary liability under Indian statutory jurisprudence.',
    pdfFileName: 'digital_copyright_enforcement.pdf',
    pdfFileSizeBytes: 512000,
    preferredPlatforms: ['SSRN – Elsevier', 'Academia.edu', 'Google Scholar'],
    authorConsent: true,
    paymentConfirmed: true,
    paymentReference: 'UTR20261213004921',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('buildUpiPaymentUri builds encoded UPI intent only for valid UPI IDs', () => {
  assert.equal(
    buildUpiPaymentUri({
      upiId: '',
      payeeName: 'Koko Legal Publications',
      amountInr: 399,
      transactionNote: 'KJLR Visibility',
    }),
    ''
  );
  assert.equal(
    buildUpiPaymentUri({
      upiId: 'invalid-no-at-symbol',
      payeeName: 'Koko Legal Publications',
      amountInr: 399,
      transactionNote: 'KJLR Visibility',
    }),
    ''
  );
  const uri = buildUpiPaymentUri({
    upiId: 'kokolegal@upi',
    payeeName: 'Koko Legal Publications',
    amountInr: 399,
    transactionNote: 'KJLR Visibility Assistance',
  });
  assert.ok(uri.startsWith('upi://pay?pa=kokolegal%40upi'));
  assert.ok(uri.includes('am=399.00'));
  assert.ok(uri.includes('cu=INR'));
});

test('validateVisibilityOrderStepOne validates paper & consent before payment step', () => {
  const step1Valid = validateVisibilityOrderStepOne({
    authorName: 'Riya Sharma',
    authorEmail: 'riya.sharma@law.edu',
    contactNumber: '+91 9876543210',
    paperTitle: 'Digital Copyright Enforcement and Intermediary Safe Harbours in India',
    abstract:
      'This legal research paper critically analyzes copyright enforcement norms, notice-and-takedown duties, and intermediary liability under Indian statutory jurisprudence.',
    pdfFileName: 'digital_copyright_enforcement.pdf',
    pdfFileSizeBytes: 512000,
    preferredPlatforms: ['SSRN – Elsevier'],
    authorConsent: true,
  });
  assert.equal(step1Valid.valid, true);
});

test('getTodayIsoDate and formatLiveDateTime return non-empty formatted date and time with seconds', () => {
  const sampleDate = new Date(2026, 11, 14, 15, 4, 9);
  assert.equal(getTodayIsoDate(sampleDate), '2026-12-14');

  const formatted = formatLiveDateTime(sampleDate);
  assert.ok(formatted.dateLabel.includes('2026'));
  assert.ok(formatted.shortDateLabel.includes('2026'));
  assert.match(formatted.timeLabel, /\d{1,2}:\d{2}:\d{2}/);
});

test('estimateReadTimeMinutes calculates at least 1 minute and scales with word count', () => {
  assert.equal(estimateReadTimeMinutes('Short update.'), 1);
  const longText = Array.from({ length: 650 }, () => 'jurisprudence').join(' ');
  assert.equal(estimateReadTimeMinutes(longText), 3);
});

test('validateBlogPostInput rejects incomplete entries and accepts valid daily news or blog uploads', () => {
  const invalid = validateBlogPostInput({
    title: 'Hi',
    postType: 'Daily News',
    category: '',
    authorName: 'A',
    summary: 'Short',
    content: 'Too brief',
    tagsText: '',
    publishDate: '',
    sourceOrCitation: '',
    featured: false,
    status: 'Published',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.category);
  assert.ok(invalid.errors.authorName);
  assert.ok(invalid.errors.summary);
  assert.ok(invalid.errors.content);
  assert.ok(invalid.errors.publishDate);

  const valid = validateBlogPostInput({
    title: 'Supreme Court Clarifies Limitation Norms in Commercial Arbitration Petitions',
    postType: 'Daily News',
    category: 'Arbitration and Alternative Dispute Resolution',
    authorName: 'KJLR Daily Legal Desk',
    summary:
      'A concise daily legal briefing summarizing the bench reasoning on statutory limitation periods under Section 34.',
    content:
      'In a significant procedural ruling delivered this week, the bench reiterated strict adherence to statutory timelines under Section 34 of the Arbitration and Conciliation Act, emphasizing predictability in commercial dispute resolution.',
    tagsText: 'Arbitration, Section 34, Daily News',
    publishDate: '2026-12-14',
    sourceOrCitation: 'KJLR Daily Legal Desk',
    featured: true,
    status: 'Published',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('filterBlogPosts hides drafts by default, filters by postType/category/query, and prioritizes featured posts', () => {
  const posts: BlogPost[] = [
    {
      id: 'b1',
      title: 'Daily Parliamentary Legal Digest',
      postType: 'Daily News',
      category: 'Constitutional Law',
      authorName: 'Desk',
      authorUid: 'u1',
      summary: 'Daily update on parliamentary bills and committee reports.',
      content: 'Detailed legislative update covering constitutional amendments and procedural debates.',
      tags: ['Parliament', 'Daily News'],
      publishDate: '2026-12-14',
      sourceOrCitation: '',
      featured: false,
      status: 'Published',
    },
    {
      id: 'b2',
      title: 'Featured Case Note on Copyright Fair Dealing',
      postType: 'Case Update',
      category: 'Intellectual Property Law',
      authorName: 'Kunal Koko',
      authorUid: 'u1',
      summary: 'Analysis of statutory fair dealing defences in academic publishing.',
      content: 'Comprehensive commentary on fair dealing exceptions and scholarly quotation rights.',
      tags: ['Copyright', 'IP'],
      publishDate: '2026-12-12',
      sourceOrCitation: '',
      featured: true,
      status: 'Published',
    },
    {
      id: 'b3',
      title: 'Unpublished Draft Blog on Corporate Governance',
      postType: 'Legal Blog',
      category: 'Corporate and Commercial Law',
      authorName: 'Author',
      authorUid: 'u2',
      summary: 'Draft summary awaiting editorial review before publication.',
      content: 'Draft body discussing board accountability and fiduciary duties under corporate statutes.',
      tags: ['Corporate'],
      publishDate: '2026-12-15',
      sourceOrCitation: '',
      featured: false,
      status: 'Draft',
    },
  ];

  const published = filterBlogPosts(posts, {});
  assert.equal(published.length, 2);
  assert.equal(published[0]?.id, 'b2'); // featured first

  const withDrafts = filterBlogPosts(posts, { includeDrafts: true });
  assert.equal(withDrafts.length, 3);

  const dailyOnly = filterBlogPosts(posts, { postType: 'Daily News' });
  assert.equal(dailyOnly.length, 1);
  assert.equal(dailyOnly[0]?.id, 'b1');

  const queryMatch = filterBlogPosts(posts, { query: 'fair dealing' });
  assert.equal(queryMatch.length, 1);
  assert.equal(queryMatch[0]?.id, 'b2');
});

test('searchJournalCatalog indexes published Daily News & Blog posts', () => {
  const res = searchJournalCatalog({
    query: 'Daily Legal News Dispatch',
    publications: DEMO_SPECIMEN_PUBLICATIONS,
    blogPosts: DEMO_SPECIMEN_BLOG_POSTS,
    issues: [DEMO_INAUGURAL_ISSUE],
    boardMembers: [],
    policies: Object.values(POLICY_PAGES),
    settings: DEFAULT_JOURNAL_SETTINGS,
  });
  assert.ok(res.counts.blogs >= 1);
  const blogHit = res.items.find((item) => item.kind === 'blogs');
  assert.ok(blogHit);
  assert.equal(blogHit?.targetPage, 'blog');
  assert.ok(blogHit?.targetPostId);
});

test('searchJournalCatalog indexes the upcoming Internships (Coming Soon) program', () => {
  const res = searchJournalCatalog({
    query: 'internship',
    publications: DEMO_SPECIMEN_PUBLICATIONS,
    blogPosts: DEMO_SPECIMEN_BLOG_POSTS,
    issues: [DEMO_INAUGURAL_ISSUE],
    boardMembers: [],
    policies: Object.values(POLICY_PAGES),
    settings: DEFAULT_JOURNAL_SETTINGS,
  });
  const internHit = res.items.find((item) => item.id === 'program-internships');
  assert.ok(internHit);
  assert.equal(internHit?.targetPage, 'internships');
  assert.ok(internHit?.meta.includes('Coming Soon'));
});

test('validateManuscriptSubmission validates optional authorBio length and stripAuthorMetadataForBlindReview excludes authorBio', () => {
  const overLimit = validateManuscriptSubmission({
    authorName: 'Aarav Menon',
    authorEmail: 'aarav.menon@example.edu',
    affiliation: 'Independent Legal Researcher',
    designation: 'Research Scholar',
    coAuthors: '',
    authorBio: 'a'.repeat(2001),
    title: 'Constitutional Safeguards in Administrative Adjudication',
    abstract:
      'This doctrinal study examines procedural fairness, reasoned decision-making, and judicial review standards across administrative tribunals.',
    keywordsText: 'Administrative Law, Natural Justice',
    category: 'Administrative Law',
    submissionType: 'research_paper',
    fileName: 'paper.docx',
    fileSizeBytes: 120000,
    manuscriptContentText: 'Body text...',
    originalityDeclared: true,
    copyrightConsent: true,
    spamAnswer: '7',
    expectedSpamAnswer: '7',
  });
  assert.equal(overLimit.valid, false);
  assert.ok(overLimit.errors.authorBio);

  const validWithBio = validateManuscriptSubmission({
    authorName: 'Aarav Menon',
    authorEmail: 'aarav.menon@example.edu',
    affiliation: 'Independent Legal Researcher',
    designation: 'Research Scholar',
    coAuthors: '',
    authorBio: 'Advocate practicing constitutional and administrative law in New Delhi.',
    title: 'Constitutional Safeguards in Administrative Adjudication',
    abstract:
      'This doctrinal study examines procedural fairness, reasoned decision-making, and judicial review standards across administrative tribunals.',
    keywordsText: 'Administrative Law, Natural Justice',
    category: 'Administrative Law',
    submissionType: 'research_paper',
    fileName: 'paper.docx',
    fileSizeBytes: 120000,
    manuscriptContentText: 'Body text...',
    originalityDeclared: true,
    copyrightConsent: true,
    spamAnswer: '7',
    expectedSpamAnswer: '7',
  });
  assert.equal(validWithBio.valid, true);

  const blind = stripAuthorMetadataForBlindReview({
    id: 'ms-bio-1',
    trackingId: 'KJLR-2026-ZZ99AA',
    authorUid: 'uid-1',
    authorName: 'Aarav Menon',
    authorEmail: 'aarav@example.edu',
    affiliation: 'Law Centre',
    designation: 'Advocate',
    coAuthors: '',
    authorBio: 'Private bio text that must never appear in blind review',
    title: 'Constitutional Safeguards',
    abstract: 'Abstract text exceeding thirty characters for testing blind stripping.',
    keywords: ['Constitutional Law'],
    category: 'Constitutional Law',
    submissionType: 'research_paper',
    fileName: 'paper.docx',
    fileSizeBytes: 5000,
    manuscriptContentText: 'Manuscript body',
    originalityDeclared: true,
    copyrightConsent: true,
    status: 'Submitted',
    editorialNotes: '',
    assignedReviewerUids: [],
  });
  assert.equal('authorBio' in blind, false);
});

test('validateRegistrationInput, validateEmailSignInInput, and mapFirebaseAuthError handle valid and invalid states', () => {
  const badReg = validateRegistrationInput({
    fullName: 'A',
    email: 'invalid',
    password: '123',
    confirmPassword: '456',
    publisherBio: 'b'.repeat(2005),
  });
  assert.equal(badReg.valid, false);
  assert.ok(badReg.errors.fullName);
  assert.ok(badReg.errors.email);
  assert.ok(badReg.errors.password);
  assert.ok(badReg.errors.confirmPassword);
  assert.ok(badReg.errors.publisherBio);

  const goodReg = validateRegistrationInput({
    fullName: 'Priya Sharma',
    email: 'priya.sharma@law.edu',
    password: 'securePassword1',
    confirmPassword: 'securePassword1',
    publisherBio: 'LL.M. scholar focusing on copyright and digital media law.',
  });
  assert.equal(goodReg.valid, true);
  assert.deepEqual(goodReg.errors, {});

  const badLogin = validateEmailSignInInput({ email: 'bad', password: '' });
  assert.equal(badLogin.valid, false);
  assert.ok(badLogin.errors.email);
  assert.ok(badLogin.errors.password);

  assert.ok(
    mapFirebaseAuthError({ code: 'auth/operation-not-allowed' }).includes('Firebase Console')
  );
  assert.ok(
    mapFirebaseAuthError({ code: 'auth/popup-blocked' }).includes('popup')
  );
  assert.ok(
    mapFirebaseAuthError({ code: 'auth/email-already-in-use' }).includes('already exists')
  );
  assert.ok(
    mapFirebaseAuthError({ code: 'auth/unauthorized-domain' }, 'example.github.io').includes('example.github.io')
  );
  assert.ok(
    mapFirebaseAuthError({ code: 'auth/account-exists-with-different-credential' }).includes('different sign-in method')
  );
  assert.ok(
    mapFirebaseAuthError({ code: 'auth/network-request-failed' }).includes('Network error')
  );
});

test('buildPublicationPayloadFromManuscript enforces Firestore bounds and preserves authorBio for direct admin approval', () => {
  const longAffiliation = 'Department of Constitutional & Public Law, '.repeat(6).slice(0, 220);
  const ms: Manuscript = {
    id: 'ms-direct-approve-1',
    trackingId: 'KJLR-2026-DIR123',
    authorUid: 'author-uid-1',
    authorName: 'Dr. Kavita Rao',
    authorEmail: 'kavita.rao@law.edu',
    affiliation: longAffiliation,
    designation: 'Professor of Law',
    coAuthors: 'Adv. Sameer Joshi; Prof. Meera Nair',
    authorBio: 'Professor of Public Law specializing in judicial review and federalism.',
    title: 'Federal Fiscal Autonomy and Judicial Review in India',
    abstract:
      'An analytical study of fiscal federalism, constitutional remedies, and judicial deference across Indian Supreme Court jurisprudence.',
    keywords: ['Constitutional Law', 'Federalism', 'Judicial Review'],
    category: 'Constitutional Law',
    submissionType: 'research_paper',
    fileName: 'federal_autonomy.docx',
    fileSizeBytes: 245000,
    manuscriptContentText: '',
    originalityDeclared: true,
    copyrightConsent: true,
    status: 'Submitted',
    editorialNotes: '',
    assignedReviewerUids: [],
  };

  const payload = buildPublicationPayloadFromManuscript(ms);
  assert.deepEqual(payload.authors, ['Dr. Kavita Rao', 'Adv. Sameer Joshi', 'Prof. Meera Nair']);
  assert.equal(payload.affiliations.length, 1);
  assert.ok(payload.affiliations[0].length <= 160, 'Affiliation must be clamped to <=160 chars for Firestore isBoundedStringList');
  assert.equal(payload.authorBio, ms.authorBio);
  assert.ok(payload.bodyText.length >= 20, 'Fallback bodyText must satisfy >=20 chars when Word file had no pasted text');
  assert.equal(payload.manuscriptId, ms.id);
  assert.equal(payload.volume, 1);
  assert.equal(payload.issueNumber, 1);
  assert.ok(payload.publicationDate.length >= 4);

  const sanitized = sanitizePublicationInput({
    ...payload,
    authors: [],
    affiliations: ['x'.repeat(200)],
  });
  assert.equal(sanitized.authors[0], 'KJLR Contributor');
  assert.equal(sanitized.affiliations[0].length, 160);
});

test('validateEditorAccessRequest enforces credentials, expertise, and editor/reviewer role bounds', () => {
  const invalid = validateEditorAccessRequest({
    applicantName: 'A',
    applicantEmail: 'not-an-email',
    affiliation: '',
    designation: 'X',
    requestedRole: 'editor',
    expertiseText: '   ',
    statement: 'Too short',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.applicantName);
  assert.ok(invalid.errors.applicantEmail);
  assert.ok(invalid.errors.affiliation);
  assert.ok(invalid.errors.designation);
  assert.ok(invalid.errors.expertiseText);
  assert.ok(invalid.errors.statement);

  const valid = validateEditorAccessRequest({
    applicantName: 'Dr. Meera Deshmukh',
    applicantEmail: 'meera.deshmukh@law.edu',
    affiliation: 'National Law University, Delhi',
    designation: 'Associate Professor of Constitutional Law',
    requestedRole: 'editor',
    expertiseText: 'Constitutional Law, Administrative Law, Human Rights Law',
    statement:
      'Over 8 years of peer-review and editorial experience across constitutional and comparative public law journals.',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

