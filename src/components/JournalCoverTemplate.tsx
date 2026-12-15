import React from 'react';
import { ASSETS } from '../data/journalContent';
import type { JournalIssue } from '../utils/journalLogic';
import { JournalLogo } from './JournalLogo';

interface JournalCoverTemplateProps {
  issue: Pick<JournalIssue, 'volume' | 'issueNumber' | 'year' | 'period' | 'title' | 'status'>;
  issn: string;
  publisher?: string;
  founderName?: string;
  compact?: boolean;
  className?: string;
}

interface CoverPalette {
  bgFrom: string;
  bgMid: string;
  bgTo: string;
  accentLabel: string;
  spineTint: string;
}

const COVER_PALETTES: CoverPalette[] = [
  {
    bgFrom: '#050E1B',
    bgMid: '#0A1A33',
    bgTo: '#11284B',
    accentLabel: 'Midnight Chancery Edition',
    spineTint: 'rgba(200, 162, 74, 0.22)',
  },
  {
    bgFrom: '#081324',
    bgMid: '#10223E',
    bgTo: '#193257',
    accentLabel: 'Oxford Sovereign Edition',
    spineTint: 'rgba(226, 199, 126, 0.24)',
  },
  {
    bgFrom: '#0A111D',
    bgMid: '#131E31',
    bgTo: '#1E2D45',
    accentLabel: 'Archival Jurisprudence Edition',
    spineTint: 'rgba(197, 162, 83, 0.22)',
  },
  {
    bgFrom: '#061523',
    bgMid: '#0C243A',
    bgTo: '#143554',
    accentLabel: 'Prussian Academic Edition',
    spineTint: 'rgba(214, 182, 102, 0.22)',
  },
];

/**
 * Dedicated per-Volume and per-Issue Academic Journal Cover Template.
 * Every volume & issue receives a distinct, deterministic archival bookbinding
 * edition aesthetic grounded in JurisNova's deep midnight navy and metallic gold identity.
 */
export function JournalCoverTemplate({
  issue,
  issn,
  publisher = 'Koko Legal Publications',
  founderName = 'Kunal Koko',
  compact = false,
  className = '',
}: JournalCoverTemplateProps) {
  const paletteIndex = Math.abs((issue.volume * 3 + issue.issueNumber - 1) % COVER_PALETTES.length);
  const palette = COVER_PALETTES[paletteIndex];

  return (
    <div
      className={`relative overflow-hidden border border-[#C8A24A]/45 shadow-lg select-none ${
        compact ? 'aspect-[3/4] p-5' : 'aspect-[3/4] max-w-[340px] w-full p-6 sm:p-7'
      } flex flex-col justify-between text-white ${className}`}
      style={{
        background: `linear-gradient(155deg, ${palette.bgFrom} 0%, ${palette.bgMid} 52%, ${palette.bgTo} 100%)`,
      }}
      aria-label={`JurisNova Law Review Volume ${issue.volume} Issue ${issue.issueNumber} Cover`}
    >
      {/* Subtle Linen Buckram Cover Texture */}
      <img
        src={ASSETS.journalCover}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity pointer-events-none"
      />

      {/* Left Bookbinding Spine Crease */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-3.5 pointer-events-none"
        style={{
          background: `linear-gradient(90deg, rgba(0,0,0,0.48) 0%, ${palette.spineTint} 72%, transparent 100%)`,
        }}
      />

      {/* Double Architectural Metallic Gold Frame */}
      <div
        aria-hidden="true"
        className={`absolute ${compact ? 'inset-2.5' : 'inset-3.5'} border border-[#C8A24A]/55 pointer-events-none`}
      />
      <div
        aria-hidden="true"
        className={`absolute ${compact ? 'inset-3.5' : 'inset-5'} border border-[#C8A24A]/25 pointer-events-none`}
      />

      {/* Top Masthead Band */}
      <div className="relative z-10 text-center space-y-1.5 pt-1">
        <p className="text-[9px] uppercase tracking-[0.26em] text-[#E2C77E] font-medium">
          {publisher}
        </p>
        <div className="w-12 h-px bg-[#C8A24A]/65 mx-auto" />
        <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#CBD5E1]">
          Vol. {issue.volume} · Issue {issue.issueNumber} · {issue.year}
        </p>
      </div>

      {/* Center Crest & Official Journal Title */}
      <div className="relative z-10 flex flex-col items-center text-center my-auto py-3 space-y-3">
        <JournalLogo size={compact ? 50 : 62} />
        <div className="space-y-1">
          <p
            className={`font-serif font-semibold tracking-[0.06em] uppercase text-white leading-tight ${
              compact ? 'text-lg' : 'text-xl sm:text-2xl'
            }`}
          >
            JurisNova
          </p>
          <p
            className={`font-serif uppercase tracking-[0.22em] text-[#E2C77E] ${
              compact ? 'text-[10px]' : 'text-xs'
            }`}
          >
            Law Review
          </p>
        </div>
        <p className="text-[10px] italic font-serif text-[#E2E8F0]/90">
          “Advancing Law. Shaping Tomorrow.”
        </p>
        <div className="w-16 h-px bg-[#C8A24A]/60" />
        <p
          className={`font-serif text-[#F8FAFC] leading-snug line-clamp-2 max-w-[230px] ${
            compact ? 'text-xs' : 'text-sm'
          }`}
        >
          {issue.title}
        </p>
      </div>

      {/* Bottom Institutional Colophon */}
      <div className="relative z-10 border-t border-[#C8A24A]/40 pt-2.5 flex items-end justify-between gap-2 text-[9px] font-mono text-[#CBD5E1]">
        <div className="space-y-0.5 min-w-0">
          <p className="text-[#E2C77E] uppercase tracking-wider truncate">{issue.period}</p>
          <p className="truncate">Founder &amp; Publisher: {founderName}</p>
        </div>
        <div className="text-right shrink-0 space-y-0.5">
          <p className="text-white font-semibold tracking-wider">JNLR</p>
          <p className="text-[#CBD5E1]">ISSN: {issn}</p>
        </div>
      </div>
    </div>
  );
}
