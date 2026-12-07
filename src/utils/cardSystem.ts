import type {
  ArchiveCategory,
  ArchiveItem,
  CollectorAlbum,
} from '../types/archive';
import { computeAlbumProgress, computeItemCompleteness } from './collector';
import { isThematicTag } from './medals';
import { extractTimelineDateParts } from './timeline';

export type CardArchetype = 'favorite' | 'film' | 'person' | 'character';

export type CardRarityTier = 'beloved' | 'masterpiece' | 'curated' | 'draft';

export type CardMicroBadgeKind =
  | 'new'
  | 'favorite'
  | 'masterpiece'
  | 'rewatch'
  | 'five-star'
  | 'quote';

export interface CardMicroBadge {
  kind: CardMicroBadgeKind;
  label: string;
}

export interface CollectibleCardMeta {
  archetype: CardArchetype;
  archetypeLabel: string;
  categoryLabel: string;
  rarityTier: CardRarityTier;
  rarityLabel: string;
  rarityCode: string;
  isNew: boolean;
  watchCount: number;
  hasQuote: boolean;
  completenessPercent: number;
  badges: CardMicroBadge[];
}

export interface AlbumMembershipInfo {
  id: string;
  name: string;
  collectedCount: number;
  targetCount: number;
  remainingCount: number;
  progressPercent: number;
  isComplete: boolean;
}

export type CuratedDeckId =
  | 'favorites'
  | 'recent'
  | 'characters'
  | 'people'
  | 'quotes';

export interface CuratedDeck {
  id: CuratedDeckId;
  title: string;
  subtitle: string;
  emptyHint: string;
  items: ArchiveItem[];
}

export interface CollectionObsession {
  label: string;
  kind: 'tag' | 'creator' | 'category';
  count: number;
  detail: string;
}

export interface CollectionRhythmPoint {
  monthKey: string;
  shortLabel: string;
  count: number;
  ratio: number;
}

export interface CollectionJourneyInsights {
  thisMonthKey: string;
  thisMonthLabel: string;
  thisMonthCount: number;
  thisMonthFilms: number;
  thisMonthPeople: number;
  thisMonthCharacters: number;
  recentObsession: CollectionObsession | null;
  albumTotalCount: number;
  albumCompletedCount: number;
  closestAlbum: AlbumMembershipInfo | null;
  totalRewatches: number;
  rewatchedTitlesCount: number;
  mostRewatchedItem: { id: string; title: string; count: number } | null;
  rhythmPoints: CollectionRhythmPoint[];
}

const CATEGORY_LABELS: Record<ArchiveCategory, string> = {
  film: '影视',
  person: '影人',
  character: '角色',
};

const NEW_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function safeTimestamp(iso?: string): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : 0;
}

/**
 * Resolves unified collectible card archetype, archival rarity tier,
 * and concise micro-badges dynamically from an existing ArchiveItem.
 */
