import { useId } from 'react';
import type { MedalCategory, MedalMotif, MedalTier } from '../utils/medals';
import {
  buildScallopedSealPath,
  generateFilmSprocketNotches,
  HOT_FOIL_PALETTES,
} from '../utils/visualAssets';

interface CinemaMedalSvgProps {
  category: MedalCategory;
  motif: MedalMotif;
  tier: MedalTier;
  monogram?: string;
  size?: number;
  className?: string;
  showEngraving?: boolean;
}

const PEARL_RING_16 = generateFilmSprocketNotches(16, 34.4, 50, 52);
const SUNBURST_RAYS_16 = generateFilmSprocketNotches(16, 46.8, 50, 52);
const ROSETTE_OUTER = buildScallopedSealPath(50, 52, 44.5, 40.2, 16);
const ROSETTE_INNER = buildScallopedSealPath(50, 52, 41.2, 37.5, 16);

const TIER_ROMAN: Record<MedalTier, string> = {
  locked: '✧',
  bronze: 'I',
  silver: 'II',
  gold: 'III',
  crimson: 'IV',
};

const TIER_ENGRAVING: Record<MedalTier, string> = {
  locked: 'ROYAL ORDER · LOCKED',
  bronze: 'ROSE BRONZE · ORDER I',
  silver: 'MOON SILVER · ORDER II',
  gold: 'IMPERIAL GOLD · ORDER III',
  crimson: 'SOVEREIGN RUBY · ORDER IV',
};

/**
 * European Royal Court Heraldic Motifs rendered inside jeweled enamel medal wells.
 */
