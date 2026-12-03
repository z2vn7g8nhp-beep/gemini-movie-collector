import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck2,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Dices,
  Grid3x3,
  Heart,
  Layers,
  Plus,
  Quote,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ArchiveItem,
  CollectorAlbum,
  CollectorState,
} from '../types/archive';
import { CATEGORY_LABELS } from '../utils/archive';
import {
  buildCollectorRank,
  computeAlbumProgress,
  computeCheckInStreak,
  computeCollectorStamps,
  computeItemCompleteness,
  formatLocalDateKey,
} from '../utils/collector';
import {
  computeWarmGlowAnchor,
  formatSpotlightDateStamp,
  getSecondaryFavorites,
  getSecondaryQuotes,
  getSecondaryRecent,
  normalizeShowcaseConfig,
  resolvePrimaryShowcase,
} from '../utils/showcase';
import { collectTagRegistry } from '../utils/tags';
import { ArchivalImage } from './ArchivalImage';

interface CollectorSpotlightRailProps {
  items: ArchiveItem[];
  collector: CollectorState;
  todayKey?: string;
  activeAlbumId: string;
  onCheckInToday: () => Promise<void>;
  onOpenDetail: (item: ArchiveItem) => void;
  onOpenCardModal: (item: ArchiveItem) => void;
  onTriggerRandomEncounter: () => void;
  onSelectAlbum: (albumId: string) => void;
  onCreateAlbum: (draft: {
    name: string;
    tag?: string;
    targetCount: number;
  }) => Promise<void>;
  onDeleteAlbum: (albumId: string) => Promise<void>;
  onEditAlbum?: (album: CollectorAlbum) => void;
  onExportAlbumPoster?: (album: CollectorAlbum, matchedItems: ArchiveItem[]) => void;
  onJumpToSearch: (prefillQuery?: string) => void;
  onJumpToProfile: () => void;
  onOpenShowcaseCustomizer: (initialTab?: 'primary' | 'secondary') => void;
  onFilterFavorites?: () => void;
  onOpenQuotesWall?: () => void;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}

const TARGET_PRESETS = [3, 5, 8, 10, 12];

