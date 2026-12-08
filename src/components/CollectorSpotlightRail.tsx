import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck2,
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Dices,
  Heart,
  MoreHorizontal,
  Quote,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Star,
} from 'lucide-react';
import type {
  ArchiveItem,
  CollectorAlbum,
  CollectorState,
} from '../types/archive';
import { getStatusLabel } from '../utils/archive';
import { formatHalfStarRating } from '../utils/richArchive';
import {
  buildCollectorRank,
  computeAlbumProgress,
  computeCheckInStreak,
  formatLocalDateKey,
} from '../utils/collector';
import {
  buildItemAlbumMap,
  resolveCollectibleCardMeta,
} from '../utils/cardSystem';
import {
  computeWarmGlowAnchor,
  formatHeroCardNumber,
  formatSpotlightDateStamp,
  normalizeShowcaseConfig,
  resolvePrimaryShowcase,
  resolveSpotlightExcerpt,
} from '../utils/showcase';
import { getRuntimeModeSync } from '../services/archiveApi';
import { getConfiguredDoubanRelayUrl } from '../utils/doubanRelay';
import { resolveDisplayImageUrl } from '../utils/runtimeEnv';
import { ArchivalImage } from './ArchivalImage';
import {
  RoyalCrownEmblem,
  RoyalFiligreeCorners,
  RoyalSparkleCluster,
} from './RoyalCourtOrnaments';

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
  shuffleOffset?: number;
  onShuffle?: () => void;
}

