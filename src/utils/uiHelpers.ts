import type {
  ArchiveCategory,
  ArchiveItem,
  CollectionStatus,
  SortOption,
} from '../types/archive';

const RECENT_SEARCH_KEY = 'cinearchive.recentSearches.v1';
export const MAX_RECENT_SEARCHES = 6;
export const VISIBLE_RECENT_SEARCHES = 3;

export interface ActiveLibraryFilterState {
  category: 'all' | ArchiveCategory;
  status: 'all' | CollectionStatus;
  tag: string;
  albumId: string;
  decade?: string;
  region?: string;
  ratingBucket?: string;
  completeness?: string;
  query: string;
  sortBy: SortOption;
}

export function countActiveLibraryFilters(
  state: ActiveLibraryFilterState
): number {
  let count = 0;
  if (state.category !== 'all') count += 1;
  if (state.status !== 'all') count += 1;
  if (state.tag.trim()) count += 1;
  if (state.albumId.trim()) count += 1;
  if (state.decade && state.decade !== 'all') count += 1;
  if (state.region && state.region.trim()) count += 1;
  if (state.ratingBucket && state.ratingBucket !== 'all') count += 1;
  if (state.completeness && state.completeness !== 'all') count += 1;
  if (state.query.trim()) count += 1;
  if (state.sortBy !== 'recent') count += 1;
  return count;
}

export function getAdjacentArchiveItem(
  items: ArchiveItem[],
  currentId: string,
  direction: 'prev' | 'next'
): ArchiveItem | null {
  if (items.length <= 1) return null;
  const idx = items.findIndex((it) => it.id === currentId);
  if (idx < 0) return null;
  const nextIdx =
    direction === 'next'
      ? (idx + 1) % items.length
      : (idx - 1 + items.length) % items.length;
  return items[nextIdx] ?? null;
}

export function pushRecentSearchQuery(
  existing: string[],
  rawQuery: string,
  maxCount = MAX_RECENT_SEARCHES
): string[] {
  const clean = rawQuery.trim();
  if (!clean) return existing;
  const deduped = existing.filter(
    (item) => item.toLowerCase() !== clean.toLowerCase()
  );
  return [clean, ...deduped].slice(0, maxCount);
}

export function removeRecentSearchQuery(
  existing: string[],
  target: string
): string[] {
  return existing.filter(
    (item) => item.toLowerCase() !== target.trim().toLowerCase()
  );
}

export function getVisibleRecentSearches(
  queries: string[],
  limit = VISIBLE_RECENT_SEARCHES
): string[] {
  if (!Array.isArray(queries) || limit <= 0) return [];
  return queries.slice(0, limit);
}

export function loadRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function saveRecentSearches(queries: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      RECENT_SEARCH_KEY,
      JSON.stringify(queries.slice(0, MAX_RECENT_SEARCHES))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearRecentSearches(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(RECENT_SEARCH_KEY);
  } catch {
    // Ignore storage errors
  }
}

export const CURATED_SEARCH_SUGGESTIONS: Record<ArchiveCategory, string[]> = {
  film: ['花样年华', '千与千寻', '星际穿越', '霸王别姬', '盗梦空间'],
  person: ['王家卫', '梁朝伟', '宫崎骏', '克里斯托弗·诺兰', '张曼玉'],
  character: ['周慕云', '无脸男', '小丑', '甄嬛', '苏丽珍'],
};

export interface ArchiveCardVisualInput {
  status: CollectionStatus;
  isMasterpiece: boolean;
  isSelected: boolean;
  isLocated?: boolean;
  isPressing: boolean;
  viewMode: 'grid' | 'list';
}

export interface ArchiveCardVisualResult {
  frameClassName: string;
  hasFavoriteGlow: boolean;
}

/**
 * Computes consistent archival card frame classes across both gallery grid and
 * list views, giving "favorite" (挚爱) items a subtle golden outline glow while
 * preserving batch-selection, cross-jump located selection, and long-press priority states.
 */
