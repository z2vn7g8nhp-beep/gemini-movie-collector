import type { ArchiveItem } from '../types/archive';
import { formatLocalDateKey } from './collector';
import { extractRegionRegistry } from './curation';
import { buildRelationLookupMap } from './interactionHelpers';

export interface HeatmapCell {
  dateKey: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  watchCount: number;
  collectCount: number;
  checkedIn: boolean;
  monthLabel?: string;
}

export interface ActivityHeatmapResult {
  weeks: HeatmapCell[][];
  totalActiveDays: number;
  totalEvents: number;
  peakDate: string | null;
  peakCount: number;
  rangeLabel: string;
}

function parseDateKeyLocal(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map((n) => Number.parseInt(n, 10));
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0);
}

function addDays(date: Date, delta: number): Date {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + delta);
  return next;
}

/**
 * Builds a GitHub-style weekly activity heatmap combining watch logs, archive
 * collection dates, and daily check-in stamps.
 */
export function buildActivityHeatmap(
  items: ArchiveItem[],
  checkInDates: string[],
  todayKey = formatLocalDateKey(),
  weekCount = 26
): ActivityHeatmapResult {
  const safeWeeks = Math.max(8, Math.min(52, Math.floor(weekCount)));
  const today = parseDateKeyLocal(todayKey);
  // Align end of final column to Saturday (day 6) or today's week column so Sunday=0..Saturday=6
  const endOfGrid = today;
  const daysToSubtract = (safeWeeks - 1) * 7 + endOfGrid.getDay();
  const startDate = addDays(endOfGrid, -daysToSubtract);

  const watchCounts = new Map<string, number>();
  const collectCounts = new Map<string, number>();
  const checkInSet = new Set(checkInDates);

  for (const item of items) {
    const createdKey = item.createdAt?.slice(0, 10);
    if (createdKey && /^\d{4}-\d{2}-\d{2}$/.test(createdKey)) {
      collectCounts.set(createdKey, (collectCounts.get(createdKey) ?? 0) + 1);
    }
    if (Array.isArray(item.watchLogs)) {
      for (const log of item.watchLogs) {
        if (log.watchedAt && /^\d{4}-\d{2}-\d{2}$/.test(log.watchedAt)) {
          watchCounts.set(log.watchedAt, (watchCounts.get(log.watchedAt) ?? 0) + 1);
        }
      }
    }
  }

  const weeks: HeatmapCell[][] = [];
  let totalActiveDays = 0;
  let totalEvents = 0;
  let peakDate: string | null = null;
  let peakCount = 0;

  let cursor = startDate;
  let prevMonth = -1;

  for (let w = 0; w < safeWeeks; w += 1) {
    const col: HeatmapCell[] = [];
    for (let d = 0; d < 7; d += 1) {
      const dateKey = formatLocalDateKey(cursor);
      const isFuture = dateKey > todayKey;
      const watchCount = isFuture ? 0 : watchCounts.get(dateKey) ?? 0;
      const collectCount = isFuture ? 0 : collectCounts.get(dateKey) ?? 0;
      const checkedIn = !isFuture && checkInSet.has(dateKey);
      const count = watchCount + collectCount + (checkedIn ? 1 : 0);

      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (count >= 5) level = 4;
      else if (count >= 3) level = 3;
      else if (count === 2) level = 2;
      else if (count === 1) level = 1;

      if (count > 0) {
        totalActiveDays += 1;
        totalEvents += count;
        if (count > peakCount) {
          peakCount = count;
          peakDate = dateKey;
        }
      }

      const monthNum = cursor.getMonth() + 1;
      let monthLabel: string | undefined;
      if (d === 0 && monthNum !== prevMonth) {
        monthLabel = `${monthNum}月`;
        prevMonth = monthNum;
      }

      col.push({
        dateKey,
        count,
        level,
        watchCount,
        collectCount,
        checkedIn,
        monthLabel,
      });

      cursor = addDays(cursor, 1);
    }
    weeks.push(col);
  }

  const firstKey = weeks[0]?.[0]?.dateKey ?? todayKey;
  return {
    weeks,
    totalActiveDays,
    totalEvents,
    peakDate,
    peakCount,
    rangeLabel: `${firstKey.replace(/-/g, '.')} — ${todayKey.replace(/-/g, '.')}`,
  };
}

