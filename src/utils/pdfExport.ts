import { jsPDF } from 'jspdf';
import { formatCitation, type Publication } from './journalLogic';

export type ManuscriptBlockType =
  | 'h2'
  | 'h3'
  | 'blockquote'
  | 'bullet'
  | 'numbered'
  | 'paragraph';

export interface ManuscriptBlock {
  type: ManuscriptBlockType;
  text: string;
  marker?: string;
}

// WinAnsi-supported Unicode code points above 0xFF (Windows-1252)
const WIN_ANSI_EXTRA_CHARS = new Set([
  0x0152, // Œ
  0x0153, // œ
  0x0160, // Š
  0x0161, // š
  0x0178, // Ÿ
  0x017d, // Ž
  0x017e, // ž
  0x0192, // ƒ
  0x02c6, // ˆ
  0x02dc, // ˜
  0x2013, // –
  0x2014, // —
  0x2018, // ‘
  0x2019, // ’
  0x201a, // ‚
  0x201c, // “
  0x201d, // ”
  0x201e, // „
  0x2020, // †
  0x2021, // ‡
  0x2022, // •
  0x2026, // …
  0x2030, // ‰
  0x2039, // ‹
  0x203a, // ›
  0x20ac, // €
  0x2122, // ™
]);

/**
 * Normalizes text so standard Type1 PDF fonts (Times / Helvetica / Courier in WinAnsi encoding)
 * never render garbled symbols for non-WinAnsi characters such as ₹, arrows, or emojis.
 */
export function normalizePdfText(input: string): string {
  if (!input) return '';
  const replaced = input
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\t/g, '  ')
    .replace(/₹\s?/g, 'INR ')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/⇒/g, '=>')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≠/g, '!=')
    .replace(/[✓✔]/g, '[x]')
    .replace(/[✗✘]/g, '[ ]')
    .replace(/\u00A0/g, ' ');

  let out = '';
  for (const ch of replaced) {
    const code = ch.codePointAt(0) ?? 32;
    if (
      code === 0x0a ||
      (code >= 0x20 && code <= 0x7e) ||
      (code >= 0xa0 && code <= 0xff) ||
      WIN_ANSI_EXTRA_CHARS.has(code)
    ) {
      out += ch;
    } else if (code > 0xff) {
      // Drop unsupported glyphs gracefully rather than corrupting WinAnsi output
      out += ' ';
    }
  }
  return out.replace(/[ ]{2,}/g, ' ');
}

/**
 * Strips raw inline markdown formatting markers (**bold**, *italic*, `code`)
 * so published PDF text reads cleanly like a professionally typeset journal.
 */