function MedalMotifGlyph({
  motif,
  stroke,
  fill,
  highlight,
}: {
  motif: MedalMotif;
  stroke: string;
  fill: string;
  highlight: string;
}) {
  switch (motif) {
    case 'reel':
      // Royal Starlight Rose Medallion (Cinema Rose)
      return (
        <g stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="50" cy="52" r="14.2" />
          <circle cx="50" cy="52" r="5" fill={fill} fillOpacity="0.24" />
          <circle cx="50" cy="42.5" r="2.1" fill={fill} />
          <circle cx="50" cy="61.5" r="2.1" fill={fill} />
          <circle cx="40.5" cy="52" r="2.1" fill={fill} />
          <circle cx="59.5" cy="52" r="2.1" fill={fill} />
          <path d="M50 47.6 L51.1 50.9 L54.4 52 L51.1 53.1 L50 56.4 L48.9 53.1 L45.6 52 L48.9 50.9 Z" fill={highlight} stroke="none" />
        </g>
      );
    case 'laurel':
      // Imperial Laurel Wreath & Diamond Star
      return (
        <g stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M37 62 C33 53 35 42 44 37" />
          <path d="M63 62 C67 53 65 42 56 37" />
          <path d="M35.5 55 C32 54 31 51 33 49 C35 50 36 53 35.5 55 Z" fill={fill} fillOpacity="0.45" />
          <path d="M37 47 C33.5 45 33.5 42 36 41 C38 42.5 38.5 45 37 47 Z" fill={fill} fillOpacity="0.45" />
          <path d="M64.5 55 C68 54 69 51 67 49 C65 50 64 53 64.5 55 Z" fill={fill} fillOpacity="0.45" />
          <path d="M63 47 C66.5 45 66.5 42 64 41 C62 42.5 61.5 45 63 47 Z" fill={fill} fillOpacity="0.45" />
          <path d="M44.5 64.5 Q50 61.2 55.5 64.5" />
          <path
            d="M50 40.5 L52.3 48.2 L60 50.5 L52.3 52.8 L50 60.5 L47.7 52.8 L40 50.5 L47.7 48.2 Z"
            fill={fill}
            fillOpacity="0.35"
          />
          <circle cx="50" cy="50.5" r="1.8" fill={highlight} stroke="none" />
        </g>
      );
    case 'mask':
      // Royal Venetian Masquerade Mask with Starlight Plume
      return (
        <g stroke={stroke} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path
            d="M34.5 47 C36 42.5 42.5 41.5 50 45 C57.5 41.5 64 42.5 65.5 47 C64.5 55.5 59.5 60 53.5 58.2 C51.6 57.6 50.7 56.2 50 54.8 C49.3 56.2 48.4 57.6 46.5 58.2 C40.5 60 35.5 55.5 34.5 47 Z"
            fill={fill}
            fillOpacity="0.22"
          />
          <ellipse cx="43.5" cy="50.5" rx="3.2" ry="2.1" fill={stroke} fillOpacity="0.2" />
          <ellipse cx="56.5" cy="50.5" rx="3.2" ry="2.1" fill={stroke} fillOpacity="0.2" />
          <path d="M50 36 L51.4 40.5 L55.8 41.8 L51.4 43.1 L50 47.4 L48.6 43.1 L44.2 41.8 L48.6 40.5 Z" fill={highlight} stroke="none" />
        </g>
      );
    case 'trinity':
      // Royal Triquetra / Three-Jewel Star
      return (
        <g stroke={stroke} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="50" cy="43.5" r="7.5" fill={fill} fillOpacity="0.14" />
          <circle cx="43" cy="55.5" r="7.5" fill={fill} fillOpacity="0.14" />
          <circle cx="57" cy="55.5" r="7.5" fill={fill} fillOpacity="0.14" />
          <path d="M50 46.5 L51.4 50.2 L55 51.5 L51.4 52.8 L50 56.5 L48.6 52.8 L45 51.5 L48.6 50.2 Z" fill={highlight} stroke="none" />
        </g>
      );
    case 'compass':
      // Royal Astral Compass Rose (8-point Palace Star)
      return (
        <g stroke={stroke} strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="50" cy="52" r="14" strokeOpacity="0.65" />
          <path
            d="M50 36 L53.4 48.6 L66 52 L53.4 55.4 L50 68 L46.6 55.4 L34 52 L46.6 48.6 Z"
            fill={fill}
            fillOpacity="0.28"
          />
          <path d="M42.2 44.2 L57.8 59.8 M57.8 44.2 L42.2 59.8" strokeOpacity="0.6" />
          <circle cx="50" cy="52" r="2.6" fill={highlight} stroke="none" />
        </g>
      );
    case 'crest':
      // European Fleur-de-Lis Royal Crest
      return (
        <g stroke={stroke} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path
            d="M50 36 C53.2 41 53.5 46.5 50 53.5 C46.5 46.5 46.8 41 50 36 Z"
            fill={fill}
            fillOpacity="0.34"
          />
          <path
            d="M49 53.5 C44 48 37.5 47 36.5 52 C36 55 39.5 57.5 43.5 56"
            fill={fill}
            fillOpacity="0.18"
          />
          <path
            d="M51 53.5 C56 48 62.5 47 63.5 52 C64 55 60.5 57.5 56.5 56"
            fill={fill}
            fillOpacity="0.18"
          />
          <path d="M41.5 57.5 H58.5" strokeWidth="1.8" />
          <path d="M50 57.5 V65.5 M46.5 62.5 L50 65.5 L53.5 62.5" />
        </g>
      );
    case 'shield':
      // Knight's Royal Shield with Faceted Star
      return (
        <g stroke={stroke} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path
            d="M38.5 40.5 H61.5 V52.5 C61.5 60 56 64.5 50 67 C44 64.5 38.5 60 38.5 52.5 Z"
            fill={fill}
            fillOpacity="0.22"
          />
          <path d="M50 43.5 L52 49.5 L58 51.5 L52 53.5 L50 59.5 L48 53.5 L42 51.5 L48 49.5 Z" fill={highlight} stroke="none" />
        </g>
      );
    case 'seal':
      // Sovereign Wax Crest Signet
      return (
        <g stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path
            d="M41 44 L44 48.5 L50 42 L56 48.5 L59 44 L57.5 54 H42.5 Z"
            fill={fill}
            fillOpacity="0.32"
          />
          <path d="M42.5 57 H57.5" strokeWidth="1.75" />
          <circle cx="50" cy="39.5" r="1.4" fill={highlight} stroke="none" />
          <path d="M45 61.5 L50 65.5 L55 61.5" />
        </g>
      );
    case 'link':
      // Royal Intertwined Rings & Star
      return (
        <g stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="44.5" cy="53" r="8" fill={fill} fillOpacity="0.14" />
          <circle cx="55.5" cy="53" r="8" fill={fill} fillOpacity="0.14" />
          <path d="M50 38.5 L51.4 42.5 L55.5 44 L51.4 45.5 L50 49.5 L48.6 45.5 L44.5 44 L48.6 42.5 Z" fill={highlight} stroke="none" />
        </g>
      );
    case 'nexus':
      // Starlight Constellation Web
      return (
        <g stroke={stroke} strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <line x1="50" y1="52" x2="50" y2="39.5" />
          <line x1="50" y1="52" x2="61.5" y2="46.5" />
          <line x1="50" y1="52" x2="59.5" y2="61.5" />
          <line x1="50" y1="52" x2="40.5" y2="61.5" />
          <line x1="50" y1="52" x2="38.5" y2="46.5" />
          <circle cx="50" cy="52" r="3.6" fill={fill} />
          <circle cx="50" cy="39.5" r="2" fill={highlight} stroke="none" />
          <circle cx="61.5" cy="46.5" r="1.9" fill={highlight} stroke="none" />
          <circle cx="59.5" cy="61.5" r="1.9" fill={highlight} stroke="none" />
          <circle cx="40.5" cy="61.5" r="1.9" fill={highlight} stroke="none" />
          <circle cx="38.5" cy="46.5" r="1.9" fill={highlight} stroke="none" />
        </g>
      );
    case 'triangle':
      // Royal Prism Diamond Crest
      return (
        <g stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <polygon points="50,37 63,52 50,67 37,52" fill={fill} fillOpacity="0.22" />
          <polygon points="50,43 57.5,52 50,61 42.5,52" strokeOpacity="0.7" />
          <circle cx="50" cy="52" r="2.2" fill={highlight} stroke="none" />
        </g>
      );
    case 'crown':
    default:
      // Sovereign Imperial Diadem
      return (
        <g stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path
            d="M36 58.5 L34.5 45 L42.5 51 L50 40.5 L57.5 51 L65.5 45 L64 58.5 Z"
            fill={fill}
            fillOpacity="0.32"
          />
          <path d="M36.5 62.5 H63.5" strokeWidth="1.8" />
          <circle cx="50" cy="38" r="1.8" fill={highlight} stroke="none" />
          <circle cx="34.5" cy="42.6" r="1.4" fill={highlight} stroke="none" />
          <circle cx="65.5" cy="42.6" r="1.4" fill={highlight} stroke="none" />
          <path d="M50 48 L51.3 51.7 L55 53 L51.3 54.3 L50 58 L48.7 54.3 L45 53 L48.7 51.7 Z" fill={highlight} stroke="none" />
        </g>
      );
  }
}

