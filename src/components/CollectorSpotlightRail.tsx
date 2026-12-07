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
  formatHeroCardNumber,
  formatSpotlightDateStamp,
  normalizeShowcaseConfig,
  resolvePrimaryShowcase,
} from '../utils/showcase';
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
  const heroCardNumber = formatHeroCardNumber(heroItem.accessionNo);

  return (
    <section
      aria-label="首页主展卡"
      data-testid="collector-spotlight-section"
      className="relative"
    >
      {/* Mobile Dreamy Otome Starlight-Pearl Exhibition Stage (< md) — Dominant Visual Centerpiece */}
      <div
        className="hero-dream-stage relative px-4 pb-5 pt-3.5 md:hidden"
        data-testid="mobile-hero-showcase"
      >
        {/* Clipped Ethereal Pastel Aurora & Four-Point Starlight Filigree Frame Layer */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[21px]"
        >
          {/* Whisper-soft photo-adaptive pastel tint */}
          {displayCoverUrl && (
            <img
              src={displayCoverUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full scale-125 object-cover opacity-[0.12] blur-[38px] saturate-[1.2] dark:opacity-[0.24]"
            />
          )}

          {/* Luminous sakura-blush, wisteria-lavender & champagne-starlight aurora veil */}
          <div
            className="absolute inset-0 dark:hidden"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 72% 52% at 50% 34%, rgba(255, 255, 255, 0.72) 0%, transparent 72%), radial-gradient(ellipse 68% 68% at 14% 12%, rgba(255, 198, 226, 0.42) 0%, transparent 64%), radial-gradient(ellipse 66% 68% at 88% 16%, rgba(208, 196, 255, 0.42) 0%, transparent 64%), radial-gradient(ellipse 76% 52% at 50% 94%, rgba(255, 232, 210, 0.44) 0%, transparent 70%)',
            }}
          />
          <div
            className="absolute inset-0 hidden dark:block"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 64% 48% at 50% 34%, rgba(242, 200, 152, 0.14) 0%, transparent 70%), radial-gradient(ellipse 68% 68% at 14% 12%, rgba(226, 134, 188, 0.28) 0%, transparent 64%), radial-gradient(ellipse 66% 68% at 88% 16%, rgba(154, 132, 236, 0.30) 0%, transparent 64%), radial-gradient(ellipse 72% 56% at 50% 94%, rgba(242, 198, 168, 0.16) 0%, transparent 68%)',
            }}
          />

          {/* Fine inner champagne-gold & rose filigree border */}
          <div className="absolute inset-[5px] rounded-[16px] border border-[#E0B88C]/55 dark:border-[#ECC87E]/28" />

          {/* European Baroque Gilded Corner Filigree */}
          <RoyalFiligreeCorners variant="gold" size="sm" insetClassName="inset-[5px]" />
        </div>

        {/* Top Exhibition Kicker + Quiet More Menu */}
        <div className="relative z-20 flex items-center justify-between gap-2 px-1">
          <div
            data-testid="mobile-hero-caption"
            className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium tracking-[0.08em] text-[#8A5F8A] select-none dark:text-[#E5C6E2]"
          >
            <RoyalCrownEmblem size={12} className="shrink-0 text-[#CFA052] dark:text-[#F4D284]" />
            <span className="truncate">今日主展</span>
            {heroCardNumber && (
              <>
                <span aria-hidden="true" className="text-[#C785A7] dark:text-[#E6B2D4]">
                  ·
                </span>
                <span className="shrink-0 font-mono text-[11px] font-semibold tracking-[0.04em] text-[#B44A7C] tabular-nums dark:text-[#FCDDF0]">
                  No.{heroCardNumber}
                </span>
              </>
            )}
          </div>

          {/* Quiet 更多 trigger preserving all remaining actions */}
          <div ref={mobileMoreRef} className="relative -mr-1 shrink-0">
            <button
              type="button"
              data-testid="mobile-hero-more-btn"
              aria-haspopup="menu"
              aria-expanded={mobileMoreOpen}
              aria-label="更多主展卡操作"
              onClick={() => setMobileMoreOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#8D6C90] transition-colors active:scale-[0.95] hover:bg-[#F3E2F2]/70 hover:text-[#3B283E] cursor-pointer dark:text-[#CBB5D8] dark:hover:bg-white/[0.08] dark:hover:text-[#FAF4FC]"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>

            {mobileMoreOpen && (
              <div
                role="menu"
                data-testid="mobile-hero-more-menu"
                className="absolute right-0 top-[38px] z-30 w-[164px] overflow-hidden rounded-xl border border-[#EAD4E8] bg-[#FFFBFD]/96 py-1 shadow-[0_14px_30px_-10px_rgba(148,88,148,0.28)] backdrop-blur-md dark:border-[#493A68] dark:bg-[#241C38]/96 dark:shadow-[0_14px_30px_-10px_rgba(8,4,20,0.75)]"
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

        {/* Centered Hero Portrait Card + Editorial Plaque */}
        <div className="relative z-10 mt-2 flex flex-col items-center text-center">
          {/* Centerpiece Framed Portrait Card — Tight 2:3 mount with zero excess gap */}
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
            className="hero-collector-card hero-collector-card-dream group relative w-[198px] min-[390px]:w-[214px] shrink-0 overflow-hidden !p-[6px] cursor-pointer select-none"
          >
            <div className="hero-collector-photo-well aspect-[2/3] w-full">
              <ArchivalImage
                src={displayCoverUrl}
                alt={`${heroItem.title}封面`}
                category={heroItem.category}
                title={heroItem.title}
                className="h-full w-full"
                objectPositionClassName={
                  heroItem.category === 'film'
                    ? 'object-center'
                    : 'object-[50%_18%]'
                }
              />

              {/* Four delicate pearl-rose corner ticks */}
              <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-tl" />
              <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-tr" />
              <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-bl" />
              <span aria-hidden="true" className="hero-collector-corner hero-collector-corner-br" />

              {/* Whisper-soft top edge scrim for micro-engraved corner numerals */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 z-10 h-9 bg-gradient-to-b from-[#3B2240]/45 to-transparent"
              />

              {/* Micro-engraved accession numeral (top-left) + frosted pearl-rose rarity crest (top-right) */}
              <div className="pointer-events-none absolute inset-x-2 top-[7px] z-[15] flex items-center justify-between gap-1">
                <span className="hero-collector-code">
                  {heroItem.accessionNo}
                </span>
                <span className="hero-collector-rarity-seal">
                  {heroMeta.rarityCode}
                </span>
              </div>

              {heroItem.status === 'favorite' && (
                <span className="pointer-events-none absolute bottom-2 left-2 z-[15] inline-flex items-center gap-0.5 rounded-[4px] bg-[#2C1636]/72 px-1.5 py-0.5 text-[9.5px] font-medium text-[#FDF6F9] backdrop-blur-xs">
                  <Heart className="h-2.5 w-2.5 fill-current text-[#F8A8CE]" aria-hidden="true" />
                  <span>挚爱</span>
                </span>
              )}
            </div>
          </article>

          {/* Editorial Title, Subtitle & Clean Unboxed Metadata */}
          <div className="mt-3.5 w-full max-w-[300px] px-1">
            <h1 className="line-clamp-2 font-editorial text-[21px] min-[390px]:text-[22px] font-semibold leading-[1.24] tracking-[0.015em] text-[#3B2640] dark:text-[#FAF4FC]">
              <button
                type="button"
                onClick={() => onOpenDetail(heroItem)}
                className="transition-opacity active:opacity-75 cursor-pointer"
              >
                {primaryResolved.title || heroItem.title}
              </button>
            </h1>

            {heroSubtitleLine && (
              <p className="mt-0.5 truncate text-[12px] tracking-[0.04em] text-[#8E6F92] dark:text-[#C8B2D6]">
                {heroSubtitleLine}
              </p>
            )}

            {/* Clean Unboxed Metadata Line (Zero Pill Clutter) */}
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-[#8B6A90] dark:text-[#C4B0D6]">
              <span>{heroMeta.categoryLabel}</span>
              <span aria-hidden="true" className="text-[#CAAAC8] dark:text-[#66548A]">
                ·
              </span>
              <span
                className={
                  heroItem.status === 'favorite'
                    ? 'font-medium text-[#BD4E82] dark:text-[#F6B4D6]'
                    : ''
                }
              >
                {getStatusLabel(heroItem.status, heroItem.category)}
              </span>
              {heroItem.year && (
                <>
                  <span aria-hidden="true" className="text-[#CAAAC8] dark:text-[#66548A]">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">{heroItem.year}</span>
                </>
              )}
              {heroItem.rating > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#CAAAC8] dark:text-[#66548A]">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-mono font-semibold text-[#9B6B22] tabular-nums dark:text-[#F5D68E]">
                    <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>{heroItem.rating}.0</span>
                  </span>
                </>
              )}
            </div>

            {/* Quiet Single-Line Excerpt or Album Whisper */}
            {excerptQuote ? (
              <p className="mt-2 line-clamp-1 font-editorial text-[12px] leading-[1.55] text-[#664A6C] dark:text-[#DFCEE8]">
                “{excerptQuote}”
              </p>
            ) : excerptNote ? (
              <p className="mt-2 line-clamp-1 text-[12px] leading-[1.5] text-[#7A5E82] dark:text-[#C4B0D6]">
                {excerptNote}
              </p>
            ) : heroAlbums.length > 0 ? (
              <p className="mt-2 truncate text-[11.5px] text-[#8E6F94] dark:text-[#C4B0D6]">
                收录于《{heroAlbums[0].name}》
              </p>
            ) : null}
          </div>

          {/* Primary + Secondary Controls */}
          <div className="mt-4 flex items-center justify-center gap-2.5">
            <button
              type="button"
              data-testid="mobile-hero-flip-btn"
              onClick={() => onOpenDetail(heroItem)}
              className="hero-dream-cta inline-flex h-10 min-w-[126px] items-center justify-center rounded-xl px-5 text-[13px] font-semibold tracking-[0.06em] whitespace-nowrap cursor-pointer"
            >
              翻看卡背
            </button>

            {items.length > 1 && (
              <button
                type="button"
                data-testid="mobile-shuffle-spotlight-btn"
                onClick={handleShuffle}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E8D2E8] bg-[#FFFBFD]/90 px-4 text-[12.5px] font-medium text-[#6F4E72] whitespace-nowrap transition-colors active:scale-[0.97] hover:border-[#D69AC7] hover:text-[#B44A7C] cursor-pointer dark:border-[#493A68] dark:bg-[#271F3D]/85 dark:text-[#E5D4EC] dark:hover:text-[#FCDDF0]"
              >
                <RefreshCw className="h-[13.5px] w-[13.5px] text-[#C65B8D] dark:text-[#F2A6CA]" aria-hidden="true" />
                <span>换一张</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Desktop Dreamy Otome × European Royal Court Hero Showcase Plaque (md+) */}
      <div
        data-testid="daily-spotlight-card"
        onPointerMove={handlePlaquePointerMove}
        onPointerLeave={handlePlaquePointerLeave}
        className="spotlight-hero-plaque royal-court-card relative hidden overflow-hidden p-6 md:block lg:p-7"
      >
        {/* Delicate champagne-gold inner filigree frame & baroque corners */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[6px] rounded-[14px] border border-[#E2BE92]/45 dark:border-[#ECC87E]/22"
        />
        <RoyalFiligreeCorners variant="gold" size="md" insetClassName="inset-[6px]" />

        {/* Top Exhibition Ribbon */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE0EE] pb-3 dark:border-[#3D3158]">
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
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#EBD6EA] bg-[#FFFBFD] px-2.5 text-[11.5px] font-medium text-[#7D5F84] transition-colors hover:border-[#D69AC7] hover:text-[#3B2640] cursor-pointer dark:border-[#493A68] dark:bg-[#251D39] dark:text-[#CDBBDD] dark:hover:border-[#ECC87E] dark:hover:text-[#FAF4FC]"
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

        {/* Hero Showcase Body: Larger Framed Collector Card + Dominant Curatorial Plaque + Quiet Museum Ledger */}
        <div className="relative z-10 mt-5 grid grid-cols-1 items-center gap-6 md:grid-cols-12 lg:gap-8">
          {/* Left: Commanding Physical Collector Card Mount */}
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
              className="hero-collector-card hero-collector-card-dream group w-[196px] shrink-0 overflow-hidden cursor-pointer select-none md:w-full md:max-w-[244px]"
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

              {/* Integrated Pearlescent Nameplate */}
              <div className="hero-collector-nameplate flex flex-col items-center justify-center text-center">
                <p className="w-full truncate font-editorial text-[14px] font-semibold leading-[1.28] tracking-[0.03em] text-[#3B283E] dark:text-[#FAF4FC]">
                  {primaryResolved.title || heroItem.title}
                </p>
                {heroSubtitleLine && (
                  <p className="mt-0.5 w-full truncate text-[9.5px] tracking-[0.06em] text-[#967294] dark:text-[#D5BBD8]">
                    {heroSubtitleLine}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Center: Dominant Curatorial Title, Clean Unboxed Metadata, Quote/Note, Actions */}
          <div className="flex flex-col justify-between md:col-span-8 lg:col-span-6">
            <div>
              {/* Clean Unboxed Metadata Line */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#8A6B8E] dark:text-[#C5B2D4]">
                <span
                  className={`font-medium ${
                    heroMeta.archetype === 'favorite'
                      ? 'text-[#BD4E82] dark:text-[#F6B4D6]'
                      : 'text-[#7A509E] dark:text-[#DEC8FA]'
                  }`}
                >
                  {heroMeta.archetypeLabel}
                </span>
                <span aria-hidden="true" className="text-[#D2B6D2] dark:text-[#5B4A78]">
                  ·
                </span>
                <span>{getStatusLabel(heroItem.status, heroItem.category)}</span>
                {heroItem.rating > 0 && (
                  <>
                    <span aria-hidden="true" className="text-[#D2B6D2] dark:text-[#5B4A78]">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#9B6B22] tabular-nums dark:text-[#F0D28D]">
                      <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span>{heroItem.rating}.0</span>
                    </span>
                  </>
                )}
                {heroItem.year && (
                  <>
                    <span aria-hidden="true" className="text-[#D2B6D2] dark:text-[#5B4A78]">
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
              <h1 className="mt-2 font-editorial text-[28px] font-semibold leading-[1.18] tracking-[-0.02em] text-[#3B2640] lg:text-[34px] dark:text-[#FAF4FC]">
                <button
                  type="button"
                  onClick={() => onOpenDetail(heroItem)}
                  className="text-left transition-opacity hover:opacity-75 cursor-pointer dark:hover:text-[#F5D68E]"
                >
                  {primaryResolved.title || heroItem.title}
                </button>
              </h1>

              {(primaryResolved.subtitle || heroItem.originalTitle) && (
                <p className="mt-1 truncate text-[13px] tracking-[0.04em] text-[#8A6B8E] italic dark:text-[#BBA7CE]">
                  {primaryResolved.subtitle || heroItem.originalTitle}
                </p>
              )}

              {/* Quote or Personal Review Slip */}
              {excerptQuote ? (
                <blockquote className="mt-4 rounded-xl border border-[#ECD6EA] bg-[#FCF6FC]/90 px-4 py-3 text-[14.5px] leading-[1.7] text-[#3B2640] dark:border-[#443562] dark:bg-[#241B38]/90 dark:text-[#F2E6F8]">
                  <span className="mb-1 flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] text-[#9A6E26] uppercase dark:text-[#F4D284]">
                    <Quote className="h-3 w-3" aria-hidden="true" />
                    <span>经典台词摘录</span>
                  </span>
                  <span className="font-editorial">“{excerptQuote}”</span>
                </blockquote>
              ) : excerptNote ? (
                <p className="mt-4 line-clamp-3 text-[14.5px] leading-[1.75] text-[#6E5476] dark:text-[#CBBAD8]">
                  {excerptNote}
                </p>
              ) : (
                <p className="mt-4 text-[13.5px] leading-relaxed text-[#7A5E82] dark:text-[#BBA7CE]">
                  {primaryResolved.quote ||
                    '已归入私人光影宫廷卡册 · 打开卡背档案可补全观影手记、经典台词与票根记录。'}
                </p>
              )}

              {/* Belonging Album Set Link */}
              {heroAlbums.length > 0 && (
                <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-[#8E6F94] dark:text-[#F4D284]">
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
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-4 text-[13px] font-medium text-[#3B283E] transition-colors hover:border-[#D6A6CF] cursor-pointer dark:border-[#493A68] dark:bg-[#271F3D] dark:text-[#F2E6F8] dark:hover:border-[#E8B2D8]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#C25686] dark:text-[#F2A6CA]" aria-hidden="true" />
                <span>赏析实体藏卡</span>
              </button>

              {items.length > 1 && (
                <button
                  type="button"
                  data-testid="shuffle-spotlight-btn"
                  onClick={handleShuffle}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-transparent px-3 text-[12.5px] font-medium text-[#7A5F7D] transition-colors hover:border-[#ECD9EA] hover:bg-[#FAF2FA] hover:text-[#3B283E] cursor-pointer dark:text-[#C5B2D4] dark:hover:border-[#493A68] dark:hover:bg-[#271F3D] dark:hover:text-[#FAF4FC]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>换一件</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Column (lg+): Quiet Royal Court Curator Ledger */}
          <aside className="hidden lg:col-span-3 lg:flex lg:flex-col lg:justify-between lg:self-stretch lg:rounded-xl lg:border lg:border-[#EFE0EE]/90 lg:bg-[#FFFBFD]/65 lg:p-4 dark:lg:border-[#3D3158] dark:lg:bg-[#211936]/70">
            <div>
              <div className="flex items-center justify-between border-b border-[#EFE0EE] pb-2.5 dark:border-[#3D3158]">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold tracking-[0.14em] text-[#9A6E26] uppercase dark:text-[#F4D284]">
                  <RoyalCrownEmblem size={12} className="text-[#CFA052] dark:text-[#F4D284]" />
                  <span>CURATOR</span>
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