export interface DecadeBarItem {
  key: string;
  label: string;
  count: number;
  percent: number;
}

export function buildDecadeDistribution(items: ArchiveItem[]): {
  bars: DecadeBarItem[];
  totalDated: number;
  peakLabel: string | null;
} {
  const buckets: Array<{ key: string; label: string; min: number; max: number }> = [
    { key: 'pre-1980', label: '80前', min: 1880, max: 1979 },
    { key: '1980s', label: '80s', min: 1980, max: 1989 },
    { key: '1990s', label: '90s', min: 1990, max: 1999 },
    { key: '2000s', label: '00s', min: 2000, max: 2009 },
    { key: '2010s', label: '10s', min: 2010, max: 2019 },
    { key: '2020s', label: '20s', min: 2020, max: 2029 },
  ];

  const counts = new Map<string, number>();
  let totalDated = 0;

  for (const item of items) {
    const year = Number.parseInt(item.year || '', 10);
    if (!Number.isFinite(year) || year < 1880 || year > 2029) continue;
    const match = buckets.find((b) => year >= b.min && year <= b.max);
    if (!match) continue;
    counts.set(match.key, (counts.get(match.key) ?? 0) + 1);
    totalDated += 1;
  }

  const maxCount = Math.max(1, ...Array.from(counts.values()));
  let peakLabel: string | null = null;
  let peakCount = 0;

  const bars: DecadeBarItem[] = buckets.map((b) => {
    const count = counts.get(b.key) ?? 0;
    if (count > peakCount) {
      peakCount = count;
      peakLabel = b.label;
    }
    return {
      key: b.key,
      label: b.label,
      count,
      percent: totalDated > 0 ? Math.round((count / maxCount) * 100) : 0,
    };
  });

  return { bars, totalDated, peakLabel };
}

export interface RegionLeaderEntry {
  name: string;
  count: number;
  sharePercent: number;
  barPercent: number;
}

export function buildRegionLeaderboard(
  items: ArchiveItem[],
  limit = 6
): { entries: RegionLeaderEntry[]; totalRegions: number } {
  const registry = extractRegionRegistry(items);
  if (registry.length === 0) {
    return { entries: [], totalRegions: 0 };
  }
  const totalMentions = registry.reduce((acc, r) => acc + r.count, 0);
  const maxCount = registry[0]?.count || 1;

  return {
    totalRegions: registry.length,
    entries: registry.slice(0, limit).map((reg) => ({
      name: reg.name,
      count: reg.count,
      sharePercent: Math.round((reg.count / Math.max(1, totalMentions)) * 100),
      barPercent: Math.round((reg.count / maxCount) * 100),
    })),
  };
}

export interface FavoriteCreatorEntry {
  name: string;
  roleHint: string;
  workCount: number;
  averageRating: number;
  linkedPersonId?: string;
  coverUrl?: string;
  score: number;
}

function parseDirectorFromSubtitle(subtitle?: string): string[] {
  if (!subtitle) return [];
  const names: string[] = [];
  // Matches patterns like "导演 王家卫" or "王家卫 · 剧情 / 爱情" or "乔恩·费儒 执导"
  const explicitMatch = subtitle.match(/(?:导演|执导)\s*[:：]?\s*([^·|/,，]+)/);
  if (explicitMatch?.[1]) {
    const clean = explicitMatch[1].replace(/执导$/, '').trim();
    if (clean.length >= 2 && clean.length <= 28) names.push(clean);
  }
  const suffixMatch = subtitle.match(/([^·|/,，]+?)\s*执导/);
  if (suffixMatch?.[1]) {
    const clean = suffixMatch[1].trim();
    if (clean.length >= 2 && clean.length <= 28 && !names.includes(clean)) {
      names.push(clean);
    }
  }
  return names;
}

