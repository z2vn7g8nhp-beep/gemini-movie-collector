import type {
  ArchiveCategory,
  ArchiveItem,
  DimensionKey,
  DimensionRatings,
  SoundtrackMeta,
  StillFrameItem,
} from '../types/archive';

export interface DimensionDescriptor {
  key: DimensionKey;
  label: string;
  shortLabel: string;
}

export const DIMENSION_DESCRIPTORS: DimensionDescriptor[] = [
  { key: 'story', label: '剧本叙事', shortLabel: '剧本' },
  { key: 'visuals', label: '摄影美术', shortLabel: '摄影' },
  { key: 'music', label: '配乐声效', shortLabel: '配乐' },
  { key: 'acting', label: '表演魅力', shortLabel: '表演' },
  { key: 'aftertaste', label: '余韵后劲', shortLabel: '后劲' },
];

/**
 * Normalizes a star rating to [0, 5] in 0.5 increments.
 */
export function normalizeHalfStarRating(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  const clamped = Math.max(0, Math.min(5, value));
  return Math.round(clamped * 2) / 2;
}

/**
 * Formats a star rating cleanly: 4 -> "4.0", 4.5 -> "4.5", 0 -> "未评".
 */
export function formatHalfStarRating(rating: number): string {
  const norm = normalizeHalfStarRating(rating);
  if (norm <= 0) return '未评';
  return norm.toFixed(1);
}

/**
 * Returns full/half/empty state for star index 1..5.
 */
export function getStarVisualState(
  rating: number,
  starIndex: number
): 'full' | 'half' | 'empty' {
  const norm = normalizeHalfStarRating(rating);
  if (norm >= starIndex) return 'full';
  if (norm >= starIndex - 0.5) return 'half';
  return 'empty';
}

export function sanitizeDimensionRatings(
  raw?: DimensionRatings | null
): DimensionRatings | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const result: DimensionRatings = {};
  let hasAny = false;
  for (const { key } of DIMENSION_DESCRIPTORS) {
    const val = raw[key];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      result[key] = normalizeHalfStarRating(val);
      hasAny = true;
    }
  }
  return hasAny ? result : undefined;
}

export function computeDimensionAverage(
  dimensions?: DimensionRatings | null
): number | null {
  if (!dimensions) return null;
  let sum = 0;
  let count = 0;
  for (const { key } of DIMENSION_DESCRIPTORS) {
    const val = dimensions[key];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      sum += normalizeHalfStarRating(val);
      count += 1;
    }
  }
  if (count === 0) return null;
  return Math.round((sum / count) * 10) / 10;
}

export interface RadarVertex {
  key: DimensionKey;
  label: string;
  value: number;
  x: number;
  y: number;
  axisX: number;
  axisY: number;
  labelX: number;
  labelY: number;
}

/**
 * Pure geometry for a 5-axis SVG radar chart centered at (cx, cy).
 */
export function computeDimensionRadarGeometry(
  dimensions: DimensionRatings | undefined,
  cx = 110,
  cy = 104,
  maxRadius = 64
): {
  vertices: RadarVertex[];
  polygonPoints: string;
  rings: string[];
} {
  const count = DIMENSION_DESCRIPTORS.length;
  const vertices: RadarVertex[] = DIMENSION_DESCRIPTORS.map((desc, idx) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
    const rawVal = dimensions?.[desc.key];
    const value =
      typeof rawVal === 'number' && Number.isFinite(rawVal)
        ? normalizeHalfStarRating(rawVal)
        : 0;
    const r = (value / 5) * maxRadius;
    const axisX = +(cx + Math.cos(angle) * maxRadius).toFixed(2);
    const axisY = +(cy + Math.sin(angle) * maxRadius).toFixed(2);
    const labelR = maxRadius + 20;
    const labelX = +(cx + Math.cos(angle) * labelR).toFixed(2);
    const labelY = +(cy + Math.sin(angle) * labelR).toFixed(2);
    return {
      key: desc.key,
      label: desc.shortLabel,
      value,
      x: +(cx + Math.cos(angle) * r).toFixed(2),
      y: +(cy + Math.sin(angle) * r).toFixed(2),
      axisX,
      axisY,
      labelX,
      labelY,
    };
  });

  const polygonPoints = vertices.map((v) => `${v.x},${v.y}`).join(' ');

  const rings = [0.2, 0.4, 0.6, 0.8, 1].map((ratio) =>
    DIMENSION_DESCRIPTORS.map((_, idx) => {
      const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
      const rx = +(cx + Math.cos(angle) * maxRadius * ratio).toFixed(2);
      const ry = +(cy + Math.sin(angle) * maxRadius * ratio).toFixed(2);
      return `${rx},${ry}`;
    }).join(' ')
  );

  return { vertices, polygonPoints, rings };
}

