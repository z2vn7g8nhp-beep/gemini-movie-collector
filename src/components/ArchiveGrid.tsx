import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen, Check, Heart, Layers, Plus, Star } from 'lucide-react';
import type {
  ArchiveCategory,
  ArchiveItem,
  CollectionStatus,
  CollectorAlbum,
} from '../types/archive';
import {
  CATEGORY_LABELS,
  formatRelatedSummary,
  getStatusLabel,
} from '../utils/archive';
import {
  buildItemAlbumMap,
  resolveCollectibleCardMeta,
} from '../utils/cardSystem';
import { computeItemCompleteness } from '../utils/collector';
import { buildRelationLookupMap } from '../utils/interactionHelpers';
import {
  LONG_PRESS_DURATION_MS,
  isPointerDragExceeded,
  type Point2D,
} from '../utils/quickStatusMenu';
import { getArchiveCardVisualClasses } from '../utils/uiHelpers';
import {
  computeProgressPercent,
  formatProgressCompact,
} from '../utils/watchProgress';
import { formatHalfStarRating } from '../utils/richArchive';
import { ArchiveBinderView } from './ArchiveBinderView';
import { ArchivalImage } from './ArchivalImage';
import { QuickStatusPopover } from './QuickStatusPopover';
import exhibitionFilmPlate from '../assets/images/film_mood_for_love_1795056021110.jpg';
import exhibitionDirectorPlate from '../assets/images/person_director_portrait_1795056021998.jpg';
import exhibitionCharacterPlate from '../assets/images/char_chow_mowan_1795056022176.jpg';

export type ArchiveViewMode = 'grid' | 'poster' | 'list' | 'binder';

const EXHIBITION_PLATES: Array<{
  num: string;
  category: ArchiveCategory;
  title: string;
  caption: string;
  image: string;
  offsetClass: string;
}> = [
  {
    num: '01',
    category: 'film',
    title: '影视典藏',
    caption: '影片与剧集',
    image: exhibitionFilmPlate,
    offsetClass: '',
  },
  {
    num: '02',
    category: 'person',
    title: '影人脉络',
    caption: '导演与演员',
    image: exhibitionDirectorPlate,
    offsetClass: 'sm:mt-7',
  },
  {
    num: '03',
    category: 'character',
    title: '角色小传',
    caption: '难忘荧幕身影',
    image: exhibitionCharacterPlate,
    offsetClass: '',
  },
];

interface ArchiveGridProps {
  items: ArchiveItem[];
  allItems: ArchiveItem[];
  albums?: CollectorAlbum[];
  loading?: boolean;
  searchQuery: string;
  activeTag?: string;
  activeAlbumName?: string;
  viewMode?: ArchiveViewMode;
  batchMode?: boolean;
  selectedIds?: string[];
  locatedItemId?: string | null;
  locatedJumpTick?: number;
  onToggleBatchSelect?: (id: string) => void;
  onSelectItem: (item: ArchiveItem) => void;
  onQuickUpdateStatus?: (item: ArchiveItem, status: CollectionStatus) => void;
  onIncrementProgress?: (item: ArchiveItem) => void;
  onOpenCardModal?: (item: ArchiveItem) => void;
  onJumpToSearch: (query?: string, category?: ArchiveCategory) => void;
  onJumpToCreate: () => void;
  onResetFilters: () => void;
}

interface QuickMenuState {
  itemId: string;
  anchor: Point2D;
}

