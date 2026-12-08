import type {
  ArchiveCategory,
  ArchiveItem,
  ShowcaseConfig,
  ShowcasePrimaryMode,
  ShowcaseSecondaryMode,
} from '../types/archive';
import { pickDailySpotlightItem } from './collector';

export const VALID_PRIMARY_MODES: ReadonlySet<ShowcasePrimaryMode> = new Set([
  'daily',
  'pinned',
  'favorites',
  'watching',
  'custom',
]);

export const VALID_SECONDARY_MODES: ReadonlySet<ShowcaseSecondaryMode> = new Set([
  'albums',
  'favorites',
  'quotes',
  'recent',
  'hidden',
]);

export const DEFAULT_SHOWCASE_CONFIG: ShowcaseConfig = {
  primaryMode: 'daily',
  secondaryMode: 'albums',
};

export const PRIMARY_MODE_META: Record<
  ShowcasePrimaryMode,
  { label: string; shortDesc: string; defaultBadge: string }
> = {
  daily: {
    label: '每日藏签',
    shortDesc: '按日期自动轮换一件馆藏',
    defaultBadge: '今日藏签',
  },
  pinned: {
    label: '指定藏品',
    shortDesc: '固定展示你挑选的一件镇馆之作',
    defaultBadge: '镇馆置顶',
  },
  favorites: {
    label: '挚爱精选',
    shortDesc: '从挚爱或五星藏品中精选展示',
    defaultBadge: '挚爱精选',
  },
  watching: {
    label: '在追 / 待看',
    shortDesc: '提醒近期在追或待补档的片单',
    defaultBadge: '近期在追',
  },
  custom: {
    label: '自定义展签',
    shortDesc: '自由定制标题、寄语与封面图片',
    defaultBadge: '主题展签',
  },
};

export const SECONDARY_MODE_META: Record<
  ShowcaseSecondaryMode,
  { label: string; shortDesc: string }
> = {
  albums: {
    label: '专题图鉴册',
    shortDesc: '展示自定义专题图鉴与收集进度槽位',
  },
  favorites: {
    label: '挚爱精选墙',
    shortDesc: '直观陈列最多 6 件挚爱 / 五星藏品封面',
  },
  quotes: {
    label: '光影金句笺',
    shortDesc: '翻阅馆内摘录的经典台词与观影手记',
  },
  recent: {
    label: '近期入藏',
    shortDesc: '速览最新收录条目与馆藏成色概览',
  },
  hidden: {
    label: '仅显主展位',
    shortDesc: '隐藏右侧模块，主展区宽幅居中呈现',
  },
};

function cleanOptionalText(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function cleanCoverUrl(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return undefined;
}

export function normalizeShowcaseConfig(
  raw?: Partial<ShowcaseConfig> | null
): ShowcaseConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SHOWCASE_CONFIG };
  }

  const primaryMode: ShowcasePrimaryMode = VALID_PRIMARY_MODES.has(
    raw.primaryMode as ShowcasePrimaryMode
  )
    ? (raw.primaryMode as ShowcasePrimaryMode)
    : 'daily';

  const secondaryMode: ShowcaseSecondaryMode = VALID_SECONDARY_MODES.has(
    raw.secondaryMode as ShowcaseSecondaryMode
  )
    ? (raw.secondaryMode as ShowcaseSecondaryMode)
    : 'albums';

  const normalized: ShowcaseConfig = {
    primaryMode,
    secondaryMode,
  };

  const pinnedItemId = cleanOptionalText(raw.pinnedItemId, 120);
  if (pinnedItemId) normalized.pinnedItemId = pinnedItemId;

  const customLabel = cleanOptionalText(raw.customLabel, 24);
  if (customLabel) normalized.customLabel = customLabel;

  const customTitle = cleanOptionalText(raw.customTitle, 80);
  if (customTitle) normalized.customTitle = customTitle;

  const customSubtitle = cleanOptionalText(raw.customSubtitle, 100);
  if (customSubtitle) normalized.customSubtitle = customSubtitle;

  const customQuote = cleanOptionalText(raw.customQuote, 240);
  if (customQuote) normalized.customQuote = customQuote;

  const customCoverUrl = cleanCoverUrl(raw.customCoverUrl);
  if (customCoverUrl) normalized.customCoverUrl = customCoverUrl;

  const customLinkItemId = cleanOptionalText(raw.customLinkItemId, 120);
  if (customLinkItemId) normalized.customLinkItemId = customLinkItemId;

  return normalized;
}

