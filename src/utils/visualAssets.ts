import type { MedalTier } from './medals';

export interface RadialNotch {
  x: number;
  y: number;
  angleDeg: number;
}

/**
 * Generates evenly distributed radial coordinates around a center point
 * (used for baroque pearl studs, sunburst rays, and circular royal rims).
 */
export function generateFilmSprocketNotches(
  count: number,
  radius: number,
  cx = 50,
  cy = 50
): RadialNotch[] {
  const safeCount = Math.max(1, Math.floor(count));
  const notches: RadialNotch[] = [];
  for (let i = 0; i < safeCount; i++) {
    const angleDeg = (360 / safeCount) * i - 90;
    const rad = (angleDeg * Math.PI) / 180;
    notches.push({
      x: Number((cx + Math.cos(rad) * radius).toFixed(2)),
      y: Number((cy + Math.sin(rad) * radius).toFixed(2)),
      angleDeg: Number((angleDeg + 90).toFixed(2)),
    });
  }
  return notches;
}

/**
 * Builds a closed SVG path for a scalloped European royal rosette medallion
 * (alternating outer petal crests and inner filigree valleys with smooth curves).
 */
export function buildScallopedSealPath(
  cx = 50,
  cy = 50,
  outerRadius = 46,
  innerRadius = 41.5,
  lobes = 16
): string {
  const safeLobes = Math.max(6, Math.floor(lobes));
  const totalSteps = safeLobes * 2;
  const pts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < totalSteps; i++) {
    const angle = (Math.PI * 2 * i) / totalSteps - Math.PI / 2;
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    pts.push({
      x: Number((cx + Math.cos(angle) * r).toFixed(2)),
      y: Number((cy + Math.sin(angle) * r).toFixed(2)),
    });
  }

  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];
    const midX = Number(((curr.x + next.x) / 2).toFixed(2));
    const midY = Number(((curr.y + next.y) / 2).toFixed(2));
    if (i === 0) {
      d = `M ${midX} ${midY}`;
    } else {
      d += ` Q ${curr.x} ${curr.y} ${midX} ${midY}`;
    }
  }
  const firstMidX = Number(((pts[0].x + pts[1].x) / 2).toFixed(2));
  const firstMidY = Number(((pts[0].y + pts[1].y) / 2).toFixed(2));
  d += ` Q ${pts[0].x} ${pts[0].y} ${firstMidX} ${firstMidY} Z`;
  return d;
}

/**
 * Builds a vintage ticket-stub silhouette path with notched side cutouts
 * and softened corners.
 */
