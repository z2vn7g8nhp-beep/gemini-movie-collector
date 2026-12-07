import { useId } from 'react';
import type { CollectorStamp } from '../utils/collector';
import { buildScallopedSealPath } from '../utils/visualAssets';

interface ArchivalSealStampProps {
  title: string;
  tone: CollectorStamp['tone'];
  unlocked: boolean;
  variant?: 'zhuwen' | 'baiwen';
  size?: number;
  className?: string;
}

const ROYAL_CAMEO_ROSETTE = buildScallopedSealPath(50, 52, 43, 39.2, 16);

/**
 * European Royal Court Cameo Wax & Filigree Crest Stamp.
 * Supports `zhuwen` (luminous porcelain royal cameo cartouche) and
 * `baiwen` (baroque scalloped rosette crest) with 2×2 serif calligraphy.
 */
export function ArchivalSealStamp({
  title,
  tone,
  unlocked,
  variant = 'zhuwen',
  size = 64,
  className = '',
}: ArchivalSealStampProps) {
  const uid = useId().replace(/:/g, '');
  const isGold = tone === 'gold';

  const strokeGold = unlocked ? (isGold ? '#D6A24C' : '#D99E72') : '#D4C5DF';
  const strokeMain = unlocked ? (isGold ? '#B7812D' : '#C44F84') : '#BFAAC9';
  const inkColor = unlocked ? (isGold ? '#8C5C1A' : '#9E3767') : '#A18CB0';
  const bgTop = unlocked ? '#FFFFFF' : '#FBF7FC';
  const bgBottom = unlocked ? (isGold ? '#FFF6E4' : '#FFF1F8') : '#F2E9F6';
  const bgAccent = unlocked ? (isGold ? '#F2D394' : '#F0B6D2') : '#E4D8EC';

  // For baiwen (intaglio royal velvet rosette) when unlocked
  const useVelvetRosette = variant === 'baiwen' && unlocked;

  const chars = Array.from(title.trim()).slice(0, 4);
  const c0 = chars[0] || '';
  const c1 = chars[1] || '';
  const c2 = chars[2] || '';
  const c3 = chars[3] || '';
  const gradId = `royal-cameo-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 104"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${title}${unlocked ? '（已点亮）' : '（未解锁）'}`}
      className={`shrink-0 select-none ${className}`}
    >
      <defs>
        <radialGradient id={gradId} cx="35%" cy="28%" r="74%">
          {useVelvetRosette ? (
            <>
              <stop offset="0%" stopColor={isGold ? '#6E408A' : '#B23A6E'} />
              <stop offset="68%" stopColor={isGold ? '#44235C' : '#7C1F4A'} />
              <stop offset="100%" stopColor={isGold ? '#311746' : '#5E1336'} />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor={bgTop} />
              <stop offset="68%" stopColor={bgBottom} />
              <stop offset="100%" stopColor={bgAccent} stopOpacity="0.45" />
            </>
          )}
        </radialGradient>
      </defs>

      {/* Miniature top European tiara finial */}
      <g opacity={unlocked ? 0.94 : 0.45}>
        <path
          d="M42.8 12.2 L41.5 7.4 L46.1 9.8 L50 5.3 L53.9 9.8 L58.5 7.4 L57.2 12.2 Z"
          fill={useVelvetRosette ? '#F6D688' : strokeGold}
          fillOpacity={useVelvetRosette ? '0.9' : '0.32'}
          stroke={useVelvetRosette ? '#FFF4D2' : strokeGold}
          strokeWidth="0.95"
          strokeLinejoin="round"
        />
        <circle cx="50" cy="4.1" r="1.05" fill={useVelvetRosette ? '#FFF5D6' : strokeGold} />
      </g>

      {/* Variant A: Luminous Royal Cameo Cartouche (zhuwen) */}
      {variant === 'zhuwen' ? (
        <g>
          <rect
            x="10"
            y="14"
            width="80"
            height="80"
            rx="16"
            fill={`url(#${gradId})`}
            stroke={strokeGold}
            strokeWidth="1.65"
          />
          <rect
            x="14.5"
            y="18.5"
            width="71"
            height="71"
            rx="12"
            fill="none"
            stroke={strokeMain}
            strokeWidth="1.05"
            strokeDasharray={unlocked ? undefined : '3 2.5'}
            strokeOpacity={unlocked ? '0.78' : '0.58'}
          />
          <circle cx="19.5" cy="23.5" r="1.4" fill={strokeGold} opacity={unlocked ? 0.92 : 0.45} />
          <circle cx="80.5" cy="23.5" r="1.4" fill={strokeGold} opacity={unlocked ? 0.92 : 0.45} />
          <circle cx="19.5" cy="84.5" r="1.4" fill={strokeGold} opacity={unlocked ? 0.92 : 0.45} />
          <circle cx="80.5" cy="84.5" r="1.4" fill={strokeGold} opacity={unlocked ? 0.92 : 0.45} />
        </g>
      ) : (
        /* Variant B: Baroque Scalloped Royal Rosette (baiwen) */
        <g>
          <path
            d={ROYAL_CAMEO_ROSETTE}
            fill={`url(#${gradId})`}
            stroke={useVelvetRosette ? '#F5D484' : strokeGold}
            strokeWidth="1.7"
          />
          <circle
            cx="50"
            cy="52"
            r="34.2"
            fill="none"
            stroke={useVelvetRosette ? '#FCE5A6' : strokeMain}
            strokeWidth="1.05"
            strokeDasharray={unlocked ? '2 2' : '3 2.5'}
            strokeOpacity={unlocked ? '0.82' : '0.55'}
          />
          <circle
            cx="50"
            cy="52"
            r="29.5"
            fill="none"
            stroke={useVelvetRosette ? '#F5D484' : strokeGold}
            strokeWidth="0.7"
            strokeOpacity="0.65"
          />
        </g>
      )}

      {/* Subtle royal diamond hairline cross */}
      <line
        x1="50"
        y1="26"
        x2="50"
        y2="78"
        stroke={useVelvetRosette ? '#F6D88C' : strokeGold}
        strokeWidth="0.65"
        strokeOpacity={unlocked ? '0.34' : '0.22'}
      />
      <line
        x1="24"
        y1="52"
        x2="76"
        y2="52"
        stroke={useVelvetRosette ? '#F6D88C' : strokeGold}
        strokeWidth="0.65"
        strokeOpacity={unlocked ? '0.34' : '0.22'}
      />

      {/* 2×2 Classical Editorial Serif Calligraphy */}
      <g
        fill={useVelvetRosette ? '#FFF5D8' : inkColor}
        fontFamily="'Noto Serif SC', 'Songti SC', Georgia, serif"
        fontWeight="700"
        fontSize="16.8"
        textAnchor="middle"
      >
        <text x="38.5" y="45.8">{c0}</text>
        <text x="61.5" y="45.8">{c1}</text>
        <text x="38.5" y="68.5">{c2}</text>
        <text x="61.5" y="68.5">{c3}</text>
      </g>

      {/* Center micro 4-point diamond jewel */}
      <path
        d="M50 48.2 L51.1 50.9 L53.8 52 L51.1 53.1 L50 55.8 L48.9 53.1 L46.2 52 L48.9 50.9 Z"
        fill={useVelvetRosette ? '#FFE9A8' : strokeGold}
        opacity={unlocked ? '0.92' : '0.45'}
      />

      {/* Sparkling 4-point starlight glints when unlocked */}
      {unlocked && (
        <>
          <path
            d="M15 17 L16 20 L19 21 L16 22 L15 25 L14 22 L11 21 L14 20 Z"
            fill={useVelvetRosette ? '#FFF0C2' : strokeGold}
            opacity="0.92"
          />
          <path
            d="M86 81 L86.8 83.4 L89.2 84.2 L86.8 85 L86 87.4 L85.2 85 L82.8 84.2 L85.2 83.4 Z"
            fill={useVelvetRosette ? '#FAD0E8' : strokeMain}
            opacity="0.85"
          />
        </>
      )}
    </svg>
  );
}