function TopRoyalCrownFinial({
  foilUrl,
  highlight,
  unlocked,
}: {
  foilUrl: string;
  highlight: string;
  unlocked: boolean;
}) {
  return (
    <g>
      <circle cx="50" cy="10.2" r="2.4" fill="none" stroke={foilUrl} strokeWidth="1.2" />
      <path
        d="M41.5 14.2 L40.2 8.2 L45.4 11.2 L50 5.8 L54.6 11.2 L59.8 8.2 L58.5 14.2 Z"
        fill={foilUrl}
        stroke={highlight}
        strokeWidth="0.55"
        strokeLinejoin="round"
      />
      <circle cx="50" cy="4.4" r="1.2" fill={unlocked ? highlight : foilUrl} />
      <circle cx="39.8" cy="7.2" r="0.95" fill={unlocked ? highlight : foilUrl} />
      <circle cx="60.2" cy="7.2" r="0.95" fill={unlocked ? highlight : foilUrl} />
    </g>
  );
}

function StarSparkle({
  cx,
  cy,
  r = 3.2,
  color,
  opacity = 0.92,
}: {
  cx: number;
  cy: number;
  r?: number;
  color: string;
  opacity?: number;
}) {
  const inner = r * 0.28;
  return (
    <path
      d={`M ${cx} ${cy - r} L ${cx + inner} ${cy - inner} L ${cx + r} ${cy} L ${cx + inner} ${cy + inner} L ${cx} ${cy + r} L ${cx - inner} ${cy + inner} L ${cx - r} ${cy} L ${cx - inner} ${cy - inner} Z`}
      fill={color}
      opacity={opacity}
    />
  );
}

