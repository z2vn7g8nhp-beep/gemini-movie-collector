import type { CSSProperties } from 'react';

interface StarSpec {
  id: string;
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  size: number;
  tone: 'gold' | 'rose' | 'wisteria' | 'pearl';
  twinkle: 'a' | 'b' | 'c';
  delay: string;
  desktopOnly?: boolean;
}

const AMBIENT_STARS: StarSpec[] = [
  { id: 'tl-1', top: '64px', left: '4%', size: 13, tone: 'gold', twinkle: 'a', delay: '0s' },
  { id: 'tl-2', top: '122px', left: '11%', size: 7, tone: 'rose', twinkle: 'b', delay: '1.1s' },
  { id: 'tr-1', top: '76px', right: '5%', size: 14, tone: 'wisteria', twinkle: 'c', delay: '0.6s' },
  { id: 'tr-2', top: '154px', right: '10%', size: 8, tone: 'gold', twinkle: 'a', delay: '1.9s' },
  { id: 'ml-1', top: '38%', left: '2.5%', size: 11, tone: 'rose', twinkle: 'b', delay: '0.9s', desktopOnly: true },
  { id: 'ml-2', top: '54%', left: '5%', size: 8, tone: 'gold', twinkle: 'c', delay: '2.4s', desktopOnly: true },
  { id: 'mr-1', top: '42%', right: '3%', size: 12, tone: 'gold', twinkle: 'a', delay: '1.4s', desktopOnly: true },
  { id: 'mr-2', top: '61%', right: '5.5%', size: 7, tone: 'wisteria', twinkle: 'b', delay: '2.8s', desktopOnly: true },
  { id: 'bl-1', bottom: '120px', left: '6%', size: 10, tone: 'wisteria', twinkle: 'c', delay: '1.7s' },
  { id: 'br-1', bottom: '96px', right: '6%', size: 12, tone: 'gold', twinkle: 'a', delay: '0.4s' },
  { id: 'br-2', bottom: '160px', right: '12%', size: 7, tone: 'rose', twinkle: 'b', delay: '2.1s', desktopOnly: true },
  { id: 'top-mid', top: '86px', left: '48%', size: 9, tone: 'gold', twinkle: 'c', delay: '2.6s', desktopOnly: true },
];

const TONE_CLASS: Record<StarSpec['tone'], string> = {
  gold: 'text-[#D8A85A] dark:text-[#F5D68E]',
  rose: 'text-[#DF8CB6] dark:text-[#F7B2D8]',
  wisteria: 'text-[#B496EA] dark:text-[#D5C0FC]',
  pearl: 'text-[#E8C8DC] dark:text-[#FAF0FC]',
};

const TWINKLE_CLASS: Record<StarSpec['twinkle'], string> = {
  a: 'royal-twinkle-a',
  b: 'royal-twinkle-b',
  c: 'royal-twinkle-c',
};

/**
 * Fixed, subtle starlight & golden stardust ambient canvas behind the app.
 * Uses GPU-composited opacity/scale twinkling and respects prefers-reduced-motion.
 */