export function ArchiveGrid({
  items,
  allItems,
  albums = [],
  loading = false,
  searchQuery,
  activeTag = '',
  activeAlbumName = '',
  viewMode = 'grid',
  batchMode = false,
  selectedIds = [],
  locatedItemId = null,
  locatedJumpTick = 0,
  onToggleBatchSelect,
  onSelectItem,
  onQuickUpdateStatus,
  onIncrementProgress,
  onOpenCardModal,
  onJumpToSearch,
  onJumpToCreate,
  onResetFilters,
}: ArchiveGridProps) {
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const relationLookupMap = useMemo(
    () => buildRelationLookupMap(allItems),
    [allItems]
  );
  const albumMap = useMemo(
    () => buildItemAlbumMap(allItems, albums),
    [allItems, albums]
  );
  const [quickMenu, setQuickMenu] = useState<QuickMenuState | null>(null);
  const [pressingItemId, setPressingItemId] = useState<string | null>(null);

  const cardButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const longPressTimerRef = useRef<number | null>(null);
  const pressFeedbackTimerRef = useRef<number | null>(null);
  const suppressClearTimerRef = useRef<number | null>(null);
  const suppressClickItemIdRef = useRef<string | null>(null);
  const pressStartRef = useRef<{
    itemId: string;
    pointerId: number;
    x: number;
    y: number;
  } | null>(null);

  // Smoothly scroll to and focus the auto-selected item after jumping from DetailDrawer
  useEffect(() => {
    if (!locatedItemId || locatedJumpTick <= 0) return;
    const rafId = window.requestAnimationFrame(() => {
      const targetBtn = cardButtonRefs.current.get(locatedItemId);
      if (!targetBtn) return;
      targetBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
      try {
        targetBtn.focus({ preventScroll: true });
      } catch {
        // Ignore focus errors in restricted environments
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [locatedItemId, locatedJumpTick, viewMode]);

  const setCardButtonRef = useCallback(
    (itemId: string, node: HTMLButtonElement | null) => {
      if (node) {
        cardButtonRefs.current.set(itemId, node);
      } else {
        cardButtonRefs.current.delete(itemId);
      }
    },
    []
  );

  const cancelLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (pressFeedbackTimerRef.current !== null) {
      window.clearTimeout(pressFeedbackTimerRef.current);
      pressFeedbackTimerRef.current = null;
    }
    pressStartRef.current = null;
    setPressingItemId((prev) => (prev === null ? null : null));
  }, []);

  useEffect(() => {
    if (batchMode) {
      cancelLongPress();
      setQuickMenu(null);
    }
  }, [batchMode, cancelLongPress]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
      if (pressFeedbackTimerRef.current !== null) {
        window.clearTimeout(pressFeedbackTimerRef.current);
      }
      if (suppressClearTimerRef.current !== null) {
        window.clearTimeout(suppressClearTimerRef.current);
      }
    };
  }, []);

  const openQuickMenuFor = useCallback((item: ArchiveItem, anchor: Point2D) => {
    setQuickMenu({ itemId: item.id, anchor });
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(12);
      }
    } catch {
      // Ignore haptics unsupported errors
    }
  }, []);

  const handleCardPointerDown = useCallback(
    (item: ArchiveItem, e: React.PointerEvent<HTMLButtonElement>) => {
      if (batchMode || !onQuickUpdateStatus) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      cancelLongPress();
      const startX = e.clientX;
      const startY = e.clientY;
      pressStartRef.current = {
        itemId: item.id,
        pointerId: e.pointerId,
        x: startX,
        y: startY,
      };

      // Delay visual press-hold ring slightly so ordinary taps/clicks never trigger a full grid re-render
      pressFeedbackTimerRef.current = window.setTimeout(() => {
        pressFeedbackTimerRef.current = null;
        if (pressStartRef.current?.itemId === item.id) {
          setPressingItemId(item.id);
        }
      }, 140);

      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null;
        if (pressFeedbackTimerRef.current !== null) {
          window.clearTimeout(pressFeedbackTimerRef.current);
          pressFeedbackTimerRef.current = null;
        }
        pressStartRef.current = null;
        setPressingItemId(null);
        suppressClickItemIdRef.current = item.id;
        if (suppressClearTimerRef.current !== null) {
          window.clearTimeout(suppressClearTimerRef.current);
        }
        suppressClearTimerRef.current = window.setTimeout(() => {
          suppressClickItemIdRef.current = null;
          suppressClearTimerRef.current = null;
        }, 700);
        openQuickMenuFor(item, { x: startX, y: startY });
      }, LONG_PRESS_DURATION_MS);
    },
    [batchMode, onQuickUpdateStatus, cancelLongPress, openQuickMenuFor]
  );

  const handleCardPointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const start = pressStartRef.current;
      if (!start || start.pointerId !== e.pointerId) return;
      if (isPointerDragExceeded(start, { x: e.clientX, y: e.clientY })) {
        cancelLongPress();
      }
    },
    [cancelLongPress]
  );

  const handleCardClick = useCallback(
    (item: ArchiveItem, e: React.MouseEvent<HTMLButtonElement>) => {
      if (suppressClickItemIdRef.current === item.id) {
        e.preventDefault();
        e.stopPropagation();
        suppressClickItemIdRef.current = null;
        if (suppressClearTimerRef.current !== null) {
          window.clearTimeout(suppressClearTimerRef.current);
          suppressClearTimerRef.current = null;
        }
        return;
      }
      if (batchMode && onToggleBatchSelect) {
        onToggleBatchSelect(item.id);
      } else {
        onSelectItem(item);
      }
    },
    [batchMode, onToggleBatchSelect, onSelectItem]
  );

  const handleCardContextMenu = useCallback(
    (item: ArchiveItem, e: React.MouseEvent<HTMLButtonElement>) => {
      if (batchMode || !onQuickUpdateStatus) return;
      if (
        pressStartRef.current?.itemId === item.id ||
        suppressClickItemIdRef.current === item.id ||
        quickMenu?.itemId === item.id
      ) {
        e.preventDefault();
      }
    },
    [batchMode, onQuickUpdateStatus, quickMenu]
  );

  const handleCardKeyDown = useCallback(
    (item: ArchiveItem, e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (batchMode || !onQuickUpdateStatus) return;
      if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
        e.preventDefault();
        const rect = e.currentTarget.getBoundingClientRect();
        openQuickMenuFor(item, {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        });
      }
    },
    [batchMode, onQuickUpdateStatus, openQuickMenuFor]
  );

  const quickMenuItem = quickMenu
    ? items.find((i) => i.id === quickMenu.itemId) ??
      allItems.find((i) => i.id === quickMenu.itemId) ??
      null
    : null;

  if (loading && allItems.length === 0) {
    return (
      <section
        aria-label="正在载入馆藏"
        aria-busy="true"
        data-testid="archive-grid-skeleton"
        className="mx-auto max-w-[1180px] px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] min-[420px]:px-5 md:px-8 md:pb-16"
      >
        <div className="grid grid-cols-2 gap-3.5 min-[420px]:gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="animate-pulse overflow-hidden rounded-[14px] border border-[#ECD6EA] bg-[#FFFBFD] p-1.5 dark:border-[#493A68] dark:bg-[#221A34]"
            >
              <div className="aspect-[3/4] w-full rounded-[9px] bg-[#F5E6F4] dark:bg-[#2C2244]" />
              <div className="space-y-2 px-2 py-3">
                <div className="h-2.5 w-2/3 rounded bg-[#F5E6F4] dark:bg-[#31264A]" />
                <div className="h-4 w-4/5 rounded bg-[#ECD6EA] dark:bg-[#3A2D58]" />
                <div className="h-2.5 w-1/2 rounded bg-[#F5E6F4] dark:bg-[#2C2244]" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (allItems.length === 0) {
    return (
      <section
        aria-label="私人光影档案馆导览"
        className="mx-auto max-w-[1180px] px-4 pt-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] min-[420px]:px-5 md:px-8 md:pt-8 md:pb-16"
      >
        <div className="border-t border-[#ECD6EA] pt-7 md:pt-10 dark:border-[#493A68]">
          <div className="grid grid-cols-1 items-center gap-9 lg:grid-cols-12 lg:gap-12">
            {/* Left Editorial Manifesto (Single Dominant CTA + Unboxed Hairline Pillars) */}
            <div className="lg:col-span-6">
              <p className="text-[12px] tracking-[0.2em] text-[#9B6B22] dark:text-[#F6D88C]">
                ✦ 私人光影档案馆
              </p>

              <h1 className="mt-3 font-editorial text-[30px] font-medium leading-[1.24] tracking-[0.02em] text-[#3B2640] sm:text-[38px] lg:text-[42px] dark:text-[#FAF4FC]">
                <span className="block">为打动过你的光影</span>
                <span className="block">立一座私人藏馆</span>
              </h1>

              <p className="mt-4 max-w-[32em] text-[15px] leading-[1.8] text-[#7D5F84] dark:text-[#BBA7CE]">
                直连检索影片、影人与经典角色，织就双向关系脉络，收存台词摘录与观影手记，并点亮实体藏卡与影藏勋章。
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onJumpToSearch()}
                  className="hero-dream-cta inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-6 text-[14px] font-medium tracking-[0.02em] whitespace-nowrap cursor-pointer active:scale-[0.98]"
                >
                  <span>联网搜索收录</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onJumpToCreate}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-5 text-[14px] font-medium text-[#3B2640] whitespace-nowrap cursor-pointer active:scale-[0.98] transition-colors hover:border-[#DDA86B] hover:text-[#BD4E82] dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:hover:border-[#F6D88C] dark:hover:text-[#F6D88C]"
                >
                  手动建档
                </button>
              </div>

              {/* Quiet Editorial 3-Pillar Index (Zero Nested Boxes) */}
              <div className="mt-9 grid grid-cols-3 gap-4 border-t border-[#ECD6EA] pt-5 sm:gap-6 dark:border-[#493A68]">
                <div>
                  <p className="font-mono text-[11px] tabular-nums text-[#9B6B22] dark:text-[#F6D88C]">
                    01
                  </p>
                  <p className="mt-1 font-editorial text-[14px] font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                    影视典藏
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#7D5F84] dark:text-[#BBA7CE]">
                    海报评分、状态与经典台词
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[11px] tabular-nums text-[#9B6B22] dark:text-[#F6D88C]">
                    02
                  </p>
                  <p className="mt-1 font-editorial text-[14px] font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                    影人脉络
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#7D5F84] dark:text-[#BBA7CE]">
                    串联导演演员与双向关系星图
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[11px] tabular-nums text-[#9B6B22] dark:text-[#F6D88C]">
                    03
                  </p>
                  <p className="mt-1 font-editorial text-[14px] font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                    角色小传
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#7D5F84] dark:text-[#BBA7CE]">
                    定格荧幕身影与实体藏卡勋章
                  </p>
                </div>
              </div>
            </div>

            {/* Right Museum Exhibition Triptych (Staggered Archival Print Plates) */}
            <div className="lg:col-span-6">
              <div className="grid grid-cols-3 items-start gap-3 sm:gap-4">
                {EXHIBITION_PLATES.map((plate) => (
                  <button
                    key={plate.category}
                    type="button"
                    onClick={() => onJumpToSearch('', plate.category)}
                    aria-label={`按${plate.title}开始联网收录`}
                    className={`group text-left cursor-pointer ${plate.offsetClass}`}
                  >
                    <div className="rounded-[12px] border border-[#ECD6EA] bg-[#FFFBFD] p-1.5 shadow-[0_6px_18px_-10px_rgba(148,92,158,0.2)] transition-all duration-200 group-hover:-translate-y-1 group-hover:border-[#DDA86B] dark:border-[#493A68] dark:bg-[#221A34] dark:group-hover:border-[#F6D88C]/75">
                      <div className="gallery-cover-frame aspect-[3/4] w-full">
                        <img
                          src={plate.image}
                          alt={`${plate.title}展陈示例`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-top transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                        />
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-baseline justify-between gap-1 px-0.5">
                      <span className="font-editorial text-[13px] font-medium text-[#3B2640] transition-colors group-hover:text-[#BD4E82] dark:text-[#FAF4FC] dark:group-hover:text-[#F6D88C]">
                        {plate.title}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums text-[#9B6B22] dark:text-[#F6D88C]">
                        {plate.num}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate px-0.5 text-[11px] text-[#7D5F84] dark:text-[#BBA7CE]">
                      {plate.caption}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="mx-auto max-w-[1180px] px-4 py-10 md:px-8">
        <div className="royal-court-card mx-auto max-w-md rounded-2xl px-6 py-10 text-center">
          <p className="font-mono text-xs tracking-[0.14em] text-[#9B6B22] dark:text-[#F6D88C]">
            ✦ 筛查结果为空
          </p>
          <h2 className="mt-2 font-editorial text-xl font-medium text-[#3B2640] dark:text-[#FAF4FC]">
            {searchQuery
              ? `馆内暂无「${searchQuery}」`
              : activeAlbumName
                ? `图鉴「${activeAlbumName}」下暂无已入册藏品`
                : activeTag
                  ? `标签「${activeTag}」下暂无符合条件的藏品`
                  : '当前分类或状态下暂无藏品'}
          </h2>
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            {searchQuery && (
              <button
                type="button"
                onClick={() => onJumpToSearch(searchQuery)}
                className="hero-dream-cta min-h-[44px] rounded-xl px-5 text-sm font-medium cursor-pointer active:scale-[0.98]"
              >
                去全网搜「{searchQuery}」
              </button>
            )}
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[44px] rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-5 text-sm font-medium text-[#3B2640] cursor-pointer transition-colors hover:border-[#DDA86B] hover:text-[#BD4E82] active:scale-[0.98] dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:hover:border-[#F6D88C]"
            >
              查看全部藏品
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (viewMode === 'binder') {
    return (
      <ArchiveBinderView
        items={items}
        onSelectItem={onSelectItem}
        onOpenCardModal={onOpenCardModal}
        onQuickUpdateStatus={onQuickUpdateStatus}
      />
    );
  }

  if (viewMode === 'poster') {
    return (
      <section
        aria-label="纯海报墙陈列"
        data-testid="archive-grid"
        data-view-mode="poster"
        className="mx-auto max-w-[1220px] px-3 pt-3 pb-7 min-[420px]:px-4 md:px-8 md:pb-9"
      >
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-6 lg:gap-3.5">
          {items.map((item) => {
            const isFavorite = item.status === 'favorite';
            const isSelected = batchMode && selectedIdSet.has(item.id);
            const isLocated = !batchMode && locatedItemId === item.id;
            const progressLabel = item.progress
              ? formatProgressCompact(item.progress)
              : '';

            return (
              <article
                key={item.id}
                className="group relative aspect-[2/3] overflow-hidden rounded-[11px] bg-[#26193A] shadow-[0_6px_16px_-10px_rgba(95,52,135,0.34)] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <button
                  ref={(node) => setCardButtonRef(item.id, node)}
                  type="button"
                  data-testid={`archive-card-${item.id}`}
                  data-status={item.status}
                  data-located={isLocated ? 'true' : undefined}
                  aria-current={isLocated ? 'true' : undefined}
                  onClick={(e) => handleCardClick(item, e)}
                  onPointerDown={(e) => handleCardPointerDown(item, e)}
                  onPointerMove={handleCardPointerMove}
                  onPointerUp={cancelLongPress}
                  onPointerCancel={cancelLongPress}
                  onPointerLeave={cancelLongPress}
                  onContextMenu={(e) => handleCardContextMenu(item, e)}
                  onKeyDown={(e) => handleCardKeyDown(item, e)}
                  aria-pressed={batchMode ? isSelected : undefined}
                  aria-label={`查看${CATEGORY_LABELS[item.category]}「${item.title}」详情`}
                  className={`relative block h-full w-full text-left cursor-pointer ${
                    isSelected
                      ? 'ring-2 ring-[#BD4E82]'
                      : isLocated
                        ? 'ring-2 ring-[#BD4E82] dark:ring-[#F6D88C]'
                        : isFavorite
                          ? 'ring-1 ring-[#DDA86B]/90'
                          : 'ring-1 ring-[#DFB7D9]/45 dark:ring-[#F6D88C]/18'
                  }`}
                >
                  <ArchivalImage
                    src={item.coverUrl}
                    alt={`${item.title}海报`}
                    title={item.title}
                    category={item.category}
                    className="h-full w-full"
                    imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.05]"
                  />

                  {/* Touch-Visible Minimalist Scrim on Mobile, Pure Hover/Focus Scrim on Desktop */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1E1230]/92 via-[#24163A]/62 to-transparent px-2 pb-2 pt-9 opacity-100 transition-opacity duration-200 sm:px-2.5 sm:pb-2.5 sm:pt-10 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                    <p className="line-clamp-1 font-editorial text-[11px] font-medium text-[#FFFBFD] sm:text-[13px]">
                      {item.title}
                    </p>
                    <div className="mt-0.5 flex items-center justify-between gap-1 font-mono text-[9.5px] text-[#EBDDF3]/85 tabular-nums sm:text-[10px]">
                      <span className="truncate">
                        {item.year || CATEGORY_LABELS[item.category]}
                      </span>
                      {item.rating > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-[#F6D88C]">
                          <Star className="h-2.5 w-2.5 fill-current" />
                          {formatHalfStarRating(item.rating)}
                        </span>
                      )}
                    </div>
                  </div>

                  {batchMode && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 ${
                        isSelected
                          ? 'border-white bg-[#BD4E82] text-[#FFFBFD]'
                          : 'border-white/90 bg-[#25173B]/60 text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}

                  {!batchMode && progressLabel && (
                    <span className="pointer-events-none absolute left-1.5 top-1.5 rounded bg-[#25173B]/78 px-1.5 py-0.5 font-mono text-[9px] text-[#F6D88C] backdrop-blur-xs md:bottom-1.5 md:left-auto md:right-1.5 md:top-auto md:group-hover:opacity-0 transition-opacity">
                      {progressLabel}
                    </span>
                  )}

                  {!batchMode && isFavorite && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#25173B]/70 text-[#F6B4D6] backdrop-blur-xs md:hidden"
                    >
                      <Heart className="h-3 w-3 fill-current" />
                    </span>
                  )}
                </button>

                {/* Hover Quick Favorite & Card Buttons */}
                {!batchMode && (onQuickUpdateStatus || onOpenCardModal) && (
                  <div className="absolute right-2 top-2 hidden items-center gap-1 md:flex">
                    {onQuickUpdateStatus && (
                      <button
                        type="button"
                        onClick={() =>
                          onQuickUpdateStatus(
                            item,
                            isFavorite ? 'watched' : 'favorite'
                          )
                        }
                        aria-label={
                          isFavorite ? `取消挚爱「${item.title}」` : `标记挚爱「${item.title}」`
                        }
                        className={`flex h-7 w-7 items-center justify-center rounded-lg border backdrop-blur-xs transition-all cursor-pointer ${
                          isFavorite
                            ? 'border-[#F6B4D6]/60 bg-[#25173B]/84 text-[#F6B4D6] opacity-95'
                            : 'border-[#F6D88C]/30 bg-[#25173B]/78 text-white/90 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-[#F6B4D6]'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
                      </button>
                    )}
                    {onOpenCardModal && (
                      <button
                        type="button"
                        onClick={() => onOpenCardModal(item)}
                        aria-label={`实体藏卡「${item.title}」`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#F6D88C]/35 bg-[#25173B]/78 text-[#F6D88C] opacity-0 backdrop-blur-xs transition-all group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                      >
                        <Layers className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {quickMenu && quickMenuItem && onQuickUpdateStatus && (
          <QuickStatusPopover
            item={quickMenuItem}
            anchor={quickMenu.anchor}
            onSelectStatus={onQuickUpdateStatus}
            onClose={() => setQuickMenu(null)}
          />
        )}
      </section>
    );
  }

  if (viewMode === 'list') {
    return (
      <section
        aria-label="藏品目录列表"
        data-testid="archive-grid"
        data-view-mode="list"
        className="mx-auto max-w-[1180px] px-4 pt-3 pb-7 min-[420px]:px-5 md:px-8 md:pb-9"
      >
        <div className="flex flex-col gap-2.5">
          {items.map((item) => {
            const relatedItems = relationLookupMap.get(item.id) ?? [];
            const relatedSummary = formatRelatedSummary(relatedItems);
            const completeness = computeItemCompleteness(item);
            const isMasterpiece = completeness.tier === 'masterpiece';
            const isFavorite = item.status === 'favorite';
            const excerpt = item.quote || item.notes || item.summary;

            const isSelected = batchMode && selectedIdSet.has(item.id);
            const isLocated = !batchMode && locatedItemId === item.id;
            const isPressing = pressingItemId === item.id;
            const cardVisual = getArchiveCardVisualClasses({
              status: item.status,
              isMasterpiece,
              isSelected,
              isLocated,
              isPressing,
              viewMode: 'list',
            });

            return (
              <article
                key={item.id}
                data-favorite-glow={cardVisual.hasFavoriteGlow ? 'true' : undefined}
                data-located={isLocated ? 'true' : undefined}
                className={`group relative flex items-center gap-3.5 rounded-xl border px-3.5 py-3 transition-[transform,border-color,box-shadow,background-color] duration-200 sm:px-5 sm:py-3.5 ${cardVisual.frameClassName}`}
              >
                <button
                  ref={(node) => setCardButtonRef(item.id, node)}
                  type="button"
                  data-testid={`archive-card-${item.id}`}
                  data-status={item.status}
                  data-located={isLocated ? 'true' : undefined}
                  aria-current={isLocated ? 'true' : undefined}
                  onClick={(e) => handleCardClick(item, e)}
                  onPointerDown={(e) => handleCardPointerDown(item, e)}
                  onPointerMove={handleCardPointerMove}
                  onPointerUp={cancelLongPress}
                  onPointerCancel={cancelLongPress}
                  onPointerLeave={cancelLongPress}
                  onContextMenu={(e) => handleCardContextMenu(item, e)}
                  onKeyDown={(e) => handleCardKeyDown(item, e)}
                  aria-pressed={batchMode ? isSelected : undefined}
                  aria-label={
                    batchMode
                      ? `${isSelected ? '取消选择' : '选择'}「${item.title}」`
                      : `${isLocated ? '当前已选中 · ' : ''}查看${CATEGORY_LABELS[item.category]}「${item.title}」详情`
                  }
                  className="flex min-w-0 flex-1 items-center gap-3.5 text-left select-none [-webkit-touch-callout:none] cursor-pointer"
                >
                  {batchMode && (
                    <span
                      aria-hidden="true"
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                        isSelected
                          ? 'border-[#BD4E82] bg-[#BD4E82] text-[#FFFBFD]'
                          : 'border-[#E8D2E8] bg-[#FFFBFD] text-transparent dark:border-[#493A68] dark:bg-[#221A34]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <div className="gallery-cover-frame w-[52px] shrink-0 sm:w-[56px]">
                    <ArchivalImage
                      src={item.coverUrl}
                      alt={`${item.title}封面`}
                      title={item.title}
                      category={item.category}
                      compact
                      className="aspect-[3/4] w-full rounded-[8px]"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] tabular-nums text-[#8E6F94] dark:text-[#A894BC]">
                      <span>{item.accessionNo}</span>
                      <span aria-hidden="true">·</span>
                      <span>{CATEGORY_LABELS[item.category]}</span>
                      {item.year && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{item.year}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          isFavorite ? 'font-medium text-[#BD4E82] dark:text-[#F6D88C]' : undefined
                        }
                      >
                        {getStatusLabel(item.status, item.category)}
                      </span>
                      {isMasterpiece && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#9B6B22] dark:text-[#F6D88C]">典藏</span>
                        </>
                      )}
                      {isLocated && (
                        <span
                          data-testid={`located-badge-${item.id}`}
                          className="ml-0.5 inline-flex items-center rounded-md bg-[#BD4E82] px-1.5 py-0.5 font-sans text-[10px] font-medium text-[#FFFBFD] dark:bg-[#F6D88C] dark:text-[#231438]"
                        >
                          已选中
                        </span>
                      )}
                    </div>

                    <div className="mt-0.5 flex items-baseline gap-2">
                      <h2 className="truncate font-editorial text-[16px] font-medium text-[#3B2640] transition-colors group-hover:text-[#BD4E82] dark:text-[#FAF4FC] dark:group-hover:text-[#F6D88C]">
                        {item.title}
                      </h2>
                      {item.originalTitle && (
                        <span className="hidden truncate text-xs text-[#8E6F94] sm:inline dark:text-[#A894BC]">
                          {item.originalTitle}
                        </span>
                      )}
                    </div>

                    {excerpt && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-[#7D5F84] dark:text-[#BBA7CE]">
                        {item.quote ? `“${item.quote}”` : excerpt}
                      </p>
                    )}
                  </div>

                    <div className="hidden shrink-0 flex-col items-end gap-1 text-right sm:flex">
                    <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums">
                      {item.rating > 0 ? (
                        <>
                          <Star
                            className="h-3.5 w-3.5 fill-[#E0A745] text-[#D49838] dark:fill-[#F6D88C] dark:text-[#F6D88C]"
                            aria-hidden="true"
                          />
                          <span className="font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                            {formatHalfStarRating(item.rating)}
                          </span>
                        </>
                      ) : (
                        <span className="text-[#8E6F94] dark:text-[#A894BC]">未评</span>
                      )}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#8E6F94] dark:text-[#A894BC]">
                      {item.progress
                        ? formatProgressCompact(item.progress)
                        : relatedSummary || `${completeness.tierLabel} ${completeness.score}/5`}
                    </span>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  {!batchMode &&
                    item.progress &&
                    onIncrementProgress &&
                    !(
                      item.progress.total !== undefined &&
                      item.progress.current >= item.progress.total
                    ) && (
                      <button
                        type="button"
                        data-testid={`card-progress-inc-${item.id}`}
                        onClick={() => onIncrementProgress(item)}
                        aria-label={`将「${item.title}」进度加 1`}
                        title={`追更 +1（${formatProgressCompact(item.progress)}）`}
                        className="inline-flex min-h-[38px] min-w-[44px] items-center justify-center gap-0.5 rounded-xl border border-[#E8D2E8] bg-[#FAF2FA] px-2.5 font-mono text-xs font-semibold text-[#BD4E82] transition-colors hover:border-[#DDA86B] hover:bg-[#FFFBFD] active:scale-95 cursor-pointer md:h-9 md:min-h-0 md:min-w-0 dark:border-[#493A68] dark:bg-[#2A2040] dark:text-[#F6D88C] dark:hover:border-[#F6D88C]"
                      >
                        <Plus className="h-3 w-3" />1
                      </button>
                    )}
                  <div className="hidden items-center gap-1.5 md:flex">
                  {!batchMode && onQuickUpdateStatus && (
                    <button
                      type="button"
                      data-testid={`card-quick-fav-${item.id}`}
                      onClick={() =>
                        onQuickUpdateStatus(item, isFavorite ? 'watched' : 'favorite')
                      }
                      aria-pressed={isFavorite}
                      aria-label={
                        isFavorite
                          ? `取消「${item.title}」的挚爱标记`
                          : `将「${item.title}」标记为挚爱`
                      }
                      title={isFavorite ? '取消挚爱' : '标记挚爱'}
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                        isFavorite
                          ? 'border-[#C25686] bg-gradient-to-r from-[#D45E94] to-[#B058B8] text-[#FFFBFD] hover:brightness-105 dark:border-[#F6B4D6]/55 dark:bg-[#331F44] dark:text-[#F6B4D6]'
                          : 'border-[#E8D2E8] bg-[#FFFBFD] text-[#8E6F94] hover:border-[#DDA86B] hover:text-[#BD4E82] dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#BBA7CE] dark:hover:border-[#F6D88C] dark:hover:text-[#F6B4D6]'
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                  {onOpenCardModal && (
                    <button
                      type="button"
                      onClick={() => onOpenCardModal(item)}
                      aria-label={`以实体藏卡赏析「${item.title}」`}
                      title="实体藏卡赏析"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] text-[#9B6B22] transition-colors hover:border-[#DDA86B] hover:text-[#BD4E82] cursor-pointer dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#F6D88C] dark:hover:border-[#F6D88C]"
                    >
                      <Layers className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        {quickMenu && quickMenuItem && onQuickUpdateStatus && (
          <QuickStatusPopover
            item={quickMenuItem}
            anchor={quickMenu.anchor}
            onSelectStatus={onQuickUpdateStatus}
            onClose={() => setQuickMenu(null)}
          />
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="藏品陈列网格"
      data-testid="archive-grid"
      data-view-mode="grid"
      className="mx-auto max-w-[1180px] px-4 pt-3 pb-7 min-[420px]:px-5 md:px-8 md:pb-9"
    >
      <div className="grid grid-cols-2 gap-3.5 min-[420px]:gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 lg:gap-5">
        {items.map((item) => {
          const relatedItems = relationLookupMap.get(item.id) ?? [];
          const relatedSummary = formatRelatedSummary(relatedItems);
          const completeness = computeItemCompleteness(item);
          const cardMeta = resolveCollectibleCardMeta(item);
          const belongingAlbums = albumMap.get(item.id) ?? [];
          const primaryAlbum = belongingAlbums[0];
          const isMasterpiece = completeness.tier === 'masterpiece';
          const isFavorite = item.status === 'favorite';
          const statusLabel = getStatusLabel(item.status, item.category);

          const isSelected = batchMode && selectedIdSet.has(item.id);
          const isLocated = !batchMode && locatedItemId === item.id;
          const isPressing = pressingItemId === item.id;
          const cardVisual = getArchiveCardVisualClasses({
            status: item.status,
            isMasterpiece,
            isSelected,
            isLocated,
            isPressing,
            viewMode: 'grid',
          });

          const archetypeFrameClass =
            cardMeta.archetype === 'favorite'
              ? 'collectible-archetype-favorite'
              : cardMeta.archetype === 'character'
                ? 'collectible-archetype-character'
                : cardMeta.archetype === 'person'
                  ? 'collectible-archetype-person'
                  : '';

          // Pick up to 2 crisp micro-stamps for the poster corner (avoid pill clutter)
          const visibleCornerBadges = cardMeta.badges
            .filter((b) =>
              b.kind === 'new' || b.kind === 'rewatch' || b.kind === 'masterpiece' || b.kind === 'favorite'
            )
            .slice(0, 2);

          const subtitleLine =
            item.category === 'character' && item.relatedWorkTitle
              ? `出自《${item.relatedWorkTitle}》`
              : item.subtitle ||
                (item.category === 'person' && item.relatedWorkTitle
                  ? item.relatedWorkTitle
                  : '');

          return (
            <article key={item.id} className="group relative flex min-w-0 flex-col">
              <div
                data-favorite-glow={cardVisual.hasFavoriteGlow ? 'true' : undefined}
                data-located={isLocated ? 'true' : undefined}
                data-card-archetype={cardMeta.archetype}
                className={`collectible-card-frame ${archetypeFrameClass} gallery-card-interactive relative flex flex-1 flex-col overflow-hidden ${cardVisual.frameClassName}`}
              >
                <button
                  ref={(node) => setCardButtonRef(item.id, node)}
                  type="button"
                  data-testid={`archive-card-${item.id}`}
                  data-status={item.status}
                  data-located={isLocated ? 'true' : undefined}
                  aria-current={isLocated ? 'true' : undefined}
                  onClick={(e) => handleCardClick(item, e)}
                  onPointerDown={(e) => handleCardPointerDown(item, e)}
                  onPointerMove={handleCardPointerMove}
                  onPointerUp={cancelLongPress}
                  onPointerCancel={cancelLongPress}
                  onPointerLeave={cancelLongPress}
                  onContextMenu={(e) => handleCardContextMenu(item, e)}
                  onKeyDown={(e) => handleCardKeyDown(item, e)}
                  aria-pressed={batchMode ? isSelected : undefined}
                  aria-label={
                    batchMode
                      ? `${isSelected ? '取消选择' : '选择'}「${item.title}」`
                      : `${isLocated ? '当前已选中 · ' : ''}查看${CATEGORY_LABELS[item.category]}「${item.title}」详情`
                  }
                  className="flex flex-1 flex-col text-left select-none [-webkit-touch-callout:none] cursor-pointer active:scale-[0.99]"
                >
                  {/* Engraved Collectible Card Top Header: Accession + Rose-Gold Rarity Code */}
                  <div className="flex items-center justify-between gap-1 px-2.5 pt-2 pb-1.5 min-[420px]:px-3">
                    <span className="truncate font-mono text-[10px] font-semibold tracking-[0.06em] text-[#8E7092] tabular-nums dark:text-[#B8A2CA]">
                      {item.accessionNo}
                    </span>
                    <span className="shrink-0 font-mono text-[9.5px] font-semibold tracking-[0.08em]">
                      <span className="text-[#C25686] dark:text-[#F6B4D6]">
                        {cardMeta.rarityCode}
                      </span>
                      <span className="text-[#947698] dark:text-[#B4A0C6]">
                        {' '}· {cardMeta.rarityLabel}
                      </span>
                    </span>
                  </div>

                  {/* Framed Collectible Card Artwork Window (True Original Colors) */}
                  <div className="px-2 pb-0 min-[420px]:px-2.5">
                    <div className="gallery-cover-frame relative w-full rounded-[9px] ring-1 ring-black/6 dark:ring-white/8">
                      <ArchivalImage
                        src={item.coverUrl}
                        alt={`${item.title}封面`}
                        title={item.title}
                        category={item.category}
                        className="aspect-[3/4] w-full rounded-[9px]"
                        imgClassName="group-hover:scale-[1.035]"
                      />
                      {batchMode ? (
                        <span
                          aria-hidden="true"
                          className={`absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 shadow-sm ${
                            isSelected
                              ? 'border-white bg-[#BD4E82] text-[#FFFBFD]'
                              : 'border-white/90 bg-[#25173B]/60 text-transparent'
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </span>
                      ) : (
                        <>
                          {visibleCornerBadges.length > 0 && (
                            <div className="pointer-events-none absolute right-1.5 top-1.5 flex flex-col items-end gap-1">
                              {visibleCornerBadges.map((b) => (
                                <span
                                  key={b.kind}
                                  className="rounded-[5px] border border-[#F6D88C]/35 bg-[#25173B]/76 px-1.5 py-0.5 text-[9.5px] font-medium tracking-[0.05em] text-[#FFF8FC] backdrop-blur-[3px]"
                                >
                                  {b.label}
                                </span>
                              ))}
                            </div>
                          )}
                          {isLocated && (
                            <span
                              data-testid={`located-badge-${item.id}`}
                              className="pointer-events-none absolute bottom-2 left-2 rounded-[5px] bg-[#BD4E82] px-1.5 py-0.5 text-[10px] font-medium tracking-[0.06em] text-[#FFFBFD] shadow-sm dark:bg-[#F6D88C] dark:text-[#231438]"
                            >
                              已选中
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Card Footplate Typography */}
                  <div className="flex flex-1 flex-col px-2.5 pt-2.5 pb-3 min-[420px]:px-3">
                    <p className="truncate font-mono text-[10px] tracking-[0.02em] text-[#8E6F94] tabular-nums dark:text-[#A894BC]">
                      <span>
                        {[CATEGORY_LABELS[item.category], item.year]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span
                        className={
                          isFavorite
                            ? 'font-medium text-[#BD4E82] dark:text-[#F6D88C]'
                            : undefined
                        }
                      >
                        {statusLabel}
                      </span>
                    </p>
                    <h2 className="mt-1 line-clamp-1 font-editorial text-[15.5px] font-semibold leading-snug tracking-[0.01em] text-[#3B2640] transition-colors group-hover:text-[#BD4E82] min-[420px]:text-[16px] dark:text-[#FAF4FC] dark:group-hover:text-[#F6D88C]">
                      {item.title}
                    </h2>
                    {subtitleLine && (
                      <p className="mt-0.5 line-clamp-1 text-[11.5px] text-[#7D5F84] dark:text-[#BBA7CE]">
                        {subtitleLine}
                      </p>
                    )}

                    {/* Subtle Quote Slip Preview if Quote Exists */}
                    {item.quote && item.quote.trim() && (
                      <p className="mt-1.5 line-clamp-1 border-t border-dashed border-[#ECD6EA] pt-1 font-editorial text-[11px] text-[#7D5F84] italic dark:border-[#493A68] dark:text-[#BBA7CE]">
                        “{item.quote.trim()}”
                      </p>
                    )}

                    {/* Album Set Membership Line */}
                    {primaryAlbum && (
                      <p className="mt-1.5 flex items-center gap-1 truncate text-[10.5px] font-medium text-[#9B6B22] dark:text-[#F6D88C]">
                        <BookOpen className="h-3 w-3 shrink-0 opacity-80" aria-hidden="true" />
                        <span className="truncate">套组 · {primaryAlbum.name}</span>
                      </p>
                    )}

                    <div className="mt-auto flex items-center justify-between gap-1.5 pt-2 text-[11px] text-[#8E6F94] dark:text-[#A894BC]">
                      <span
                        className="inline-flex shrink-0 items-center gap-1 tabular-nums"
                        aria-label={
                          item.rating > 0 ? `个人评分 ${item.rating} 星` : '未评分'
                        }
                      >
                        {item.rating > 0 ? (
                          <>
                            <Star
                              className="h-3 w-3 fill-[#E0A745] text-[#D49838] dark:fill-[#F6D88C] dark:text-[#F6D88C]"
                              aria-hidden="true"
                            />
                            <span className="font-mono font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                              {formatHalfStarRating(item.rating)}
                            </span>
                          </>
                        ) : (
                          <span>未评</span>
                        )}
                      </span>
                      {relatedSummary ? (
                        <span
                          data-testid={`card-relations-${item.id}`}
                          className="truncate font-medium text-[#7D5F84] tabular-nums dark:text-[#BBA7CE]"
                        >
                          {relatedSummary}
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] tabular-nums text-[#8E6F94] dark:text-[#A894BC]">
                          {completeness.score}/5 成色
                        </span>
                      )}
                    </div>

                    {/* Razor-Thin Royal Gilded Completeness Hairline */}
                    <div
                      aria-hidden="true"
                      className="mt-2 grid grid-cols-5 gap-1"
                    >
                      {[0, 1, 2, 3, 4].map((idx) => (
                        <span
                          key={idx}
                          className={`h-[2.5px] rounded-full ${
                            idx < completeness.score
                              ? 'bg-gradient-to-r from-[#D45E94] to-[#DDA86B] dark:from-[#F0A0C8] dark:to-[#F6D88C]'
                              : 'bg-[#F0DFEE] dark:bg-[#3A2E54]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </button>

                {/* Optional Series / Franchise Watch Progress Strip with Quick +1 (Sibling of Card Button) */}
                {!batchMode && item.progress && (
                  <div className="flex items-center justify-between gap-2 border-t border-[#EFE0EE] bg-[#FAF2FA]/85 px-3 py-1.5 dark:border-[#3D3158] dark:bg-[#1E1730]/85">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5 font-mono text-[10px] tabular-nums text-[#8E6F94] dark:text-[#BBA7CE]">
                        <span className="truncate font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                          {formatProgressCompact(item.progress)}
                        </span>
                        {computeProgressPercent(item.progress) !== null && (
                          <span>{computeProgressPercent(item.progress)}%</span>
                        )}
                      </div>
                      {computeProgressPercent(item.progress) !== null && (
                        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#ECD6EA] dark:bg-[#382C52]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#D45E94] via-[#B868C8] to-[#E0A745] dark:from-[#F0A0C8] dark:to-[#F6D88C]"
                            style={{
                              width: `${computeProgressPercent(item.progress)}%`,
                            }}
                          />
                        </div>
                      )}
                    </div>
                    {onIncrementProgress &&
                      !(
                        item.progress.total !== undefined &&
                        item.progress.current >= item.progress.total
                      ) && (
                        <button
                          type="button"
                          data-testid={`card-progress-inc-${item.id}`}
                          onClick={() => onIncrementProgress(item)}
                          aria-label={`「${item.title}」追更进度加 1`}
                          className="inline-flex min-h-[32px] min-w-[40px] shrink-0 items-center justify-center gap-0.5 rounded-lg border border-[#E8D2E8] bg-[#FFFBFD] px-2 font-mono text-[11px] font-semibold text-[#BD4E82] transition-colors hover:border-[#DDA86B] active:scale-95 cursor-pointer sm:min-h-[26px] sm:min-w-0 sm:rounded-md sm:px-1.5 sm:text-[10px] dark:border-[#493A68] dark:bg-[#2A2040] dark:text-[#F6D88C] dark:hover:border-[#F6D88C]"
                        >
                          <Plus className="h-3 w-3 sm:h-2.5 sm:w-2.5" />1
                        </button>
                      )}
                  </div>
                )}

                {/* Desktop Hover Quick Actions (Sibling Buttons, Valid DOM) */}
                {!batchMode && (onQuickUpdateStatus || onOpenCardModal) && (
                  <div className="absolute left-3.5 top-10 hidden items-center gap-1.5 md:flex">
                    {onQuickUpdateStatus && (
                      <button
                        type="button"
                        data-testid={`card-quick-fav-${item.id}`}
                        onClick={() =>
                          onQuickUpdateStatus(item, isFavorite ? 'watched' : 'favorite')
                        }
                        aria-pressed={isFavorite}
                        aria-label={
                          isFavorite
                            ? `取消「${item.title}」的挚爱标记`
                            : `将「${item.title}」标记为挚爱`
                        }
                        title={isFavorite ? '取消挚爱' : '标记挚爱'}
                        className={`flex h-7 w-7 items-center justify-center rounded-lg border backdrop-blur-xs transition-all duration-150 cursor-pointer ${
                          isFavorite
                            ? 'border-[#F6B4D6]/60 bg-[#25173B]/84 text-[#F6B4D6] opacity-95 hover:bg-[#25173B]'
                            : 'border-[#F6D88C]/30 bg-[#25173B]/78 text-[#FAF4FC]/90 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-[#25173B] hover:text-[#F6B4D6]'
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                    {onOpenCardModal && (
                      <button
                        type="button"
                        onClick={() => onOpenCardModal(item)}
                        aria-label={`以实体藏卡赏析「${item.title}」`}
                        title="实体藏卡赏析"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#F6D88C]/35 bg-[#25173B]/78 text-[#F6D88C] opacity-0 backdrop-blur-xs transition-all duration-150 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-[#25173B] cursor-pointer"
                      >
                        <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {quickMenu && quickMenuItem && onQuickUpdateStatus && (
        <QuickStatusPopover
          item={quickMenuItem}
          anchor={quickMenu.anchor}
          onSelectStatus={onQuickUpdateStatus}
          onClose={() => setQuickMenu(null)}
        />
      )}
    </section>
  );
}