export function buildTicketStampPath(
  x = 6,
  y = 6,
  width = 88,
  height = 88,
  corner = 11,
  notchRadius = 5
): string {
  const r = Math.min(corner, width / 4, height / 4);
  const nr = Math.min(notchRadius, height / 6);
  const right = x + width;
  const bottom = y + height;
  const midY = y + height / 2;

  return [
    `M ${(x + r).toFixed(2)} ${y.toFixed(2)}`,
    `L ${(right - r).toFixed(2)} ${y.toFixed(2)}`,
    `Q ${right.toFixed(2)} ${y.toFixed(2)} ${right.toFixed(2)} ${(y + r).toFixed(2)}`,
    `L ${right.toFixed(2)} ${(midY - nr).toFixed(2)}`,
    `A ${nr.toFixed(2)} ${nr.toFixed(2)} 0 0 0 ${right.toFixed(2)} ${(midY + nr).toFixed(2)}`,
    `L ${right.toFixed(2)} ${(bottom - r).toFixed(2)}`,
    `Q ${right.toFixed(2)} ${bottom.toFixed(2)} ${(right - r).toFixed(2)} ${bottom.toFixed(2)}`,
    `L ${(x + r).toFixed(2)} ${bottom.toFixed(2)}`,
    `Q ${x.toFixed(2)} ${bottom.toFixed(2)} ${x.toFixed(2)} ${(bottom - r).toFixed(2)}`,
    `L ${x.toFixed(2)} ${(midY + nr).toFixed(2)}`,
    `A ${nr.toFixed(2)} ${nr.toFixed(2)} 0 0 0 ${x.toFixed(2)} ${(midY - nr).toFixed(2)}`,
    `L ${x.toFixed(2)} ${(y + r).toFixed(2)}`,
    `Q ${x.toFixed(2)} ${y.toFixed(2)} ${(x + r).toFixed(2)} ${y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export interface HotFoilPalette {
  /** Enamel / porcelain jewel substrate top gradient */
  paperTop: string;
  /** Enamel / porcelain jewel substrate bottom gradient */
  paperBottom: string;
  /** Recessed inner royal velvet / jeweled enamel well */
  wellFill: string;
  /** Outer royal gold/silver/rose metallic filigree stops (5-stop metallic ramp) */
  foilStops: [string, string, string, string, string];
  /** Primary luminous highlight stroke */
  foilBright: string;
  /** Deep engraved filigree shadow */
  foilShadow: string;
  /** Micro-engraved inscription color */
  inkColor: string;
  /** Soft drop shadow tint for unlocked medallions */
  glowColor: string;
}

/**
 * European Royal Court × Dreamy Otome Enamel & Metallic Foil Palettes
 * (Porcelain Pearl, Rose-Quartz Bronze, Moonlit Sapphire-Platinum,
 *  Imperial Amethyst-24K Gold, and Sovereign Rose-Ruby Grand Order).
 */
export const HOT_FOIL_PALETTES: Record<MedalTier, HotFoilPalette> = {
  locked: {
    paperTop: '#FBF5FC',
    paperBottom: '#EFE4F4',
    wellFill: '#E9DCF0',
    foilStops: ['#DFD0E8', '#CFC0DC', '#B8A5CA', '#CFC0DC', '#A894BC'],
    foilBright: '#FFFFFF',
    foilShadow: '#B29EC4',
    inkColor: '#9881AB',
    glowColor: 'rgba(164, 128, 196, 0.16)',
  },
  bronze: {
    paperTop: '#9A5476',
    paperBottom: '#65314D',
    wellFill: '#542640',
    foilStops: ['#FFF0E2', '#F2C3A2', '#CE8768', '#F6CFB4', '#9E5D47'],
    foilBright: '#FFF5EB',
    foilShadow: '#733B2E',
    inkColor: '#FFE8D8',
    glowColor: 'rgba(218, 134, 152, 0.36)',
  },
  silver: {
    paperTop: '#4A528C',
    paperBottom: '#2B2F5E',
    wellFill: '#22254E',
    foilStops: ['#FFFFFF', '#E6EEFF', '#AEC0E8', '#F0F5FF', '#7B8EBF'],
    foilBright: '#FFFFFF',
    foilShadow: '#495884',
    inkColor: '#EEF4FF',
    glowColor: 'rgba(154, 174, 240, 0.4)',
  },
  gold: {
    paperTop: '#6C3D86',
    paperBottom: '#3F2056',
    wellFill: '#321847',
    foilStops: ['#FFF9DF', '#F6D57E', '#C9963C', '#FCE198', '#8F641D'],
    foilBright: '#FFFBE8',
    foilShadow: '#6B4812',
    inkColor: '#FFF0C2',
    glowColor: 'rgba(234, 192, 102, 0.46)',
  },
  crimson: {
    paperTop: '#BA366B',
    paperBottom: '#781A44',
    wellFill: '#611236',
    foilStops: ['#FFFBE4', '#FAD884', '#D49A3E', '#FCE6A4', '#9B691E'],
    foilBright: '#FFFDF0',
    foilShadow: '#724614',
    inkColor: '#FFF3CC',
    glowColor: 'rgba(222, 84, 138, 0.48)',
  },
};