export function resolveCollectibleCardMeta(
  item: ArchiveItem,
  now: Date = new Date()
): CollectibleCardMeta {
  const completeness = computeItemCompleteness(item);
  const isFavorite = item.status === 'favorite';
  const watchCount = Array.isArray(item.watchLogs) ? item.watchLogs.length : 0;
  const hasQuote = Boolean(item.quote && item.quote.trim().length > 0);

  const createdTs = safeTimestamp(item.createdAt);
  const nowTs = now.getTime();
  const isNew =
    createdTs > 0 && nowTs - createdTs >= -60_000 && nowTs - createdTs <= NEW_WINDOW_MS;

  const archetype: CardArchetype = isFavorite ? 'favorite' : item.category;

  const archetypeLabel = isFavorite
    ? `挚爱${CATEGORY_LABELS[item.category]}`
    : item.category === 'film'
      ? '影视藏卡'
      : item.category === 'person'
        ? '影人风采卡'
        : '角色图鉴卡';

  let rarityTier: CardRarityTier = 'draft';
  let rarityLabel = '初录';
  let rarityCode = 'N';

  if (isFavorite) {
    rarityTier = 'beloved';
    rarityLabel = '挚爱';
    rarityCode = 'SP';
  } else if (completeness.tier === 'masterpiece' || (item.rating ?? 0) >= 5) {
    rarityTier = 'masterpiece';
    rarityLabel = '典藏';
    rarityCode = 'EX';
  } else if (completeness.tier === 'curated') {
    rarityTier = 'curated';
    rarityLabel = '精编';
    rarityCode = 'SR';
  }

  const badges: CardMicroBadge[] = [];

  if (isNew) {
    badges.push({ kind: 'new', label: 'NEW' });
  }
  if (isFavorite) {
    badges.push({ kind: 'favorite', label: '挚爱' });
  }
  if (completeness.tier === 'masterpiece') {
    badges.push({ kind: 'masterpiece', label: '典藏' });
  }
  if (watchCount >= 2) {
    badges.push({
      kind: 'rewatch',
      label: watchCount === 2 ? '二刷' : `${watchCount}刷`,
    });
  }
  if ((item.rating ?? 0) >= 5) {
    badges.push({ kind: 'five-star', label: '五星' });
  }
  if (hasQuote) {
    badges.push({ kind: 'quote', label: '金句' });
  }

  return {
    archetype,
    archetypeLabel,
    categoryLabel: CATEGORY_LABELS[item.category],
    rarityTier,
    rarityLabel,
    rarityCode,
    isNew,
    watchCount,
    hasQuote,
    completenessPercent: completeness.percent,
    badges,
  };
}

export type AlbumBinderSlot =
  | {
      kind: 'filled';
      slotNumber: string;
      item: ArchiveItem;
    }
  | {
      kind: 'empty-target';
      slotNumber: string;
      code: string;
      title: string;
      category: ArchiveCategory;
    }
  | {
      kind: 'empty-open';
      slotNumber: string;
    };

function formatBinderSlotNumber(index: number): string {
  return String(index + 1).padStart(2, '0');
}

/**
 * Resolves ordered card-binder slots for a themed album from existing data:
 * - Collected items appear first as 'filled' cards.
 * - Remaining slots with explicit targetSlots metadata render as 'empty-target'
 *   (silhouette + code + title), skipping targets already collected.
 * - Remaining untargeted slots render as 'empty-open' (slot number + '+'),
 *   never fabricating fake titles.
 */
export function buildAlbumBinderSlots(
  album: CollectorAlbum,
  items: ArchiveItem[]
): AlbumBinderSlot[] {
  const progress = computeAlbumProgress(album, items);
  const slots: AlbumBinderSlot[] = [];

  for (let i = 0; i < progress.matchedItems.length; i += 1) {
    slots.push({
      kind: 'filled',
      slotNumber: formatBinderSlotNumber(i),
      item: progress.matchedItems[i],
    });
  }

  const collectedTitles = new Set<string>();
  for (const item of progress.matchedItems) {
    if (item.title) collectedTitles.add(item.title.trim().toLowerCase());
    if (item.originalTitle) {
      collectedTitles.add(item.originalTitle.trim().toLowerCase());
    }
  }

  const pendingTargets = (album.targetSlots ?? []).filter((slot) => {
    const normalized = slot.title?.trim().toLowerCase();
    return Boolean(normalized) && !collectedTitles.has(normalized);
  });

  const totalSlots = Math.max(progress.targetCount, progress.matchedItems.length);
  const emptyCount = Math.max(0, totalSlots - progress.matchedItems.length);

  for (let i = 0; i < emptyCount; i += 1) {
    const slotIdx = progress.matchedItems.length + i;
    const slotNumber = formatBinderSlotNumber(slotIdx);
    const target = pendingTargets[i];
    if (target) {
      slots.push({
        kind: 'empty-target',
        slotNumber,
        code: target.code?.trim() || `#${slotNumber}`,
        title: target.title.trim(),
        category: target.category ?? 'film',
      });
    } else {
      slots.push({
        kind: 'empty-open',
        slotNumber,
      });
    }
  }

  return slots;
}

/**
 * Resolves the currently expanded album binder ID against the live album list.
 * Defaults to null (compact quiet shelf) and auto-clears if an expanded album is deleted.
 */
