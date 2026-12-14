import type { BlogPost, JournalIssue, JournalSettings, Publication } from '../utils/journalLogic';

const ASSET_BASE =
  ((import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL || './').replace(
    /\/?$/,
    '/'
  );

function resolveAssetPath(relativePath: string): string {
  return `${ASSET_BASE}${relativePath.replace(/^\/+/, '')}`;
}

export const ASSETS = {
  heroLibrary: resolveAssetPath('src/assets/images/hero_legal_library_1797109113019.jpg'),
  journalCover: resolveAssetPath('src/assets/images/journal_cover_art_1797109112013.jpg'),
  judicialArchitecture: resolveAssetPath('src/assets/images/judicial_architecture_1797109113657.jpg'),
  legalMonographs: resolveAssetPath('src/assets/images/legal_monographs_1797109114236.jpg'),
  paymentQrImage: resolveAssetPath('assets/aistudio/WhatsApp_Image_2026-12-14_at_00.08.43_a56f5925.jpeg'),
} as const;

export const DEFAULT_PAYMENT_UPI_ID = 'kunalgameing20050830@oksbi';

export const DEFAULT_JOURNAL_SETTINGS: JournalSettings = {
  issn: 'To be assigned',
  journalName: 'Koko Journal of Legal Research',
  abbreviation: 'KJLR',
  publisher: 'Koko Legal Publications',
  founderName: 'Kunal Koko',
  founderBio:
    'Kunal Koko (pen name of Kunal) is an Indian author, legal researcher, and BBA LL.B. (Hons.) candidate based in Gwalior, Madhya Pradesh. Writing in both English and Hindi, his work bridges emotional contemporary storytelling with academic scholarship in intellectual property and digital copyright law.\n\nIn August 2025, Kunal published his debut coming-of-age romance novel, It’s Okk Koko – An Incomplete Tale, which has reached 2,372 lifetime sales across print and digital platforms. Through a minimalist, honest narrative style, his fiction explores themes of first love, unspoken feelings, heartbreak, and personal growth.\n\nAlongside his literary career, Kunal is pursuing his integrated law degree at the Prestige Institute of Management & Research (PIMR), Gwalior. In January 2026, he authored the SSRN research paper "Posthumous Copyright in the Digital Age: Do Indian Authors Retain Control Over Their Works After Death?", focusing on how Indian copyright law protects creators in the digital era.',
  founderAcademicBackground:
    'BBA LL.B. (Hons.) Candidate, Prestige Institute of Management & Research (PIMR), Gwalior, Madhya Pradesh. Author of the SSRN research paper "Posthumous Copyright in the Digital Age: Do Indian Authors Retain Control Over Their Works After Death?" (January 2026) and the debut novel It’s Okk Koko – An Incomplete Tale (August 2025).',
  founderResearchInterests: [
    'Intellectual Property Rights',
    'Digital Copyright Law',
    'Posthumous Copyright & Creator Rights',
    'Legal Scholarship & Publishing',
  ],
  founderProfileUrl: '',
  callForPapersOpen: true,
  callForPapersTitle: 'Inaugural Volume — Volume 1, Issue 1 (Rolling Submissions Open)',
  callForPapersDeadline: 'Rolling Editorial Intake — Open for 2026',
  callForPapersNote:
    'Koko Journal of Legal Research invites original, unpublished research papers, doctrinal analyses, case-law commentaries, and comparative legal studies from law students, advocates, academicians, legal practitioners, and independent researchers across India and internationally.',
  contactEmail: 'Kunal2005singhh@gmail.com',
  editorialOfficeLocation: 'Koko Legal Publications · Gwalior, Madhya Pradesh, India',
  paymentUpiId: DEFAULT_PAYMENT_UPI_ID,
  paymentBeneficiaryName: 'Kunal · Koko Legal Publications',
  paymentBankDetails: '',
};

/**
 * Transparent, clearly labeled demonstration templates so visitors and reviewers
 * can inspect the full journal issue view, paper reading experience, citation generator,
 * and PDF export before formal inaugural issues are published.
 * Never presented as real published scholarship or counted in real statistics.
 */
export const DEMO_INAUGURAL_ISSUE: JournalIssue = {
  id: 'demo-vol1-issue1',
  volume: 1,
  issueNumber: 1,
  year: 2026,
  period: 'Inaugural Issue (Forthcoming)',
  title: 'Inaugural Volume: Foundations in Contemporary Legal Scholarship',
  status: 'forthcoming',
  publishedDate: 'Forthcoming 2026',
  editorialNote:
    'Volume 1, Issue 1 of the Koko Journal of Legal Research (KJLR) is currently accepting submissions under rolling double-blind peer review. Formally published articles will appear here upon completion of editorial review and acceptance.',
  isDemo: true,
};

export const DEMO_SPECIMEN_PUBLICATIONS: Publication[] = [
  {
    id: 'demo-specimen-research-paper',
    title: 'Sample Research Paper Layout: Constitutional Review and Procedural Fairness (Demonstration Specimen)',
    publicationType: 'research_paper',
    authors: ['Specimen Author (Demonstration Layout)'],
    affiliations: ['Layout Template — Not a Published Record'],
    authorBio:
      'SPECIMEN BIO: Authors and publishers who submit manuscripts to Koko Journal of Legal Research (KJLR) may include a short academic or publishing biography (credentials, affiliation, bar enrollment, and research focus). It is concealed during double-blind peer review and published here alongside accepted work.',
    abstract:
      'DEMO CONTENT NOTICE: This entry is a structural demonstration template illustrating how formally published peer-reviewed research papers are displayed on Koko Journal of Legal Research (KJLR). It demonstrates abstract presentation, subject classification, OSCOLA/Bluebook/APA citation formatting, and PDF download output. No fake scholarship or fabricated citations are represented here.',
    keywords: ['Demonstration Template', 'Constitutional Law', 'Double-Blind Peer Review', 'Academic Formatting'],
    category: 'Constitutional Law',
    issueId: 'demo-vol1-issue1',
    volume: 1,
    issueNumber: 1,
    pageRange: '1–12 (Specimen)',
    publicationDate: 'Forthcoming 2026',
    doi: '',
    bodyText: `## 1. Purpose of This Demonstration Specimen

This page demonstrates the dedicated academic reading layout prepared for formally published peer-reviewed research papers in Koko Journal of Legal Research (KJLR). When an original manuscript completes initial screening, double-blind peer review, revision, and final editorial acceptance, the Editor publishes it directly to the live archive in this exact structured format.

## 2. Structural Standards for Published Research Papers

Every formally published research paper in KJLR displays complete bibliographic transparency: full paper title, verified author name(s) and institutional affiliation(s), structured abstract, indexed subject keywords, volume and issue assignment, page numbers where applicable, publication date, standard academic citation formats (OSCOLA, Bluebook, and APA), and a downloadable typeset PDF.

## 3. Identifier & Indexing Integrity

In strict compliance with academic publishing ethics, KJLR displays "ISSN: To be assigned" until official ISSN allocation is completed, and omits the DOI field on papers unless an authentic registered DOI has been formally assigned. KJLR makes no unverified claims of indexing or institutional accreditation.

## 4. Submitting Original Work

Scholars, advocates, law students, and independent researchers may submit original manuscripts via the Submit Your Paper portal. Each submission receives a unique tracking identifier and proceeds through transparent status tracking in the Author Dashboard.`,
    manuscriptId: '',
    isDemo: true,
  },
  {
    id: 'demo-specimen-legal-article',
    title: 'Sample Legal Article Layout: Notes on Statutory Interpretation and Case-Law Commentary (Demonstration Specimen)',
    publicationType: 'legal_article',
    authors: ['Specimen Contributor (Demonstration Layout)'],
    affiliations: ['Layout Template — General Legal Articles Section'],
    authorBio:
      'SPECIMEN BIO: Contributors submitting legal articles or case-law commentary can include an Author / Publisher Bio during submission, which appears at the close of the published article and inside the downloadable typeset PDF.',
    abstract:
      'DEMO CONTENT NOTICE: This specimen demonstrates the General Legal Articles section of Koko Journal of Legal Research (KJLR). KJLR explicitly distinguishes general legal articles and short case-law analyses from formally peer-reviewed research papers published in bound journal issues.',
    keywords: ['Demonstration Template', 'Jurisprudence', 'Case-Law Commentary', 'Legal Articles'],
    category: 'Jurisprudence',
    issueId: '',
    volume: 0,
    issueNumber: 0,
    pageRange: '',
    publicationDate: 'Forthcoming 2026',
    doi: '',
    bodyText: `## 1. Distinction Between Legal Articles and Peer-Reviewed Research Papers

Koko Journal of Legal Research maintains a clear editorial boundary between four categories of scholarly work: (a) general legal articles and legislative or case-law commentaries, (b) submitted research manuscripts under evaluation, (c) accepted research papers in production, and (d) formally published journal articles assigned to a Volume and Issue.

## 2. Scope of the Legal Articles Section

The Legal Articles section accommodates shorter analytical essays, statutory updates, book reviews, and timely case-law commentaries that undergo editorial review for accuracy, clarity, and originality. Full-length doctrinal, empirical, and comparative research papers undergo double-blind peer review prior to formal issue publication.`,
    manuscriptId: '',
    isDemo: true,
  },
];

export const DEMO_SPECIMEN_BLOG_POSTS: BlogPost[] = [
  {
    id: 'demo-daily-news-specimen',
    title: 'Sample Daily Legal News Dispatch: How KJLR Publishes Daily Court & Legislative Updates (Layout Specimen)',
    postType: 'Daily News',
    category: 'Constitutional Law',
    authorName: 'KJLR Editorial Desk (Layout Specimen)',
    authorUid: 'demo',
    summary:
      'LAYOUT SPECIMEN: This template illustrates how daily legal news dispatches, Supreme Court & High Court briefs, and statutory updates appear in the KJLR Daily News & Blog section. Sign in as Publisher/Editor to publish live daily posts.',
    content: `This demonstration entry shows how daily legal news updates are formatted and published on Koko Journal of Legal Research (KJLR).

## Daily Legal Dispatch Format

Editors and contributors can upload fresh daily news briefs, legislative updates, case-law alerts, and short legal commentary directly from the News & Blog Upload Desk or the Editorial Portal. Each post displays its publication date, legal discipline, author credit, estimated reading time, tags, and optional source or court citation reference.

## Publishing Live Posts

Authorized editors and the Publisher (Kunal Koko) can publish live posts immediately, pin breaking legal news as Featured, save drafts for editorial review, or upload plain-text / Markdown draft files directly into the blog editor.`,
    tags: ['Daily Legal News', 'Layout Specimen', 'Court Updates', 'Editorial Desk'],
    publishDate: '2026-12-13',
    sourceOrCitation: 'KJLR Editorial Desk · Layout Preview',
    featured: true,
    status: 'Published',
    isDemo: true,
  },
  {
    id: 'demo-legal-blog-specimen',
    title: 'Sample Legal Blog Entry: Writing Crisp, Accessible Legal Commentary for Contemporary Readers (Layout Specimen)',
    postType: 'Legal Blog',
    category: 'Intellectual Property Rights',
    authorName: 'KJLR Editorial Desk (Layout Specimen)',
    authorUid: 'demo',
    summary:
      'LAYOUT SPECIMEN: Demonstrates long-form legal blog posts, commentary essays, and opinion pieces published alongside daily legal news updates on KJLR.',
    content: `Alongside formally peer-reviewed research papers in bound journal volumes, KJLR provides a dedicated Daily News & Blog space for timely legal blogs, case updates, editorial notes, and contemporary commentary.

## Clear Editorial Distinction

Daily news dispatches and legal blog posts are clearly distinguished from formally peer-reviewed research papers published in KJLR issues. This allows scholars, advocates, and law students to follow current legal developments daily while preserving rigorous double-blind peer review for journal volumes.`,
    tags: ['Legal Blog', 'Commentary', 'Layout Specimen'],
    publishDate: '2026-12-12',
    sourceOrCitation: 'KJLR Blog Desk · Layout Preview',
    featured: false,
    status: 'Published',
    isDemo: true,
  },
];

export interface PolicyPageContent {
  slug: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  sections: Array<{ heading: string; paragraphs: string[]; bullets?: string[] }>;
}

export const POLICY_PAGES: Record<string, PolicyPageContent> = {
  about: {
    slug: 'about',
    title: 'About Koko Journal of Legal Research',
    subtitle: 'An independent academic legal research publishing initiative by Koko Legal Publications.',
    lastUpdated: 'Inaugural Edition · 2026',
    sections: [
      {
        heading: 'Journal Identity & Purpose',
        paragraphs: [
          'Koko Journal of Legal Research (KJLR) is an independent academic legal research journal published by Koko Legal Publications and founded by Kunal Koko. Established under the motto "Advancing Legal Research, Knowledge and Justice", KJLR provides a structured, transparent, and scholarly platform for original legal writing.',
          'The journal welcomes contributions from law students, advocates, judicial and legal professionals, professors, academicians, and independent researchers across India and, where relevant, international jurisdictions.',
        ],
      },
      {
        heading: 'Commitment to Transparency & Academic Integrity',
        paragraphs: [
          'KJLR is committed to honest academic representation from its inception. The journal does not claim official indexing (such as Scopus, Web of Science, or UGC-CARE), institutional accreditation, or impact factors unless and until such recognition is formally and independently verified.',
          'An International Standard Serial Number (ISSN) will be displayed only after official allocation; until then, the journal transparently lists "ISSN: To be assigned". Similarly, Digital Object Identifiers (DOIs) are displayed on articles only when genuinely assigned.',
        ],
      },
      {
        heading: 'Editorial Independence & Distinction of Content',
        paragraphs: [
          'Editorial decisions at KJLR are governed strictly by scholarly merit, originality, legal reasoning, and methodological rigour. Publication is never guaranteed by payment of any fee.',
          'The platform clearly distinguishes between General Legal Articles, Submitted Research Manuscripts, Accepted Research Papers, and Formally Published Journal Articles.',
        ],
      },
    ],
  },
  'aims-scope': {
    slug: 'aims-scope',
    title: 'Aims and Scope',
    subtitle: 'Encouraging doctrinal, comparative, interdisciplinary, and practice-informed legal scholarship.',
    lastUpdated: 'Inaugural Edition · 2026',
    sections: [
      {
        heading: 'Core Editorial Aims',
        paragraphs: [
          'Koko Journal of Legal Research aims to foster rigorous, accessible, and ethically reviewed legal scholarship that illuminates statutory developments, constitutional doctrine, judicial interpretation, and comparative legal frameworks.',
        ],
        bullets: [
          'Publish original doctrinal legal research and critical jurisprudence.',
          'Encourage comparative legal scholarship bridging Indian and international legal traditions.',
          'Support rigorous case-law analyses, legislative critiques, and contemporary legal essays.',
          'Maintain a genuine double-blind peer-review workflow for formal research papers.',
        ],
      },
      {
        heading: 'Types of Contributions Accepted',
        paragraphs: [
          'KJLR accepts two primary publication tracks, each clearly labeled upon publication:',
        ],
        bullets: [
          'Research Papers (4,000–8,000 words): Original doctrinal, comparative, or analytical legal research subject to double-blind peer review.',
          'Legal Articles & Case-Law Analyses (1,500–3,500 words): Concise analyses of recent judgments, statutory amendments, regulatory developments, or legal policy questions.',
        ],
      },
      {
        heading: 'Subject Coverage',
        paragraphs: [
          'Submissions are organized across sixteen core legal disciplines, spanning Constitutional Law, Criminal Law, Corporate and Commercial Law, Contract Law, Intellectual Property Rights, Human Rights Law, Environmental Law, International Law, Administrative Law, Family Law, Cyber Law, Arbitration and ADR, Jurisprudence, Civil Procedure, Criminal Procedure, and Comparative Law.',
        ],
      },
    ],
  },
  'author-guidelines': {
    slug: 'author-guidelines',
    title: 'Author Guidelines',
    subtitle: 'Manuscript preparation, formatting, citation standards, and anonymization requirements.',
    lastUpdated: 'Inaugural Edition · 2026',
    sections: [
      {
        heading: '1. Eligibility & Originality',
        paragraphs: [
          'Submissions are open to law students, advocates, academicians, legal practitioners, and independent researchers. Every manuscript must represent the author’s original, unpublished work and must not be concurrently under review with any other journal, edited volume, or online publication.',
        ],
      },
      {
        heading: '2. Manuscript File Format & Blind Copy Preparation',
        paragraphs: [
          'All manuscripts must be submitted in editable Microsoft Word format (.doc or .docx) through the KJLR Submission Portal.',
        ],
        bullets: [
          'Remove author names, institutional affiliations, email addresses, acknowledgements, and document metadata from the manuscript body to support double-blind peer review.',
          'Use standard 12-point Times New Roman or Garamond font with 1.5 line spacing and 1-inch margins.',
          'Include a concise Abstract (150–300 words) and 4–6 descriptive Keywords.',
          'Co-authorship is permitted up to three authors per manuscript, with all co-author details declared in the submission form.',
        ],
      },
      {
        heading: '3. Recommended Research Paper Structure',
        paragraphs: [
          'Doctrinal research papers (4,000–8,000 words) and general legal articles (1,500–3,500 words) should follow a logical, transparent scholarly structure:',
        ],
        bullets: [
          'Title & Abstract: A clear doctrinal title (10–18 words), followed by a 150–300 word abstract and 4–6 descriptive keywords.',
          'Introduction: Legal background, research problem, central thesis, and scope of analysis.',
          'Main Doctrinal Analysis: Numbered headings examining statutory texts, judicial precedents, legislative debates, and comparative perspectives.',
          'Critical Findings & Conclusion: Synthesized legal findings, policy or doctrinal recommendations, and accurate footnotes.',
        ],
      },
      {
        heading: '4. Citation & Footnoting Standards',
        paragraphs: [
          'Authors must adhere consistently throughout their manuscript to one recognized legal citation standard (10-point single-spaced footnotes):',
        ],
        bullets: [
          'OSCOLA (4th Edition) — preferred for doctrinal and Commonwealth legal scholarship.',
          'The Bluebook (21st Edition) — accepted for international and comparative legal research.',
          'APA (7th Edition) — permitted for socio-legal or interdisciplinary empirical studies.',
        ],
      },
      {
        heading: '5. How to Write & Format Daily News and Legal Blogs',
        paragraphs: [
          'Alongside peer-reviewed journal papers, KJLR publishes Daily Legal News, Case Updates, Legal Blogs, and Editorial Notes in the News & Blog section:',
        ],
        bullets: [
          'Target Length: Daily Legal News (250–600 words), Case Updates (500–1,200 words), Legal Blogs & Essays (800–1,800 words), Editorial Notes (300–1,000 words).',
          'Structure: Lead with a clear factual headline (under 15 words), a 2–3 sentence summary of the ruling or argument, concise paragraphs (3–5 lines), and a practical takeaway.',
          'Formatting in the Upload Desk: Type directly or import a .txt / .md file, separate paragraphs with one blank line, and prefix subheadings with ## (e.g., ## Background and Ratio).',
          'Attribution & Verification: Include exact court names, judgment dates, statute sections, 3–6 topic tags, and primary source citations.',
        ],
      },
      {
        heading: '6. Review Timeline & Author Responsibilities',
        paragraphs: [
          'Upon submission of a research paper, the system generates a unique manuscript tracking ID (KJLR-YYYY-XXXXXX) and dispatches an acknowledgement notice. Authors can monitor progress across all seven editorial stages via their Author Dashboard and respond to revision requests directly within the portal.',
        ],
      },
    ],
  },
  'publication-ethics': {
    slug: 'publication-ethics',
    title: 'Publication Ethics & Malpractice Statement',
    subtitle: 'Standards of scholarly integrity for authors, editors, peer reviewers, and the publisher.',
    lastUpdated: 'Inaugural Edition · 2026',
    sections: [
      {
        heading: 'Editorial Independence & Fairness',
        paragraphs: [
          'Koko Journal of Legal Research evaluates submissions solely on academic merit, legal precision, originality, and relevance to the journal’s aims and scope. Decisions are independent of the author’s race, gender, nationality, institutional prestige, or financial circumstances.',
          'Editorial decisions are strictly separated from any administrative or publication fee considerations. No manuscript is accepted solely on the basis of fee payment.',
        ],
      },
      {
        heading: 'Duties of Authors',
        paragraphs: [
          'Authors must ensure that their work is entirely original, properly attributes all primary and secondary legal authorities, discloses any conflicts of interest, accurately lists all substantial contributors as co-authors, and refrains from simultaneous or redundant submission.',
        ],
      },
      {
        heading: 'Duties of Reviewers',
        paragraphs: [
          'Peer reviewers treat assigned manuscripts as strictly confidential documents, provide objective, reasoned, and constructive academic critiques, identify uncited relevant authorities or potential ethical concerns, and recuse themselves immediately if a conflict of interest arises.',
        ],
      },
      {
        heading: 'Duties of the Publisher',
        paragraphs: [
          'Koko Legal Publications safeguards editorial independence, maintains permanent archival records of published works, enforces transparent correction and retraction procedures, and ensures that no fabricated metrics, unverified indexing claims, or fictitious identifiers appear on the platform.',
        ],
      },
    ],
  },
  'peer-review-policy': {
    slug: 'peer-review-policy',
    title: 'Peer Review Policy',
    subtitle: 'Genuine double-blind peer-review workflow protecting impartiality and scholarly rigour.',
    lastUpdated: 'Inaugural Edition · 2026',
    sections: [
      {
        heading: 'Double-Blind Anonymity Architecture',
        paragraphs: [
          'All research paper submissions to Koko Journal of Legal Research undergo a structured double-blind peer-review process. Both the identity of the author(s) and the identity of the peer reviewer(s) are strictly concealed from one another throughout evaluation.',
          'At the technical platform level, assigned reviewers receive a sanitized review dossier stripped of author names, email addresses, institutional affiliations, and co-author identifiers. Likewise, authors never have access to reviewer identities or confidential reviewer-to-editor remarks.',
        ],
      },
      {
        heading: 'Seven-Stage Editorial Workflow',
        paragraphs: [
          'Every manuscript progresses transparently through tracked stages visible in the Author Dashboard:',
        ],
        bullets: [
          '1. Submitted — Unique tracking ID assigned and receipt acknowledged.',
          '2. Under Initial Screening — Editorial desk verifies scope fit, formatting, anonymization, and originality compliance.',
          '3. Under Peer Review — Assigned to qualified subject-matter reviewer(s) under strict double-blind isolation.',
          '4. Revision Required — Anonymized reviewer feedback and editorial guidance transmitted to the author for revision.',
          '5. Accepted — Formal editorial acceptance granted strictly upon scholarly merit.',
          '6. Rejected — Reasoned decision communicated respectfully when a submission does not meet publication criteria.',
          '7. Published — Final typeset publication assigned to a Volume and Issue (or Legal Articles archive).',
        ],
      },
    ],
  },
  'publication-charges': {
    slug: 'publication-charges',
    title: 'Publication Charges & Transparency Policy',
    subtitle: 'Free website publication on KJLR (₹0) and transparent disclosure of optional paid external platform assistance.',
    lastUpdated: 'Inaugural Edition · 2026',
    sections: [
      {
        heading: 'KJLR Website Publication — Completely Free (₹0)',
        paragraphs: [
          'Publishing directly on the Koko Journal of Legal Research (KJLR) website is completely free of charge (₹0 / $0). There is no submission fee, no initial screening fee, no double-blind peer-review fee, and no website publication or article processing charge (APC) for accepted research papers and legal articles.',
          'Every manuscript published on the KJLR website receives a dedicated archival article webpage, downloadable typeset PDF, and formatted OSCOLA, Bluebook, and APA citations at zero cost to the author.',
        ],
      },
      {
        heading: 'Optional External Academic Platform Visibility Assistance — Paid (₹399 / Paper)',
        paragraphs: [
          'While publication on the KJLR website itself is free, Koko Legal Publications offers an optional paid Research Visibility & Academic Platform Assistance service at ₹399 / Paper for authors who also wish to prepare metadata and submit or increase discoverability on external third-party platforms (SSRN – Elsevier, Academia.edu, and Google Scholar indexing readiness).',
          'This ₹399 optional assistance fee is charged strictly for administrative and technical visibility support across other platforms. It is completely optional, never required for KJLR website publication, and has zero influence on KJLR’s independent double-blind peer review or editorial acceptance decisions.',
        ],
      },
    ],
  },
  'privacy-policy': {
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    subtitle: 'How Koko Journal of Legal Research collects, protects, and uses personal information.',
    lastUpdated: 'Inaugural Edition · 2026',
    sections: [
      {
        heading: 'Information Collected',
        paragraphs: [
          'We collect only the personal and academic information voluntarily provided when creating an author profile, submitting a manuscript, applying to join the editorial or review panel, subscribing to the newsletter, or contacting the editorial office (including name, email address, institutional affiliation, academic designation, and manuscript files).',
        ],
      },
      {
        heading: 'Strict PII Isolation & Use',
        paragraphs: [
          'Author contact details and private account information are used solely for editorial correspondence, manuscript tracking, peer-review coordination, and publication attribution. Author email addresses and personal profiles are strictly isolated and never sold, leased, or disclosed to unauthorized third parties.',
        ],
      },
      {
        heading: 'Data Retention & Deletion Requests',
        paragraphs: [
          'Published bibliographic metadata (author name and affiliation associated with a published article) forms part of the permanent scholarly record. Users may request updates to their private profile or removal from the newsletter mailing list at any time via the Contact Us page.',
        ],
      },
    ],
  },
  'terms-conditions': {
    slug: 'terms-conditions',
    title: 'Terms and Conditions',
    subtitle: 'Terms governing use of the Koko Journal of Legal Research website and publishing portal.',
    lastUpdated: 'Inaugural Edition · 2026',
    sections: [
      {
        heading: 'Use of the Platform',
        paragraphs: [
          'By accessing Koko Journal of Legal Research (KJLR), submitting manuscripts, or downloading published materials, users agree to abide by these Terms and Conditions and all published editorial policies.',
        ],
      },
      {
        heading: 'Academic Disclaimer',
        paragraphs: [
          'Views, legal interpretations, and conclusions expressed in published research papers and legal articles are solely those of the respective authors and do not necessarily reflect the views of Koko Journal of Legal Research, its Editorial Board, Koko Legal Publications, or Founder & Publisher Kunal Koko. Content published on this site is for academic research and educational reference and does not constitute formal legal advice.',
        ],
      },
      {
        heading: 'Prohibited Conduct',
        paragraphs: [
          'Users must not submit plagiarized, defamatory, or fabricated work, attempt to breach double-blind review confidentiality, submit automated spam, or scrape private user data.',
        ],
      },
    ],
  },
  'copyright-policy': {
    slug: 'copyright-policy',
    title: 'Copyright Policy',
    subtitle: 'Author rights, licensing, and academic attribution.',
    lastUpdated: 'Inaugural Edition · 2026',
    sections: [
      {
        heading: 'Grant of Publishing License',
        paragraphs: [
          'Upon formal acceptance of a manuscript, the author(s) grant Koko Legal Publications a non-exclusive (or first-publication, as agreed in the publication consent) right to publish, archive, index, and distribute the work in digital and print formats under Koko Journal of Legal Research (KJLR).',
        ],
      },
      {
        heading: 'Author Retention & Attribution',
        paragraphs: [
          'Authors retain moral rights of attribution and may deposit the published version of record in institutional repositories or personal academic profiles, provided complete bibliographic citation to Koko Journal of Legal Research (KJLR) is maintained.',
        ],
      },
    ],
  },
  'plagiarism-policy': {
    slug: 'plagiarism-policy',
    title: 'Plagiarism Policy',
    subtitle: 'Zero-tolerance stance against plagiarism, self-plagiarism, and citation fabrication.',
    lastUpdated: 'Inaugural Edition · 2026',
    sections: [
      {
        heading: 'Originality Requirement',
        paragraphs: [
          'Every manuscript submitted to KJLR must be accompanied by an explicit Declaration of Originality. Plagiarism—including verbatim copying without quotation and attribution, uncredited paraphrasing, self-plagiarism of previously published work, and fabricated case citations or quotations—is strictly prohibited.',
        ],
      },
      {
        heading: 'Editorial Screening & Sanctions',
        paragraphs: [
          'All submissions undergo similarity and citation verification during initial screening. Manuscripts exhibiting unacceptable overlap or undisclosed duplication are desk-rejected or returned prior to peer review. Proven plagiarism discovered post-publication results in formal retraction in accordance with our Retraction and Correction Policy.',
        ],
      },
    ],
  },
  'retraction-policy': {
    slug: 'retraction-policy',
    title: 'Retraction and Correction Policy',
    subtitle: 'Preserving the accuracy and integrity of the published legal record.',
    lastUpdated: 'Inaugural Edition · 2026',
    sections: [
      {
        heading: 'Corrections (Errata & Corrigenda)',
        paragraphs: [
          'Minor clerical, typographical, or citation errors that do not alter the core legal reasoning or findings of a published article may be corrected through a dated, publicly linked Correction Notice attached to the article record.',
        ],
      },
      {
        heading: 'Formal Retractions',
        paragraphs: [
          'An article will be formally retracted if clear evidence emerges of plagiarism, duplicate publication, fabricated primary sources or case citations, undisclosed major conflicts of interest, or severe ethical misconduct. Retraction notices clearly state the reason for retraction and remain permanently accessible alongside the marked archival record to preserve transparency.',
        ],
      },
    ],
  },
};