export function RoyalStarfieldBackdrop() {
  return (
    <div
      aria-hidden="true"
      data-testid="royal-starfield-backdrop"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      {/* Subtle champagne-gold palace corner halo */}
      <div
        className="absolute -left-24 -top-24 h-72 w-72 rounded-full opacity-35 blur-3xl dark:opacity-20"
        style={{
          background:
            'radial-gradient(circle, rgba(246, 212, 162, 0.45) 0%, rgba(255, 198, 226, 0.25) 48%, transparent 72%)',
        }}
      />
      <div
        className="absolute -right-24 top-12 h-80 w-80 rounded-full opacity-35 blur-3xl dark:opacity-22"
        style={{
          background:
            'radial-gradient(circle, rgba(212, 192, 255, 0.45) 0%, rgba(245, 216, 172, 0.22) 52%, transparent 74%)',
        }}
      />

      {/* Crisp 4-point twinkling diamond stars */}
      {AMBIENT_STARS.map((star) => {
        const style: CSSProperties = {
          top: star.top,
          bottom: star.bottom,
          left: star.left,
          right: star.right,
          animationDelay: star.delay,
        };
        return (
          <svg
            key={star.id}
            width={star.size}
            height={star.size}
            viewBox="0 0 16 16"
            fill="none"
            style={style}
            className={`absolute ${TONE_CLASS[star.tone]} ${TWINKLE_CLASS[star.twinkle]} ${
              star.desktopOnly ? 'hidden md:block' : ''
            }`}
          >
            <path
              d="M8 0.5 L9.5 6.5 L15.5 8 L9.5 9.5 L8 15.5 L6.5 9.5 L0.5 8 L6.5 6.5 Z"
              fill="currentColor"
            />
            <circle cx="8" cy="8" r="1.4" fill="#FFFFFF" opacity="0.88" />
          </svg>
        );
      })}

      {/* Tiny stardust dots along outer edges */}
      <span className="royal-twinkle-b absolute left-[7%] top-[24%] h-1.5 w-1.5 rounded-full bg-[#E5BA72]/70 dark:bg-[#F8DC99]/80" />
      <span className="royal-twinkle-a absolute right-[8%] top-[29%] h-1.5 w-1.5 rounded-full bg-[#E498C2]/70 dark:bg-[#F7B6D9]/80" />
      <span className="royal-twinkle-c absolute left-[14%] bottom-[22%] hidden h-1 w-1 rounded-full bg-[#B99BEB]/75 md:block dark:bg-[#D8C2FC]/85" />
      <span className="royal-twinkle-a absolute right-[13%] bottom-[26%] hidden h-1.5 w-1.5 rounded-full bg-[#E5BA72]/75 md:block dark:bg-[#F8DC99]/85" />
    </div>
  );
}

interface RoyalFiligreeCornersProps {
  variant?: 'gold' | 'rose' | 'velvet';
  size?: 'sm' | 'md' | number;
  insetClassName?: string;
}

const FILIGREE_STROKE_CLASS: Record<'gold' | 'rose' | 'velvet', string> = {
  gold: 'text-[#D2A35E] dark:text-[#F0CB82]',
  rose: 'text-[#D68FB5] dark:text-[#F4B4D8]',
  velvet: 'text-[#F2CE82]',
};

/**
 * European Baroque/Rococo gilded corner filigree + sparkling 4-point star diamond glints.
 * Drop inside any `relative` card or modal for an ornate royal court border frame.
 */
export function RoyalFiligreeCorners({
  variant = 'gold',
  size = 'md',
  insetClassName = 'inset-[5px]',
}: RoyalFiligreeCornersProps) {
  const dim = typeof size === 'number' ? size : size === 'sm' ? 20 : 28;
  const colorClass = FILIGREE_STROKE_CLASS[variant];

  const CornerSvg = ({ className }: { className: string }) => (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 28 28"
      fill="none"
      className={`absolute ${colorClass} ${className}`}
    >
      {/* Baroque outer arch & inner scroll curl */}
      <path
        d="M2 22 L2 8 C2 4.5 4.5 2 8 2 L22 2"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M5.5 16.5 C5.5 9.5 9.5 5.5 16.5 5.5"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeLinecap="round"
        opacity="0.48"
      />
      {/* Sparkling 4-point star at corner jewel */}
      <path
        d="M6.5 2.5 L7.4 5.6 L10.5 6.5 L7.4 7.4 L6.5 10.5 L5.6 7.4 L2.5 6.5 L5.6 5.6 Z"
        fill="currentColor"
        opacity="0.9"
      />
      {/* Tiny pearl bead accents */}
      <circle cx="19.5" cy="2.2" r="1.05" fill="currentColor" opacity="0.62" />
      <circle cx="2.2" cy="19.5" r="1.05" fill="currentColor" opacity="0.62" />
    </svg>
  );

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute ${insetClassName} z-[2] select-none`}
    >
      <CornerSvg className="left-0 top-0" />
      <CornerSvg className="right-0 top-0 -scale-x-100" />
      <CornerSvg className="bottom-0 left-0 -scale-y-100" />
      <CornerSvg className="bottom-0 right-0 -scale-x-100 -scale-y-100" />
    </div>
  );
}

interface RoyalStarDividerProps {
  className?: string;
  tone?: 'gold' | 'rose' | 'velvet';
}

export function RoyalStarDivider({
  className = '',
  tone = 'gold',
}: RoyalStarDividerProps) {
  const lineGrad =
    tone === 'velvet'
      ? 'from-transparent via-[#EBC87E]/55 to-transparent'
      : tone === 'rose'
        ? 'from-transparent via-[#DF9AC0]/60 to-transparent dark:via-[#E8AED0]/40'
        : 'from-transparent via-[#D8AE68]/60 to-transparent dark:via-[#EAC67E]/42';
  const starColor =
    tone === 'velvet'
      ? 'text-[#F5D78E]'
      : tone === 'rose'
        ? 'text-[#D479A8] dark:text-[#F4B4D6]'
        : 'text-[#CFA052] dark:text-[#F0CB82]';

  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center gap-2 select-none ${className}`}
    >
      <span className={`h-px flex-1 bg-gradient-to-r ${lineGrad}`} />
      <svg width="7" height="7" viewBox="0 0 12 12" fill="none" className={`${starColor} opacity-65`}>
        <path d="M6 1 L7 5 L11 6 L7 7 L6 11 L5 7 L1 6 L5 5 Z" fill="currentColor" />
      </svg>
      <svg width="11" height="11" viewBox="0 0 14 14" fill="none" className={`${starColor} royal-twinkle-a`}>
        <path d="M7 0.5 L8.4 5.6 L13.5 7 L8.4 8.4 L7 13.5 L5.6 8.4 L0.5 7 L5.6 5.6 Z" fill="currentColor" />
      </svg>
      <svg width="7" height="7" viewBox="0 0 12 12" fill="none" className={`${starColor} opacity-65`}>
        <path d="M6 1 L7 5 L11 6 L7 7 L6 11 L5 7 L1 6 L5 5 Z" fill="currentColor" />
      </svg>
      <span className={`h-px flex-1 bg-gradient-to-l ${lineGrad}`} />
    </div>
  );
}

