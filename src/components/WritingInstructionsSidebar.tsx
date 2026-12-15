import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckSquare, FileText, Newspaper } from 'lucide-react';
import type { RoutePage } from './Layout';

export type InstructionGuideMode = 'research_paper' | 'blog_news';

interface WritingInstructionsSidebarProps {
  defaultMode?: InstructionGuideMode;
  onNavigate?: (
    page: RoutePage,
    opts?: {
      category?: string;
      paperId?: string;
      postId?: string;
      openBlogUpload?: boolean;
      query?: string;
      focusOrderForm?: boolean;
    }
  ) => void;
  onOpenBlogUpload?: () => void;
}

export function WritingInstructionsSidebar({
  defaultMode = 'research_paper',
  onNavigate,
  onOpenBlogUpload,
}: WritingInstructionsSidebarProps) {
  const [mode, setMode] = useState<InstructionGuideMode>(defaultMode);

  return (
    <section
      aria-label="Writing and Formatting Instructions"
      className="bg-white border border-[#E6E3DA] p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="space-y-1 border-b border-[#E6E3DA] pb-4">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#8B6914] font-semibold">
          Author &amp; Contributor Guide
        </p>
        <h2 className="font-serif text-xl text-[#0B1F3A] font-semibold leading-snug">
          Writing &amp; Formatting Instructions
        </h2>
        <p className="text-xs text-[#64748B] leading-relaxed">
          Step-by-step structure, length, typography, and citation standards for JNLR submissions.
        </p>
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Select writing instruction guide"
        className="grid grid-cols-2 gap-1.5 bg-[#F4F3EE] p-1 border border-[#E6E3DA]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'research_paper'}
          onClick={() => setMode('research_paper')}
          className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            mode === 'research_paper'
              ? 'bg-[#0B1F3A] text-white'
              : 'text-[#334155] hover:text-[#0B1F3A]'
          }`}
        >
          <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Research Paper
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'blog_news'}
          onClick={() => setMode('blog_news')}
          className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            mode === 'blog_news'
              ? 'bg-[#0B1F3A] text-white'
              : 'text-[#334155] hover:text-[#0B1F3A]'
          }`}
        >
          <Newspaper className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Blog &amp; News
        </button>
      </div>

      {mode === 'research_paper' ? (
        <div className="space-y-5 text-xs text-[#334155] leading-relaxed">
          {/* 01. Structure */}
          <div className="space-y-2">
            <h3 className="font-serif text-sm font-semibold text-[#0B1F3A]">
              01. How to Structure a Research Paper
            </h3>
            <ol className="space-y-1.5 list-decimal pl-4 text-[#475569]">
              <li>
                <strong className="text-[#0B1F3A]">Title:</strong> Focused doctrinal title (10–18
                words) reflecting the core legal question.
              </li>
              <li>
                <strong className="text-[#0B1F3A]">Abstract &amp; Keywords:</strong> 150–300 words
                stating the issue, method, and key conclusion, plus 4–6 keywords.
              </li>
              <li>
                <strong className="text-[#0B1F3A]">Introduction:</strong> Background, research gap,
                central thesis, and scope of inquiry.
              </li>
              <li>
                <strong className="text-[#0B1F3A]">Main Analysis:</strong> Numbered headings
                examining statutes, judicial precedents, and comparative viewpoints.
              </li>
              <li>
                <strong className="text-[#0B1F3A]">Findings &amp; Conclusion:</strong> Concrete
                doctrinal takeaways, reforms, or recommendations.
              </li>
            </ol>
          </div>

          {/* 02. Formatting Specifications */}
          <div className="space-y-2 pt-4 border-t border-[#E6E3DA]">
            <h3 className="font-serif text-sm font-semibold text-[#0B1F3A]">
              02. Document Formatting Specifications
            </h3>
            <dl className="space-y-1.5 text-[#475569]">
              <div className="flex justify-between gap-3">
                <dt className="text-[#64748B]">Research Paper</dt>
                <dd className="font-mono text-[#0B1F3A] text-right tabular-nums">4,000–8,000 words</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#64748B]">Legal Article / Case Note</dt>
                <dd className="font-mono text-[#0B1F3A] text-right tabular-nums">1,500–3,500 words</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#64748B]">File Type</dt>
                <dd className="font-mono text-[#0B1F3A] text-right">.doc / .docx</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#64748B]">Font &amp; Size</dt>
                <dd className="text-[#0B1F3A] text-right">Times New Roman / Garamond, 12pt</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#64748B]">Footnotes</dt>
                <dd className="text-[#0B1F3A] text-right">10pt, single-spaced</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#64748B]">Line Spacing &amp; Margins</dt>
                <dd className="text-[#0B1F3A] text-right">1.5 spacing · 1-inch margins</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#64748B]">Co-Authorship</dt>
                <dd className="text-[#0B1F3A] text-right">Up to 3 authors</dd>
              </div>
            </dl>
          </div>

          {/* 03. Citation Styles */}
          <div className="space-y-2 pt-4 border-t border-[#E6E3DA]">
            <h3 className="font-serif text-sm font-semibold text-[#0B1F3A]">
              03. Citation Standards (Use One Consistently)
            </h3>
            <ul className="space-y-2 text-[#475569]">
              <li>
                <strong className="text-[#0B1F3A]">OSCOLA (4th Ed.):</strong> Preferred for Indian
                &amp; Commonwealth legal research.
                <span className="block font-mono text-[11px] text-[#64748B] mt-0.5">
                  e.g., Kesavananda Bharati v State of Kerala (1973) 4 SCC 225.
                </span>
              </li>
              <li>
                <strong className="text-[#0B1F3A]">Bluebook (21st Ed.):</strong> Accepted for
                international &amp; comparative studies.
              </li>
              <li>
                <strong className="text-[#0B1F3A]">APA (7th Ed.):</strong> Permitted for
                socio-legal &amp; interdisciplinary studies.
              </li>
            </ul>
          </div>

          {/* 04. Blind Review & Originality */}
          <div className="space-y-2 pt-4 border-t border-[#E6E3DA]">
            <h3 className="font-serif text-sm font-semibold text-[#0B1F3A] flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-[#8B6914]" aria-hidden="true" />
              04. Blind-Review &amp; Integrity Rules
            </h3>
            <ul className="space-y-1.5 list-disc pl-4 text-[#475569]">
              <li>Strip author name, institution, email &amp; acknowledgements from the file body.</li>
              <li>Submit strictly original, unpublished work—zero fabricated case citations.</li>
              <li>Verify all statutory sections, paragraph numbers, and judgment years.</li>
            </ul>
          </div>

          {/* Footer Links */}
          {onNavigate && (
            <div className="pt-4 border-t border-[#E6E3DA] flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
              <button
                type="button"
                onClick={() => onNavigate('author-guidelines')}
                className="inline-flex items-center gap-1 text-[#0B1F3A] underline underline-offset-4 hover:text-[#8B6914]"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                Full Guidelines
              </button>
              <button
                type="button"
                onClick={() => onNavigate('submit')}
                className="inline-flex items-center gap-1 text-[#8B6914] hover:text-[#0B1F3A]"
              >
                Submit Paper
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5 text-xs text-[#334155] leading-relaxed">
          {/* 01. Blog & News Formats */}
          <div className="space-y-2">
            <h3 className="font-serif text-sm font-semibold text-[#0B1F3A]">
              01. Post Types &amp; Ideal Length
            </h3>
            <dl className="space-y-1.5 text-[#475569]">
              <div className="flex justify-between gap-3">
                <dt className="text-[#0B1F3A] font-medium">Daily Legal News</dt>
                <dd className="font-mono text-right tabular-nums">250–600 words</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#0B1F3A] font-medium">Case / Court Update</dt>
                <dd className="font-mono text-right tabular-nums">500–1,200 words</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#0B1F3A] font-medium">Legal Blog / Commentary</dt>
                <dd className="font-mono text-right tabular-nums">800–1,800 words</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#0B1F3A] font-medium">Editorial Note / Other</dt>
                <dd className="font-mono text-right tabular-nums">300–1,000 words</dd>
              </div>
            </dl>
          </div>

          {/* 02. How to Write a Crisp Blog or Daily Dispatch */}
          <div className="space-y-2 pt-4 border-t border-[#E6E3DA]">
            <h3 className="font-serif text-sm font-semibold text-[#0B1F3A]">
              02. Step-by-Step Blog Structure
            </h3>
            <ol className="space-y-1.5 list-decimal pl-4 text-[#475569]">
              <li>
                <strong className="text-[#0B1F3A]">Headline:</strong> Clear, factual, under 15
                words (name the court, statute, or core legal issue).
              </li>
              <li>
                <strong className="text-[#0B1F3A]">Lead Summary (2–3 lines):</strong> State the
                ruling, statutory change, or core argument immediately.
              </li>
              <li>
                <strong className="text-[#0B1F3A]">Body Paragraphs:</strong> Keep paragraphs tight
                (3–5 lines each) and explain legal terms clearly for readers.
              </li>
              <li>
                <strong className="text-[#0B1F3A]">Legal Authority:</strong> Cite exact section
                numbers, bench/court names, or Gazette dates.
              </li>
              <li>
                <strong className="text-[#0B1F3A]">Takeaway:</strong> Conclude with practical
                impact for litigants, students, or policymakers.
              </li>
            </ol>
          </div>

          {/* 03. JNLR Upload & Markdown Formatting */}
          <div className="space-y-2 pt-4 border-t border-[#E6E3DA]">
            <h3 className="font-serif text-sm font-semibold text-[#0B1F3A]">
              03. Formatting Inside the Upload Desk
            </h3>
            <ul className="space-y-1.5 list-disc pl-4 text-[#475569]">
              <li>
                Type directly or import a prepared{' '}
                <span className="font-mono text-[#0B1F3A]">.txt</span> /{' '}
                <span className="font-mono text-[#0B1F3A]">.md</span> draft file.
              </li>
              <li>
                Start a line with{' '}
                <span className="font-mono text-[#0B1F3A]">## Section Heading</span> to format
                clean editorial subheadings automatically.
              </li>
              <li>Leave one blank line between paragraphs for clean spacing.</li>
              <li>
                Fill in <strong className="text-[#0B1F3A]">Tags</strong> (3–6 keywords) and{' '}
                <strong className="text-[#0B1F3A]">Source / Case Citation</strong> for attribution.
              </li>
            </ul>
          </div>

          {/* 04. Editorial Verification */}
          <div className="space-y-2 pt-4 border-t border-[#E6E3DA]">
            <h3 className="font-serif text-sm font-semibold text-[#0B1F3A] flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-[#8B6914]" aria-hidden="true" />
              04. Daily News &amp; Blog Ethics
            </h3>
            <ul className="space-y-1.5 list-disc pl-4 text-[#475569]">
              <li>Confirm court orders and official notices against primary records before posting.</li>
              <li>Distinguish factual court reporting from personal legal commentary.</li>
              <li>Avoid unverified claims, copied news copy, or defamatory language.</li>
            </ul>
          </div>

          {/* Footer Links */}
          <div className="pt-4 border-t border-[#E6E3DA] flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
            {onOpenBlogUpload ? (
              <button
                type="button"
                onClick={onOpenBlogUpload}
                className="inline-flex items-center gap-1 text-[#0B1F3A] underline underline-offset-4 hover:text-[#8B6914]"
              >
                Open Blog Upload Desk
              </button>
            ) : onNavigate ? (
              <button
                type="button"
                onClick={() => onNavigate('blog', { openBlogUpload: true })}
                className="inline-flex items-center gap-1 text-[#0B1F3A] underline underline-offset-4 hover:text-[#8B6914]"
              >
                Open Blog Upload Desk
              </button>
            ) : null}
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('author-guidelines')}
                className="inline-flex items-center gap-1 text-[#8B6914] hover:text-[#0B1F3A]"
              >
                Full Guidelines
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