export function CollectorSpotlightRail({
  items,
  collector,
  todayKey: propTodayKey,
  onCheckInToday,
  onOpenDetail,
  onOpenCardModal,
  onTriggerRandomEncounter,
  onSelectAlbum,
  onJumpToProfile,
  onOpenShowcaseCustomizer,
  collapsed = false,
  onToggleCollapsed,
  shuffleOffset: controlledShuffleOffset,
  onShuffle,
}: CollectorSpotlightRailProps) {
  const [internalShuffleOffset, setInternalShuffleOffset] = useState(0);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const mobileMoreRef = useRef<HTMLDivElement | null>(null);
  const shuffleOffset = controlledShuffleOffset ?? internalShuffleOffset;
  const handleShuffle = () => {
    if (onShuffle) {
      onShuffle();
    } else {
      setInternalShuffleOffset((v) => v + 1);
    }
  };
  const glowRafRef = useRef<number | null>(null);
  const pendingGlowRef = useRef<{
    el: HTMLDivElement;
    xPercent: string;
    yPercent: string;
  } | null>(null);

  useEffect(() => {
    if (!mobileMoreOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        mobileMoreRef.current &&
        !mobileMoreRef.current.contains(e.target as Node)
      ) {
        setMobileMoreOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMoreOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMoreOpen]);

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
  const checkedInToday = collector.checkInDates.includes(todayKey);
  const streakStats = useMemo(
    () => computeCheckInStreak(collector.checkInDates, todayKey),
    [collector.checkInDates, todayKey]
  );
  const rank = useMemo(
    () => buildCollectorRank(items, collector),
    [items, collector]
  );

  const showcaseConfig = useMemo(
    () => normalizeShowcaseConfig(collector.showcase),
    [collector.showcase]
  );

  const primaryResolved = useMemo(
    () => resolvePrimaryShowcase(items, showcaseConfig, todayKey, shuffleOffset),
    [items, showcaseConfig, todayKey, shuffleOffset]
  );

  const albumMap = useMemo(
    () => buildItemAlbumMap(items, collector.albums),
    [items, collector.albums]
  );

  const completedAlbumsCount = useMemo(
    () =>
      collector.albums.filter(
        (alb) => computeAlbumProgress(alb, items).isComplete
      ).length,
    [collector.albums, items]
  );

  const favoriteCount = useMemo(
    () => items.filter((it) => it.status === 'favorite').length,
    [items]
  );

  const heroItem = primaryResolved?.item ?? null;
  const heroMeta = useMemo(
    () => (heroItem ? resolveCollectibleCardMeta(heroItem) : null),
    [heroItem]
  );
  const heroAlbums = heroItem ? albumMap.get(heroItem.id) ?? [] : [];
  const dateStamp = useMemo(() => formatSpotlightDateStamp(todayKey), [todayKey]);

  const handlePlaquePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const { xPercent, yPercent } = computeWarmGlowAnchor(
      e.clientX,
      e.clientY,
      rect
    );
    pendingGlowRef.current = { el, xPercent, yPercent };
    if (glowRafRef.current === null) {
      glowRafRef.current = window.requestAnimationFrame(() => {
        glowRafRef.current = null;
        const pending = pendingGlowRef.current;
        if (!pending) return;
        pending.el.style.setProperty('--glow-x', pending.xPercent);
        pending.el.style.setProperty('--glow-y', pending.yPercent);
        pending.el.style.setProperty('--glow-opacity', '1');
      });
    }
  };

  const handlePlaquePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    pendingGlowRef.current = null;
    e.currentTarget.style.setProperty('--glow-opacity', '0');
  };

  if (items.length === 0 || !primaryResolved || !heroItem || !heroMeta) {
    return null;
  }

  // Collapsed compact bar when user minimizes the Hero Showcase
  if (collapsed) {
    return (
      <section
        aria-label="主展卡（已收起）"
        data-testid="collector-spotlight-section"
        className="royal-court-card flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <RoyalCrownEmblem size={14} className="text-[#CFA052] dark:text-[#F4D284]" />
          <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#9A749C] uppercase dark:text-[#F0CF84]">
            {heroItem.accessionNo}
          </span>
          <button
            type="button"
            onClick={() => onOpenDetail(heroItem)}
            className="truncate font-editorial text-[15px] font-semibold text-[#3B2640] hover:opacity-75 cursor-pointer dark:text-[#FAF4FC] dark:hover:text-[#F5D68E]"
          >
            {heroItem.title}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {onToggleCollapsed && (
            <button
              type="button"
              data-testid="toggle-spotlight-collapse-btn"
              onClick={onToggleCollapsed}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E7CCE2] bg-[#FFFBFD] px-2.5 text-xs font-medium text-[#6B3B62] hover:border-[#D498C4] cursor-pointer dark:border-[#493A68] dark:bg-[#271F3D] dark:text-[#F4D6EC]"
            >
              <span>展开主展卡</span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    );
  }

  const exhibitionHeadline =
    showcaseConfig.customLabel?.trim() ||
    (heroItem.status === 'favorite' ? '本周心头好 · 鎏金主展' : '今日主展藏卡');

  const spotlightExcerpt = resolveSpotlightExcerpt(
    heroItem,
    todayKey,
    showcaseConfig.customQuote
  );
  const displayCoverUrl = primaryResolved.coverUrl || heroItem.coverUrl;
  const baseUrl =
    typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : './';
  const resolvedBackdropUrl = resolveDisplayImageUrl(
    displayCoverUrl,
    getRuntimeModeSync(),
    baseUrl,
    getConfiguredDoubanRelayUrl() || undefined
  );
  const dateStampLabel = [dateStamp.monthDay, dateStamp.weekdayLabel]
    .filter(Boolean)
    .join(' · ');
  const heroSubtitleLine =
    primaryResolved.subtitle ||
    heroItem.originalTitle ||
    (heroItem.category === 'character' && heroItem.relatedWorkTitle
      ? `出自《${heroItem.relatedWorkTitle}》`
      : [heroItem.year, heroMeta.categoryLabel].filter(Boolean).join(' · '));
  const heroCardNumber = formatHeroCardNumber(heroItem.accessionNo);

  return (
    <section
      aria-label="首页主展卡"
      data-testid="collector-spotlight-section"
      className="relative"
    >
      {/* Mobile Compact Mounted-Poster Exhibition Card (< md) — Keeps Non-HD Posters Razor-Sharp */}
      <div
        className="relative md:hidden"
        data-testid="mobile-hero-showcase"
      >
        <article
          data-testid="mobile-hero-card"
          className="hero-dream-stage group relative px-3.5 py-3 select-none"
        >
          {/* Soft artwork-adaptive ambient tint clipped strictly to card bounds */}
          {resolvedBackdropUrl && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
            >
              <img
                src={resolvedBackdropUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full scale-115 object-cover opacity-[0.16] blur-[28px] saturate-[1.3] dark:opacity-[0.28]"
              />
              <div className="absolute inset-0 bg-gradient-to-br from-[#FFF9FD]/66 via-[#FFF9FD]/86 to-[#FFFBFD]/94 dark:from-[#1B132B]/62 dark:via-[#1F1733]/84 dark:to-[#1B132C]/92" />
            </div>
          )}

          {/* Delicate Champagne-Gold Inner Frame & Baroque Corners */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[5px] z-10 rounded-[17px] border border-[#E2BE92]/45 dark:border-[#ECC87E]/22"
          />
          <RoyalFiligreeCorners
            variant="gold"
            size="sm"
            insetClassName="inset-[5px] z-10 opacity-75"
          />

          {/* Compact Top Exhibition Bar: Kicker + Card Code / Rarity + More Menu */}
          <div className="relative z-30 flex items-center justify-between gap-2 border-b border-[#EAD5E8]/80 pb-2 dark:border-[#3D3158]">
            <div
              data-testid="mobile-hero-caption"
              className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium tracking-[0.06em] text-[#8C6120] dark:text-[#F5D68E]"
            >
              <RoyalCrownEmblem size={12} className="shrink-0 text-[#CFA052] dark:text-[#F4D284]" />
              <span className="truncate">今日主展</span>
              {heroCardNumber && (
                <>
                  <span aria-hidden="true" className="text-[#CAAAC8] dark:text-[#655485]">
                    ·
                  </span>
                  <span className="shrink-0 font-mono text-[11px] font-semibold tracking-[0.04em] text-[#9A6E26] tabular-nums dark:text-[#FCE0A6]">
                    No.{heroCardNumber}
                  </span>
                </>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <div className="pointer-events-none flex items-center gap-1 font-mono text-[10px] tracking-[0.06em] text-[#8E6F94] dark:text-[#C5B2D4]">
                <span>{heroItem.accessionNo}</span>
                <span aria-hidden="true" className="text-[#CAAAC8] dark:text-[#5B4A78]">
                  ·
                </span>
                <span className="font-semibold text-[#9E3E72] dark:text-[#FCE0A6]">
                  {heroMeta.rarityCode}
                </span>
              </div>

              {/* Quiet 更多 trigger preserving all remaining actions */}
              <div ref={mobileMoreRef} className="relative -mr-1">
                <button
                  type="button"
                  data-testid="mobile-hero-more-btn"
                  aria-haspopup="menu"
                  aria-expanded={mobileMoreOpen}
                  aria-label="更多主展卡操作"
                  onClick={() => setMobileMoreOpen((v) => !v)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#EAD6E8]/80 bg-[#FFFBFD]/85 text-[#6E5075] transition-colors active:scale-[0.95] hover:border-[#D6A6CF] hover:text-[#3B2640] cursor-pointer dark:border-[#493A68] dark:bg-[#271F3D]/85 dark:text-[#E5D5EE] dark:hover:border-[#ECC87E]"
                >
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </button>

                {mobileMoreOpen && (
                  <div
                    role="menu"
                    data-testid="mobile-hero-more-menu"
                    className="absolute right-0 top-[36px] z-30 w-[164px] overflow-hidden rounded-xl border border-[#EAD4E8] bg-[#FFFBFD]/96 py-1 shadow-[0_14px_30px_-10px_rgba(24,10,40,0.32)] backdrop-blur-md dark:border-[#493A68] dark:bg-[#241C38]/96 dark:shadow-[0_14px_30px_-10px_rgba(8,4,20,0.75)]"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="mobile-checkin-btn"
                      onClick={() => {
                        setMobileMoreOpen(false);
                        void onCheckInToday();
                      }}
                      className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-[12.5px] text-[#3B283E] transition-colors hover:bg-[#FAF0F8] cursor-pointer dark:text-[#FAF4FC] dark:hover:bg-white/[0.07]"
                    >
                      <span className="inline-flex items-center gap-2">
                        {checkedInToday ? (
                          <Check className="h-3.5 w-3.5 text-[#C25686] dark:text-[#F2A6CA]" aria-hidden="true" />
                        ) : (
                          <CalendarCheck2 className="h-3.5 w-3.5 text-[#C25686] dark:text-[#F2A6CA]" aria-hidden="true" />
                        )}
                        <span>{checkedInToday ? '今日已印' : '巡馆盖章'}</span>
                      </span>
                      {streakStats.currentStreak > 0 && (
                        <span className="font-mono text-[10.5px] text-[#8E7092] tabular-nums dark:text-[#C5B2D4]">
                          {streakStats.currentStreak}天
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMoreOpen(false);
                        onOpenCardModal(heroItem);
                      }}
                      className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-[12.5px] text-[#3B283E] transition-colors hover:bg-[#FAF0F8] cursor-pointer dark:text-[#FAF4FC] dark:hover:bg-white/[0.07]"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#B478D0] dark:text-[#D9C0FA]" aria-hidden="true" />
                      <span>赏析实体藏卡</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMoreOpen(false);
                        onOpenShowcaseCustomizer('primary');
                      }}
                      className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-[12.5px] text-[#3B283E] transition-colors hover:bg-[#FAF0F8] cursor-pointer dark:text-[#FAF4FC] dark:hover:bg-white/[0.07]"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#8E7092] dark:text-[#C5B2D4]" aria-hidden="true" />
                      <span>展签设置</span>
                    </button>

                    {onToggleCollapsed && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMobileMoreOpen(false);
                          onToggleCollapsed();
                        }}
                        className="flex w-full items-center gap-2 border-t border-[#F0E1EE] px-3.5 py-2.5 text-left text-[12.5px] text-[#8E7092] transition-colors hover:bg-[#FAF0F8] cursor-pointer dark:border-white/[0.08] dark:text-[#C5B2D4] dark:hover:bg-white/[0.07]"
                      >
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>收起主展卡</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Balanced Split Body: Crisp Jewel-Sized Mounted Poster + Editorial Plaque */}
          <div className="relative z-20 mt-3 flex items-stretch gap-3.5">
            {/* Left: Crisp Mounted 2:3 Poster Frame (104–116px wide avoids upscaling blur) */}
            <button
              type="button"
              onClick={() => onOpenDetail(heroItem)}
              aria-label={`翻看藏卡《${heroItem.title}》卡背档案`}
              className="hero-collector-card hero-collector-card-dream group/poster block w-[104px] min-[375px]:w-[110px] min-[410px]:w-[116px] shrink-0 self-center overflow-hidden !rounded-[12px] !p-[5px] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BD4E82]"
            >
              <div className="hero-collector-photo-well aspect-[2/3] w-full !rounded-[7px]">
                <ArchivalImage
                  src={displayCoverUrl}
                  alt={`${heroItem.title}封面`}
                  category={heroItem.category}
                  title={heroItem.title}
                  className="h-full w-full"
                  imgClassName="transition-transform duration-300 ease-out group-active/poster:scale-[1.02]"
                  objectPositionClassName={
                    heroItem.category === 'film'
                      ? 'object-center'
                      : 'object-[50%_18%]'
                  }
                />
                <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-tl" />
                <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-tr" />
                <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-bl" />
                <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-br" />
                {heroItem.status === 'favorite' && (
                  <span className="absolute bottom-1.5 left-1.5 z-[15] inline-flex items-center gap-0.5 rounded-[4px] bg-black/62 px-1.5 py-0.5 text-[9.5px] font-medium text-[#F5EFE8] backdrop-blur-xs">
                    <Heart className="h-2.5 w-2.5 fill-current text-[#F8A8CE]" aria-hidden="true" />
                    挚爱
                  </span>
                )}
              </div>
            </button>

            {/* Right: Clean Unboxed Metadata, Editorial Serif Title, Excerpt & Actions */}
            <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
              <div>
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#7F5E85] dark:text-[#CEBCE0]">
                  <span>{heroMeta.categoryLabel}</span>
                  <span aria-hidden="true" className="text-[#CAAAC8] dark:text-[#5B4A78]">
                    ·
                  </span>
                  <span>{getStatusLabel(heroItem.status, heroItem.category)}</span>
                  {heroItem.year && (
                    <>
                      <span aria-hidden="true" className="text-[#CAAAC8] dark:text-[#5B4A78]">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">{heroItem.year}</span>
                    </>
                  )}
                  {heroItem.rating > 0 && (
                    <>
                      <span aria-hidden="true" className="text-[#CAAAC8] dark:text-[#5B4A78]">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-mono font-semibold text-[#9B6B22] tabular-nums dark:text-[#F8DA92]">
                        <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                        <span>{formatHalfStarRating(heroItem.rating)}</span>
                      </span>
                    </>
                  )}
                </div>

                <h1 className="mt-1 line-clamp-2 font-editorial text-[20px] min-[390px]:text-[22px] font-semibold leading-[1.18] tracking-[-0.01em] text-[#35203B] dark:text-[#FAF4FC]">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(heroItem)}
                    className="text-left transition-opacity active:opacity-80 cursor-pointer"
                  >
                    {primaryResolved.title || heroItem.title}
                  </button>
                </h1>

                {heroSubtitleLine && (
                  <p className="mt-0.5 truncate text-[11.5px] tracking-[0.03em] text-[#84648C] italic dark:text-[#C4B0D6]">
                    {heroSubtitleLine}
                  </p>
                )}

                {spotlightExcerpt.kind === 'quote' ? (
                  <p className="mt-2 line-clamp-2 font-editorial text-[12px] leading-[1.55] text-[#4E3656] dark:text-[#EFE0F6]">
                    “{spotlightExcerpt.text}”
                  </p>
                ) : spotlightExcerpt.kind === 'note' ? (
                  <p className="mt-2 line-clamp-2 text-[12px] leading-[1.55] text-[#5B4263] dark:text-[#D5C4E2]">
                    {spotlightExcerpt.text}
                  </p>
                ) : heroAlbums.length > 0 ? (
                  <p className="mt-2 truncate text-[11.5px] text-[#7E5F86] dark:text-[#E3D3EA]">
                    收录于《{heroAlbums[0].name}》
                  </p>
                ) : (
                  <p className="mt-2 line-clamp-2 font-editorial text-[12px] leading-[1.55] text-[#6B5074] dark:text-[#D1C0E0]">
                    {spotlightExcerpt.text}
                  </p>
                )}
              </div>

              {/* Compact Tactile Action Strip with Generous Breathing Gap */}
              <div className="mt-3.5 flex items-center gap-2">
                <button
                  type="button"
                  data-testid="mobile-hero-flip-btn"
                  onClick={() => onOpenDetail(heroItem)}
                  className="hero-dream-cta inline-flex min-h-[38px] flex-1 items-center justify-center rounded-xl px-3 text-[12.5px] font-semibold tracking-[0.04em] whitespace-nowrap cursor-pointer"
                >
                  翻看卡背
                </button>

                {items.length > 1 && (
                  <button
                    type="button"
                    data-testid="mobile-shuffle-spotlight-btn"
                    onClick={handleShuffle}
                    className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1 rounded-xl border border-[#E6CCE2] bg-[#FFFBFD]/92 px-2.5 text-[12px] font-medium text-[#6B3B62] whitespace-nowrap transition-colors active:scale-[0.97] hover:border-[#D498C4] hover:text-[#3B2640] cursor-pointer dark:border-[#493A68] dark:bg-[#271F3D]/88 dark:text-[#F4D6EC] dark:hover:border-[#ECC87E]"
                  >
                    <RefreshCw className="h-[13px] w-[13px] text-[#C25686] dark:text-[#F6B4D6]" aria-hidden="true" />
                    <span>换一张</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </article>
      </div>

      {/* Desktop Dreamy Otome × European Royal Court Hero Showcase Plaque (md+) */}
      <div
        data-testid="daily-spotlight-card"
        onPointerMove={handlePlaquePointerMove}
        onPointerLeave={handlePlaquePointerLeave}
        className="spotlight-hero-plaque royal-court-card relative hidden overflow-hidden p-5 md:block lg:p-6"
      >
        {/* Artwork-Adaptive Atmospheric Backdrop Layer (Eliminates Empty Flat Background) */}
        {resolvedBackdropUrl && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
          >
            <img
              src={resolvedBackdropUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full scale-115 object-cover opacity-[0.22] blur-[30px] saturate-[1.35] dark:opacity-[0.34]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#FFF9FD]/55 via-[#FFF9FD]/84 to-[#FFFBFD]/92 dark:from-[#1B132B]/58 dark:via-[#1E1630]/84 dark:to-[#1C142D]/92" />
          </div>
        )}

        {/* Delicate champagne-gold inner filigree frame & baroque corners */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[6px] rounded-[14px] border border-[#E2BE92]/48 dark:border-[#ECC87E]/24"
        />
        <RoyalFiligreeCorners variant="gold" size="md" insetClassName="inset-[6px]" />

        {/* Top Exhibition Ribbon */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#EAD5E8]/85 pb-3 dark:border-[#3D3158]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#9A6E26] uppercase dark:text-[#F5D68E]">
              <Crown className="h-3.5 w-3.5 text-[#CFA052] dark:text-[#F5D68E]" aria-hidden="true" />
              <span>{exhibitionHeadline}</span>
              <RoyalSparkleCluster tone="gold" className="h-3.5 w-4" />
            </span>
            {dateStampLabel && (
              <>
                <span
                  aria-hidden="true"
                  className="hidden h-3 w-px bg-[#EAD4E8] sm:inline-block dark:bg-[#493A68]"
                />
                <span className="hidden font-mono text-[11px] text-[#8E6F94] tabular-nums sm:inline dark:text-[#BBA7CE]">
                  {dateStampLabel}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Daily Check-in Seal */}
            <button
              type="button"
              data-testid="daily-checkin-btn"
              onClick={() => void onCheckInToday()}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-medium transition-colors cursor-pointer ${
                checkedInToday
                  ? 'border border-[#E7CCA0] bg-[#FFFBF2] text-[#9B6B22] dark:border-[#5D4978] dark:bg-[#2B2042] dark:text-[#F6D88C]'
                  : 'border border-[#EBCBE0] bg-gradient-to-b from-[#FFFFFF] to-[#FDF2F8] text-[#7A3F68] hover:border-[#D69AC7] dark:border-[#534073] dark:from-[#2C2245] dark:to-[#221A36] dark:text-[#F6B4D6]'
              }`}
            >
              {checkedInToday ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>今日已印</span>
                  {streakStats.currentStreak > 0 && (
                    <span className="font-mono text-[10.5px] opacity-80">
                      {streakStats.currentStreak}天
                    </span>
                  )}
                </>
              ) : (
                <>
                  <CalendarCheck2 className="h-3.5 w-3.5 text-[#C25686] dark:text-[#F6B4D6]" aria-hidden="true" />
                  <span>巡馆盖章</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="customize-showcase-btn"
              onClick={() => onOpenShowcaseCustomizer('primary')}
              title="自定义主展卡"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#EBD6EA] bg-[#FFFBFD]/90 px-2.5 text-[11.5px] font-medium text-[#7D5F84] transition-colors hover:border-[#D69AC7] hover:text-[#3B2640] cursor-pointer dark:border-[#493A68] dark:bg-[#251D39]/90 dark:text-[#CDBBDD] dark:hover:border-[#ECC87E] dark:hover:text-[#FAF4FC]"
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">展签设置</span>
            </button>

            {onToggleCollapsed && (
              <button
                type="button"
                data-testid="toggle-spotlight-collapse-btn"
                onClick={onToggleCollapsed}
                title="收起主展卡"
                aria-label="收起主展卡"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[#8E6F94] transition-colors hover:border-[#EBD6EA] hover:bg-[#FAF2FA] hover:text-[#3B2640] cursor-pointer dark:text-[#BBA7CE] dark:hover:border-[#493A68] dark:hover:bg-[#271F3D] dark:hover:text-[#FAF4FC]"
              >
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Hero Showcase Body: Precision-Aligned Poster Mount + Curatorial Plaque + Curator Ledger */}
        <div className="relative z-10 mt-4 grid grid-cols-1 items-center gap-6 md:grid-cols-[184px_minmax(0,1fr)] lg:grid-cols-[196px_minmax(0,1fr)_252px] lg:gap-7">
          {/* Left: Crisp Museum-Scale Physical Collector Card Mount (184–196px wide keeps non-HD posters sharp) */}
          <div className="flex justify-center md:justify-start">
            <div
              onClick={() => onOpenDetail(heroItem)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenDetail(heroItem);
                }
              }}
              aria-label={`打开主展藏卡《${heroItem.title}》档案`}
              className="hero-collector-card hero-collector-card-dream group w-[176px] shrink-0 overflow-hidden !p-[6px] cursor-pointer select-none md:w-[184px] lg:w-[196px]"
            >
              {/* Crisp 2:3 Poster Frame */}
              <div className="hero-collector-photo-well aspect-[2/3] w-full">
                <ArchivalImage
                  src={displayCoverUrl}
                  alt={`${heroItem.title}封面`}
                  category={heroItem.category}
                  title={heroItem.title}
                  className="h-full w-full"
                  imgClassName="transition-transform duration-300 group-hover:scale-[1.03]"
                  objectPositionClassName={
                    heroItem.category === 'film'
                      ? 'object-center'
                      : 'object-[50%_18%]'
                  }
                />
                <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-tl" />
                <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-tr" />
                <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-bl" />
                <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-br" />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 z-10 h-9 bg-gradient-to-b from-black/42 to-transparent"
                />
                <div className="pointer-events-none absolute inset-x-2.5 top-[8px] z-[15] flex items-center justify-between">
                  <span className="hero-collector-code">
                    {heroItem.accessionNo}
                  </span>
                  <span className="hero-collector-rarity-seal">
                    {heroMeta.rarityCode}
                  </span>
                </div>
                {heroItem.status === 'favorite' && (
                  <span className="absolute bottom-2.5 left-2.5 z-[15] inline-flex items-center gap-1 rounded-[4px] bg-black/62 px-1.5 py-0.5 text-[10px] font-medium text-[#F3EFE8] backdrop-blur-xs">
                    <Heart className="h-2.5 w-2.5 fill-current text-[#F8A8CE]" aria-hidden="true" />
                    挚爱
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Center: Dominant Curatorial Title, Clean Unboxed Metadata, Quote/Note, Actions */}
          <div className="flex min-w-0 flex-col justify-between">
            <div>
              {/* Clean Unboxed Metadata Line */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#7F5E85] dark:text-[#CEBCE0]">
                <span
                  className={`font-medium ${
                    heroMeta.archetype === 'favorite'
                      ? 'text-[#BD4E82] dark:text-[#F6B4D6]'
                      : 'text-[#7A509E] dark:text-[#DEC8FA]'
                  }`}
                >
                  {heroMeta.archetypeLabel}
                </span>
                <span aria-hidden="true" className="text-[#CAAAC8] dark:text-[#5B4A78]">
                  ·
                </span>
                <span>{getStatusLabel(heroItem.status, heroItem.category)}</span>
                {heroItem.rating > 0 && (
                  <>
                    <span aria-hidden="true" className="text-[#CAAAC8] dark:text-[#5B4A78]">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#9B6B22] tabular-nums dark:text-[#F0D28D]">
                      <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span>{formatHalfStarRating(heroItem.rating)}</span>
                    </span>
                  </>
                )}
                {heroItem.year && (
                  <>
                    <span aria-hidden="true" className="text-[#CAAAC8] dark:text-[#5B4A78]">
                      ·
                    </span>
                    <span className="font-mono tabular-nums">
                      {heroItem.year}
                      {heroItem.region ? ` · ${heroItem.region}` : ''}
                    </span>
                  </>
                )}
              </div>

              {/* Commanding Display Title */}
              <h1 className="mt-2 font-editorial text-[30px] font-semibold leading-[1.16] tracking-[-0.02em] text-[#35203B] lg:text-[36px] dark:text-[#FAF4FC]">
                <button
                  type="button"
                  onClick={() => onOpenDetail(heroItem)}
                  className="text-left transition-opacity hover:opacity-75 cursor-pointer dark:hover:text-[#F5D68E]"
                >
                  {primaryResolved.title || heroItem.title}
                </button>
              </h1>

              {(primaryResolved.subtitle || heroItem.originalTitle) && (
                <p className="mt-1 truncate text-[13.5px] tracking-[0.04em] text-[#7D5E84] italic dark:text-[#C4B0D6]">
                  {primaryResolved.subtitle || heroItem.originalTitle}
                </p>
              )}

              {/* Quote or Personal Review Slip */}
              {spotlightExcerpt.kind === 'quote' ? (
                <blockquote className="mt-4 rounded-xl border border-[#EAD4E8]/90 bg-[#FFFBFD]/78 px-4 py-3 text-[14.5px] leading-[1.7] text-[#3B2640] backdrop-blur-xs dark:border-[#443562] dark:bg-[#241B38]/82 dark:text-[#F2E6F8]">
                  <span className="mb-1 flex items-center gap-1.5 text-[11px] font-medium tracking-[0.08em] text-[#9A6E26] dark:text-[#F4D284]">
                    <Quote className="h-3 w-3" aria-hidden="true" />
                    <span>经典台词摘录</span>
                  </span>
                  <span className="font-editorial">“{spotlightExcerpt.text}”</span>
                </blockquote>
              ) : spotlightExcerpt.kind === 'note' ? (
                <p className="mt-4 line-clamp-3 text-[14.5px] leading-[1.75] text-[#5B4263] dark:text-[#D5C4E2]">
                  {spotlightExcerpt.text}
                </p>
              ) : (
                <p className="mt-4 font-editorial text-[14.5px] leading-[1.75] text-[#6E5377] dark:text-[#C5B3D6]">
                  {spotlightExcerpt.text}
                </p>
              )}

              {/* Belonging Album Set Link */}
              {heroAlbums.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#7E5F86] dark:text-[#F4D284]">
                  <BookOpen className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                  <span>收录于专题册：</span>
                  {heroAlbums.slice(0, 2).map((alb) => (
                    <button
                      key={alb.id}
                      type="button"
                      onClick={() => onSelectAlbum(alb.id)}
                      className="font-medium text-[#9E3E72] underline decoration-[#E5B8D2] underline-offset-4 hover:decoration-[#C25686] cursor-pointer dark:text-[#F6D88C] dark:decoration-[#8A6D3B]"
                    >
                      《{alb.name}》({alb.collectedCount}/{alb.targetCount})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Action Bar */}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenDetail(heroItem)}
                className="hero-dream-cta inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-5 text-[13.5px] font-medium cursor-pointer"
              >
                <span>翻看卡背档案</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenCardModal(heroItem)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E8D2E8] bg-[#FFFBFD]/90 px-4 text-[13px] font-medium text-[#3B283E] backdrop-blur-xs transition-colors hover:border-[#D6A6CF] cursor-pointer dark:border-[#493A68] dark:bg-[#271F3D]/88 dark:text-[#F2E6F8] dark:hover:border-[#E8B2D8]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#C25686] dark:text-[#F2A6CA]" aria-hidden="true" />
                <span>赏析实体藏卡</span>
              </button>

              {items.length > 1 && (
                <button
                  type="button"
                  data-testid="shuffle-spotlight-btn"
                  onClick={handleShuffle}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-transparent px-3 text-[12.5px] font-medium text-[#6C5073] transition-colors hover:border-[#ECD9EA] hover:bg-[#FFFBFD]/75 hover:text-[#3B283E] cursor-pointer dark:text-[#C5B2D4] dark:hover:border-[#493A68] dark:hover:bg-[#271F3D]/80 dark:hover:text-[#FAF4FC]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>换一件</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Column (lg+): Quiet Royal Court Curator Ledger */}
          <aside className="hidden lg:flex lg:flex-col lg:justify-between lg:self-stretch lg:rounded-xl lg:border lg:border-[#EAD6E8]/85 lg:bg-[#FFFBFD]/72 lg:p-4 lg:backdrop-blur-md dark:lg:border-[#3D3158] dark:lg:bg-[#211936]/75">
            <div>
              <div className="flex items-center justify-between border-b border-[#EFE0EE] pb-2.5 dark:border-[#3D3158]">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium tracking-[0.06em] text-[#9A6E26] dark:text-[#F4D284]">
                  <RoyalCrownEmblem size={12} className="text-[#CFA052] dark:text-[#F4D284]" />
                  <span>馆主手账</span>
                </span>
                <button
                  type="button"
                  onClick={onJumpToProfile}
                  className="text-[11px] font-medium text-[#B04B7D] hover:opacity-80 cursor-pointer dark:text-[#F6D88C]"
                >
                  馆主档案 →
                </button>
              </div>

              <div className="mt-3">
                <p className="font-editorial text-[15.5px] font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                  {rank.title}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#8E6F94] tabular-nums dark:text-[#BBA7CE]">
                  Lv.{rank.level} · 荣耀值 {rank.points}
                </p>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#EFE0EE] pt-3.5 dark:border-[#3D3158]">
                <div>
                  <dt className="text-[11px] text-[#8E6F94] dark:text-[#BBA7CE]">
                    在册藏卡
                  </dt>
                  <dd className="mt-0.5 font-mono text-[18px] font-semibold text-[#3B2640] tabular-nums dark:text-[#FAF4FC]">
                    {items.length}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#8E6F94] dark:text-[#BBA7CE]">
                    鎏金挚爱
                  </dt>
                  <dd className="mt-0.5 font-mono text-[18px] font-semibold text-[#BD4E82] tabular-nums dark:text-[#F6D88C]">
                    {favoriteCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#8E6F94] dark:text-[#BBA7CE]">
                    已齐专题册
                  </dt>
                  <dd className="mt-0.5 font-mono text-[15.5px] font-semibold text-[#7A54B8] tabular-nums dark:text-[#D5C0FC]">
                    {completedAlbumsCount}
                    <span className="text-[11px] font-normal text-[#8E6F94]">
                      /{collector.albums.length}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#8E6F94] dark:text-[#BBA7CE]">
                    连续巡馆
                  </dt>
                  <dd className="mt-0.5 font-mono text-[15.5px] font-semibold text-[#9F6E22] tabular-nums dark:text-[#F6B4D6]">
                    {streakStats.currentStreak}
                    <span className="ml-0.5 font-sans text-[11px] font-normal text-[#8E6F94]">
                      天
                    </span>
                  </dd>
                </div>
              </dl>
            </div>

            <button
              type="button"
              onClick={onTriggerRandomEncounter}
              className="mt-4 flex w-full items-center justify-between rounded-xl border border-[#ECD6EA] bg-[#FFFBFD] px-3 py-2 text-xs font-medium text-[#6B3B62] transition-colors hover:border-[#D498C4] cursor-pointer dark:border-[#4D3D6E] dark:bg-[#292040] dark:text-[#F4D6EC] dark:hover:border-[#ECC87E]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Dices className="h-3.5 w-3.5 text-[#C25686] dark:text-[#F5D68E]" aria-hidden="true" />
                <span>随机抽取一张藏卡</span>
              </span>
              <Award className="h-3.5 w-3.5 text-[#CFA052] opacity-85" aria-hidden="true" />
            </button>
          </aside>
        </div>
      </div>
    </section>
  );
}