export function stripInlineMarkdown(input: string): string {
  return input
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s.,;:!?)']|$)/g, '$1$2')
    .replace(/`([^`\n]+)`/g, '$1');
}

/**
 * Parses manuscript body text into structured typographic blocks
 * (section headings, subheadings, blockquotes, lists, and body paragraphs).
 */
export function parseManuscriptBlocks(bodyText: string): ManuscriptBlock[] {
  const normalized = normalizePdfText(bodyText).trim();
  if (!normalized) return [];

  const blocks: ManuscriptBlock[] = [];
  const rawChunks = normalized.split(/\n{2,}/);

  for (const chunk of rawChunks) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;

    // Check if the chunk consists of multiple individual list/quote/heading lines
    const lines = trimmed
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 1) {
      const line = lines[0];
      if (line.startsWith('### ')) {
        blocks.push({ type: 'h3', text: stripInlineMarkdown(line.replace(/^###\s+/, '')) });
      } else if (line.startsWith('## ') || line.startsWith('# ')) {
        blocks.push({ type: 'h2', text: stripInlineMarkdown(line.replace(/^#+\s+/, '')) });
      } else if (line.startsWith('> ')) {
        blocks.push({ type: 'blockquote', text: stripInlineMarkdown(line.replace(/^>\s+/, '')) });
      } else if (/^[-*•]\s+/.test(line)) {
        blocks.push({ type: 'bullet', text: stripInlineMarkdown(line.replace(/^[-*•]\s+/, '')) });
      } else if (/^\d+[.)]\s+/.test(line) && line.length <= 240) {
        const match = line.match(/^(\d+[.)])\s+(.*)$/);
        if (match) {
          blocks.push({ type: 'numbered', marker: match[1], text: stripInlineMarkdown(match[2]) });
        }
      } else {
        blocks.push({ type: 'paragraph', text: stripInlineMarkdown(line) });
      }
      continue;
    }

    // Multi-line chunk: check if lines are list items, quotes, or mixed heading + text
    const allQuotes = lines.every((l) => l.startsWith('>'));
    if (allQuotes) {
      const combined = lines.map((l) => l.replace(/^>\s?/, '')).join(' ');
      blocks.push({ type: 'blockquote', text: stripInlineMarkdown(combined) });
      continue;
    }

    const allBullets = lines.every((l) => /^[-*•]\s+/.test(l));
    if (allBullets) {
      for (const line of lines) {
        blocks.push({ type: 'bullet', text: stripInlineMarkdown(line.replace(/^[-*•]\s+/, '')) });
      }
      continue;
    }

    const allNumbered = lines.every((l) => /^\d+[.)]\s+/.test(l));
    if (allNumbered) {
      for (const line of lines) {
        const match = line.match(/^(\d+[.)])\s+(.*)$/);
        if (match) {
          blocks.push({ type: 'numbered', marker: match[1], text: stripInlineMarkdown(match[2]) });
        }
      }
      continue;
    }

    // Handle heading immediately followed by body line without blank line
    let paraBuffer: string[] = [];
    const flushPara = () => {
      if (paraBuffer.length > 0) {
        blocks.push({ type: 'paragraph', text: stripInlineMarkdown(paraBuffer.join(' ')) });
        paraBuffer = [];
      }
    };

    for (const line of lines) {
      if (line.startsWith('### ')) {
        flushPara();
        blocks.push({ type: 'h3', text: stripInlineMarkdown(line.replace(/^###\s+/, '')) });
      } else if (line.startsWith('## ') || line.startsWith('# ')) {
        flushPara();
        blocks.push({ type: 'h2', text: stripInlineMarkdown(line.replace(/^#+\s+/, '')) });
      } else if (line.startsWith('> ')) {
        flushPara();
        blocks.push({ type: 'blockquote', text: stripInlineMarkdown(line.replace(/^>\s+/, '')) });
      } else if (/^[-*•]\s+/.test(line)) {
        flushPara();
        blocks.push({ type: 'bullet', text: stripInlineMarkdown(line.replace(/^[-*•]\s+/, '')) });
      } else {
        paraBuffer.push(line);
      }
    }
    flushPara();
  }

  return blocks;
}

/**
 * Formats a concise, collision-free running header string for Pages 2..N.
 */
export function buildRunningHeaderText(paper: Publication, maxChars = 64): string {
  const firstAuthor = normalizePdfText(paper.authors[0] || 'KJLR Contributor').trim();
  const shortAuthor =
    paper.authors.length > 1 ? `${firstAuthor} et al.` : firstAuthor;
  const cleanTitle = normalizePdfText(paper.title).trim();
  const combined = `${shortAuthor} — ${cleanTitle}`;
  if (combined.length <= maxChars) return combined;
  return `${combined.slice(0, Math.max(12, maxChars - 1)).trimEnd()}…`;
}

/**
 * Produces a clean institutional filename for downloaded journal PDFs.
 */
export function sanitizePdfFilename(paper: Publication): string {
  const volTag =
    paper.volume > 0 ? `Vol${paper.volume}_Issue${paper.issueNumber}_` : '';
  const safeSlug = paper.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);
  return `KJLR_${volTag}${safeSlug || 'paper'}.pdf`;
}

/**
 * Extracts a 4-digit publication year for copyright and bibliographic footers.
 */
function extractPublicationYear(publicationDate: string): string {
  const match = publicationDate.match(/(19|20)\d{2}/);
  return match ? match[0] : String(new Date().getFullYear());
}

/**
 * Draws the official Koko Journal of Legal Research (KJLR) vector institutional crest
 * matching JournalLogo.tsx: navy ground, double antique-gold engraved borders,
 * scales of justice, horizontal divider, and bold serif "KJLR" monogram.
 */
function drawKjlrCrest(doc: jsPDF, x: number, y: number, size: number): void {
  const s = size / 64;
  const px = (vx: number) => x + vx * s;
  const py = (vy: number) => y + vy * s;

  // Deep Navy crest field with antique gold outer border
  doc.setFillColor(11, 31, 58);
  doc.setDrawColor(197, 163, 78);
  doc.setLineWidth(1.5 * s);
  doc.roundedRect(px(2), py(2), 60 * s, 60 * s, 2 * s, 2 * s, 'FD');

  // Inner engraved gold hairline frame
  doc.setDrawColor(197, 163, 78);
  doc.setLineWidth(0.75 * s);
  doc.rect(px(6), py(6), 52 * s, 52 * s, 'S');

  // Scales of Justice
  doc.setDrawColor(216, 185, 102);
  doc.setFillColor(228, 201, 126);
  doc.setLineWidth(1.15 * s);

  // Finial dot
  doc.circle(px(32), py(12), 1.4 * s, 'F');
  // Central vertical pillar
  doc.line(px(32), py(13.4), px(32), py(25.5));
  // Balance beam
  doc.line(px(21.5), py(16), px(42.5), py(16));
  // Pedestal base
  doc.line(px(27.5), py(25.5), px(36.5), py(25.5));

  // Left pan cords & dish
  doc.setLineWidth(0.85 * s);
  doc.line(px(21.5), py(16), px(18.5), py(21.8));
  doc.line(px(21.5), py(16), px(24.5), py(21.8));
  doc.line(px(18.2), py(21.8), px(24.8), py(21.8));
  doc.line(px(19.2), py(22.8), px(23.8), py(22.8));

  // Right pan cords & dish
  doc.line(px(42.5), py(16), px(39.5), py(21.8));
  doc.line(px(42.5), py(16), px(45.5), py(21.8));
  doc.line(px(39.2), py(21.8), px(45.8), py(21.8));
  doc.line(px(40.2), py(22.8), px(44.8), py(22.8));

  // Hairline mid-divider
  doc.setDrawColor(197, 163, 78);
  doc.setLineWidth(0.65 * s);
  doc.line(px(12), py(30), px(52), py(30));

  // Serif Monogram: KJLR
  doc.setFont('times', 'bold');
  doc.setFontSize(14.5 * s);
  doc.setTextColor(251, 251, 249);
  doc.text('KJLR', px(32), py(45.2), { align: 'center' });

  // Gold base accent rule
  doc.setDrawColor(216, 185, 102);
  doc.setLineWidth(1.1 * s);
  doc.line(px(18), py(51.5), px(46), py(51.5));
}

/**
 * Splits a paragraph into lines supporting an optional first-line indent
 * (so line 0 wraps cleanly inside `maxWidth - firstLineIndent` and subsequent lines use full `maxWidth`).
 */
function wrapWithFirstLineIndent(
  doc: jsPDF,
  text: string,
  maxWidth: number,
  firstLineIndent: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let currentLine = '';

  const limitForLine = (lineIdx: number) =>
    lineIdx === 0 ? Math.max(40, maxWidth - firstLineIndent) : maxWidth;

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    const limit = limitForLine(lines.length);
    if (doc.getTextWidth(candidate) <= limit) {
      currentLine = candidate;
    } else if (!currentLine) {
      // Single ultra-long token (e.g., URL) — force split with jsPDF
      const forced = doc.splitTextToSize(word, limit) as string[];
      lines.push(...forced.slice(0, -1));
      currentLine = forced[forced.length - 1] ?? '';
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines;
}

/**
 * Draws a single non-final paragraph line using the native PDF `Tw` (word-spacing) operator
 * so words render as one atomic string and NEVER overlap across different PDF viewers or fonts.
 * Falls back to clean left-alignment for single-word or overly sparse lines.
 */
function drawJustifiedLine(
  doc: jsPDF,
  line: string,
  startX: number,
  y: number,
  targetWidth: number
): void {
  const trimmed = line.trim();
  const spaces = (trimmed.match(/ /g) ?? []).length;
  if (spaces < 1) {
    doc.text(trimmed, startX, y);
    return;
  }

  const naturalWidth = doc.getTextWidth(trimmed);
  const extraSpace = targetWidth - naturalWidth;
  const extraPerGap = extraSpace / spaces;

  // Guard against negative spacing or awkward stretching on sparse lines
  if (extraPerGap <= 0.1 || extraPerGap > 10.5) {
    doc.text(trimmed, startX, y);
    return;
  }

  // Passing a 2-element array makes jsPDF emit native PDF `Tw` word-spacing for `trimmed`
  // and cleanly reset to `0 Tw` afterward, keeping the entire line as one non-overlapping string.
  doc.text([trimmed, ''], startX, y, { align: 'justify', maxWidth: targetWidth });
}

/**
 * Builds a complete, publication-grade Academic Law Journal offprint PDF
 * formatted in classic scholarly law-review typography (A4).
 */
export function buildPublicationPdf(paper: Publication, issnDisplay: string): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const MARGIN_X = 58;
  const CONTENT_W = pageWidth - MARGIN_X * 2;
  const TOP_BODY_Y = 68;
  const BOTTOM_SAFE_Y = pageHeight - 60;

  const cleanIssn = normalizePdfText(issnDisplay || 'To be assigned');
  const cleanTitle = normalizePdfText(paper.title);
  const cleanAuthors = paper.authors.map((a) => normalizePdfText(a).trim()).filter(Boolean);
  const cleanAffiliations = paper.affiliations
    .map((a) => normalizePdfText(a).trim())
    .filter(Boolean);
  const cleanCategory = normalizePdfText(paper.category);
  const cleanDate = normalizePdfText(paper.publicationDate);
  const cleanPageRange = normalizePdfText(paper.pageRange || '');
  const cleanDoi = normalizePdfText(paper.doi || '').trim();
  const cleanAbstract = normalizePdfText(stripInlineMarkdown(paper.abstract));
  const cleanKeywords = paper.keywords.map((k) => normalizePdfText(k).trim()).filter(Boolean);
  const cleanBio = normalizePdfText(paper.authorBio || '').trim();
  const pubYear = extractPublicationYear(cleanDate);

  const trackLabel =
    paper.publicationType === 'research_paper'
      ? 'Peer-Reviewed Research Paper'
      : 'General Legal Article';

  // Embed standard PDF document properties (for Acrobat, Zotero, Mendeley, Chrome PDF Viewer)
  doc.setProperties({
    title: cleanTitle,
    subject: `${cleanCategory} — Koko Journal of Legal Research (KJLR)`,
    author: cleanAuthors.join('; '),
    keywords: cleanKeywords.join(', '),
    creator: 'Koko Journal of Legal Research (KJLR) · Koko Legal Publications',
  });

  let cursorY = 0;

  const startNewPage = () => {
    doc.addPage();
    cursorY = TOP_BODY_Y;
  };

  const ensureSpace = (neededHeight: number) => {
    if (cursorY + neededHeight > BOTTOM_SAFE_Y) {
      startNewPage();
    }
  };

  // =========================================================================
  // 1. PAGE 1 INSTITUTIONAL JOURNAL MASTHEAD
  // =========================================================================
  // Full-bleed navy crown + antique gold rule
  doc.setFillColor(11, 31, 58);
  doc.rect(0, 0, pageWidth, 6, 'F');
  doc.setFillColor(197, 163, 78);
  doc.rect(0, 6, pageWidth, 1.5, 'F');

  const mastheadTop = 22;
  const crestSize = 42;
  drawKjlrCrest(doc, MARGIN_X, mastheadTop, crestSize);

  // Journal Title & Imprint (Center-Left)
  const mastTextX = MARGIN_X + crestSize + 12;
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(11, 31, 58);
  doc.text('KOKO JOURNAL OF LEGAL RESEARCH (KJLR)', mastTextX, mastheadTop + 13);

  doc.setFont('times', 'italic');
  doc.setFontSize(8.8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'An Independent, Double-Blind Peer-Reviewed Academic Law Journal',
    mastTextX,
    mastheadTop + 25.5
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 112, 128);
  doc.text(
    'Published by Koko Legal Publications  ·  Founder & Publisher: Kunal Koko',
    mastTextX,
    mastheadTop + 37.5
  );

  // Right-Aligned Archival Identifiers
  const rightX = pageWidth - MARGIN_X;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(11, 31, 58);
  doc.text(`ISSN: ${cleanIssn}`, rightX, mastheadTop + 12, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(139, 105, 20);
  const volSummary =
    paper.volume > 0
      ? `Vol. ${paper.volume}, Issue ${paper.issueNumber} (${pubYear})`
      : `Legal Articles (${pubYear})`;
  doc.text(volSummary, rightX, mastheadTop + 24.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(100, 112, 128);
  doc.text('Open Access · Scholarly Archive', rightX, mastheadTop + 36.5, { align: 'right' });

  // Classic Law-Review Double Masthead Rule
  cursorY = mastheadTop + crestSize + 11;
  doc.setDrawColor(11, 31, 58);
  doc.setLineWidth(1.5);
  doc.line(MARGIN_X, cursorY, rightX, cursorY);
  doc.setDrawColor(168, 132, 42);
  doc.setLineWidth(0.65);
  doc.line(MARGIN_X, cursorY + 2.8, rightX, cursorY + 2.8);
  cursorY += 16;

  // Honest Demonstration Specimen Notice Banner (ONLY when paper.isDemo === true)
  if (paper.isDemo) {
    const noticeText =
      'DEMONSTRATION LAYOUT SPECIMEN — Structural typesetting preview illustrating KJLR academic publication format; not a formally published scholarly record.';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    const noticeLines = doc.splitTextToSize(noticeText, CONTENT_W - 44) as string[];
    const boxH = noticeLines.length * 10.8 + 13;

    doc.setFillColor(253, 248, 232);
    doc.setDrawColor(186, 146, 48);
    doc.setLineWidth(0.75);
    doc.rect(MARGIN_X, cursorY, CONTENT_W, boxH, 'FD');

    doc.setTextColor(124, 88, 14);
    let ny = cursorY + 12;
    for (const line of noticeLines) {
      doc.text(line, pageWidth / 2, ny, { align: 'center' });
      ny += 10.8;
    }
    cursorY += boxH + 15;
  } else {
    cursorY += 4;
  }

  // =========================================================================
  // 2. CENTERED ACADEMIC LAW REVIEW TITLE & AUTHOR BLOCK
  // =========================================================================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(139, 105, 20);
  const kicker = `${trackLabel.toUpperCase()}   ·   ${cleanCategory.toUpperCase()}`;
  doc.text(kicker, pageWidth / 2, cursorY, { align: 'center' });
  cursorY += 18;

  // Paper Title (Centered Times Bold — conservative width prevents clipping on wide fallback fonts)
  doc.setFont('times', 'bold');
  doc.setFontSize(16.2);
  doc.setTextColor(11, 31, 58);
  const titleLines = doc.splitTextToSize(cleanTitle, CONTENT_W - 56) as string[];
  for (const line of titleLines) {
    ensureSpace(23);
    doc.text(line, pageWidth / 2, cursorY, { align: 'center' });
    cursorY += 20.5;
  }
  cursorY += 5;

  // Author Names (Centered Formal Serif)
  doc.setFont('times', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(28, 36, 48);
  const authorDisplay =
    cleanAffiliations.length > 0
      ? `${cleanAuthors.join(', ')}*`
      : cleanAuthors.join(', ');
  const authorLines = doc.splitTextToSize(authorDisplay, CONTENT_W - 36) as string[];
  for (const line of authorLines) {
    ensureSpace(15);
    doc.text(line, pageWidth / 2, cursorY, { align: 'center' });
    cursorY += 14.5;
  }

  // Institutional Affiliations (Centered Italic Serif)
  if (cleanAffiliations.length > 0) {
    doc.setFont('times', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(78, 90, 108);
    const affText = `*${cleanAffiliations.join('  ·  ')}`;
    const affLines = doc.splitTextToSize(affText, CONTENT_W - 40) as string[];
    for (const line of affLines) {
      ensureSpace(13);
      doc.text(line, pageWidth / 2, cursorY, { align: 'center' });
      cursorY += 12.5;
    }
  }

  // Centered Bibliographic Publication Line
  cursorY += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(92, 104, 122);
  const bibParts: string[] = [`Published: ${cleanDate}`];
  if (paper.volume > 0) {
    bibParts.push(`Vol. ${paper.volume}, Issue ${paper.issueNumber}`);
  }
  if (cleanPageRange) {
    bibParts.push(`pp. ${cleanPageRange}`);
  }
  if (cleanDoi) {
    bibParts.push(`DOI: ${cleanDoi}`);
  }
  const bibLine = bibParts.join('   ·   ');
  const bibLines = doc.splitTextToSize(bibLine, CONTENT_W - 20) as string[];
  for (const line of bibLines) {
    doc.text(line, pageWidth / 2, cursorY, { align: 'center' });
    cursorY += 11.5;
  }

  // Centered Short Gold Ornamental Divider
  cursorY += 5;
  doc.setDrawColor(197, 163, 78);
  doc.setLineWidth(1.2);
  doc.line(pageWidth / 2 - 38, cursorY, pageWidth / 2 + 38, cursorY);
  cursorY += 16;

  // =========================================================================
  // 3. FRAMED ARCHIVAL ABSTRACT & KEYWORDS BOX
  // =========================================================================
  const absPadX = 16;
  const absPadTop = 14;
  const absPadBottom = 13;
  const absInnerW = CONTENT_W - absPadX * 2;
  const absWrapW = absInnerW - 16;

  doc.setFont('times', 'normal');
  doc.setFontSize(9.6);
  const abstractLines = wrapWithFirstLineIndent(doc, cleanAbstract, absWrapW, 0);

  const kwPrefix = 'Keywords:';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  const kwPrefixW = doc.getTextWidth(kwPrefix) + 8;
  doc.setFont('times', 'italic');
  doc.setFontSize(8.6);
  const kwLines =
    cleanKeywords.length > 0
      ? (doc.splitTextToSize(cleanKeywords.join(', '), absWrapW - kwPrefixW) as string[])
      : [];

  const absLineH = 13.8;
  const kwLineH = 12.2;
  const abstractBoxH =
    absPadTop +
    15 + // ABSTRACT label
    abstractLines.length * absLineH +
    (kwLines.length > 0 ? 14 + kwLines.length * kwLineH : 0) +
    absPadBottom;

  // If the box fits comfortably on the current page, render as a unified framed archival box
  if (cursorY + abstractBoxH <= BOTTOM_SAFE_Y) {
    doc.setFillColor(247, 246, 241);
    doc.setDrawColor(217, 213, 201);
    doc.setLineWidth(0.65);
    doc.rect(MARGIN_X, cursorY, CONTENT_W, abstractBoxH, 'FD');

    // Antique gold left accent strip
    doc.setFillColor(168, 132, 42);
    doc.rect(MARGIN_X, cursorY, 2.8, abstractBoxH, 'F');

    let ay = cursorY + absPadTop + 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(11, 31, 58);
    doc.text('ABSTRACT', MARGIN_X + absPadX, ay);
    ay += 15;

    doc.setFont('times', 'normal');
    doc.setFontSize(9.6);
    doc.setTextColor(32, 42, 56);
    for (let i = 0; i < abstractLines.length; i += 1) {
      const isLast = i === abstractLines.length - 1;
      if (isLast) {
        doc.text(abstractLines[i], MARGIN_X + absPadX, ay);
      } else {
        drawJustifiedLine(doc, abstractLines[i], MARGIN_X + absPadX, ay, absWrapW);
      }
      ay += absLineH;
    }

    if (kwLines.length > 0) {
      ay += 4;
      doc.setDrawColor(224, 219, 206);
      doc.setLineWidth(0.5);
      doc.line(MARGIN_X + absPadX, ay, MARGIN_X + CONTENT_W - absPadX, ay);
      ay += 13;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(11, 31, 58);
      doc.text(kwPrefix, MARGIN_X + absPadX, ay);

      doc.setFont('times', 'italic');
      doc.setFontSize(8.6);
      doc.setTextColor(64, 76, 94);
      for (let i = 0; i < kwLines.length; i += 1) {
        doc.text(kwLines[i], MARGIN_X + absPadX + kwPrefixW, ay);
        ay += kwLineH;
      }
    }

    cursorY += abstractBoxH + 18;
  } else {
    // Graceful multi-page fallback for exceptionally long abstracts
    ensureSpace(36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(11, 31, 58);
    doc.text('ABSTRACT', MARGIN_X, cursorY);
    cursorY += 15;

    doc.setFont('times', 'normal');
    doc.setFontSize(9.6);
    doc.setTextColor(32, 42, 56);
    for (let i = 0; i < abstractLines.length; i += 1) {
      ensureSpace(absLineH);
      const isLast = i === abstractLines.length - 1;
      if (isLast) {
        doc.text(abstractLines[i], MARGIN_X, cursorY);
      } else {
        drawJustifiedLine(doc, abstractLines[i], MARGIN_X, cursorY, CONTENT_W - 12);
      }
      cursorY += absLineH;
    }
    if (kwLines.length > 0) {
      cursorY += 8;
      ensureSpace(kwLines.length * kwLineH + 8);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(11, 31, 58);
      doc.text(kwPrefix, MARGIN_X, cursorY);
      doc.setFont('times', 'italic');
      doc.setFontSize(8.6);
      doc.setTextColor(64, 76, 94);
      for (const line of kwLines) {
        doc.text(line, MARGIN_X + kwPrefixW, cursorY);
        cursorY += kwLineH;
      }
    }
    cursorY += 14;
    doc.setDrawColor(217, 213, 201);
    doc.setLineWidth(0.6);
    doc.line(MARGIN_X, cursorY, rightX, cursorY);
    cursorY += 18;
  }

  // =========================================================================
  // 4. SCHOLARLY BODY TYPESETTING (JUSTIFIED PROSE, HEADINGS, LISTS, QUOTES)
  // =========================================================================
  const blocks = parseManuscriptBlocks(paper.bodyText);
  let isFirstParaAfterHeading = true;

  for (const block of blocks) {
    if (block.type === 'h2') {
      // Strict keep-with-next so headings are never orphaned at the bottom of a page
      ensureSpace(68);
      cursorY += 9;
      doc.setFont('times', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(11, 31, 58);
      const hLines = doc.splitTextToSize(block.text, CONTENT_W - 12) as string[];
      for (const line of hLines) {
        ensureSpace(18);
        doc.text(line, MARGIN_X, cursorY);
        cursorY += 15.5;
      }
      // Subtle antique-gold section accent underline with clean editorial breathing room
      const ruleY = cursorY - 10;
      doc.setDrawColor(197, 163, 78);
      doc.setLineWidth(0.95);
      doc.line(MARGIN_X, ruleY, MARGIN_X + 36, ruleY);
      cursorY = ruleY + 14;
      isFirstParaAfterHeading = true;
    } else if (block.type === 'h3') {
      ensureSpace(48);
      cursorY += 5;
      doc.setFont('times', 'bolditalic');
      doc.setFontSize(10.8);
      doc.setTextColor(24, 46, 78);
      const hLines = doc.splitTextToSize(block.text, CONTENT_W) as string[];
      for (const line of hLines) {
        ensureSpace(16);
        doc.text(line, MARGIN_X, cursorY);
        cursorY += 14.5;
      }
      cursorY += 2;
      isFirstParaAfterHeading = true;
    } else if (block.type === 'blockquote') {
      const qIndent = 20;
      const qWidth = CONTENT_W - qIndent - 12;
      doc.setFont('times', 'italic');
      doc.setFontSize(10);
      doc.setTextColor(48, 60, 78);
      const qLines = wrapWithFirstLineIndent(doc, block.text, qWidth, 0);
      const qLineH = 14.2;
      ensureSpace(Math.min(qLines.length * qLineH + 14, 56));
      cursorY += 3;

      for (let i = 0; i < qLines.length; i += 1) {
        ensureSpace(qLineH);
        // Left vertical rule segment beside each line (clean across page breaks)
        doc.setDrawColor(168, 132, 42);
        doc.setLineWidth(1.5);
        doc.line(MARGIN_X + 10, cursorY - 9.5, MARGIN_X + 10, cursorY + 3.5);

        const isLast = i === qLines.length - 1;
        if (isLast) {
          doc.text(qLines[i], MARGIN_X + qIndent, cursorY);
        } else {
          drawJustifiedLine(doc, qLines[i], MARGIN_X + qIndent, cursorY, qWidth);
        }
        cursorY += qLineH;
      }
      cursorY += 7;
      isFirstParaAfterHeading = false;
    } else if (block.type === 'bullet' || block.type === 'numbered') {
      const markerText = block.type === 'bullet' ? '•' : (block.marker ?? '1.');
      const markerOffset = block.type === 'bullet' ? 14 : 22;
      const itemW = CONTENT_W - markerOffset - 6;

      doc.setFont('times', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(28, 36, 48);
      const itemLines = wrapWithFirstLineIndent(doc, block.text, itemW, 0);
      const lineH = 15;

      for (let i = 0; i < itemLines.length; i += 1) {
        ensureSpace(lineH);
        if (i === 0) {
          doc.setFont('times', 'bold');
          doc.setTextColor(139, 105, 20);
          doc.text(markerText, MARGIN_X + 4, cursorY);
          doc.setFont('times', 'normal');
          doc.setTextColor(28, 36, 48);
        }
        const isLast = i === itemLines.length - 1;
        if (isLast) {
          doc.text(itemLines[i], MARGIN_X + markerOffset, cursorY);
        } else {
          drawJustifiedLine(doc, itemLines[i], MARGIN_X + markerOffset, cursorY, itemW);
        }
        cursorY += lineH;
      }
      cursorY += 4;
      isFirstParaAfterHeading = false;
    } else {
      // Standard Academic Law-Review Justified Body Paragraph
      doc.setFont('times', 'normal');
      doc.setFontSize(10.75);
      doc.setTextColor(28, 36, 48);

      // Classic book/journal convention: flush-left right after a heading, subtle 18pt indent thereafter
      const indent = isFirstParaAfterHeading ? 0 : 18;
      const pLines = wrapWithFirstLineIndent(doc, block.text, CONTENT_W, indent);
      const lineH = 15.6;

      // Avoid widow/orphan single-line starts when near bottom of page
      if (pLines.length >= 2 && cursorY + lineH * 2 > BOTTOM_SAFE_Y) {
        startNewPage();
      }

      for (let i = 0; i < pLines.length; i += 1) {
        ensureSpace(lineH);
        const lineX = i === 0 ? MARGIN_X + indent : MARGIN_X;
        const lineW = i === 0 ? CONTENT_W - indent : CONTENT_W;
        const isLast = i === pLines.length - 1;
        if (isLast) {
          doc.text(pLines[i], lineX, cursorY);
        } else {
          drawJustifiedLine(doc, pLines[i], lineX, cursorY, lineW);
        }
        cursorY += lineH;
      }
      cursorY += 7.5;
      isFirstParaAfterHeading = false;
    }
  }

  // =========================================================================
  // 5. END-MATTER: AUTHOR / PUBLISHER BIOGRAPHY
  // =========================================================================
  if (cleanBio) {
    const bioPadX = 16;
    const bioInnerW = CONTENT_W - bioPadX * 2 - 14;
    doc.setFont('times', 'normal');
    doc.setFontSize(9.4);
    const bioLines = wrapWithFirstLineIndent(doc, cleanBio, bioInnerW, 0);
    const bioLineH = 13.6;
    const bioBoxH = 15 + 14 + 14 + bioLines.length * bioLineH + 12;

    ensureSpace(Math.min(bioBoxH + 16, 150));
    cursorY += 10;

    if (cursorY + bioBoxH <= BOTTOM_SAFE_Y) {
      doc.setFillColor(247, 246, 241);
      doc.setDrawColor(217, 213, 201);
      doc.setLineWidth(0.65);
      doc.rect(MARGIN_X, cursorY, CONTENT_W, bioBoxH, 'FD');

      doc.setFillColor(11, 31, 58);
      doc.rect(MARGIN_X, cursorY, 2.8, bioBoxH, 'F');

      let by = cursorY + 18;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(139, 105, 20);
      doc.text('ABOUT THE AUTHOR / PUBLISHER', MARGIN_X + bioPadX, by);
      by += 14;

      doc.setFont('times', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(11, 31, 58);
      doc.text(cleanAuthors.join(', '), MARGIN_X + bioPadX, by);
      by += 14;

      doc.setFont('times', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(45, 55, 72);
      for (let i = 0; i < bioLines.length; i += 1) {
        const isLast = i === bioLines.length - 1;
        if (isLast) {
          doc.text(bioLines[i], MARGIN_X + bioPadX, by);
        } else {
          drawJustifiedLine(doc, bioLines[i], MARGIN_X + bioPadX, by, bioInnerW);
        }
        by += bioLineH;
      }
      cursorY += bioBoxH + 14;
    } else {
      // Multi-page fallback for very long bios
      doc.setDrawColor(217, 213, 201);
      doc.line(MARGIN_X, cursorY, rightX, cursorY);
      cursorY += 16;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(139, 105, 20);
      doc.text('ABOUT THE AUTHOR / PUBLISHER', MARGIN_X, cursorY);
      cursorY += 14;
      doc.setFont('times', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(11, 31, 58);
      doc.text(cleanAuthors.join(', '), MARGIN_X, cursorY);
      cursorY += 14;
      doc.setFont('times', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(45, 55, 72);
      for (const line of bioLines) {
        ensureSpace(bioLineH);
        doc.text(line, MARGIN_X, cursorY);
        cursorY += bioLineH;
      }
      cursorY += 12;
    }
  }

  // =========================================================================
  // 6. END-MATTER: BIBLIOGRAPHIC & EDITORIAL RECORD TABLE
  // =========================================================================
  const metaRows: Array<[string, string]> = [
    ['Journal', 'Koko Journal of Legal Research (KJLR)'],
    ['Publisher', 'Koko Legal Publications (Founder & Publisher: Kunal Koko)'],
    ['Document Track', trackLabel],
    ['Subject Discipline', cleanCategory],
    [
      'Volume & Issue',
      paper.volume > 0
        ? `Volume ${paper.volume}, Issue ${paper.issueNumber}${cleanPageRange ? ` (pp. ${cleanPageRange})` : ''}`
        : 'General Legal Articles Section',
    ],
    ['Publication Date', cleanDate],
    ['ISSN', cleanIssn],
    [
      'Review Standard',
      paper.publicationType === 'research_paper'
        ? 'Double-Blind Peer Review'
        : 'Editorial Desk Review',
    ],
    ['Access & License', 'Open Access · Free Archive (No Publication Fee)'],
  ];
  if (cleanDoi) {
    metaRows.splice(7, 0, ['DOI', cleanDoi]);
  }

  const rowH = 16.5;
  const tableHeaderH = 20;
  const tableTotalH = tableHeaderH + metaRows.length * rowH;
  ensureSpace(tableTotalH + 20);
  cursorY += 6;

  // Table Header Bar
  doc.setFillColor(11, 31, 58);
  doc.rect(MARGIN_X, cursorY, CONTENT_W, tableHeaderH, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(251, 251, 249);
  doc.text('BIBLIOGRAPHIC & EDITORIAL RECORD', MARGIN_X + 10, cursorY + 13);
  cursorY += tableHeaderH;

  const labelColW = 128;
  for (let idx = 0; idx < metaRows.length; idx += 1) {
    const [label, value] = metaRows[idx];
    if (idx % 2 === 1) {
      doc.setFillColor(249, 248, 244);
      doc.rect(MARGIN_X, cursorY, CONTENT_W, rowH, 'F');
    } else {
      doc.setFillColor(255, 255, 255);
      doc.rect(MARGIN_X, cursorY, CONTENT_W, rowH, 'F');
    }

    doc.setDrawColor(226, 222, 212);
    doc.setLineWidth(0.45);
    doc.rect(MARGIN_X, cursorY, CONTENT_W, rowH, 'S');
    doc.line(MARGIN_X + labelColW, cursorY, MARGIN_X + labelColW, cursorY + rowH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(label, MARGIN_X + 10, cursorY + 11.2);

    doc.setFont('times', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(20, 30, 46);
    const valClip = doc.splitTextToSize(value, CONTENT_W - labelColW - 16) as string[];
    doc.text(valClip[0] ?? '', MARGIN_X + labelColW + 10, cursorY + 11.4);

    cursorY += rowH;
  }

  cursorY += 16;

  // =========================================================================
  // 7. END-MATTER: HOW TO CITE THIS PAPER (OSCOLA / BLUEBOOK / APA)
  // =========================================================================
  const citationStyles: Array<'OSCOLA' | 'Bluebook' | 'APA'> = ['OSCOLA', 'Bluebook', 'APA'];
  const citPadX = 15;
  const tagColW = 64;
  // Conservative text measure inside bordered box so citations never overflow right border
  const citTextW = CONTENT_W - citPadX * 2 - tagColW - 22;

  doc.setFont('times', 'normal');
  doc.setFontSize(8.4);
  const preparedCitations = citationStyles.map((st) => ({
    style: st,
    lines: doc.splitTextToSize(
      normalizePdfText(formatCitation(paper, st, cleanIssn)),
      citTextW
    ) as string[],
  }));

  const citLineH = 11.8;
  const citBoxH =
    28 +
    preparedCitations.reduce((acc, item) => acc + item.lines.length * citLineH + 6, 0) +
    8;

  ensureSpace(citBoxH + 30);

  doc.setFillColor(251, 251, 249);
  doc.setDrawColor(168, 132, 42);
  doc.setLineWidth(0.75);
  doc.rect(MARGIN_X, cursorY, CONTENT_W, citBoxH, 'FD');

  // Top gold accent strip inside citation box
  doc.setFillColor(168, 132, 42);
  doc.rect(MARGIN_X, cursorY, CONTENT_W, 2, 'F');

  let cy = cursorY + 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(11, 31, 58);
  doc.text('HOW TO CITE THIS PAPER', MARGIN_X + citPadX, cy);
  cy += 15;

  for (const item of preparedCitations) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(139, 105, 20);
    doc.text(item.style.toUpperCase(), MARGIN_X + citPadX, cy);

    doc.setFont('times', 'normal');
    doc.setFontSize(8.4);
    doc.setTextColor(36, 46, 62);
    for (const line of item.lines) {
      doc.text(line, MARGIN_X + citPadX + tagColW, cy);
      cy += citLineH;
    }
    cy += 5;
  }

  cursorY += citBoxH + 14;

  // =========================================================================
  // 8. PUBLISHER COLOPHON
  // =========================================================================
  doc.setFont('times', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(100, 112, 128);
  const colophonLines = doc.splitTextToSize(
    'Published by Koko Legal Publications · Koko Journal of Legal Research (KJLR) · Editorial Desk: Kunal2005singhh@gmail.com',
    CONTENT_W - 40
  ) as string[];
  ensureSpace(colophonLines.length * 11 + 10);
  for (const line of colophonLines) {
    doc.text(line, pageWidth / 2, cursorY, { align: 'center' });
    cursorY += 11;
  }

  // =========================================================================
  // 9. RUNNING HEADERS (PAGES 2..N) & ARCHIVAL FOOTERS (ALL PAGES 1..N)
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  const leftRunning = buildRunningHeaderText(paper, 54);
  const rightRunning =
    paper.volume > 0
      ? `Koko Journal of Legal Research  ·  Vol. ${paper.volume}, No. ${paper.issueNumber}`
      : 'Koko Journal of Legal Research (KJLR)';

  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);

    // Running Header on Pages 2..N (Page 1 carries the full institutional masthead)
    if (p > 1) {
      doc.setFillColor(11, 31, 58);
      doc.rect(0, 0, pageWidth, 3, 'F');

      doc.setFont('times', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(84, 96, 114);
      doc.text(leftRunning, MARGIN_X, 36);

      doc.setFont('times', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(11, 31, 58);
      doc.text(rightRunning, rightX, 36, { align: 'right' });

      doc.setDrawColor(197, 163, 78);
      doc.setLineWidth(0.55);
      doc.line(MARGIN_X, 43, rightX, 43);
    }

    // Archival Footer on Every Page — single left string + right page number eliminates overlap
    const footerRuleY = pageHeight - 42;
    const footerTextY = pageHeight - 28;

    doc.setDrawColor(217, 213, 201);
    doc.setLineWidth(0.55);
    doc.line(MARGIN_X, footerRuleY, rightX, footerRuleY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 112, 128);
    doc.text(
      `© ${pubYear} Koko Journal of Legal Research (KJLR) · Koko Legal Publications  |  ISSN: ${cleanIssn}`,
      MARGIN_X,
      footerTextY
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(11, 31, 58);
    doc.text(`Page ${p} of ${totalPages}`, rightX, footerTextY, { align: 'right' });
  }

  return doc;
}

export function downloadPublicationPdf(paper: Publication, issnDisplay: string): void {
  const doc = buildPublicationPdf(paper, issnDisplay);
  doc.save(sanitizePdfFilename(paper));
}
