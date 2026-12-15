import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPublicationPdf,
  buildRunningHeaderText,
  normalizePdfText,
  parseManuscriptBlocks,
  sanitizePdfFilename,
  stripInlineMarkdown,
} from './pdfExport';
import { DEMO_SPECIMEN_PUBLICATIONS } from '../data/journalContent';
import type { Publication } from './journalLogic';

test('normalizePdfText preserves WinAnsi punctuation while converting unsupported glyphs', () => {
  const input = 'Fee: ₹399 → Free (₹0) — “Constitutional Review” · § 14 © 2026';
  const normalized = normalizePdfText(input);
  assert.ok(normalized.includes('INR 399'));
  assert.ok(normalized.includes('->'));
  assert.ok(normalized.includes('INR 0'));
  assert.ok(normalized.includes('—'));
  assert.ok(normalized.includes('“Constitutional Review”'));
  assert.ok(!normalized.includes('₹'));
  assert.ok(!normalized.includes('→'));
});

test('stripInlineMarkdown removes bold, italic, and code markers cleanly', () => {
  const cleaned = stripInlineMarkdown(
    'In **Kesavananda Bharati** (*1973*) under `Article 21`, __basic structure__ governs.'
  );
  assert.equal(
    cleaned,
    'In Kesavananda Bharati (1973) under Article 21, basic structure governs.'
  );
});

test('parseManuscriptBlocks parses headings, subheadings, blockquotes, lists, and paragraphs', () => {
  const sample = [
    '## 1. Introduction',
    '',
    'First paragraph of doctrinal analysis.',
    '',
    '### 1.1 Statutory Context',
    '',
    '> Proportionality requires a legitimate aim and rational nexus.',
    '',
    '- Constitutional supremacy',
    '- Procedural fairness',
    '',
    '1. First holding',
    '2. Second holding',
  ].join('\n');

  const blocks = parseManuscriptBlocks(sample);
  assert.deepEqual(
    blocks.map((b) => b.type),
    ['h2', 'paragraph', 'h3', 'blockquote', 'bullet', 'bullet', 'numbered', 'numbered']
  );
  assert.equal(blocks[0].text, '1. Introduction');
  assert.equal(blocks[2].text, '1.1 Statutory Context');
  assert.equal(blocks[3].text, 'Proportionality requires a legitimate aim and rational nexus.');
  assert.equal(blocks[6].marker, '1.');
  assert.equal(blocks[6].text, 'First holding');
});

test('buildRunningHeaderText formats multi-author et al. and truncates cleanly', () => {
  const longPaper: Publication = {
    ...DEMO_SPECIMEN_PUBLICATIONS[0],
    authors: ['Dr. Ananya Deshmukh', 'Adv. Rohan Verma'],
    title:
      'A Comprehensive Doctrinal Inquiry into Constitutional Review, Administrative Discretion, and Procedural Fairness in Indian Public Law',
  };
  const header = buildRunningHeaderText(longPaper, 60);
  assert.ok(header.startsWith('Dr. Ananya Deshmukh et al. — '));
  assert.ok(header.length <= 60);
  assert.ok(header.endsWith('…'));
});

test('sanitizePdfFilename includes volume/issue for journal papers and omits for legal articles', () => {
  assert.match(
    sanitizePdfFilename(DEMO_SPECIMEN_PUBLICATIONS[0]),
    /^JNLR_Vol1_Issue1_[a-z0-9_]+\.pdf$/
  );
  assert.match(
    sanitizePdfFilename(DEMO_SPECIMEN_PUBLICATIONS[1]),
    /^JNLR_[a-z0-9_]+\.pdf$/
  );
  assert.ok(!sanitizePdfFilename(DEMO_SPECIMEN_PUBLICATIONS[1]).includes('Vol0'));
});

test('buildPublicationPdf generates valid multi-page PDF binary for full research paper', () => {
  const richPaper: Publication = {
    ...DEMO_SPECIMEN_PUBLICATIONS[0],
    isDemo: false,
    doi: '10.12345/jnlr.2026.01.001',
    bodyText: `${DEMO_SPECIMEN_PUBLICATIONS[0].bodyText}\n\n### 4.1 Comparative Judicial Standards\n\n> Procedural fairness is not a technical ornament; it is the constitutional grammar through which public power justifies itself to citizens.\n\n- Rational nexus between statutory object and administrative measure.\n- Least restrictive means where fundamental liberties are engaged.\n\n${Array.from(
      { length: 8 },
      (_, i) =>
        `Paragraph ${i + 1}: In contemporary Indian constitutional adjudication, courts increasingly synthesize textual fidelity with structural proportionality when reviewing executive orders affecting digital privacy, economic liberty, and institutional autonomy across federal jurisdictions.`
    ).join('\n\n')}`,
  };

  const doc = buildPublicationPdf(richPaper, 'To be assigned');
  assert.ok(doc.getNumberOfPages() >= 2, 'Expected multi-page journal offprint');

  const rawBytes = doc.output('arraybuffer');
  const headerAscii = Buffer.from(rawBytes.slice(0, 8)).toString('ascii');
  assert.ok(headerAscii.startsWith('%PDF-1.'), `Unexpected PDF header: ${headerAscii}`);
  assert.ok(rawBytes.byteLength > 4000, 'Expected substantial typeset PDF output');
});

test('buildPublicationPdf handles minimal legal article without bio, DOI, or page range', () => {
  const minimalArticle: Publication = {
    ...DEMO_SPECIMEN_PUBLICATIONS[1],
    authorBio: '',
    doi: '',
    pageRange: '',
    affiliations: [],
    keywords: [],
  };

  const doc = buildPublicationPdf(minimalArticle, 'To be assigned');
  assert.ok(doc.getNumberOfPages() >= 1);
  const rawBytes = doc.output('arraybuffer');
  assert.ok(Buffer.from(rawBytes.slice(0, 5)).toString('ascii') === '%PDF-');
});
