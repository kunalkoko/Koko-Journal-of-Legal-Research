import React, { useId } from 'react';

interface JournalLogoProps {
  className?: string;
  size?: number;
  variant?: 'navy' | 'light';
}

/**
 * Official JurisNova Law Review (JNLR) Architectural Monogram Crest.
 * Combines a deep midnight-navy architectural seal, brushed antique metallic gold
 * framing, minimalist geometric scales of justice, and the serif "JN" monogram.
 * Suitable for website mastheads, journal covers, PDF offprints, certificates, and documents.
 */
export function JournalLogo({
  className = '',
  size = 44,
  variant = 'navy',
}: JournalLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `jnlr-bg-${uid}`;
  const goldId = `jnlr-gold-${uid}`;

  const isLight = variant === 'light';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="JurisNova Law Review (JNLR) Official Crest"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={isLight ? '#FFFFFF' : '#06101F'} />
          <stop offset="55%" stopColor={isLight ? '#FAF9F5' : '#0B1D38'} />
          <stop offset="100%" stopColor={isLight ? '#F2EFE6' : '#132B50'} />
        </linearGradient>
        <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F0DCA0" />
          <stop offset="48%" stopColor="#C8A24A" />
          <stop offset="100%" stopColor="#9B7729" />
        </linearGradient>
      </defs>

      {/* Architectural Field */}
      <rect x="2" y="2" width="116" height="116" rx="3" fill={`url(#${bgId})`} />

      {/* Outer & Inner Metallic Gold Framing */}
      <rect
        x="7"
        y="7"
        width="106"
        height="106"
        rx="1.5"
        fill="none"
        stroke={`url(#${goldId})`}
        strokeWidth="2"
      />
      <rect
        x="13"
        y="13"
        width="94"
        height="94"
        fill="none"
        stroke={`url(#${goldId})`}
        strokeWidth="0.85"
        strokeOpacity="0.68"
      />

      {/* Architectural Corner Brackets */}
      <path
        d="M13 21 H21 V13 M107 21 H99 V13 M13 99 H21 V107 M107 99 H99 V107"
        fill="none"
        stroke={`url(#${goldId})`}
        strokeWidth="1.35"
      />

      {/* Minimalist Geometric Scales of Justice */}
      <line
        x1="60"
        y1="21"
        x2="60"
        y2="34"
        stroke={`url(#${goldId})`}
        strokeWidth="1.35"
      />
      <circle cx="60" cy="21" r="2.2" fill={`url(#${goldId})`} />
      <line
        x1="36"
        y1="27"
        x2="84"
        y2="27"
        stroke={`url(#${goldId})`}
        strokeWidth="1.25"
      />
      <path
        d="M36 27 L31 35 H41 Z"
        fill="none"
        stroke={`url(#${goldId})`}
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
      <path
        d="M84 27 L79 35 H89 Z"
        fill="none"
        stroke={`url(#${goldId})`}
        strokeWidth="1.05"
        strokeLinejoin="round"
      />

      {/* Primary Serif JN Monogram */}
      <text
        x="60"
        y="77"
        textAnchor="middle"
        fill={isLight ? '#06101F' : '#FFFFFF'}
        fontFamily="'Playfair Display', Georgia, 'Times New Roman', serif"
        fontSize="44"
        fontWeight="700"
        letterSpacing="3"
      >
        JN
      </text>

      {/* Hairline Rule & Sub-Caption */}
      <line
        x1="28"
        y1="87"
        x2="92"
        y2="87"
        stroke={`url(#${goldId})`}
        strokeWidth="1"
        strokeOpacity="0.82"
      />
      <text
        x="60"
        y="99"
        textAnchor="middle"
        fill={isLight ? '#9B7729' : `url(#${goldId})`}
        fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        fontSize="8.5"
        fontWeight="700"
        letterSpacing="3.5"
      >
        LAW REVIEW
      </text>
    </svg>
  );
}