export function resolveExpandedAlbumId(
  expandedAlbumId: string | null,
  albums: ReadonlyArray<{ id: string }>
): string | null {
  if (!expandedAlbumId) return null;
  return albums.some((alb) => alb.id === expandedAlbumId) ? expandedAlbumId : null;
}

/**
 * Toggles an album's expanded binder drawer state: clicking the active album collapses it,
 * clicking another album switches directly to it.
 */
export function toggleExpandedAlbumId(
  currentId: string | null,
  targetId: string
): string | null {
  if (!targetId) return null;
  return currentId === targetId ? null : targetId;
}

/**
 * Produces a concise, quiet status line for the compact album shelf strip.
 */
export function formatCompactAlbumStatus(progress: {
  filledCount: number;
  targetCount: number;
  remainingCount: number;
  isComplete: boolean;
}): string {
  if (progress.isComplete) {
    return `已集齐 ${progress.filledCount}/${progress.targetCount}`;
  }
  return `${progress.filledCount}/${progress.targetCount} · 差 ${progress.remainingCount} 张`;
}

/**
 * Builds a lookup map from item.id -> list of themed albums containing that item.
 */
export function buildItemAlbumMap(
  items: ArchiveItem[],
  albums: CollectorAlbum[]
): Map<string, AlbumMembershipInfo[]> {
  const map = new Map<string, AlbumMembershipInfo[]>();
  if (!albums.length || !items.length) return map;

  for (const album of albums) {
    const progress = computeAlbumProgress(album, items);
    const info: AlbumMembershipInfo = {
      id: album.id,
      name: album.name,
      collectedCount: progress.filledCount,
      targetCount: progress.targetCount,
      remainingCount: progress.remainingCount,
      progressPercent: progress.percent,
      isComplete: progress.isComplete,
    };

    for (const matched of progress.matchedItems) {
      const list = map.get(matched.id) ?? [];
      list.push(info);
      map.set(matched.id, list);
    }
  }

  return map;
}

function sortByCuratedPriority(a: ArchiveItem, b: ArchiveItem): number {
  const favA = a.status === 'favorite' ? 1 : 0;
  const favB = b.status === 'favorite' ? 1 : 0;
  if (favA !== favB) return favB - favA;

  const rateA = a.rating ?? 0;
  const rateB = b.rating ?? 0;
  if (rateA !== rateB) return rateB - rateA;

  return safeTimestamp(b.createdAt) - safeTimestamp(a.createdAt);
}

/**
 * Visually moves the hero showcase card to the end of the "最新收录" deck so
 * the first cards users see below the hero are fresh items, without deleting
 * any card or mutating collection records.
 */
export function reorderRecentDeckForHero(
  items: ArchiveItem[],
  heroItemId?: string | null
): ArchiveItem[] {
  if (!heroItemId || items.length <= 1) return [...items];
  const others: ArchiveItem[] = [];
  const matchedHero: ArchiveItem[] = [];
  for (const item of items) {
    if (item.id === heroItemId) {
      matchedHero.push(item);
    } else {
      others.push(item);
    }
  }
  return matchedHero.length > 0 ? [...others, ...matchedHero] : [...items];
}

/**
 * Builds horizontal / album-grid curated collectible decks for the Home page.
 */
