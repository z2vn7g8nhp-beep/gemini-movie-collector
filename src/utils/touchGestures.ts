export type HorizontalSwipeDirection = 'left' | 'right' | null;

export interface TouchPoint {
  x: number;
  y: number;
}

/**
 * Detects an intentional horizontal swipe while guarding against diagonal or
 * vertical scrolling gestures.
 * - Swiping finger right-to-left (dx < 0) returns 'left' (typically "next").
 * - Swiping finger left-to-right (dx > 0) returns 'right' (typically "previous").
 */
export function detectHorizontalSwipe(
  start: TouchPoint,
  end: TouchPoint,
  minDistance = 48
): HorizontalSwipeDirection {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (absX < minDistance) return null;
  if (absX <= absY * 1.35) return null;

  return dx < 0 ? 'left' : 'right';
}

/**
 * Detects an intentional downward pull-to-dismiss gesture on a sheet header
 * or drag handle without triggering on accidental horizontal swipes.
 */
export function detectDownwardDismiss(
  start: TouchPoint,
  end: TouchPoint,
  minDistance = 64
): boolean {
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  if (dy < minDistance) return false;
  return dy > Math.abs(dx) * 1.4;
}

/**
 * Resolves the initial collapsed state of the CollectorSpotlightRail.
 * Explicit user preference in storage always wins; otherwise mobile viewports
 * default to collapsed so collection posters appear immediately above the fold.
 */
export function resolveInitialSpotlightCollapsed(
  savedValue: string | null | undefined,
  isMobileViewport: boolean
): boolean {
  if (savedValue === '1') return true;
  if (savedValue === '0') return false;
  return isMobileViewport;
}

export interface MobileQuickActionTile {
  id: string;
  label: string;
  caption: string;
  accent: 'vermilion' | 'gold' | 'sage' | 'ink';
}

/**
 * Curated 2x3 thumb-zone quick actions rendered at the top of the mobile
 * bottom Action Sheet when no search query is entered.
 */
export function getMobileQuickActionTiles(options: {
  spotlightCollapsed: boolean;
  theme: 'light' | 'dark';
}): MobileQuickActionTile[] {
  return [
    {
      id: 'darkroom',
      label: '暗房巡礼',
      caption: '全屏沉浸放映',
      accent: 'gold',
    },
    {
      id: 'view-poster',
      label: '纯海报墙',
      caption: '满屏海报陈列',
      accent: 'vermilion',
    },
    {
      id: 'nav-timeline',
      label: '复古票根册',
      caption: '观影纪念票根',
      accent: 'vermilion',
    },
    {
      id: 'nav-profile',
      label: '年度报告',
      caption: '热力图与影人榜',
      accent: 'sage',
    },
    {
      id: 'toggle-theme',
      label: options.theme === 'dark' ? '暖纸日间' : '暗房深色',
      caption: '切换阅读主题',
      accent: 'ink',
    },
    {
      id: 'toggle-spotlight',
      label: options.spotlightCollapsed ? '展开策展台' : '收起策展台',
      caption: '切换顶部展位',
      accent: 'gold',
    },
  ];
}