export function isShowcaseCustomized(config?: ShowcaseConfig | null): boolean {
  const c = normalizeShowcaseConfig(config);
  return (
    c.primaryMode !== 'daily' ||
    c.secondaryMode !== 'albums' ||
    Boolean(c.customLabel) ||
    Boolean(c.customQuote) ||
    Boolean(c.customTitle) ||
    Boolean(c.customCoverUrl)
  );
}

export type SpotlightQuoteSource = 'custom' | 'quote' | 'notes' | 'whisper';

export interface ResolvedPrimaryShowcase {
  mode: ShowcasePrimaryMode;
  badgeText: string;
  item: ArchiveItem | null;
  title: string;
  subtitle?: string;
  quote: string;
  quoteSource?: SpotlightQuoteSource;
  coverUrl?: string;
  category: ArchiveCategory;
  canShuffle: boolean;
  poolCount: number;
  isCustomOnly: boolean;
  fallbackHint?: string;
}

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export interface SpotlightDateStamp {
  monthDay: string;
  weekdayLabel: string;
}

/**
 * Formats a YYYY-MM-DD local date key into a quiet archival date stamp (e.g. "12.02" / "周三").
 */
export function formatSpotlightDateStamp(todayKey: string): SpotlightDateStamp {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayKey.trim());
  if (!match) {
    return { monthDay: '', weekdayLabel: '' };
  }
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return { monthDay: '', weekdayLabel: '' };
  }
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return { monthDay: '', weekdayLabel: '' };
  }
  return {
    monthDay: `${match[2]}.${match[3]}`,
    weekdayLabel: WEEKDAY_LABELS[date.getDay()] ?? '',
  };
}

/**
 * Extracts the real numeric card sequence from an accession number
 * (e.g. "CA-002" -> "02", "CA-015" -> "15", "CA-128" -> "128").
 */
export function formatHeroCardNumber(accessionNo?: string | null): string {
  if (!accessionNo) return '';
  const trimmed = accessionNo.trim();
  if (!trimmed) return '';
  const match = /(\d+)(?!.*\d)/.exec(trimmed);
  if (!match) return '';
  const num = Number.parseInt(match[1], 10);
  if (!Number.isFinite(num) || num <= 0) return '';
  return String(num).padStart(2, '0');
}

const FAVORITE_WHISPERS = [
  '挚爱私藏，推开藏馆便与心动重逢。',
  '念念不忘的心头挚爱，值得每日再看一眼。',
  '岁月流转，心爱之作始终停留在展厅最亮的一隅。',
];

const CATEGORY_WHISPERS: Record<ArchiveCategory, string[]> = {
  film: [
    '藏馆灯暖，今日翻开这一页银幕记忆。',
    '一帧光影，一格旧梦，愿今日也有好心情。',
    '熄灯开场，在私藏展厅与好戏温柔重逢。',
  ],
  person: [
    '在万千胶片里，重逢这位令人心动的银幕同行者。',
    '光影流年，收藏每一段值得细细回味的银幕风采。',
    '推开今日展厅，与钟爱的影人打个照面。',
  ],
  character: [
    '银幕上的灵魂微光，仍在私藏展厅静静呼吸。',
    '那些令人心动的瞬间，已被时间温柔封存。',
    '跨越银幕的偏爱，每次打开都能收获好心情。',
  ],
};

/**
 * Generates a warm, deterministic curatorial whisper when an item has no quote or personal note yet,
 * keeping the daily showcase emotionally resonant instead of showing mechanical task prompts.
 */