export function buildCuratedDecks(
  items: ArchiveItem[],
  limit = 12,
  options?: { heroItemId?: string | null }
): CuratedDeck[] {
  const favorites = items
    .filter((it) => it.status === 'favorite')
    .sort((a, b) => {
      const rateDiff = (b.rating ?? 0) - (a.rating ?? 0);
      if (rateDiff !== 0) return rateDiff;
      return safeTimestamp(b.createdAt) - safeTimestamp(a.createdAt);
    })
    .slice(0, limit);

  const recentSorted = [...items]
    .sort((a, b) => safeTimestamp(b.createdAt) - safeTimestamp(a.createdAt))
    .slice(0, limit);
  const recent = reorderRecentDeckForHero(recentSorted, options?.heroItemId);

  const characters = items
    .filter((it) => it.category === 'character')
    .sort(sortByCuratedPriority)
    .slice(0, limit);

  const people = items
    .filter((it) => it.category === 'person')
    .sort(sortByCuratedPriority)
    .slice(0, limit);

  const quotes = items
    .filter((it) => Boolean(it.quote && it.quote.trim().length > 0))
    .sort(sortByCuratedPriority)
    .slice(0, limit);

  const decks: CuratedDeck[] = [
    {
      id: 'favorites',
      title: '我的挚爱',
      subtitle: '鎏金珍藏席位 · 馆主偏爱之作',
      emptyHint: '在任意藏卡上点亮「挚爱」即可收入此卡组',
      items: favorites,
    },
    {
      id: 'recent',
      title: '最近新收录',
      subtitle: '最新归档入册的实体藏卡',
      emptyHint: '通过搜片或建档收录第一张藏卡',
      items: recent,
    },
    {
      id: 'characters',
      title: '角色图鉴',
      subtitle: '银幕灵魂与难忘人物卡片',
      emptyHint: '收录喜爱的银幕角色，建立专属角色图鉴',
      items: characters,
    },
    {
      id: 'people',
      title: '影人图鉴',
      subtitle: '导演、演员与创作者风采卡',
      emptyHint: '收录喜爱的导演或演员，充实影人卡册',
      items: people,
    },
  ];

  if (quotes.length > 0) {
    decks.push({
      id: 'quotes',
      title: '金句藏卡',
      subtitle: '附带经典台词摘录的典藏卡片',
      emptyHint: '为藏品摘录一句台词，生成金句藏卡',
      items: quotes,
    });
  }

  return decks;
}

export function pickDefaultCuratedDeckId(decks: CuratedDeck[]): CuratedDeckId {
  const favorites = decks.find((d) => d.id === 'favorites');
  if (favorites && favorites.items.length > 0) return 'favorites';
  const recent = decks.find((d) => d.id === 'recent');
  if (recent && recent.items.length > 0) return 'recent';
  const firstNonEmpty = decks.find((d) => d.items.length > 0);
  return firstNonEmpty ? firstNonEmpty.id : 'recent';
}

/**
 * Computes rich "收藏历程 / 补片成长史" insights for TimelineMemoriesView.
 */