export function getBondPresetsForPair(
  catA: ArchiveCategory,
  catB: ArchiveCategory
): string[] {
  const pair = [catA, catB].sort().join('::');
  if (pair === 'character::character') {
    return ['宿敌', '恋人', '知己', '师徒', '亲缘', '搭档'];
  }
  if (pair === 'film::person') {
    return ['导演', '主演', '编剧', '配乐', '摄影', '缪斯'];
  }
  if (pair === 'character::film') {
    return ['主角', '关键角色', '反派', '客串', '精神图腾'];
  }
  if (pair === 'character::person') {
    return ['饰演', '配音', '原型', '缔造者'];
  }
  if (pair === 'person::person') {
    return ['黄金搭档', '导演 / 缪斯', '师承', '同代双璧', '银幕情侣'];
  }
  // film::film
  return ['同系列', '三部曲', '精神续作', '翻拍致敬', '同宇宙', '互文对望'];
}

export function getRelationBondLabel(
  source: ArchiveItem,
  target: ArchiveItem
): string | undefined {
  const direct = source.relationLabels?.[target.id]?.trim();
  if (direct) return direct;
  const reverse = target.relationLabels?.[source.id]?.trim();
  if (reverse) return reverse;
  return undefined;
}

export function setBidirectionalRelationLabel(
  items: ArchiveItem[],
  sourceId: string,
  targetId: string,
  rawLabel: string,
  nowIso?: string
): ArchiveItem[] {
  const trimmed = rawLabel.trim().slice(0, 18);
  const ts = nowIso ?? new Date().toISOString();
  return items.map((item) => {
    if (item.id !== sourceId && item.id !== targetId) return item;
    const otherId = item.id === sourceId ? targetId : sourceId;
    const nextLabels = { ...(item.relationLabels ?? {}) };
    if (trimmed) {
      nextLabels[otherId] = trimmed;
    } else {
      delete nextLabels[otherId];
    }
    const hasKeys = Object.keys(nextLabels).length > 0;
    const updated: ArchiveItem = {
      ...item,
      updatedAt: ts,
    };
    if (hasKeys) {
      updated.relationLabels = nextLabels;
    } else {
      delete updated.relationLabels;
    }
    return updated;
  });
}

export function removeRelationLabelEntry(
  labels: Record<string, string> | undefined,
  removedId: string
): Record<string, string> | undefined {
  if (!labels || !Object.prototype.hasOwnProperty.call(labels, removedId)) {
    return labels;
  }
  const next = { ...labels };
  delete next[removedId];
  return Object.keys(next).length > 0 ? next : undefined;
}

export function sanitizeStillGallery(
  frames: StillFrameItem[] | undefined | null
): StillFrameItem[] | undefined {
  if (!Array.isArray(frames) || frames.length === 0) return undefined;
  const cleaned: StillFrameItem[] = [];
  const seen = new Set<string>();
  for (const frame of frames) {
    if (!frame || typeof frame.url !== 'string') continue;
    const url = frame.url.trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    cleaned.push({
      id:
        typeof frame.id === 'string' && frame.id.trim()
          ? frame.id.trim()
          : `still-${cleaned.length + 1}`,
      url,
      caption:
        typeof frame.caption === 'string' && frame.caption.trim()
          ? frame.caption.trim().slice(0, 60)
          : undefined,
    });
    if (cleaned.length >= 8) break;
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

export function sanitizeSoundtrack(
  soundtrack: SoundtrackMeta | undefined | null
): SoundtrackMeta | undefined {
  if (!soundtrack || typeof soundtrack !== 'object') return undefined;
  const title = typeof soundtrack.title === 'string' ? soundtrack.title.trim() : '';
  if (!title) return undefined;
  const artist =
    typeof soundtrack.artist === 'string' && soundtrack.artist.trim()
      ? soundtrack.artist.trim().slice(0, 60)
      : undefined;
  const note =
    typeof soundtrack.note === 'string' && soundtrack.note.trim()
      ? soundtrack.note.trim().slice(0, 100)
      : undefined;
  return {
    title: title.slice(0, 80),
    ...(artist ? { artist } : {}),
    ...(note ? { note } : {}),
  };
}

/**
 * Compresses an uploaded image file to a lightweight JPEG data URL (max 760px)
 * so still-gallery additions stay safe within localStorage quotas.
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxEdge = 760,
  quality = 0.78
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('图片读取失败'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxEdge / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(dataUrl);
        }
      };
      img.onerror = () => reject(new Error('无法解析该图片文件'));
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