export function buildSpotlightWhisper(
  item: ArchiveItem,
  todayKey: string
): string {
  const pool =
    item.status === 'favorite'
      ? FAVORITE_WHISPERS
      : CATEGORY_WHISPERS[item.category] ?? CATEGORY_WHISPERS.film;

  const seed = `${todayKey}::${item.id}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return pool[hash % pool.length] ?? pool[0];
}

export interface SpotlightExcerptResult {
  text: string;
  kind: 'quote' | 'note' | 'whisper';
}

const CJK_CHAR_GLOBAL_RE = /[\u3400-\u9fff]/g;
const LATIN_LETTER_GLOBAL_RE = /[A-Za-z]/g;

/**
 * Returns true when text contains real Chinese prose rather than an English synopsis
 * with a short appended metadata label (e.g. "... · 奖项：5 wins").
 */
export function isChineseDominantProse(text: string): boolean {
  const cjkCount = (text.match(CJK_CHAR_GLOBAL_RE) ?? []).length;
  if (cjkCount === 0) return false;
  const latinCount = (text.match(LATIN_LETTER_GLOBAL_RE) ?? []).length;
  if (latinCount === 0) return true;
  return cjkCount >= 4 && cjkCount / (cjkCount + latinCount) >= 0.15;
}

/**
 * Resolves the homepage spotlight excerpt so Chinese cards stay cohesive:
 * prioritizes user custom quote -> item quote -> user notes -> Chinese summary,
 * and falls back to a warm Chinese curatorial whisper instead of raw English IMDb blurbs.
 */
export function resolveSpotlightExcerpt(
  item: ArchiveItem,
  todayKey: string,
  customQuote?: string
): SpotlightExcerptResult {
  const custom = customQuote?.trim();
  if (custom) {
    return { text: custom, kind: 'quote' };
  }

  const quote = item.quote?.trim();
  if (quote) {
    return { text: quote, kind: 'quote' };
  }

  const notes = item.notes?.trim();
  if (notes) {
    return { text: notes, kind: 'note' };
  }

  const summary = item.summary?.trim();
  if (summary && isChineseDominantProse(summary)) {
    return { text: summary, kind: 'note' };
  }

  return { text: buildSpotlightWhisper(item, todayKey), kind: 'whisper' };
}

export function getFavoriteShowcasePool(items: ArchiveItem[]): ArchiveItem[] {
  const favorites = items.filter((it) => it.status === 'favorite');
  if (favorites.length > 0) return favorites;
  const fiveStar = items.filter((it) => it.rating >= 5);
  if (fiveStar.length > 0) return fiveStar;
  return [...items]
    .filter((it) => it.rating >= 4)
    .sort((a, b) => b.rating - a.rating);
}

export function getWatchingShowcasePool(items: ArchiveItem[]): ArchiveItem[] {
  const watching = items.filter((it) => it.status === 'watching');
  if (watching.length > 0) return watching;
  return items.filter((it) => it.status === 'watchlist');
}

export function resolvePrimaryShowcase(
  items: ArchiveItem[],
  rawConfig: ShowcaseConfig | undefined,
  todayKey: string,
  shuffleOffset = 0
): ResolvedPrimaryShowcase | null {
  const config = normalizeShowcaseConfig(rawConfig);

  if (config.primaryMode === 'custom') {
    const linkedItem = config.customLinkItemId
      ? items.find((it) => it.id === config.customLinkItemId) ?? null
      : null;
    const title = config.customTitle || linkedItem?.title || '我的私人光影展厅';
    const subtitle = config.customSubtitle || linkedItem?.originalTitle;
    const hasCustomQuote = Boolean(config.customQuote);
    const hasLinkedQuote = Boolean(linkedItem?.quote?.trim());
    const hasLinkedNotes = Boolean(linkedItem?.notes?.trim());
    const quote =
      config.customQuote ||
      (hasLinkedQuote ? `“${linkedItem!.quote!.trim()}”` : '') ||
      linkedItem?.notes?.trim() ||
      '在这里定制你的当期主题展签、观影寄语或精选海报封面。';
    const quoteSource: SpotlightQuoteSource = hasCustomQuote
      ? 'custom'
      : hasLinkedQuote
        ? 'quote'
        : hasLinkedNotes
          ? 'notes'
          : 'whisper';
    const coverUrl = config.customCoverUrl || linkedItem?.coverUrl;

    return {
      mode: 'custom',
      badgeText: config.customLabel || PRIMARY_MODE_META.custom.defaultBadge,
      item: linkedItem,
      title,
      subtitle,
      quote,
      quoteSource,
      coverUrl,
      category: linkedItem?.category ?? 'film',
      canShuffle: false,
      poolCount: 1,
      isCustomOnly: true,
    };
  }

  if (items.length === 0) return null;

  let chosen: ArchiveItem | null = null;
  let poolCount = items.length;
  let canShuffle = false;
  let fallbackHint: string | undefined;

  if (config.primaryMode === 'pinned') {
    const pinned = config.pinnedItemId
      ? items.find((it) => it.id === config.pinnedItemId) ?? null
      : null;
    if (pinned) {
      chosen = pinned;
      poolCount = 1;
      canShuffle = false;
    } else {
      chosen = pickDailySpotlightItem(items, todayKey, shuffleOffset);
      poolCount = items.length;
      canShuffle = items.length > 1;
      fallbackHint = '原置顶藏品已移除，已暂按每日藏签展示';
    }
  } else if (config.primaryMode === 'favorites') {
    const favPool = getFavoriteShowcasePool(items);
    if (favPool.length > 0) {
      chosen = pickDailySpotlightItem(favPool, todayKey, shuffleOffset);
      poolCount = favPool.length;
      canShuffle = favPool.length > 1;
    } else {
      chosen = pickDailySpotlightItem(items, todayKey, shuffleOffset);
      poolCount = items.length;
      canShuffle = items.length > 1;
      fallbackHint = '暂无挚爱或高分藏品，已自动从全馆挑选';
    }
  } else if (config.primaryMode === 'watching') {
    const watchPool = getWatchingShowcasePool(items);
    if (watchPool.length > 0) {
      chosen = pickDailySpotlightItem(watchPool, todayKey, shuffleOffset);
      poolCount = watchPool.length;
      canShuffle = watchPool.length > 1;
    } else {
      chosen = pickDailySpotlightItem(items, todayKey, shuffleOffset);
      poolCount = items.length;
      canShuffle = items.length > 1;
      fallbackHint = '暂无在追或想看条目，已自动从全馆挑选';
    }
  } else {
    chosen = pickDailySpotlightItem(items, todayKey, shuffleOffset);
    poolCount = items.length;
    canShuffle = items.length > 1;
  }

  if (!chosen) return null;

  const defaultBadge =
    config.primaryMode === 'watching' && chosen.status === 'watchlist'
      ? '待看片单'
      : PRIMARY_MODE_META[config.primaryMode].defaultBadge;

  const trimmedQuote = chosen.quote?.trim() || '';
  const trimmedNotes = chosen.notes?.trim() || '';

  let quote: string;
  let quoteSource: SpotlightQuoteSource;
  if (config.customQuote) {
    quote = config.customQuote;
    quoteSource = 'custom';
  } else if (trimmedQuote) {
    quote = `“${trimmedQuote}”`;
    quoteSource = 'quote';
  } else if (trimmedNotes) {
    quote = trimmedNotes;
    quoteSource = 'notes';
  } else {
    quote = buildSpotlightWhisper(chosen, todayKey);
    quoteSource = 'whisper';
  }

  return {
    mode: config.primaryMode,
    badgeText: config.customLabel || defaultBadge,
    item: chosen,
    title: chosen.title,
    subtitle: chosen.originalTitle,
    quote,
    quoteSource,
    coverUrl: chosen.coverUrl,
    category: chosen.category,
    canShuffle,
    poolCount,
    isCustomOnly: false,
    fallbackHint,
  };
}

export function getSecondaryFavorites(
  items: ArchiveItem[],
  limit = 6
): ArchiveItem[] {
  const ranked = [...items].sort((a, b) => {
    const aFav = a.status === 'favorite' ? 1 : 0;
    const bFav = b.status === 'favorite' ? 1 : 0;
    if (aFav !== bFav) return bFav - aFav;
    if (a.rating !== b.rating) return b.rating - a.rating;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
  const qualified = ranked.filter(
    (it) => it.status === 'favorite' || it.rating >= 4
  );
  return (qualified.length > 0 ? qualified : ranked).slice(0, limit);
}

export interface SecondaryQuoteEntry {
  item: ArchiveItem;
  text: string;
  isQuote: boolean;
}

export function getSecondaryQuotes(items: ArchiveItem[]): SecondaryQuoteEntry[] {
  const quoteEntries: SecondaryQuoteEntry[] = [];
  const noteEntries: SecondaryQuoteEntry[] = [];

  for (const item of items) {
    if (item.quote && item.quote.trim()) {
      quoteEntries.push({ item, text: item.quote.trim(), isQuote: true });
    } else if (item.notes && item.notes.trim()) {
      noteEntries.push({ item, text: item.notes.trim(), isQuote: false });
    }
  }

  return [...quoteEntries, ...noteEntries];
}

export function getSecondaryRecent(
  items: ArchiveItem[],
  limit = 4
): ArchiveItem[] {
  return [...items]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export interface WarmGlowAnchor {
  xPercent: string;
  yPercent: string;
}

export const DEFAULT_WARM_GLOW_ANCHOR: WarmGlowAnchor = {
  xPercent: '48%',
  yPercent: '24%',
};

/**
 * Converts pointer coordinates inside a showcase card rect into clamped CSS
 * percentage anchors so warm radial light diffuses smoothly without harsh edge clipping.
 */
export function computeWarmGlowAnchor(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number } | null | undefined
): WarmGlowAnchor {
  if (
    !rect ||
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height) ||
    rect.width <= 0 ||
    rect.height <= 0 ||
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY)
  ) {
    return DEFAULT_WARM_GLOW_ANCHOR;
  }

  const rawX = ((clientX - rect.left) / rect.width) * 100;
  const rawY = ((clientY - rect.top) / rect.height) * 100;
  const clampedX = Math.max(8, Math.min(92, Math.round(rawX * 10) / 10));
  const clampedY = Math.max(8, Math.min(92, Math.round(rawY * 10) / 10));

  return {
    xPercent: `${clampedX}%`,
    yPercent: `${clampedY}%`,
  };
}