export function computeCollectionJourneyInsights(
  items: ArchiveItem[],
  albums: CollectorAlbum[],
  now: Date = new Date()
): CollectionJourneyInsights {
  const nowParts = extractTimelineDateParts(now.toISOString());
  const thisMonthKey = nowParts.monthKey;
  const thisMonthLabel = nowParts.monthLabel;

  let thisMonthCount = 0;
  let thisMonthFilms = 0;
  let thisMonthPeople = 0;
  let thisMonthCharacters = 0;

  let totalRewatches = 0;
  let rewatchedTitlesCount = 0;
  let mostRewatchedItem: { id: string; title: string; count: number } | null = null;

  const monthCounts = new Map<string, { shortLabel: string; count: number }>();

  for (const item of items) {
    const parts = extractTimelineDateParts(item.createdAt);
    if (parts.monthKey === thisMonthKey) {
      thisMonthCount += 1;
      if (item.category === 'film') thisMonthFilms += 1;
      else if (item.category === 'person') thisMonthPeople += 1;
      else if (item.category === 'character') thisMonthCharacters += 1;
    }

    const existing = monthCounts.get(parts.monthKey);
    if (existing) {
      existing.count += 1;
    } else {
      monthCounts.set(parts.monthKey, {
        shortLabel: parts.shortMonthLabel,
        count: 1,
      });
    }

    const watchLen = Array.isArray(item.watchLogs) ? item.watchLogs.length : 0;
    if (watchLen >= 2) {
      rewatchedTitlesCount += 1;
      totalRewatches += watchLen - 1;
      if (!mostRewatchedItem || watchLen > mostRewatchedItem.count) {
        mostRewatchedItem = {
          id: item.id,
          title: item.title,
          count: watchLen,
        };
      }
    }
  }

  // Recent obsession from latest 15 acquisitions
  const recentWindow = [...items]
    .sort((a, b) => safeTimestamp(b.createdAt) - safeTimestamp(a.createdAt))
    .slice(0, 15);

  let recentObsession: CollectionObsession | null = null;
  if (recentWindow.length > 0) {
    const tagCounts = new Map<string, number>();
    const creatorCounts = new Map<string, number>();
    const catCounts = new Map<ArchiveCategory, number>();

    for (const it of recentWindow) {
      catCounts.set(it.category, (catCounts.get(it.category) ?? 0) + 1);
      for (const tag of it.tags) {
        if (!isThematicTag(tag)) continue;
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }
      if (it.relatedWorkTitle && it.relatedWorkTitle.trim()) {
        const key = it.relatedWorkTitle.trim().split(/[/、,，]/)[0]?.trim();
        if (key && key.length >= 2) {
          creatorCounts.set(key, (creatorCounts.get(key) ?? 0) + 1);
        }
      }
    }

    const topTag = Array.from(tagCounts.entries()).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN')
    )[0];
    const topCreator = Array.from(creatorCounts.entries()).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN')
    )[0];
    const topCat = Array.from(catCounts.entries()).sort((a, b) => b[1] - a[1])[0];

    if (topTag && topTag[1] >= 2) {
      recentObsession = {
        label: topTag[0],
        kind: 'tag',
        count: topTag[1],
        detail: `近 ${recentWindow.length} 件收录中出现 ${topTag[1]} 次`,
      };
    } else if (topCreator && topCreator[1] >= 2) {
      recentObsession = {
        label: topCreator[0],
        kind: 'creator',
        count: topCreator[1],
        detail: `关联作品与角色共 ${topCreator[1]} 张藏卡`,
      };
    } else if (topCat) {
      recentObsession = {
        label: `${CATEGORY_LABELS[topCat[0]]}藏卡`,
        kind: 'category',
        count: topCat[1],
        detail: `近期入册主力类别（${topCat[1]} 张）`,
      };
    }
  }

  // Album completion progress
  let albumCompletedCount = 0;
  let closestAlbum: AlbumMembershipInfo | null = null;
  for (const album of albums) {
    const progress = computeAlbumProgress(album, items);
    const info: AlbumMembershipInfo = {
      id: album.id,
      name: album.name,
      collectedCount: progress.filledCount,
      targetCount: progress.targetCount,
      remainingCount: progress.remainingCount,
      progressPercent: progress.percent,
      isComplete: progress.isComplete,
    };
    if (progress.isComplete) {
      albumCompletedCount += 1;
    } else if (
      !closestAlbum ||
      info.progressPercent > closestAlbum.progressPercent ||
      (info.progressPercent === closestAlbum.progressPercent &&
        info.remainingCount < closestAlbum.remainingCount)
    ) {
      closestAlbum = info;
    }
  }

  // Rhythm across up to last 6 active months (chronological ascending)
  const sortedMonthKeys = Array.from(monthCounts.keys()).sort((a, b) =>
    a.localeCompare(b)
  );
  const recentMonthKeys = sortedMonthKeys.slice(-6);
  const maxMonthCount = Math.max(
    1,
    ...recentMonthKeys.map((k) => monthCounts.get(k)?.count ?? 0)
  );
  const rhythmPoints: CollectionRhythmPoint[] = recentMonthKeys.map((mk) => {
    const entry = monthCounts.get(mk)!;
    return {
      monthKey: mk,
      shortLabel: entry.shortLabel,
      count: entry.count,
      ratio: Math.round((entry.count / maxMonthCount) * 100),
    };
  });

  return {
    thisMonthKey,
    thisMonthLabel,
    thisMonthCount,
    thisMonthFilms,
    thisMonthPeople,
    thisMonthCharacters,
    recentObsession,
    albumTotalCount: albums.length,
    albumCompletedCount,
    closestAlbum,
    totalRewatches,
    rewatchedTitlesCount,
    mostRewatchedItem,
    rhythmPoints,
  };
}