interface RoyalCrownEmblemProps {
  className?: string;
  size?: number;
}

export function RoyalCrownEmblem({
  className = 'text-[#CFA052] dark:text-[#F2CE82]',
  size = 16,
}: RoyalCrownEmblemProps) {
  return (
    <svg
      width={size}
      height={Math.round(size * 0.78)}
      viewBox="0 0 24 18"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path
        d="M3.2 13.5 L1.8 5.6 L7.2 9.4 L12 3.2 L16.8 9.4 L22.2 5.6 L20.8 13.5 Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 15.8 H20.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="12" cy="2.1" r="1.4" fill="currentColor" />
      <circle cx="2" cy="4.4" r="1.15" fill="currentColor" />
      <circle cx="22" cy="4.4" r="1.15" fill="currentColor" />
      <path
        d="M12 8.2 L12.7 10.1 L14.5 10.8 L12.7 11.5 L12 13.4 L11.3 11.5 L9.5 10.8 L11.3 10.1 Z"
        fill="currentColor"
      />
    </svg>
  );
}

interface RoyalSparkleClusterProps {
  className?: string;
  tone?: 'gold' | 'rose' | 'velvet';
  size?: number;
}

/**
 * Tiny decorative blingbling starlight accent cluster (2 overlapping 4-point stars + micro pearl)
 */
export function RoyalSparkleCluster({
  className = '',
  tone = 'gold',
  size = 20,
}: RoyalSparkleClusterProps) {
  const color =
    tone === 'velvet'
      ? 'text-[#F6DA96]'
      : tone === 'rose'
        ? 'text-[#D87EA8] dark:text-[#F6B6DA]'
        : 'text-[#D4A456] dark:text-[#F2CE82]';

  return (
    <svg
      width={size}
      height={Math.round(size * 0.8)}
      viewBox="0 0 20 16"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${color} ${className}`}
    >
      <path
        d="M7 1 L8.3 5.7 L13 7 L8.3 8.3 L7 13 L5.7 8.3 L1 7 L5.7 5.7 Z"
        fill="currentColor"
        className="royal-twinkle-a"
      />
      <path
        d="M15.2 2.2 L16 4.8 L18.6 5.6 L16 6.4 L15.2 9 L14.4 6.4 L11.8 5.6 L14.4 4.8 Z"
        fill="currentColor"
        opacity="0.78"
        className="royal-twinkle-b"
      />
      <circle cx="13.8" cy="12.2" r="1.15" fill="currentColor" opacity="0.6" />
    </svg>
  );
}
