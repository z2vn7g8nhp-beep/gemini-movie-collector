import type { ArchiveCategory } from '../types/archive';

export interface AmbientPalette {
  primary: string;
  secondary: string;
  rgbPrimary: [number, number, number];
  rgbSecondary: [number, number, number];
  isExtracted: boolean;
}

const FALLBACK_SWATCHES: Record<
  ArchiveCategory,
  Array<[[number, number, number], [number, number, number]]>
> = {
  film: [
    [
      [186, 86, 128],
      [212, 162, 86],
    ],
    [
      [148, 92, 178],
      [210, 128, 152],
    ],
    [
      [176, 102, 74],
      [206, 156, 94],
    ],
    [
      [86, 122, 176],
      [172, 116, 168],
    ],
  ],
  person: [
    [
      [194, 146, 78],
      [172, 98, 134],
    ],
    [
      [152, 114, 178],
      [204, 164, 98],
    ],
    [
      [164, 108, 92],
      [196, 152, 102],
    ],
  ],
  character: [
    [
      [164, 94, 168],
      [108, 156, 172],
    ],
    [
      [192, 96, 136],
      [138, 118, 206],
    ],
    [
      [96, 148, 136],
      [194, 152, 92],
    ],
  ],
};

function hashText(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function rgbToHex(rgb: [number, number, number]): string {
  return (
    '#' +
    rgb
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
  );
}

/**
 * Deterministic tasteful fallback ambient palette when an image is absent or CORS-restricted.
 */
export function computeFallbackAmbientPalette(
  seedText: string,
  category: ArchiveCategory = 'film'
): AmbientPalette {
  const pool = FALLBACK_SWATCHES[category] ?? FALLBACK_SWATCHES.film;
  const idx = hashText(seedText || category) % pool.length;
  const [rgbPrimary, rgbSecondary] = pool[idx];
  return {
    primary: rgbToHex(rgbPrimary),
    secondary: rgbToHex(rgbSecondary),
    rgbPrimary,
    rgbSecondary,
    isExtracted: false,
  };
}

export function buildAmbientWashStyle(
  palette: AmbientPalette,
  mode: 'light' | 'dark' = 'light'
): string {
  const [r1, g1, b1] = palette.rgbPrimary;
  const [r2, g2, b2] = palette.rgbSecondary;
  if (mode === 'dark') {
    return `radial-gradient(ellipse 85% 70% at 18% 0%, rgba(${r1}, ${g1}, ${b1}, 0.34) 0%, transparent 66%), radial-gradient(ellipse 75% 65% at 88% 12%, rgba(${r2}, ${g2}, ${b2}, 0.24) 0%, transparent 64%)`;
  }
  return `radial-gradient(ellipse 82% 72% at 15% 0%, rgba(${r1}, ${g1}, ${b1}, 0.19) 0%, transparent 66%), radial-gradient(ellipse 74% 64% at 88% 14%, rgba(${r2}, ${g2}, ${b2}, 0.16) 0%, transparent 64%)`;
}

const paletteCache = new Map<string, AmbientPalette>();

/**
 * Samples a tiny 16x16 offscreen canvas from a cover image to extract a balanced
 * primary + secondary atmospheric tint. Falls back deterministically if tainted/unavailable.
 */
export async function extractAmbientPaletteFromImage(
  imageUrl: string | undefined,
  seedText: string,
  category: ArchiveCategory = 'film'
): Promise<AmbientPalette> {
  const fallback = computeFallbackAmbientPalette(seedText, category);
  if (!imageUrl || typeof document === 'undefined' || typeof Image === 'undefined') {
    return fallback;
  }

  const cacheKey = `${imageUrl}::${category}`;
  const cached = paletteCache.get(cacheKey);
  if (cached) return cached;

  return new Promise<AmbientPalette>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    let settled = false;

    const finish = (result: AmbientPalette) => {
      if (settled) return;
      settled = true;
      paletteCache.set(cacheKey, result);
      resolve(result);
    };

    const timer = window.setTimeout(() => finish(fallback), 2600);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const size = 16;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(fallback);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        let bestSat = -1;
        let bestRgb: [number, number, number] = fallback.rgbPrimary;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 180) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          const sat = max === 0 ? 0 : (max - min) / max;

          // Ignore near-pure black and blown-out white
          if (luma < 26 || luma > 236) continue;

          const weight = 0.35 + sat * 1.8;
          rSum += r * weight;
          gSum += g * weight;
          bSum += b * weight;
          weightSum += weight;

          if (sat > bestSat && luma >= 45 && luma <= 210) {
            bestSat = sat;
            bestRgb = [r, g, b];
          }
        }

        if (weightSum <= 0.01) {
          finish(fallback);
          return;
        }

        const avgRgb: [number, number, number] = [
          Math.round(rSum / weightSum),
          Math.round(gSum / weightSum),
          Math.round(bSum / weightSum),
        ];

        const secondaryRgb: [number, number, number] = [
          Math.round(avgRgb[0] * 0.65 + bestRgb[0] * 0.35),
          Math.round(avgRgb[1] * 0.65 + bestRgb[1] * 0.35),
          Math.round(avgRgb[2] * 0.65 + bestRgb[2] * 0.35),
        ];

        finish({
          primary: rgbToHex(bestRgb),
          secondary: rgbToHex(secondaryRgb),
          rgbPrimary: bestRgb,
          rgbSecondary: secondaryRgb,
          isExtracted: true,
        });
      } catch {
        finish(fallback);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      finish(fallback);
    };

    img.src = imageUrl;
  });
}
