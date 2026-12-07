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
  formatSpotlightDateStamp,
  normalizeShowcaseConfig,
  resolvePrimaryShowcase,
} from '../utils/showcase';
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
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E2DD] bg-[#FFFDFC] px-3.5 py-2.5 shadow-[0_1px_4px_-2px_rgba(0,0,0,0.05)] dark:border-[#302A23] dark:bg-[#1C1814]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#6C6763] uppercase dark:text-[#DFBF7A]">
            {heroItem.accessionNo}
          </span>
          <button
            type="button"
            onClick={() => onOpenDetail(heroItem)}
            className="truncate font-editorial text-[15px] font-semibold text-[#242221] hover:opacity-75 cursor-pointer dark:text-[#F3EFE6] dark:hover:text-[#F0D28D]"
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
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E2DD] bg-[#F6F5F2] px-2.5 text-xs font-medium text-[#242221] hover:border-[#CFCBC4] cursor-pointer dark:border-[#3A332B] dark:bg-[#231F1A] dark:text-[#D5CEC2]"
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

  const excerptQuote = heroItem.quote?.trim();
  const excerptNote = heroItem.notes?.trim() || heroItem.summary?.trim();
  const displayCoverUrl = primaryResolved.coverUrl || heroItem.coverUrl;
  const dateStampLabel = [dateStamp.monthDay, dateStamp.weekdayLabel]
    .filter(Boolean)
    .join(' · ');
  const heroSubtitleLine =
    primaryResolved.subtitle ||
    heroItem.originalTitle ||
    (heroItem.category === 'character' && heroItem.relatedWorkTitle
      ? `出自《${heroItem.relatedWorkTitle}》`
      : [heroItem.year, heroMeta.categoryLabel].filter(Boolean).join(' · '));

  return (
    <section
      aria-label="首页主展卡"
      data-testid="collector-spotlight-section"
      className="relative"
    >
      {/* Mobile Physical Collectible Card Hero (< md): Sits directly on cream paper, zero outer boxes */}
      <div className="flex flex-col items-center pt-1 md:hidden" data-testid="mobile-hero-showcase">
        <article
          data-testid="mobile-hero-card"
          onClick={() => onOpenDetail(heroItem)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenDetail(heroItem);
            }
          }}
          aria-label={`翻看藏卡《${heroItem.title}》卡背档案`}
          className="hero-collector-card group relative w-[230px] overflow-hidden cursor-pointer select-none"
        >
          {/* Portrait / Artwork inside 6px graphite border + 1px low-saturation champagne-gold inner hairline & 4 short corner ticks */}
          <div className="hero-collector-photo-well h-[260px] w-full">
            <ArchivalImage
              src={displayCoverUrl}
              alt={`${heroItem.title}封面`}
              category={heroItem.category}
              title={heroItem.title}
              className="h-full w-full"
              objectPositionClassName={
                heroItem.category === 'film'
                  ? 'object-center'
                  : 'object-[50%_20%]'
              }
            />

            {/* Four short stamped champagne-gold corner ticks */}
            <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-tl" />
            <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-tr" />
            <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-bl" />
            <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-br" />

            {/* Subtle top edge scrim solely for micro-engraved corner numerals without tinting photo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 z-10 h-8 bg-gradient-to-b from-black/38 to-transparent"
            />

            {/* Micro-engraved accession numeral (top-left) + tiny hot-stamped SR seal (top-right) */}
            <div className="pointer-events-none absolute inset-x-2 top-[7px] z-[15] flex items-center justify-between">
              <span className="hero-collector-code">
                {heroItem.accessionNo}
              </span>
              <span className="hero-collector-rarity-seal">
                {heroMeta.rarityCode}
              </span>
            </div>
          </div>

          {/* Integrated Matte Graphite Nameplate seamlessly connected to the 6px card border */}
          <div className="hero-collector-nameplate flex flex-col items-center justify-center text-center">
            <h1 className="w-full truncate font-editorial text-[16px] font-semibold leading-[1.28] tracking-[0.03em] text-[#F3EFE8]">
              {primaryResolved.title || heroItem.title}
            </h1>
            {heroSubtitleLine && (
              <p className="mt-0.5 w-full truncate text-[10px] tracking-[0.06em] text-[#A89C84]">
                {heroSubtitleLine}
              </p>
            )}
          </div>
        </article>

        {/* Prominent Primary Actions (翻看卡背 + 换一张) + Quiet 更多 Menu */}
        <div className="mt-3.5 flex w-full max-w-[292px] items-center justify-center gap-2">
          <button
            type="button"
            data-testid="mobile-hero-flip-btn"
            onClick={() => onOpenDetail(heroItem)}
            className="inline-flex h-[42px] flex-1 items-center justify-center rounded-[10px] bg-[#8E2825] px-5 text-[13.5px] font-medium tracking-[0.08em] text-[#FFFDFC] shadow-[0_2px_8px_-4px_rgba(0,0,0,0.22)] transition-all active:scale-[0.98] hover:bg-[#741F1D] cursor-pointer dark:bg-[#9E2B22] dark:hover:bg-[#B2342A]"
          >
            翻看卡背
          </button>

          {items.length > 1 && (
            <button
              type="button"
              data-testid="mobile-shuffle-spotlight-btn"
              onClick={handleShuffle}
              className="inline-flex h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-[10px] border border-[#E5E2DD] bg-[#FFFDFC] px-4 text-[13px] font-medium text-[#242221] transition-colors active:scale-[0.98] hover:border-[#CFCBC4] cursor-pointer dark:border-[#393229] dark:bg-[#1E1A16] dark:text-[#ECE5D9] dark:hover:border-[#E4C37A]"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#A9A093]" aria-hidden="true" />
              <span>换一张</span>
            </button>
          )}

          {/* Quiet 更多 trigger preserving all remaining actions */}
          <div ref={mobileMoreRef} className="relative shrink-0">
            <button
              type="button"
              data-testid="mobile-hero-more-btn"
              aria-haspopup="menu"
              aria-expanded={mobileMoreOpen}
              aria-label="更多主展卡操作"
              onClick={() => setMobileMoreOpen((v) => !v)}
              className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-[10px] border border-[#E5E2DD] bg-[#FFFDFC] text-[#6C6763] transition-colors active:scale-[0.96] hover:border-[#CFCBC4] hover:text-[#242221] cursor-pointer dark:border-[#342E26] dark:bg-[#1C1814] dark:text-[#A9A093] dark:hover:text-[#F3EFE6]"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>

            {mobileMoreOpen && (
              <div
                role="menu"
                data-testid="mobile-hero-more-menu"
                className="absolute right-0 top-[48px] z-30 w-[164px] overflow-hidden rounded-xl border border-[#E5E2DD] bg-[#FFFDFC] py-1 shadow-[0_12px_28px_-14px_rgba(0,0,0,0.16)] dark:border-[#393228] dark:bg-[#1E1A16]"
              >
                <button
                  type="button"
                  role="menuitem"
                  data-testid="mobile-checkin-btn"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    void onCheckInToday();
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-[12.5px] text-[#242221] transition-colors hover:bg-[#F6F5F2] cursor-pointer dark:text-[#EFE9DE] dark:hover:bg-[#28231D]"
                >
                  <span className="inline-flex items-center gap-2">
                    {checkedInToday ? (
                      <Check className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#E4C37A]" aria-hidden="true" />
                    ) : (
                      <CalendarCheck2 className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#F28C7B]" aria-hidden="true" />
                    )}
                    <span>{checkedInToday ? '今日已印' : '巡馆盖章'}</span>
                  </span>
                  {streakStats.currentStreak > 0 && (
                    <span className="font-mono text-[10.5px] text-[#6C6763] tabular-nums">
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
                  className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-[12.5px] text-[#242221] transition-colors hover:bg-[#F6F5F2] cursor-pointer dark:text-[#EFE9DE] dark:hover:bg-[#28231D]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#E4C37A]" aria-hidden="true" />
                  <span>赏析实体藏卡</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    onOpenShowcaseCustomizer('primary');
                  }}
                  className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-[12.5px] text-[#242221] transition-colors hover:bg-[#F6F5F2] cursor-pointer dark:text-[#EFE9DE] dark:hover:bg-[#28231D]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#A39A8C]" aria-hidden="true" />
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
                    className="flex w-full items-center gap-2 border-t border-[#E5E2DD] px-3.5 py-2.5 text-left text-[12.5px] text-[#6C6763] transition-colors hover:bg-[#F6F5F2] cursor-pointer dark:border-[#2E2821] dark:text-[#A39A8C] dark:hover:bg-[#28231D]"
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

      {/* Desktop Hero Showcase Plaque (md+) */}
      <div
        data-testid="daily-spotlight-card"
        onPointerMove={handlePlaquePointerMove}
        onPointerLeave={handlePlaquePointerLeave}
        className="spotlight-hero-plaque relative hidden overflow-hidden rounded-2xl border border-[#E5E2DD] bg-[#FFFDFC] p-6 shadow-[0_2px_10px_-6px_rgba(0,0,0,0.05)] md:block dark:border-[#372F25] dark:bg-gradient-to-br dark:from-[#211C16] dark:via-[#1A1612] dark:to-[#15120F]"
      >
        {/* Dark-mode only inner double hairline so light paper stays crisp and unyellowed */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[6px] hidden rounded-[12px] border border-[#E4C37A]/16 dark:block"
        />

        {/* Top Exhibition Ribbon */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2DD] pb-3 dark:border-[#2F2821]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#6C6763] uppercase dark:text-[#E8C574]">
              <Crown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{exhibitionHeadline}</span>
            </span>
            {dateStampLabel && (
              <>
                <span
                  aria-hidden="true"
                  className="hidden h-3 w-px bg-[#E5E2DD] sm:inline-block dark:bg-[#3A3229]"
                />
                <span className="hidden font-mono text-[11px] text-[#6C6763] tabular-nums sm:inline dark:text-[#9E9587]">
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
                  ? 'border border-[#E5E2DD] bg-[#F6F5F2] text-[#6C6763] dark:border-[#534329] dark:bg-[#272015] dark:text-[#EAC97F]'
                  : 'border border-[#E5E2DD] bg-[#FFFDFC] text-[#242221] hover:border-[#CFCBC4] dark:border-[#6B3229] dark:bg-[#2F1814] dark:text-[#F28C7B]'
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
                  <CalendarCheck2 className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#F28C7B]" aria-hidden="true" />
                  <span>巡馆盖章</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="customize-showcase-btn"
              onClick={() => onOpenShowcaseCustomizer('primary')}
              title="自定义主展卡"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E2DD] bg-[#FFFDFC] px-2.5 text-[11.5px] font-medium text-[#6C6763] transition-colors hover:border-[#CFCBC4] hover:text-[#242221] cursor-pointer dark:border-[#373028] dark:bg-[#1E1A16] dark:text-[#C4BCB0] dark:hover:border-[#E4C37A] dark:hover:text-[#F3EFE6]"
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
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[#6C6763] transition-colors hover:border-[#E5E2DD] hover:bg-[#F6F5F2] hover:text-[#242221] cursor-pointer dark:text-[#988F82] dark:hover:border-[#373028] dark:hover:bg-[#1E1A16] dark:hover:text-[#F3EFE6]"
              >
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Hero Showcase Body: Framed Collector Card + Curatorial Plaque + Quiet Museum Ledger */}
        <div className="relative z-10 mt-4 grid grid-cols-1 items-center gap-5 md:grid-cols-12 md:gap-7">
          {/* Left: Physical Collector Card Mount (6px Graphite Frame + 1px Champagne-Gold Inner Hairline + 4 Short Corner Ticks) */}
          <div className="flex justify-center md:col-span-4 lg:col-span-3">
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
              className="hero-collector-card group w-[178px] shrink-0 overflow-hidden cursor-pointer select-none sm:w-[196px] md:w-full md:max-w-[224px]"
            >
              {/* Poster Frame (Original True Colors, 1px Champagne-Gold Inner Line + 4 Short Corner Ticks) */}
              <div className="hero-collector-photo-well aspect-[2/3] w-full">
                <ArchivalImage
                  src={displayCoverUrl}
                  alt={`${heroItem.title}封面`}
                  category={heroItem.category}
                  title={heroItem.title}
                  className="h-full w-full"
                  imgClassName="transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-tl" />
                <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-tr" />
                <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-bl" />
                <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-br" />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 z-10 h-8 bg-gradient-to-b from-black/38 to-transparent"
                />
                <div className="pointer-events-none absolute inset-x-2 top-[7px] z-[15] flex items-center justify-between">
                  <span className="hero-collector-code">
                    {heroItem.accessionNo}
                  </span>
                  <span className="hero-collector-rarity-seal">
                    {heroMeta.rarityCode}
                  </span>
                </div>
                {heroItem.status === 'favorite' && (
                  <span className="absolute bottom-2 left-2 z-[15] inline-flex items-center gap-1 rounded-[3px] bg-black/62 px-1.5 py-0.5 text-[9.5px] font-medium text-[#F3EFE8] backdrop-blur-xs">
                    <Heart className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                    挚爱
                  </span>
                )}
              </div>

              {/* Integrated Matte Graphite Nameplate */}
              <div className="hero-collector-nameplate flex flex-col items-center justify-center text-center">
                <p className="w-full truncate font-editorial text-[14px] font-semibold leading-[1.28] tracking-[0.03em] text-[#F3EFE8]">
                  {primaryResolved.title || heroItem.title}
                </p>
                {heroSubtitleLine && (
                  <p className="mt-0.5 w-full truncate text-[9.5px] tracking-[0.06em] text-[#A89C84]">
                    {heroSubtitleLine}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Center / Right: Curatorial Title, Metadata, Quote/Note, Actions */}
          <div className="flex flex-col justify-between md:col-span-8 lg:col-span-6">
            <div>
              {/* Stamps & Metadata Strip */}
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`collectible-stamp ${
                    heroMeta.archetype === 'favorite'
                      ? 'collectible-stamp-favorite'
                      : 'collectible-stamp-masterpiece'
                  }`}
                >
                  {heroMeta.archetypeLabel}
                </span>
                <span className="collectible-stamp collectible-stamp-neutral">
                  {getStatusLabel(heroItem.status, heroItem.category)}
                </span>
                {heroItem.rating > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono text-[12px] font-semibold text-[#242221] tabular-nums dark:text-[#F0D28D]">
                    <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>{heroItem.rating}.0</span>
                  </span>
                )}
                {heroItem.year && (
                  <span className="font-mono text-[12px] text-[#6C6763] tabular-nums dark:text-[#A39A8C]">
                    {heroItem.year}
                    {heroItem.region ? ` · ${heroItem.region}` : ''}
                  </span>
                )}
              </div>

              {/* Display Title */}
              <h1 className="mt-2.5 font-editorial text-[26px] font-semibold leading-[1.2] tracking-[-0.02em] text-[#242221] sm:text-[32px] dark:text-[#FAF6EE]">
                <button
                  type="button"
                  onClick={() => onOpenDetail(heroItem)}
                  className="text-left transition-opacity hover:opacity-75 cursor-pointer dark:hover:text-[#F0D28D]"
                >
                  {primaryResolved.title || heroItem.title}
                </button>
              </h1>

              {(primaryResolved.subtitle || heroItem.originalTitle) && (
                <p className="mt-1 truncate text-xs tracking-[0.04em] text-[#6C6763] italic dark:text-[#9D9486]">
                  {primaryResolved.subtitle || heroItem.originalTitle}
                </p>
              )}

              {/* Quote or Personal Review Slip */}
              {excerptQuote ? (
                <blockquote className="mt-4 rounded-xl border border-[#E5E2DD] bg-[#F6F5F2] px-4 py-3 text-[14.5px] leading-[1.7] text-[#242221] dark:border-[#332C24] dark:bg-[#1A1612]/90 dark:text-[#ECE5D9]">
                  <span className="mb-1 flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] text-[#6C6763] uppercase dark:text-[#D9B66B]">
                    <Quote className="h-3 w-3" aria-hidden="true" />
                    <span>经典台词摘录</span>
                  </span>
                  <span className="font-editorial">“{excerptQuote}”</span>
                </blockquote>
              ) : excerptNote ? (
                <p className="mt-3.5 line-clamp-3 text-[14px] leading-[1.75] text-[#6C6763] dark:text-[#CCC4B8]">
                  {excerptNote}
                </p>
              ) : (
                <p className="mt-3.5 text-[13.5px] leading-relaxed text-[#6C6763] dark:text-[#9D9486]">
                  {primaryResolved.quote ||
                    '已归入私人光影卡册 · 打开卡背档案可补全观影手记、经典台词与票根记录。'}
                </p>
              )}

              {/* Belonging Album Set Link */}
              {heroAlbums.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#6C6763] dark:text-[#DFBF7A]">
                  <BookOpen className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                  <span>收录于专题册：</span>
                  {heroAlbums.slice(0, 2).map((alb) => (
                    <button
                      key={alb.id}
                      type="button"
                      onClick={() => onSelectAlbum(alb.id)}
                      className="font-medium text-[#242221] underline decoration-[#E5E2DD] underline-offset-4 hover:decoration-[#242221] cursor-pointer dark:text-[#DFBF7A] dark:decoration-[#6B5733] dark:hover:text-[#F5DC9B]"
                    >
                      《{alb.name}》({alb.collectedCount}/{alb.targetCount})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Action Bar */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenDetail(heroItem)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#8E2825] px-4 text-[13px] font-medium text-[#FFFDFC] transition-colors hover:bg-[#741F1D] cursor-pointer dark:bg-[#E4C37A] dark:text-[#15120F] dark:hover:bg-[#F3D792]"
              >
                <span>翻看卡背档案</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenCardModal(heroItem)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E5E2DD] bg-[#FFFDFC] px-3.5 text-[13px] font-medium text-[#242221] transition-colors hover:border-[#CFCBC4] cursor-pointer dark:border-[#3D352B] dark:bg-[#221D17] dark:text-[#EBE4D8] dark:hover:border-[#E4C37A] dark:hover:text-[#F3D792]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#E4C37A]" aria-hidden="true" />
                <span>赏析实体藏卡</span>
              </button>

              {items.length > 1 && (
                <button
                  type="button"
                  data-testid="shuffle-spotlight-btn"
                  onClick={handleShuffle}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-transparent px-3 text-[12.5px] font-medium text-[#6C6763] transition-colors hover:border-[#E5E2DD] hover:bg-[#F6F5F2] hover:text-[#242221] cursor-pointer dark:text-[#A9A093] dark:hover:border-[#373028] dark:hover:bg-[#1F1B16] dark:hover:text-[#F3EFE6]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>换一件</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Column (lg+): Private Museum Ledger Plaque */}
          <aside className="hidden lg:col-span-3 lg:flex lg:flex-col lg:justify-between lg:self-stretch lg:rounded-xl lg:border lg:border-[#E5E2DD] lg:bg-[#F6F5F2] lg:p-4 dark:lg:border-[#312A22] dark:lg:bg-[#191511]/85">
            <div>
              <div className="flex items-center justify-between border-b border-[#E5E2DD] pb-2.5 dark:border-[#2C261F]">
                <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#6C6763] uppercase dark:text-[#A69B8B]">
                  CURATOR LEDGER
                </span>
                <button
                  type="button"
                  onClick={onJumpToProfile}
                  className="text-[11px] font-medium text-[#6C6763] hover:text-[#242221] cursor-pointer dark:text-[#E4C37A]"
                >
                  馆主档案 →
                </button>
              </div>

              <div className="mt-3">
                <p className="font-editorial text-[16px] font-semibold text-[#242221] dark:text-[#F4EFE6]">
                  {rank.title}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#6C6763] tabular-nums dark:text-[#9F9688]">
                  Lv.{rank.level} · 典藏分 {rank.points}
                </p>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#E5E2DD] pt-3.5 dark:border-[#2C261F]">
                <div>
                  <dt className="text-[11px] text-[#6C6763] dark:text-[#9A9184]">
                    在册藏卡
                  </dt>
                  <dd className="mt-0.5 font-mono text-[19px] font-semibold text-[#242221] tabular-nums dark:text-[#F4EFE6]">
                    {items.length}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#6C6763] dark:text-[#9A9184]">
                    鎏金挚爱
                  </dt>
                  <dd className="mt-0.5 font-mono text-[19px] font-semibold text-[#242221] tabular-nums dark:text-[#E8C574]">
                    {favoriteCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#6C6763] dark:text-[#9A9184]">
                    已齐专题册
                  </dt>
                  <dd className="mt-0.5 font-mono text-[16px] font-semibold text-[#242221] tabular-nums dark:text-[#84BEB3]">
                    {completedAlbumsCount}
                    <span className="text-[11px] font-normal text-[#6C6763]">
                      /{collector.albums.length}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#6C6763] dark:text-[#9A9184]">
                    连续巡馆
                  </dt>
                  <dd className="mt-0.5 font-mono text-[16px] font-semibold text-[#242221] tabular-nums dark:text-[#F09A8A]">
                    {streakStats.currentStreak}
                    <span className="ml-0.5 font-sans text-[11px] font-normal text-[#6C6763]">
                      天
                    </span>
                  </dd>
                </div>
              </dl>
            </div>

            <button
              type="button"
              onClick={onTriggerRandomEncounter}
              className="mt-4 flex w-full items-center justify-between rounded-lg border border-[#E5E2DD] bg-[#FFFDFC] px-3 py-2 text-xs font-medium text-[#242221] transition-colors hover:border-[#CFCBC4] cursor-pointer dark:border-[#342D25] dark:bg-[#221D17] dark:text-[#D5CEC2] dark:hover:border-[#E4C37A] dark:hover:text-[#F0D28D]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Dices className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#E4C37A]" aria-hidden="true" />
                <span>随机抽取一张藏卡</span>
              </span>
              <Award className="h-3.5 w-3.5 text-[#6C6763] opacity-70" aria-hidden="true" />
            </button>
          </aside>
        </div>
      </div>
    </section>
  );
}
