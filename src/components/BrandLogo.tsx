import { useId } from 'react';

interface BrandLogoProps {
  /** Rendered square size in CSS pixels (default 28 for desktop top bar) */
  size?: number;
  className?: string;
}

/**
 * 「光影志」 (CinéArchive) Dreamy Otome Starlight Emblem
 * Luminous pearl-sakura-lavender crystal tile with rose-champagne cinema gate,
 * moonlit ivory light beam, and rose-quartz archival seal.
 */
export function BrandLogo({ size = 28, className = '' }: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const tileBgId = `brand-tile-${uid}`;
  const rimGradId = `brand-rim-${uid}`;
  const screenBgId = `brand-screen-${uid}`;
  const frameGoldId = `brand-frame-${uid}`;
  const beamGradId = `brand-beam-${uid}`;
  const sealGradId = `brand-seal-${uid}`;
  const screenClipId = `brand-clip-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      data-testid="brand-logo-svg"
      className={`shrink-0 select-none ${className}`}
    >
      <defs>
        {/* Iridescent Sakura-Lavender Pearl Tile */}
        <linearGradient id={tileBgId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0F7" />
          <stop offset="52%" stopColor="#F3E8FF" />
          <stop offset="100%" stopColor="#FCE7F2" />
        </linearGradient>

        {/* Rose-Champagne Crystal Bevel Rim */}
        <linearGradient id={rimGradId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F2B8D2" />
          <stop offset="50%" stopColor="#C9A8EA" />
          <stop offset="100%" stopColor="#E4AE96" />
        </linearGradient>

        {/* Dreamy Twilight Lilac Cinema Gate Interior */}
        <linearGradient id={screenBgId} x1="12" y1="16" x2="52" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9B6CC6" />
          <stop offset="55%" stopColor="#C46B9E" />
          <stop offset="100%" stopColor="#E29AB8" />
        </linearGradient>

        {/* Rose-Champagne Gold Gate Frame */}
        <linearGradient id={frameGoldId} x1="10" y1="15" x2="54" y2="49" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6A6BE" />
          <stop offset="50%" stopColor="#D89F88" />
          <stop offset="100%" stopColor="#B884D4" />
        </linearGradient>

        {/* Luminous Moonlit Pearl Light Beam (光) */}
        <linearGradient id={beamGradId} x1="14" y1="18" x2="44" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="58%" stopColor="#FFF1F8" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#FBE6F4" stopOpacity="0.4" />
        </linearGradient>

        {/* Rose-Quartz Gem Seal (志) */}
        <linearGradient id={sealGradId} x1="38" y1="20" x2="49" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F284AE" />
          <stop offset="100%" stopColor="#BD4B80" />
        </linearGradient>

        <clipPath id={screenClipId}>
          <rect x="13" y="18" width="38" height="28" rx="2.4" />
        </clipPath>
      </defs>

      {/* Outer Pearlescent Squircle */}
      <rect x="1" y="1" width="62" height="62" rx="15" fill={`url(#${tileBgId})`} />
      <rect
        x="1.6"
        y="1.6"
        width="60.8"
        height="60.8"
        rx="14.4"
        stroke={`url(#${rimGradId})`}
        strokeWidth="1.4"
      />

      {/* Delicate Sprocket Dots (Top & Bottom) */}
      <g fill={`url(#${frameGoldId})`} opacity="0.65">
        <rect x="16" y="9.8" width="5.2" height="1.8" rx="0.9" />
        <rect x="29.4" y="9.8" width="5.2" height="1.8" rx="0.9" />
        <rect x="42.8" y="9.8" width="5.2" height="1.8" rx="0.9" />
        <rect x="16" y="52.4" width="5.2" height="1.8" rx="0.9" />
        <rect x="29.4" y="52.4" width="5.2" height="1.8" rx="0.9" />
        <rect x="42.8" y="52.4" width="5.2" height="1.8" rx="0.9" />
      </g>

      {/* Dreamy Rose-Lavender Cinema Gate Frame */}
      <rect
        x="10.2"
        y="15.2"
        width="43.6"
        height="33.6"
        rx="4.4"
        fill={`url(#${screenBgId})`}
        stroke={`url(#${frameGoldId})`}
        strokeWidth="1.8"
      />

      {/* Clipped Dreamy Moonbeam Projection */}
      <g clipPath={`url(#${screenClipId})`}>
        <polygon points="13,18 33.5,18 51,46 21,46" fill="#FFFFFF" fillOpacity="0.16" />
        <polygon points="13,18 26.8,18 44.5,46 23.2,46" fill={`url(#${beamGradId})`} />
        {/* Tiny four-point starlight glint inside screen */}
        <path
          d="M21 24.5 L21.7 26.5 L23.7 27.2 L21.7 27.9 L21 29.9 L20.3 27.9 L18.3 27.2 L20.3 26.5 Z"
          fill="#FFFFFF"
          opacity="0.92"
        />
      </g>

      {/* Rose-Quartz Archival Seal */}
      <rect x="38" y="20.5" width="9.8" height="9.8" rx="2.6" fill={`url(#${sealGradId})`} />
      <rect
        x="39.8"
        y="22.3"
        width="6.2"
        height="6.2"
        rx="1.2"
        stroke="#FFF7FB"
        strokeWidth="0.85"
        strokeOpacity="0.72"
      />
    </svg>
  );
}