export function CollectorSpotlightRail({
  items,
  collector,
  todayKey: propTodayKey,
  activeAlbumId,
  onCheckInToday,
  onOpenDetail,
  onOpenCardModal,
  onTriggerRandomEncounter,
  onSelectAlbum,
  onCreateAlbum,
  onDeleteAlbum,
  onEditAlbum,
  onExportAlbumPoster,
  onJumpToSearch,
  onJumpToProfile,
  onOpenShowcaseCustomizer,
  onFilterFavorites,
  onOpenQuotesWall,
  collapsed = false,
  onToggleCollapsed,
}: CollectorSpotlightRailProps) {
  const [showCreateAlbum, setShowCreateAlbum] = useState(false);
  const [albumName, setAlbumName] = useState('');
  const [albumTag, setAlbumTag] = useState('');
  const [albumTarget, setAlbumTarget] = useState(5);
  const [albumError, setAlbumError] = useState('');
  const [shuffleOffset, setShuffleOffset] = useState(0);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const glowRafRef = useRef<number | null>(null);
  const pendingGlowRef = useRef<{
    el: HTMLDivElement;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (glowRafRef.current !== null) {
        window.cancelAnimationFrame(glowRafRef.current);
        glowRafRef.current = null;
      }
      pendingGlowRef.current = null;
    };
  }, []);

  const todayKey = propTodayKey || formatLocalDateKey();
  const showcaseConfig = useMemo(
    () => normalizeShowcaseConfig(collector.showcase),
    [collector.showcase]
  );
  const streak = useMemo(
    () => computeCheckInStreak(collector.checkInDates, todayKey),
    [collector.checkInDates, todayKey]
  );
  const rank = useMemo(
    () => buildCollectorRank(items, collector),
    [items, collector]
  );
  const stamps = useMemo(
    () => computeCollectorStamps(items, collector, todayKey),
    [items, collector, todayKey]
  );
  const unlockedStampCount = stamps.filter((s) => s.unlocked).length;

  const dateStamp = useMemo(
    () => formatSpotlightDateStamp(todayKey),
    [todayKey]
  );

  const primaryShowcase = useMemo(
    () =>
      resolvePrimaryShowcase(items, showcaseConfig, todayKey, shuffleOffset),
    [items, showcaseConfig, todayKey, shuffleOffset]
  );

  const secondaryFavorites = useMemo(
    () => getSecondaryFavorites(items, 6),
    [items]
  );
  const secondaryQuotes = useMemo(() => getSecondaryQuotes(items), [items]);
  const secondaryRecent = useMemo(() => getSecondaryRecent(items, 4), [items]);

  const tagRegistry = useMemo(() => collectTagRegistry(items), [items]);

  const handleSubmitAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = albumName.trim();
    if (!cleanName) {
      setAlbumError('请填写图鉴册名称');
      return;
    }
    setAlbumError('');
    await onCreateAlbum({
      name: cleanName,
      tag: albumTag.trim() || undefined,
      targetCount: albumTarget,
    });
    setAlbumName('');
    setAlbumTag('');
    setAlbumTarget(5);
    setShowCreateAlbum(false);
  };

  const GENERIC_ALBUM_TAGS = new Set(['电影', '影视', '演员', '影人', '角色', '剧集']);
  const availableAlbumTags = tagRegistry.filter(
    (entry) =>
      !collector.albums.some(
        (a) => a.tag?.toLowerCase() === entry.name.toLowerCase()
      )
  );
  const quickSuggestTag =
    availableAlbumTags.find(
      (entry) =>
        !/^\d{4}$/.test(entry.name) && !GENERIC_ALBUM_TAGS.has(entry.name)
    ) ?? availableAlbumTags[0];

  if (items.length === 0 && showcaseConfig.primaryMode !== 'custom') {
    return null;
  }

  const spotlightItem = primaryShowcase?.item ?? null;
  const spotlightComp = spotlightItem
    ? computeItemCompleteness(spotlightItem)
    : null;
  const isBelovedSpotlight = Boolean(
    spotlightItem?.status === 'favorite' || primaryShowcase?.mode === 'pinned'
  );
  const showSecondary =
    showcaseConfig.secondaryMode !== 'hidden' && items.length > 0;
  const activeQuoteEntry =
    secondaryQuotes.length > 0
      ? secondaryQuotes[quoteIdx % secondaryQuotes.length]
      : null;

  const filmCount = items.filter((it) => it.category === 'film').length;
  const personCount = items.filter((it) => it.category === 'person').length;
  const characterCount = items.filter((it) => it.category === 'character').length;

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    pendingGlowRef.current = {
      el: e.currentTarget,
      x: e.clientX,
      y: e.clientY,
    };
    if (glowRafRef.current !== null) return;
    glowRafRef.current = window.requestAnimationFrame(() => {
      glowRafRef.current = null;
      const pending = pendingGlowRef.current;
      if (!pending || !pending.el.isConnected) return;
      const rect = pending.el.getBoundingClientRect();
      const { xPercent, yPercent } = computeWarmGlowAnchor(
        pending.x,
        pending.y,
        rect
      );
      pending.el.style.setProperty('--glow-x', xPercent);
      pending.el.style.setProperty('--glow-y', yPercent);
    });
  };

  if (collapsed && primaryShowcase) {
    return (
      <section
        aria-label="藏馆顶部展示区（已折叠）"
        data-testid="collector-spotlight-collapsed"
        className="mx-auto max-w-[1180px] px-4 pt-2.5 pb-0.5 min-[420px]:px-5 md:px-8 md:pt-4"
      >
        <div className="gallery-card-dark flex items-center justify-between gap-2 border border-[#E4C37A]/22 px-3 py-2 text-[#F5F1E8] sm:gap-2.5 sm:px-4 sm:py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
            {primaryShowcase.coverUrl && (
              <button
                type="button"
                onClick={() => {
                  if (spotlightItem) onOpenDetail(spotlightItem);
                  else onOpenShowcaseCustomizer();
                }}
                aria-label={`查看「${primaryShowcase.title}」`}
                className="h-7 w-5 shrink-0 overflow-hidden rounded-[4px] ring-1 ring-[#E4C37A]/35 cursor-pointer"
              >
                <ArchivalImage
                  src={primaryShowcase.coverUrl}
                  alt={primaryShowcase.title}
                  title={primaryShowcase.title}
                  category={primaryShowcase.category}
                  compact
                  className="h-full w-full"
                />
              </button>
            )}
            <button
              type="button"
              onClick={onJumpToProfile}
              className="inline-flex min-h-[32px] shrink-0 items-center gap-1 text-xs font-medium text-[#E4C37A] hover:underline cursor-pointer"
            >
              <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap sm:hidden">Lv.{rank.level}</span>
              <span className="hidden whitespace-nowrap sm:inline">
                Lv.{rank.level} {rank.title}
              </span>
            </button>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <button
              type="button"
              onClick={() => {
                if (spotlightItem) onOpenDetail(spotlightItem);
                else onOpenShowcaseCustomizer();
              }}
              className="min-w-0 flex-1 truncate text-left text-xs text-[#E5DED2] transition-colors hover:text-[#F2D68A] cursor-pointer"
            >
              <span className="mr-1.5 hidden font-mono text-[10px] text-[#B5AA9A] sm:inline">
                {primaryShowcase.badgeText}
              </span>
              <span className="font-editorial text-[13px] text-[#FAF7F0] sm:text-sm">
                {primaryShowcase.title}
              </span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void onCheckInToday()}
              data-testid="daily-checkin-btn"
              className={`inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                streak.checkedInToday
                  ? 'border border-[#C9A45C]/45 bg-[#C9A45C]/12 text-[#E4C37A]'
                  : 'bg-[#B43B2B] text-white hover:bg-[#932D20]'
              }`}
            >
              {streak.checkedInToday ? (
                <>
                  <Check className="h-3 w-3" aria-hidden="true" />
                  <span>已打卡</span>
                </>
              ) : (
                <>
                  <CalendarCheck2 className="h-3 w-3" aria-hidden="true" />
                  <span>打卡</span>
                </>
              )}
            </button>
            {onToggleCollapsed && (
              <button
                type="button"
                data-testid="spotlight-expand-btn"
                onClick={onToggleCollapsed}
                aria-label="展开策展台"
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2.5 text-[11px] font-medium text-[#EFEAE0] whitespace-nowrap cursor-pointer transition-colors hover:border-[#D4AF6A]/60 hover:bg-white/14"
              >
                <span className="sm:hidden">展台</span>
                <span className="hidden sm:inline">展开策展台</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="藏馆顶部展示区"
      data-testid="collector-spotlight-section"
      className="mx-auto max-w-[1180px] px-4 pt-4 pb-1 min-[420px]:px-5 md:px-8 md:pt-6"
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch lg:gap-5">
        {/* 1. Primary Archival Showcase & Check-in Ritual Plaque */}
        {primaryShowcase && (
          <div
            data-testid="daily-spotlight-card"
            data-showcase-mode={primaryShowcase.mode}
            onPointerMove={handleCardPointerMove}
            className={`spotlight-hero-plaque showcase-card-warm showcase-card-warm-dark flex flex-col justify-between overflow-hidden border p-4 sm:p-6 text-[#F5F1E8] ${
              showSecondary ? 'lg:col-span-7' : 'lg:col-span-12'
            }`}
          >
            {/* Atmospheric Cinema Backdrop: Soft blurred light-spill from the featured artwork + museum scrim */}
            <div aria-hidden="true" className="spotlight-ambient-layer">
              {primaryShowcase.coverUrl && (
                <div className="absolute -inset-8 scale-125 opacity-[0.55] blur-2xl saturate-[1.35]">
                  <ArchivalImage
                    src={primaryShowcase.coverUrl}
                    alt=""
                    title={primaryShowcase.title}
                    category={primaryShowcase.category}
                    compact
                    className="h-full w-full"
                  />
                </div>
              )}
              <div className="spotlight-ambient-scrim" />
              {/* Delicate Museum Brass Inner Fillet & Micro Registration Ticks */}
              <div className="absolute inset-[6px] rounded-[14px] border border-[#E4C37A]/[0.11]">
                <span className="absolute -top-px -left-px h-2.5 w-2.5 rounded-tl-[6px] border-t border-l border-[#E4C37A]/35" />
                <span className="absolute -top-px -right-px h-2.5 w-2.5 rounded-tr-[6px] border-t border-r border-[#E4C37A]/35" />
                <span className="absolute -bottom-px -left-px h-2.5 w-2.5 rounded-bl-[6px] border-b border-l border-[#E4C37A]/35" />
                <span className="absolute -bottom-px -right-px h-2.5 w-2.5 rounded-br-[6px] border-b border-r border-[#E4C37A]/35" />
              </div>
            </div>

            <div>
              {/* Top Ritual Strip: Curator Rank + Quiet Date Stamp + Refined Controls + Daily Seal */}
              <div className="flex items-center justify-between gap-2 border-b border-[#E4C37A]/[0.15] pb-3">
                <button
                  type="button"
                  onClick={onJumpToProfile}
                  aria-label={`查看馆主印记：Lv.${rank.level} ${rank.title}`}
                  className="flex min-w-0 items-center gap-1.5 text-left cursor-pointer group"
                >
                  <Award
                    className="h-3.5 w-3.5 shrink-0 text-[#E4C37A]"
                    aria-hidden="true"
                  />
                  <span className="truncate text-[12.5px] font-medium tracking-[0.02em] text-[#FAF6EC] group-hover:text-[#F4D990] transition-colors">
                    Lv.{rank.level} {rank.title}
                  </span>
                  {dateStamp.monthDay && (
                    <span className="hidden font-mono text-[11px] tabular-nums text-[#C0B6A5] shrink-0 sm:inline">
                      · {dateStamp.monthDay} {dateStamp.weekdayLabel}
                    </span>
                  )}
                  <span className="hidden font-mono text-[11px] tabular-nums text-[#A49A8A] shrink-0 md:inline">
                    · 印记 {unlockedStampCount}/{stamps.length}
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  {onToggleCollapsed && (
                    <button
                      type="button"
                      data-testid="spotlight-collapse-btn"
                      onClick={onToggleCollapsed}
                      aria-label="收起顶部策展台，直达海报墙"
                      title="收起展台，首屏直达海报"
                      className="inline-flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-lg border border-white/[0.11] bg-black/20 text-[#DDD4C6] backdrop-blur-xs cursor-pointer transition-colors hover:border-[#E4C37A]/50 hover:bg-white/[0.12] hover:text-[#FAF6EC] active:scale-[0.97] sm:w-auto sm:gap-1 sm:px-2.5 sm:text-[11.5px]"
                    >
                      <ChevronUp className="h-3.5 w-3.5 text-[#E4C37A]" aria-hidden="true" />
                      <span className="hidden sm:inline">收起</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="open-showcase-customizer-btn"
                    onClick={() => onOpenShowcaseCustomizer('primary')}
                    aria-label="自定义顶栏展示区内容"
                    title="自定义顶栏展品与心肝置顶"
                    className="inline-flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-lg border border-white/[0.11] bg-black/20 text-[#EFE7D8] backdrop-blur-xs cursor-pointer transition-colors hover:border-[#E4C37A]/55 hover:bg-white/[0.12] active:scale-[0.97] sm:w-auto sm:gap-1 sm:px-2.5 sm:text-[11.5px]"
                  >
                    <SlidersHorizontal
                      className="h-3.5 w-3.5 text-[#E4C37A]"
                      aria-hidden="true"
                    />
                    <span className="hidden sm:inline">自定义</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void onCheckInToday()}
                    aria-label={
                      streak.checkedInToday
                        ? `今日已巡馆打卡，已连续 ${streak.currentStreak} 天`
                        : '今日巡馆打卡'
                    }
                    data-testid="daily-checkin-btn"
                    className={`inline-flex h-[32px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 sm:px-3 text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-all ${
                      streak.checkedInToday
                        ? 'border border-[#D8B467]/50 bg-[#D8B467]/16 text-[#F3D88E]'
                        : 'bg-gradient-to-b from-[#C84735] to-[#A63324] text-[#FFFDF9] shadow-[inset_0_1px_0_rgba(255,235,220,0.28),0_4px_12px_-4px_rgba(180,59,43,0.62)] active:scale-[0.97] hover:from-[#D24E3B] hover:to-[#AE3627]'
                    }`}
                  >
                    {streak.checkedInToday ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="tabular-nums">
                          已巡馆 · {streak.currentStreak}天
                        </span>
                      </>
                    ) : (
                      <>
                        <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>今日打卡</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Spotlight Hero Body: Museum-Mounted Edge-to-Edge Poster + Luminous Editorial Copy */}
              <div className="mt-4 sm:mt-5 flex items-start gap-4 sm:gap-5">
                <button
                  type="button"
                  onClick={() => {
                    if (spotlightItem) {
                      onOpenCardModal(spotlightItem);
                    } else {
                      onOpenShowcaseCustomizer();
                    }
                  }}
                  aria-label={
                    spotlightItem
                      ? `以实体藏卡赏析「${primaryShowcase.title}」`
                      : `编辑自定义展签「${primaryShowcase.title}」`
                  }
                  className={`spotlight-poster-mat ${
                    isBelovedSpotlight ? 'spotlight-poster-mat-beloved' : ''
                  } group self-start aspect-[3/4] w-[108px] min-[400px]:w-[116px] sm:w-[136px] shrink-0 cursor-pointer active:scale-[0.98]`}
                >
                  <div className="relative h-full w-full overflow-hidden rounded-[10px] bg-[#14110E]">
                    <ArchivalImage
                      src={primaryShowcase.coverUrl}
                      alt={primaryShowcase.title}
                      title={primaryShowcase.title}
                      category={primaryShowcase.category}
                      compact
                      className="h-full w-full rounded-[10px]"
                      imgClassName="group-hover:scale-[1.04]"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[10px] bg-gradient-to-b from-white/[0.1] via-transparent to-black/[0.22] ring-1 ring-inset ring-white/[0.12]"
                    />
                  </div>
                </button>

                <div className="flex min-w-0 flex-1 flex-col self-stretch">
                  {/* Exhibition Kicker + Clean Shuffle Trigger (Zero Truncation) */}
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        data-testid="spotlight-badge-text"
                        className="shrink-0 whitespace-nowrap font-medium tracking-[0.06em] text-[#E8C87D]"
                      >
                        {primaryShowcase.badgeText}
                      </span>
                      <span aria-hidden="true" className="text-[#8E8475]">
                        ·
                      </span>
                      <span className="truncate font-mono text-[10.5px] tabular-nums text-[#B8AFA0]">
                        {spotlightItem
                          ? `${CATEGORY_LABELS[spotlightItem.category]}${
                              spotlightItem.year ? ` · ${spotlightItem.year}` : ''
                            }`
                          : '私人策展'}
                      </span>
                    </div>

                    {primaryShowcase.canShuffle && (
                      <button
                        type="button"
                        data-testid="spotlight-shuffle-btn"
                        onClick={() => setShuffleOffset((n) => n + 1)}
                        aria-label="切换下一件展示藏品"
                        className="inline-flex h-[26px] shrink-0 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-[#E8C87D] whitespace-nowrap cursor-pointer transition-colors hover:bg-white/[0.1] hover:text-[#F9E3A6] active:scale-[0.96]"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        <span>换一件</span>
                      </button>
                    )}
                  </div>

                  {/* Hero Serif Title */}
                  <button
                    type="button"
                    onClick={() => {
                      if (spotlightItem) {
                        onOpenDetail(spotlightItem);
                      } else {
                        onOpenShowcaseCustomizer();
                      }
                    }}
                    className="mt-1.5 text-left cursor-pointer group"
                  >
                    <h2
                      data-testid="spotlight-headline"
                      className="line-clamp-2 font-editorial text-[22px] min-[400px]:text-[24px] sm:text-[27px] font-medium leading-[1.24] tracking-[0.02em] text-[#FBF7EE] transition-colors group-hover:text-[#F5DC93]"
                    >
                      {primaryShowcase.title}
                    </h2>
                  </button>

                  {/* Subtitle + Quiet Typographic Rating / Beloved Heart */}
                  {(primaryShowcase.subtitle ||
                    (spotlightItem &&
                      (spotlightItem.rating > 0 ||
                        spotlightItem.status === 'favorite'))) && (
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px]">
                      {primaryShowcase.subtitle && (
                        <p className="max-w-full truncate tracking-[0.02em] text-[#B3A99A]">
                          {primaryShowcase.subtitle}
                        </p>
                      )}
                      {spotlightItem && spotlightItem.rating > 0 && (
                        <span
                          className="shrink-0 whitespace-nowrap font-mono text-[11px] tabular-nums text-[#E8C87D]"
                          aria-label={`评分 ${spotlightItem.rating} 星`}
                        >
                          {'★'.repeat(Math.min(5, Math.round(spotlightItem.rating)))}
                        </span>
                      )}
                      {spotlightItem?.status === 'favorite' && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[11px] font-medium text-[#F29C89]">
                          <Heart className="h-3 w-3 fill-current" aria-hidden="true" />
                          <span>挚爱</span>
                        </span>
                      )}
                    </div>
                  )}

                  {/* Poetic Quote / Curatorial Whisper */}
                  <p
                    data-testid="spotlight-quote"
                    className={`mt-2.5 line-clamp-2 leading-[1.65] ${
                      primaryShowcase.quoteSource === 'quote' ||
                      primaryShowcase.quoteSource === 'custom'
                        ? 'font-editorial text-[13.5px] sm:text-[14px] text-[#EAE2D4]'
                        : 'text-[12.5px] sm:text-[13px] text-[#CFC6B6]'
                    }`}
                  >
                    {primaryShowcase.quote}
                  </p>

                  {primaryShowcase.fallbackHint && (
                    <p className="mt-1 text-[11px] text-[#A89E8E]">
                      {primaryShowcase.fallbackHint}
                    </p>
                  )}

                  {/* Luster / Completeness Bar Paired Cleanly with Tier Label */}
                  {spotlightComp && (
                    <div
                      className="mt-auto flex items-center gap-2.5 pt-3"
                      title={spotlightComp.nextHint}
                    >
                      <div className="grid max-w-[148px] flex-1 grid-cols-5 gap-1">
                        {[0, 1, 2, 3, 4].map((idx) => (
                          <span
                            key={idx}
                            className={`h-[3px] rounded-full transition-colors ${
                              idx < spotlightComp.score
                                ? spotlightComp.tier === 'masterpiece'
                                  ? 'bg-gradient-to-r from-[#D4AF6A] to-[#F3D88E]'
                                  : 'bg-gradient-to-r from-[#C84B39] to-[#DF6855]'
                                : 'bg-white/[0.16]'
                            }`}
                          />
                        ))}
                      </div>
                      <span
                        className={`shrink-0 whitespace-nowrap font-mono text-[10.5px] tabular-nums ${
                          spotlightComp.tier === 'masterpiece'
                            ? 'font-medium text-[#E8C87D]'
                            : 'text-[#BDB3A3]'
                        }`}
                      >
                        {spotlightComp.tierLabel} {spotlightComp.score}/5
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Action Row: Single Dominant Warm-Ivory Primary CTA + Balanced Secondary Triggers */}
            {spotlightItem && spotlightComp ? (
              <div className="mt-4 sm:mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4C37A]/[0.14] pt-3.5">
                <button
                  type="button"
                  onClick={() => onOpenDetail(spotlightItem)}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-[10px] bg-[#F7F2E7] px-3.5 sm:px-4 text-[12.5px] font-medium text-[#181512] shadow-[0_2px_10px_-3px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.92)] whitespace-nowrap cursor-pointer transition-all hover:bg-[#FFFBF2] active:scale-[0.98]"
                >
                  <span>
                    {spotlightComp.tier === 'masterpiece' ? '查看档案' : '点亮典藏'}
                  </span>
                </button>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenCardModal(spotlightItem)}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[10px] border border-white/[0.13] bg-white/[0.06] px-2.5 sm:px-3 text-[12px] font-medium text-[#F0EAE0] whitespace-nowrap cursor-pointer transition-colors hover:border-[#E4C37A]/45 hover:bg-white/[0.12] active:scale-[0.98]"
                  >
                    <Layers className="h-3.5 w-3.5 shrink-0 text-[#E4C37A]" aria-hidden="true" />
                    <span>实体藏卡</span>
                  </button>

                  <button
                    type="button"
                    onClick={onTriggerRandomEncounter}
                    data-testid="random-encounter-btn"
                    aria-label="随机邂逅一件馆藏"
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[10px] border border-[#D4AF6A]/42 bg-[#D4AF6A]/[0.1] px-2.5 sm:px-3 text-[12px] font-medium text-[#F4D990] whitespace-nowrap cursor-pointer active:scale-[0.97] transition-colors hover:border-[#E4C37A]/75 hover:bg-[#D4AF6A]/[0.2]"
                  >
                    <Dices className="h-3.5 w-3.5 shrink-0 text-[#E8C87D]" aria-hidden="true" />
                    <span>随机邂逅</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 sm:mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4C37A]/[0.14] pt-3.5">
                <button
                  type="button"
                  onClick={() => onOpenShowcaseCustomizer('primary')}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[10px] bg-[#F7F2E7] px-4 text-[12.5px] font-medium text-[#181512] shadow-[0_2px_10px_-3px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.92)] whitespace-nowrap cursor-pointer transition-all hover:bg-[#FFFBF2] active:scale-[0.98]"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#8E6523]" aria-hidden="true" />
                  <span>编辑自定义展签</span>
                </button>

                {items.length > 0 ? (
                  <button
                    type="button"
                    onClick={onTriggerRandomEncounter}
                    data-testid="random-encounter-btn"
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[10px] border border-[#D4AF6A]/42 bg-[#D4AF6A]/[0.1] px-3 text-[12px] font-medium text-[#F4D990] whitespace-nowrap cursor-pointer active:scale-[0.97] transition-colors hover:bg-[#D4AF6A]/[0.2]"
                  >
                    <Dices className="h-3.5 w-3.5 shrink-0 text-[#E8C87D]" aria-hidden="true" />
                    <span>随机邂逅</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onJumpToSearch()}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[10px] border border-white/15 bg-white/8 px-3 text-[12px] font-medium text-[#FAF7F0] whitespace-nowrap cursor-pointer transition-colors hover:bg-white/15"
                  >
                    <span>联网收录藏品</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* 2. Right Secondary Showcase Panel (Swappable Curatorial Module — Zero Cards-Within-Cards) */}
        {showSecondary && (
          <div
            onPointerMove={handleCardPointerMove}
            className="showcase-card-warm showcase-card-warm-light flex flex-col justify-between rounded-2xl border border-[#E5DFD3] p-5 sm:p-6 lg:col-span-5 dark:border-[#2F2A24]"
            data-testid="collector-albums-section"
            data-secondary-mode={showcaseConfig.secondaryMode}
          >
            {showcaseConfig.secondaryMode === 'albums' && (
              <div className="flex h-full flex-col">
                <div className="flex items-center justify-between gap-2 border-b border-[#ECE6DA] pb-3.5 dark:border-[#2C2721]">
                  <div className="flex items-center gap-2">
                    <BookOpen
                      className="h-4 w-4 text-[#8E6523] dark:text-[#E4C37A]"
                      aria-hidden="true"
                    />
                    <h3 className="font-editorial text-[16px] font-medium tracking-[0.02em] text-[#1A1816] md:text-[15px] dark:text-[#F3EFE6]">
                      专题图鉴册
                    </h3>
                    {collector.albums.length > 0 && (
                      <span className="font-mono text-[11px] tabular-nums text-[#8C857B] dark:text-[#9A9184]">
                        {collector.albums.length}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setShowCreateAlbum((v) => !v)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#DCD6CB] bg-transparent px-2.5 text-xs font-medium text-[#2A2622] whitespace-nowrap cursor-pointer transition-colors hover:border-[#1A1816] hover:bg-[#FAF8F3] active:scale-[0.97] dark:border-[#3A342D] dark:text-[#EFEAE0] dark:hover:border-[#D4AF6A] dark:hover:bg-[#25211C]"
                    >
                      {showCreateAlbum ? (
                        <>
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>取消</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5 text-[#B43B2B] dark:text-[#EB7865]" aria-hidden="true" />
                          <span>新建图鉴</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      data-testid="swap-secondary-widget-btn"
                      onClick={() => onOpenShowcaseCustomizer('secondary')}
                      aria-label="更换右侧展示模块"
                      title="更换右侧模块"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#746C61] hover:bg-[#F2EDE3] hover:text-[#1A1816] cursor-pointer dark:text-[#9E9588] dark:hover:bg-[#2A2520] dark:hover:text-[#F3EFE6]"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Create Album Form (Flat Hairline Integration) */}
                {showCreateAlbum && (
                  <form
                    onSubmit={handleSubmitAlbum}
                    data-testid="create-album-form"
                    className="mt-4 space-y-3"
                  >
                    <div>
                      <label
                        htmlFor="album-name-input"
                        className="block text-xs font-medium text-[#4B453E] dark:text-[#C4BCB0]"
                      >
                        图鉴册名称
                      </label>
                      <input
                        id="album-name-input"
                        type="text"
                        value={albumName}
                        onChange={(e) => {
                          setAlbumName(e.target.value);
                          if (albumError) setAlbumError('');
                        }}
                        placeholder="例如：港片黄金年代、宫崎骏全集"
                        className="mt-1 h-9 w-full rounded-lg border border-[#DCD6CB] bg-[#FAF9F6] px-3 text-[16px] text-[#1A1816] focus:border-[#1A1816] focus:bg-white focus:outline-none md:text-sm dark:border-[#3E3830] dark:bg-[#161310] dark:text-[#F3EFE6] dark:placeholder:text-[#8E8578] dark:focus:border-[#D4AF6A]"
                      />
                      {albumError && (
                        <p role="alert" className="mt-1 text-xs text-[#B43B2B] dark:text-[#F28C7B]">
                          {albumError}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="album-tag-input"
                        className="block text-xs font-medium text-[#4B453E] dark:text-[#C4BCB0]"
                      >
                        关联标签（自动收纳入册）
                      </label>
                      <input
                        id="album-tag-input"
                        type="text"
                        value={albumTag}
                        onChange={(e) => setAlbumTag(e.target.value)}
                        placeholder="例如：港片美学"
                        className="mt-1 h-9 w-full rounded-lg border border-[#DCD6CB] bg-[#FAF9F6] px-3 text-[16px] text-[#1A1816] focus:border-[#1A1816] focus:bg-white focus:outline-none md:text-sm dark:border-[#3E3830] dark:bg-[#161310] dark:text-[#F3EFE6] dark:placeholder:text-[#8E8578] dark:focus:border-[#D4AF6A]"
                      />
                      {tagRegistry.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {tagRegistry.slice(0, 5).map((t) => (
                            <button
                              key={t.name}
                              type="button"
                              onClick={() => {
                                setAlbumTag(t.name);
                                if (!albumName.trim()) {
                                  setAlbumName(`${t.name}专题图鉴`);
                                }
                              }}
                              className={`min-h-[30px] rounded-md border px-2 text-xs cursor-pointer transition-colors ${
                                albumTag === t.name
                                  ? 'border-[#1A1816] bg-[#1A1816] text-white dark:border-[#F3EFE6] dark:bg-[#F3EFE6] dark:text-[#141210]'
                                  : 'border-[#DCD6CB] bg-transparent text-[#4B453E] hover:border-[#1A1816] dark:border-[#3E3830] dark:text-[#C4BCB0] dark:hover:border-[#D4AF6A]'
                              }`}
                            >
                              {t.name} ({t.count})
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-[#4B453E] dark:text-[#C4BCB0]">
                        集齐目标件数
                      </span>
                      <div className="mt-1 grid grid-cols-5 gap-1.5">
                        {TARGET_PRESETS.map((num) => (
                          <button
                            key={num}
                            type="button"
                            aria-pressed={albumTarget === num}
                            onClick={() => setAlbumTarget(num)}
                            className={`min-h-[34px] rounded-lg font-mono text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                              albumTarget === num
                                ? 'bg-[#1A1816] text-white dark:bg-[#F3EFE6] dark:text-[#141210]'
                                : 'border border-[#DCD6CB] bg-transparent text-[#4B453E] hover:border-[#1A1816] dark:border-[#3E3830] dark:text-[#C4BCB0] dark:hover:border-[#D4AF6A]'
                            }`}
                          >
                            {num}件
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="h-9 w-full rounded-lg bg-[#B43B2B] text-xs font-medium text-white cursor-pointer transition-colors hover:bg-[#932D20] active:scale-[0.98]"
                    >
                      创建图鉴册
                    </button>
                  </form>
                )}

                {/* Album Rail — Unboxed Editorial Layout */}
                {collector.albums.length > 0 ? (
                  <div className="h-scroll-rail no-scrollbar mt-4 flex flex-1 gap-5 pb-0.5">
                    {collector.albums.map((album: CollectorAlbum) => {
                      const {
                        matchedItems: matched,
                        filledCount,
                        targetCount,
                        remainingCount,
                        percent,
                        isComplete,
                      } = computeAlbumProgress(album, items);
                      const isActive = activeAlbumId === album.id;
                      const slotTotal = Math.min(5, Math.max(targetCount, 3));
                      const emptySlots = Math.max(0, slotTotal - matched.length);

                      return (
                        <div
                          key={album.id}
                          data-testid={`album-card-${album.id}`}
                          className={`${
                            collector.albums.length === 1
                              ? 'w-full'
                              : 'w-[272px] lg:w-full'
                          } flex shrink-0 flex-col justify-between transition-colors ${
                            isActive
                              ? 'rounded-xl bg-[#F7F2E7]/85 p-3 -m-1 dark:bg-[#262119]'
                              : ''
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onSelectAlbum(isActive ? '' : album.id)}
                                className="min-w-0 flex-1 text-left cursor-pointer group"
                              >
                                <p className="truncate font-editorial text-[16px] font-medium text-[#1A1816] group-hover:text-[#B43B2B] transition-colors dark:text-[#F3EFE6] dark:group-hover:text-[#F28C7B]">
                                  {album.name}
                                </p>
                                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#7A7268] dark:text-[#9E9588]">
                                  {filledCount} / {targetCount} 件
                                  {isComplete
                                    ? ' · 已集齐'
                                    : ` · 还差 ${remainingCount} 件`}
                                </p>
                              </button>
                              <div className="flex shrink-0 items-center gap-0.5">
                                {onEditAlbum && (
                                  <button
                                    type="button"
                                    data-testid={`edit-album-btn-${album.id}`}
                                    onClick={() => onEditAlbum(album)}
                                    aria-label={`自由选片编辑「${album.name}」`}
                                    title="自由选片"
                                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6E665C] hover:bg-[#F2EDE3] hover:text-[#1A1816] cursor-pointer dark:text-[#A59D90] dark:hover:bg-[#312C25] dark:hover:text-[#F3EFE6]"
                                  >
                                    <SlidersHorizontal className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                {onExportAlbumPoster && matched.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => onExportAlbumPoster(album, matched)}
                                    aria-label={`导出「${album.name}」海报墙`}
                                    title="导出海报墙"
                                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#8E6523] hover:bg-[#F2EDE3] cursor-pointer dark:text-[#E4C37A] dark:hover:bg-[#312C25]"
                                  >
                                    <Grid3x3 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void onDeleteAlbum(album.id)}
                                  aria-label={`删除图鉴册「${album.name}」`}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#8C857B] hover:bg-[#F2EDE3] hover:text-[#B43B2B] cursor-pointer dark:text-[#9A9184] dark:hover:bg-[#312C25] dark:hover:text-[#F28C7B]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Sleek Archival Progress Line & Percentage */}
                            <div
                              data-testid={`album-progress-${album.id}`}
                              className="mt-3 flex items-center gap-2.5"
                            >
                              <div
                                role="progressbar"
                                aria-label={`${album.name}收集进度`}
                                aria-valuenow={percent}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuetext={`${percent}%，已收集 ${filledCount} / ${targetCount} 件`}
                                className="h-1 flex-1 overflow-hidden rounded-full bg-[#E8E2D7] dark:bg-[#322D27]"
                              >
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    percent > 0 ? 'min-w-[6px]' : ''
                                  } ${
                                    isComplete
                                      ? 'bg-gradient-to-r from-[#A67C37] to-[#C9A45C]'
                                      : 'bg-gradient-to-r from-[#B43B2B] to-[#CE4D3B]'
                                  }`}
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                              <span
                                data-testid={`album-progress-percent-${album.id}`}
                                className={`shrink-0 font-mono text-[11px] font-medium tabular-nums whitespace-nowrap ${
                                  isComplete
                                    ? 'text-[#7D571B] dark:text-[#E4C37A]'
                                    : 'text-[#625C54] dark:text-[#B8AFA2]'
                                }`}
                              >
                                {percent}%
                              </span>
                            </div>
                          </div>

                          {/* Visual Collector Slots */}
                          <div className="mt-4 grid grid-cols-5 gap-2">
                            {matched.slice(0, slotTotal).map((it) => (
                              <button
                                key={it.id}
                                type="button"
                                onClick={() => onOpenDetail(it)}
                                aria-label={`查看图鉴藏品「${it.title}」`}
                                className="overflow-hidden rounded-[8px] border border-[#E4DFD5] bg-white shadow-[0_2px_6px_-2px_rgba(24,18,12,0.14)] cursor-pointer transition-transform hover:scale-[1.03] dark:border-[#3A342D] dark:bg-[#181512]"
                              >
                                <ArchivalImage
                                  src={it.coverUrl}
                                  alt={it.title}
                                  title={it.title}
                                  category={it.category}
                                  compact
                                  className="aspect-[3/4] w-full rounded-[8px]"
                                />
                              </button>
                            ))}
                            {Array.from({ length: emptySlots }).map((_, idx) => (
                              <button
                                key={`empty-${idx}`}
                                type="button"
                                onClick={() => onJumpToSearch(album.tag || album.name)}
                                aria-label={`搜片补齐「${album.name}」空缺槽位`}
                                className="flex aspect-[3/4] w-full items-center justify-center rounded-[8px] border border-dashed border-[#D3CBBF] bg-[#FAF8F3]/60 text-[#A1988B] hover:border-[#B43B2B] hover:text-[#B43B2B] cursor-pointer transition-colors dark:border-[#3F3931] dark:bg-[#181512]/60 dark:text-[#7E766B] dark:hover:border-[#E4C37A] dark:hover:text-[#E4C37A]"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  !showCreateAlbum && (
                    <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
                      <div>
                        <p className="font-editorial text-[16px] font-medium text-[#1A1816] dark:text-[#F3EFE6]">
                          开启你的第一本专题图鉴册
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#6E665C] dark:text-[#A59D90]">
                          按导演、题材或标签自动归集藏品，点亮空缺槽位让每一次补片更有仪式感。
                        </p>
                      </div>

                      <div className="grid grid-cols-5 gap-2" aria-hidden="true">
                        {[0, 1, 2, 3, 4].map((slot) => (
                          <div
                            key={slot}
                            className="flex aspect-[3/4] items-center justify-center rounded-[8px] border border-dashed border-[#D8D0C2] bg-[#FAF8F3]/60 text-[#B8AFA2] dark:border-[#3D372F] dark:bg-[#171411]/60 dark:text-[#726A5F]"
                          >
                            <Plus className="h-3 w-3" />
                          </div>
                        ))}
                      </div>

                      {quickSuggestTag ? (
                        <button
                          type="button"
                          onClick={() =>
                            void onCreateAlbum({
                              name: `${quickSuggestTag.name}专题图鉴`,
                              tag: quickSuggestTag.name,
                              targetCount: 5,
                            })
                          }
                          className="min-h-[38px] w-full rounded-lg border border-[#1A1816] bg-[#1A1816] px-4 text-xs font-medium text-white whitespace-nowrap cursor-pointer transition-colors hover:border-[#B43B2B] hover:bg-[#B43B2B] active:scale-[0.98] dark:border-[#F3EFE6] dark:bg-[#F3EFE6] dark:text-[#141210] dark:hover:border-[#E4C37A] dark:hover:bg-[#E4C37A]"
                        >
                          一键创建「{quickSuggestTag.name}」图鉴
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowCreateAlbum(true)}
                          className="min-h-[38px] w-full rounded-lg border border-[#1A1816] bg-[#1A1816] px-4 text-xs font-medium text-white whitespace-nowrap cursor-pointer transition-colors hover:border-[#B43B2B] hover:bg-[#B43B2B] active:scale-[0.98] dark:border-[#F3EFE6] dark:bg-[#F3EFE6] dark:text-[#141210] dark:hover:border-[#E4C37A] dark:hover:bg-[#E4C37A]"
                        >
                          新建第一本图鉴
                        </button>
                      )}
                    </div>
                  )
                )}
              </div>
            )}

            {/* Secondary Widget: Favorites Showcase Wall */}
            {showcaseConfig.secondaryMode === 'favorites' && (
              <div
                data-testid="secondary-favorites-widget"
                className="flex h-full flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 border-b border-[#ECE6DA] pb-3.5 dark:border-[#2C2721]">
                    <div className="flex items-center gap-2">
                      <Heart
                        className="h-4 w-4 text-[#B43B2B] dark:text-[#EB7865]"
                        aria-hidden="true"
                      />
                      <h3 className="font-editorial text-[16px] font-medium text-[#1A1816] md:text-[15px] dark:text-[#F3EFE6]">
                        挚爱精选墙
                      </h3>
                      <span className="font-mono text-[11px] tabular-nums text-[#8C857B] dark:text-[#9A9184]">
                        {secondaryFavorites.length}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {onFilterFavorites && (
                        <button
                          type="button"
                          onClick={onFilterFavorites}
                          className="inline-flex min-h-[32px] items-center rounded-lg border border-[#DCD6CB] px-2.5 text-xs font-medium text-[#4B453E] whitespace-nowrap cursor-pointer hover:border-[#1A1816] hover:text-[#1A1816] dark:border-[#3A342D] dark:text-[#C4BCB0] dark:hover:border-[#D4AF6A] dark:hover:text-[#F3EFE6]"
                        >
                          筛选挚爱
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenShowcaseCustomizer('secondary')}
                        aria-label="更换右侧展示模块"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#625C54] hover:bg-[#F2EDE3] hover:text-[#1A1816] cursor-pointer dark:text-[#A59D90] dark:hover:bg-[#2A2520] dark:hover:text-[#F3EFE6]"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    {secondaryFavorites.map((fav) => (
                      <button
                        key={fav.id}
                        type="button"
                        onClick={() => onOpenDetail(fav)}
                        aria-label={`查看挚爱藏品「${fav.title}」`}
                        className="group flex flex-col text-left cursor-pointer"
                      >
                        <div className="overflow-hidden rounded-[8px] border border-[#E4DFD5] bg-white shadow-[0_2px_6px_-2px_rgba(24,18,12,0.14)] dark:border-[#3A342D] dark:bg-[#181512]">
                          <ArchivalImage
                            src={fav.coverUrl}
                            alt={fav.title}
                            title={fav.title}
                            category={fav.category}
                            compact
                            className="aspect-[3/4] w-full rounded-[8px]"
                            imgClassName="group-hover:scale-[1.04]"
                          />
                        </div>
                        <span className="mt-1.5 truncate text-[11px] font-medium text-[#1A1816] group-hover:text-[#B43B2B] dark:text-[#E5DED2] dark:group-hover:text-[#F28C7B]">
                          {fav.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Secondary Widget: Curated Quote Slip (Pure Editorial Pull-Quote) */}
            {showcaseConfig.secondaryMode === 'quotes' && (
              <div
                data-testid="secondary-quotes-widget"
                className="flex h-full flex-col justify-between gap-4"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#ECE6DA] pb-3.5 dark:border-[#2C2721]">
                  <div className="flex items-center gap-2">
                    <Quote
                      className="h-4 w-4 text-[#8E6523] dark:text-[#E4C37A]"
                      aria-hidden="true"
                    />
                    <h3 className="font-editorial text-[16px] font-medium text-[#1A1816] md:text-[15px] dark:text-[#F3EFE6]">
                      光影金句笺
                    </h3>
                    <span className="font-mono text-[11px] tabular-nums text-[#8C857B] dark:text-[#9A9184]">
                      {secondaryQuotes.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {secondaryQuotes.length > 1 && (
                      <button
                        type="button"
                        data-testid="secondary-quote-next-btn"
                        onClick={() => setQuoteIdx((i) => i + 1)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#DCD6CB] px-2.5 text-xs font-medium text-[#4B453E] whitespace-nowrap cursor-pointer hover:border-[#1A1816] hover:text-[#1A1816] dark:border-[#3A342D] dark:text-[#C4BCB0] dark:hover:border-[#D4AF6A] dark:hover:text-[#F3EFE6]"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        <span>换一条</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenShowcaseCustomizer('secondary')}
                      aria-label="更换右侧展示模块"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#625C54] hover:bg-[#F2EDE3] hover:text-[#1A1816] cursor-pointer dark:text-[#A59D90] dark:hover:bg-[#2A2520] dark:hover:text-[#F3EFE6]"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {activeQuoteEntry ? (
                  <div className="flex flex-1 flex-col justify-between py-1">
                    <blockquote className="font-editorial text-[17px] leading-[1.75] text-[#1A1816] dark:text-[#F3EFE6]">
                      “{activeQuoteEntry.text}”
                    </blockquote>
                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#ECE6DA] pt-3.5 dark:border-[#2C2721]">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(activeQuoteEntry.item)}
                        className="flex min-w-0 items-center gap-2.5 text-left cursor-pointer group"
                      >
                        <ArchivalImage
                          src={activeQuoteEntry.item.coverUrl}
                          alt={activeQuoteEntry.item.title}
                          title={activeQuoteEntry.item.title}
                          category={activeQuoteEntry.item.category}
                          compact
                          className="h-10 w-8 shrink-0 rounded-[6px]"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-[#1A1816] group-hover:text-[#B43B2B] dark:text-[#F3EFE6] dark:group-hover:text-[#F28C7B]">
                            {activeQuoteEntry.item.title}
                          </p>
                          <p className="truncate text-[11px] text-[#7A7268] dark:text-[#9E9588]">
                            {activeQuoteEntry.isQuote ? '经典台词' : '观影手记'}
                            {activeQuoteEntry.item.year
                              ? ` · ${activeQuoteEntry.item.year}`
                              : ''}
                          </p>
                        </div>
                      </button>
                      {onOpenQuotesWall && (
                        <button
                          type="button"
                          onClick={onOpenQuotesWall}
                          className="shrink-0 text-xs font-medium text-[#8E6523] hover:underline whitespace-nowrap cursor-pointer dark:text-[#E4C37A]"
                        >
                          全部金句
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
                    <p className="text-xs text-[#6E665C] dark:text-[#A59D90]">
                      还没有摘录台词或手记，打开任意藏品写下第一句金句吧。
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Secondary Widget: Recent Acquisitions Ledger */}
            {showcaseConfig.secondaryMode === 'recent' && (
              <div
                data-testid="secondary-recent-widget"
                className="flex h-full flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 border-b border-[#ECE6DA] pb-3.5 dark:border-[#2C2721]">
                    <div className="flex items-center gap-2">
                      <Clock
                        className="h-4 w-4 text-[#8E6523] dark:text-[#E4C37A]"
                        aria-hidden="true"
                      />
                      <h3 className="font-editorial text-[16px] font-medium text-[#1A1816] md:text-[15px] dark:text-[#F3EFE6]">
                        近期入藏
                      </h3>
                      <span className="font-mono text-[11px] tabular-nums text-[#8C857B] dark:text-[#9A9184]">
                        共 {items.length} 件
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenShowcaseCustomizer('secondary')}
                      aria-label="更换右侧展示模块"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#625C54] hover:bg-[#F2EDE3] hover:text-[#1A1816] cursor-pointer dark:text-[#A59D90] dark:hover:bg-[#2A2520] dark:hover:text-[#F3EFE6]"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-2 divide-y divide-[#EFEAE0] dark:divide-[#2A2520]">
                    {secondaryRecent.map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => onOpenDetail(rec)}
                        className="group flex w-full items-center gap-3 py-2 text-left transition-colors cursor-pointer"
                      >
                        <ArchivalImage
                          src={rec.coverUrl}
                          alt={rec.title}
                          title={rec.title}
                          category={rec.category}
                          compact
                          className="h-10 w-8 shrink-0 rounded-[6px]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-editorial text-[14px] font-medium text-[#1A1816] group-hover:text-[#B43B2B] transition-colors dark:text-[#F3EFE6] dark:group-hover:text-[#F28C7B]">
                            {rec.title}
                          </p>
                          <p className="truncate font-mono text-[11px] tabular-nums text-[#7A7268] dark:text-[#9E9588]">
                            {CATEGORY_LABELS[rec.category]}
                            {rec.year ? ` · ${rec.year}` : ''}
                            {rec.rating > 0 ? ` · ${rec.rating}★` : ''}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <dl className="grid grid-cols-3 gap-2 border-t border-[#ECE6DA] pt-3 text-center dark:border-[#2C2721]">
                  <div>
                    <dt className="text-[11px] text-[#7A7268] dark:text-[#9E9588]">影视</dt>
                    <dd className="mt-0.5 font-mono text-sm font-medium tabular-nums text-[#1A1816] dark:text-[#F3EFE6]">
                      {filmCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#7A7268] dark:text-[#9E9588]">影人</dt>
                    <dd className="mt-0.5 font-mono text-sm font-medium tabular-nums text-[#1A1816] dark:text-[#F3EFE6]">
                      {personCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#7A7268] dark:text-[#9E9588]">角色</dt>
                    <dd className="mt-0.5 font-mono text-sm font-medium tabular-nums text-[#1A1816] dark:text-[#F3EFE6]">
                      {characterCount}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