/**
 * Ranks the collector's top favorite directors/actors ("本命影人 Top 5") by
 * combining archived person dossiers + their linked works AND director/actor
 * credits embedded in collected films & characters.
 */
export function buildFavoriteCreators(
  items: ArchiveItem[],
  limit = 5
): FavoriteCreatorEntry[] {
  const relationMap = buildRelationLookupMap(items);

  interface Bucket {
    name: string;
    roleHint: string;
    linkedPersonId?: string;
    coverUrl?: string;
    workIds: Set<string>;
    ratings: number[];
    isFavoritePerson: boolean;
  }

  const buckets = new Map<string, Bucket>();
  const normKey = (name: string) => name.trim().toLowerCase();

  const ensureBucket = (
    name: string,
    roleHint: string,
    personItem?: ArchiveItem
  ): Bucket => {
    const key = normKey(name);
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        name: name.trim(),
        roleHint,
        linkedPersonId: personItem?.id,
        coverUrl: personItem?.coverUrl,
        workIds: new Set<string>(),
        ratings: [],
        isFavoritePerson: personItem?.status === 'favorite',
      };
      buckets.set(key, bucket);
    } else if (personItem) {
      bucket.linkedPersonId = bucket.linkedPersonId || personItem.id;
      bucket.coverUrl = bucket.coverUrl || personItem.coverUrl;
      if (personItem.status === 'favorite') bucket.isFavoritePerson = true;
      if (personItem.subtitle && bucket.roleHint === '影人') {
        bucket.roleHint = personItem.subtitle.split(/[·/]/)[0]?.trim() || '影人';
      }
    }
    return bucket;
  };

  // 1. Seed from archived person items & their linked works
  for (const item of items) {
    if (item.category !== 'person') continue;
    const roleHint =
      item.subtitle?.split(/[·/]/)[0]?.trim().slice(0, 12) || '影人';
    const bucket = ensureBucket(item.title, roleHint, item);
    if (item.rating > 0) bucket.ratings.push(item.rating);
    const related = relationMap.get(item.id) ?? [];
    for (const rel of related) {
      if (rel.category === 'film' || rel.category === 'character') {
        bucket.workIds.add(rel.id);
        if (rel.rating > 0) bucket.ratings.push(rel.rating);
      }
    }
  }

  // 2. Supplement from film director subtitles & character portrayedBy
  for (const item of items) {
    if (item.category === 'film') {
      const directors = parseDirectorFromSubtitle(item.subtitle);
      for (const dir of directors) {
        const bucket = ensureBucket(dir, '导演');
        bucket.workIds.add(item.id);
        if (item.rating > 0) bucket.ratings.push(item.rating);
      }
    } else if (item.category === 'character' && item.portrayedBy?.trim()) {
      const actor = item.portrayedBy.trim();
      const bucket = ensureBucket(actor, '演员');
      bucket.workIds.add(item.id);
      if (item.rating > 0) bucket.ratings.push(item.rating);
    }
  }

  const entries: FavoriteCreatorEntry[] = Array.from(buckets.values()).map(
    (b) => {
      const workCount = Math.max(b.workIds.size, b.linkedPersonId ? 1 : 0);
      const avgRating =
        b.ratings.length > 0
          ? Number(
              (
                b.ratings.reduce((sum, r) => sum + r, 0) / b.ratings.length
              ).toFixed(1)
            )
          : 0;
      const score =
        workCount * 10 +
        avgRating * 2 +
        (b.isFavoritePerson ? 6 : 0) +
        (b.linkedPersonId ? 3 : 0);
      return {
        name: b.name,
        roleHint: b.roleHint,
        workCount,
        averageRating: avgRating,
        linkedPersonId: b.linkedPersonId,
        coverUrl: b.coverUrl,
        score,
      };
    }
  );

  return entries
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.workCount - a.workCount ||
        b.averageRating - a.averageRating ||
        a.name.localeCompare(b.name, 'zh-CN')
    )
    .slice(0, limit);
}