/**
 * European Royal Court Chivalric Order & Palace Brooch SVG Medal.
 * - type: Circular Sunburst & Pearl-Beaded Royal Order
 * - tag: Crowned European Heraldic Crest Shield with Baroque Scrollwork (supports monogram)
 * - relation: 16-Petal Baroque Scalloped Royal Starlight Rosette
 */
export function CinemaMedalSvg({
  category,
  motif,
  tier,
  monogram,
  size = 64,
  className = '',
  showEngraving = false,
}: CinemaMedalSvgProps) {
  const uid = useId().replace(/:/g, '');
  const unlocked = tier !== 'locked';
  const palette = HOT_FOIL_PALETTES[tier];

  const enamelGradId = `enamel-${uid}`;
  const foilGradId = `foil-${uid}`;
  const sheenGradId = `sheen-${uid}`;
  const shadowId = `shadow-${uid}`;
  const foilUrl = `url(#${foilGradId})`;

  const cleanMonogram = monogram?.trim().slice(0, 2);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 104"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-hidden="true"
      className={`shrink-0 select-none ${className}`}
    >
      <defs>
        <radialGradient id={enamelGradId} cx="38%" cy="32%" r="72%">
          <stop offset="0%" stopColor={palette.paperTop} />
          <stop offset="68%" stopColor={palette.paperBottom} />
          <stop offset="100%" stopColor={palette.wellFill} />
        </radialGradient>

        <linearGradient id={foilGradId} x1="10%" y1="6%" x2="90%" y2="94%">
          <stop offset="0%" stopColor={palette.foilStops[0]} />
          <stop offset="28%" stopColor={palette.foilStops[1]} />
          <stop offset="52%" stopColor={palette.foilStops[2]} />
          <stop offset="76%" stopColor={palette.foilStops[3]} />
          <stop offset="100%" stopColor={palette.foilStops[4]} />
        </linearGradient>

        <linearGradient id={sheenGradId} x1="12%" y1="10%" x2="80%" y2="75%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={unlocked ? '0.34' : '0.45'} />
          <stop offset="42%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <filter id={shadowId} x="-14%" y="-14%" width="128%" height="128%">
          <feDropShadow
            dx="0"
            dy={unlocked ? '2.2' : '1'}
            stdDeviation={unlocked ? '2.4' : '1.1'}
            floodColor={unlocked ? palette.glowColor : 'rgba(130, 98, 152, 0.22)'}
          />
        </filter>
      </defs>

      <g filter={`url(#${shadowId})`}>
        {/* SILHOUETTE A: Circular European Royal Sunburst & Pearl Order */}
        {category === 'type' && (
          <>
            {SUNBURST_RAYS_16.map((pt, idx) => {
              const isMajor = idx % 2 === 0;
              const innerR = isMajor ? 39 : 40.5;
              const rad = ((pt.angleDeg - 90) * Math.PI) / 180;
              const x1 = 50 + Math.cos(rad) * innerR;
              const y1 = 52 + Math.sin(rad) * innerR;
              return (
                <line
                  key={`ray-${idx}`}
                  x1={x1}
                  y1={y1}
                  x2={pt.x}
                  y2={pt.y}
                  stroke={foilUrl}
                  strokeWidth={isMajor ? '1.65' : '1'}
                  strokeLinecap="round"
                  opacity={unlocked ? (isMajor ? '0.92' : '0.62') : '0.45'}
                />
              );
            })}

            <circle cx="50" cy="52" r="41.5" fill={foilUrl} />
            <circle
              cx="50"
              cy="52"
              r="38.5"
              fill={`url(#${enamelGradId})`}
              stroke={palette.foilBright}
              strokeWidth="0.8"
              strokeOpacity="0.72"
            />

            {PEARL_RING_16.map((pt, idx) => (
              <circle
                key={`pearl-${idx}`}
                cx={pt.x}
                cy={pt.y}
                r={idx % 2 === 0 ? '1.35' : '0.9'}
                fill={idx % 2 === 0 ? palette.foilBright : foilUrl}
                opacity={unlocked ? '0.92' : '0.58'}
              />
            ))}

            <circle
              cx="50"
              cy="52"
              r="29.5"
              fill={palette.wellFill}
              stroke={foilUrl}
              strokeWidth="1.5"
            />
            <circle
              cx="50"
              cy="52"
              r="26.2"
              fill="none"
              stroke={palette.foilBright}
              strokeWidth="0.65"
              strokeDasharray="2 2.2"
              strokeOpacity="0.68"
            />

            <TopRoyalCrownFinial
              foilUrl={foilUrl}
              highlight={palette.foilBright}
              unlocked={unlocked}
            />
            <ellipse cx="44" cy="40" rx="22" ry="13" fill={`url(#${sheenGradId})`} />
          </>
        )}

        {/* SILHOUETTE B: Crowned European Heraldic Crest Shield */}
        {category === 'tag' && (
          <>
            <path
              d="M17 24 C11 26 10 34 15 38 M83 24 C89 26 90 34 85 38 M20 69 C14 73 16 80 23 81 M80 69 C86 73 84 80 77 81"
              stroke={foilUrl}
              strokeWidth="1.45"
              strokeLinecap="round"
              opacity={unlocked ? '0.88' : '0.48'}
            />

            <path
              d="M20 18.5 C31 15.5 42 15.5 50 18 C58 15.5 69 15.5 80 18.5 V52 C80 71 67 84.5 50 93 C33 84.5 20 71 20 52 Z"
              fill={foilUrl}
            />
            <path
              d="M23.5 21.8 C33 19.3 42.8 19.5 50 21.6 C57.2 19.5 67 19.3 76.5 21.8 V51.5 C76.5 68.5 65 80.5 50 88.2 C35 80.5 23.5 68.5 23.5 51.5 Z"
              fill={`url(#${enamelGradId})`}
              stroke={palette.foilBright}
              strokeWidth="0.75"
              strokeOpacity="0.65"
            />
            <path
              d="M29 27.2 C36.5 25.4 44.2 25.6 50 27.3 C55.8 25.6 63.5 25.4 71 27.2 V51 C71 64.2 62 74.2 50 80.5 C38 74.2 29 64.2 29 51 Z"
              fill={palette.wellFill}
              stroke={foilUrl}
              strokeWidth="1.35"
            />
            <circle cx="28" cy="21" r="1.2" fill={palette.foilBright} opacity="0.88" />
            <circle cx="72" cy="21" r="1.2" fill={palette.foilBright} opacity="0.88" />
            <circle cx="50" cy="85.2" r="1.3" fill={palette.foilBright} opacity="0.9" />

            <TopRoyalCrownFinial
              foilUrl={foilUrl}
              highlight={palette.foilBright}
              unlocked={unlocked}
            />
            <path
              d="M24.5 22.5 C34 20.2 43 20.4 50 22.3 C57 20.4 66 20.2 75.5 22.5 V43 C58 37 40 39 24.5 46 Z"
              fill={`url(#${sheenGradId})`}
            />
          </>
        )}

        {/* SILHOUETTE C: 16-Lobe Baroque Starlight Rosette Order */}
        {category === 'relation' && (
          <>
            <path d={ROSETTE_OUTER} fill={foilUrl} />
            <path
              d={ROSETTE_INNER}
              fill={`url(#${enamelGradId})`}
              stroke={palette.foilBright}
              strokeWidth="0.7"
              strokeOpacity="0.68"
            />
            <polygon
              points="50,20.5 72.2,29.8 81.5,52 72.2,74.2 50,83.5 27.8,74.2 18.5,52 27.8,29.8"
              fill="none"
              stroke={foilUrl}
              strokeWidth="0.9"
              strokeOpacity="0.7"
            />
            <circle
              cx="50"
              cy="52"
              r="28.8"
              fill={palette.wellFill}
              stroke={foilUrl}
              strokeWidth="1.6"
            />
            <circle
              cx="50"
              cy="52"
              r="25.2"
              fill="none"
              stroke={palette.foilBright}
              strokeWidth="0.65"
              strokeDasharray="1.8 2.2"
              strokeOpacity="0.65"
            />

            <TopRoyalCrownFinial
              foilUrl={foilUrl}
              highlight={palette.foilBright}
              unlocked={unlocked}
            />
            <ellipse cx="44" cy="40" rx="22" ry="13" fill={`url(#${sheenGradId})`} />
          </>
        )}

        {/* Central Royal Monogram (for dynamic thematic tag shields) or Heraldic Motif */}
        <g opacity={unlocked ? 1 : 0.56}>
          {cleanMonogram ? (
            <g>
              <circle
                cx="50"
                cy="51.5"
                r="14.5"
                fill="none"
                stroke={foilUrl}
                strokeWidth="0.9"
                strokeOpacity="0.55"
              />
              <text
                x="50"
                y="57"
                textAnchor="middle"
                fontSize={cleanMonogram.length === 1 ? '18' : '13.5'}
                fontWeight="700"
                fill={unlocked ? palette.foilBright : palette.inkColor}
                fontFamily="'Noto Serif SC', Georgia, serif"
              >
                {cleanMonogram}
              </text>
            </g>
          ) : (
            <MedalMotifGlyph
              motif={motif}
              stroke={foilUrl}
              fill={foilUrl}
              highlight={palette.foilBright}
            />
          )}
        </g>

        {/* Bottom Roman Rank Royal Cartouche Ribbon */}
        <g>
          <rect
            x="38.5"
            y="71.5"
            width="23"
            height="10.2"
            rx="5.1"
            fill={unlocked ? palette.paperBottom : '#F7EEF9'}
            stroke={foilUrl}
            strokeWidth="1.15"
          />
          <text
            x="50"
            y="78.9"
            textAnchor="middle"
            fontSize="6.7"
            fontWeight="700"
            letterSpacing="0.8"
            fill={unlocked ? palette.foilBright : palette.inkColor}
            fontFamily="Georgia, 'Times New Roman', serif"
          >
            {TIER_ROMAN[tier]}
          </text>
        </g>

        {/* BlingBling 4-Point Diamond Starlight Glints around Unlocked Royal Medals */}
        {unlocked && (
          <>
            <StarSparkle cx={16.5} cy={22.5} r={4.2} color={palette.foilBright} opacity={0.95} />
            <StarSparkle cx={84.5} cy={25.5} r={3.1} color={palette.foilStops[1]} opacity={0.9} />
            <StarSparkle cx={82} cy={79} r={3.6} color={palette.foilBright} opacity={0.86} />
            <StarSparkle cx={18} cy={76} r={2.5} color={palette.foilStops[1]} opacity={0.8} />
          </>
        )}

        {/* Optional High-Res Micro-Engraving inside MedalInspectModal */}
        {showEngraving && (
          <text
            x="50"
            y="99"
            textAnchor="middle"
            fontSize="4.4"
            fontWeight="600"
            letterSpacing="1.4"
            fill={palette.inkColor}
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            opacity={unlocked ? '0.92' : '0.62'}
          >
            ✦ {TIER_ENGRAVING[tier]} ✦
          </text>
        )}
      </g>
    </svg>
  );
}