export function getArchiveCardVisualClasses({
  status,
  isMasterpiece,
  isSelected,
  isLocated = false,
  isPressing,
  viewMode,
}: ArchiveCardVisualInput): ArchiveCardVisualResult {
  const isFavorite = status === 'favorite';

  if (viewMode === 'list') {
    if (isSelected) {
      return {
        frameClassName:
          'border-[#BD4E82] bg-[#FFFBFD] ring-2 ring-[#BD4E82]/70 dark:bg-[#2F1D3E] dark:border-[#F0A0C8]',
        hasFavoriteGlow: false,
      };
    }
    if (isLocated) {
      return {
        frameClassName:
          'archive-card-located border-[#BD4E82] bg-[#FFFBFD] ring-2 ring-[#BD4E82]/65 dark:border-[#F6D88C] dark:bg-[#281E3C] dark:ring-[#F6D88C]/70',
        hasFavoriteGlow: isFavorite,
      };
    }
    if (isPressing) {
      return {
        frameClassName:
          'scale-[0.992] border-[#BD4E82]/70 bg-[#FAF2FA] ring-2 ring-[#BD4E82]/25 dark:bg-[#281E3B] dark:border-[#F0A0C8]/70',
        hasFavoriteGlow: false,
      };
    }
    if (isFavorite) {
      return {
        frameClassName:
          'archive-card-favorite archive-card-favorite-list border-[#D9A756]/85 bg-[#FFFBFD] dark:border-[#E5BE6C]/75 dark:bg-[#241B36]',
        hasFavoriteGlow: true,
      };
    }
    if (isMasterpiece) {
      return {
        frameClassName:
          'archive-card-surface archive-card-list archive-card-masterpiece border-[#E8D2E8] bg-[#FFFBFD] hover:border-[#DDA86B] hover:bg-[#FFFDFE] dark:border-[#E5BE6C]/42 dark:bg-[#221A34] dark:hover:border-[#F6D88C]/62 dark:hover:bg-[#291F3E]',
        hasFavoriteGlow: false,
      };
    }
    return {
      frameClassName:
        'archive-card-surface archive-card-list border-[#ECD6EA] bg-[#FFFBFD] hover:border-[#DFB7D9] hover:bg-[#FFFDFE] dark:border-[#493A68] dark:bg-[#221A34] dark:hover:border-[#6A5692] dark:hover:bg-[#281F3D]',
      hasFavoriteGlow: false,
    };
  }

  if (isSelected) {
    return {
      frameClassName:
        'border-[#BD4E82] ring-2 ring-[#BD4E82]/80 dark:border-[#F0A0C8]',
      hasFavoriteGlow: false,
    };
  }
  if (isLocated) {
    return {
      frameClassName:
        'archive-card-located border-[#BD4E82] ring-2 ring-[#BD4E82]/75 dark:border-[#F6D88C] dark:ring-[#F6D88C]/75',
      hasFavoriteGlow: isFavorite,
    };
  }
  if (isPressing) {
    return {
      frameClassName:
        'scale-[0.985] border-[#BD4E82]/70 ring-2 ring-[#BD4E82]/25 dark:border-[#F0A0C8]/70',
      hasFavoriteGlow: false,
    };
  }
  if (isFavorite) {
    return {
      frameClassName:
        'archive-card-favorite archive-card-favorite-grid border-[#D9A756]/85 dark:border-[#E5BE6C]/75',
      hasFavoriteGlow: true,
    };
  }
  if (isMasterpiece) {
    return {
      frameClassName:
        'archive-card-surface archive-card-grid gallery-card-masterpiece archive-card-masterpiece border-[#E8D2E8] hover:border-[#DDA86B] dark:border-[#E5BE6C]/42 dark:hover:border-[#F6D88C]/65',
      hasFavoriteGlow: false,
    };
  }
  return {
    frameClassName:
      'archive-card-surface archive-card-grid border-[#ECD6EA] hover:border-[#DFB7D9] dark:border-[#493A68] dark:hover:border-[#6A5692]',
    hasFavoriteGlow: false,
  };
}

