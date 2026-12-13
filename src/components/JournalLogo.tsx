import React from 'react';

interface JournalLogoProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'navy' | 'gold';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<JournalLogoProps['size']>, string> = {
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-20 h-20',
};

/**
 * Official short-form institutional crest emblem for Koko Journal of Legal Research (KJLR).
 * Renders crisp vector geometry at all sizes: double gold hairline frame, scales of justice,
 * and Playfair Display serif "KJLR" monogram.
 */
export function JournalLogo({
  size = 'sm',
  variant = 'navy',
  className = '',
}: JournalLogoProps) {
  const isGoldOutline = variant === 'gold';

  return (
    <svg
      viewBox="0 0 64 64"
      role="img"
      aria-label="KJLR institutional emblem"
      className={`${SIZE_CLASSES[size]} shrink-0 select-none ${className}`}
    >
      <defs>
        <linearGradient id={`kjlrBg-${variant}-${size}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isGoldOutline ? '#112A4C' : '#0F2747'} />
          <stop offset="100%" stopColor="#071529" />
        </linearGradient>
        <linearGradient id={`kjlrGold-${variant}-${size}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E4C97E" />
          <stop offset="50%" stopColor="#C5A34E" />
          <stop offset="100%" stopColor="#9A7826" />
        </linearGradient>
      </defs>

      {/* Outer Institutional Crest Frame */}
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="2"
        fill={`url(#kjlrBg-${variant}-${size})`}
        stroke={`url(#kjlrGold-${variant}-${size})`}
        strokeWidth={isGoldOutline ? '2.2' : '2'}
      />

      {/* Inner Engraved Rule */}
      <rect
        x="6"
        y="6"
        width="52"
        height="52"
        rx="1"
        fill="none"
        stroke="#C5A34E"
        strokeOpacity="0.48"
        strokeWidth="0.9"
      />

      {/* Scales of Justice */}
      <g
        stroke={`url(#kjlrGold-${variant}-${size})`}
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        <circle cx="32" cy="12" r="1.4" fill="#E4C97E" stroke="none" />
        <line x1="32" y1="13.4" x2="32" y2="25.5" />
        <line x1="21.5" y1="16" x2="42.5" y2="16" />
        <path d="M21.5 16 L18.5 21.8 L24.5 21.8 Z" strokeWidth="1" />
        <path d="M18 21.8 Q21.5 24.4 25 21.8" fill="#C5A34E" fillOpacity="0.25" />
        <path d="M42.5 16 L39.5 21.8 L45.5 21.8 Z" strokeWidth="1" />
        <path d="M39 21.8 Q42.5 24.4 46 21.8" fill="#C5A34E" fillOpacity="0.25" />
        <line x1="27.5" y1="25.5" x2="36.5" y2="25.5" />
      </g>

      {/* Hairline Divider */}
      <line
        x1="12"
        y1="30"
        x2="52"
        y2="30"
        stroke="#C5A34E"
        strokeOpacity="0.42"
        strokeWidth="0.75"
      />

      {/* Short-Form Serif Monogram: KJLR */}
      <text
        x="32"
        y="45.5"
        textAnchor="middle"
        fill="#FBFBF9"
        fontFamily="'Playfair Display', Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize="16"
        letterSpacing="1.2"
      >
        KJLR
      </text>

      {/* Subtle Gold Base Rule */}
      <line
        x1="18"
        y1="51.5"
        x2="46"
        y2="51.5"
        stroke={`url(#kjlrGold-${variant}-${size})`}
        strokeWidth="1.2"
      />
    </svg>
  );
}
