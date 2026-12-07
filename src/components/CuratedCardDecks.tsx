import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Crown,
  Film,
  Heart,
  Quote,
  Sparkles,
  Star,
  UserRound,
  Users,
} from 'lucide-react';
import type {
  ArchiveCategory,
  ArchiveItem,
  CollectorAlbum,
} from '../types/archive';
import { getStatusLabel } from '../utils/archive';
import {
  buildCuratedDecks,
  buildItemAlbumMap,
  pickDefaultCuratedDeckId,
  resolveCollectibleCardMeta,
  type CuratedDeckId,
} from '../utils/cardSystem';
import { ArchivalImage } from './ArchivalImage';

interface CuratedCardDecksProps {
  items: ArchiveItem[];
  albums: CollectorAlbum[];
  heroItemId?: string | null;
  hideHeader?: boolean;
  onSelectItem: (item: ArchiveItem) => void;
  onOpenCardModal?: (item: ArchiveItem) => void;
  onFilterByDeck?: (deckId: CuratedDeckId) => void;
  onJumpToSearch?: (category?: ArchiveCategory) => void;
}

const DECK_ICONS: Record<CuratedDeckId, typeof Heart> = {
  favorites: Crown,
  recent: Sparkles,
  characters: UserRound,
  people: Users,
  quotes: Quote,
};

const MOBILE_DECK_LABELS: Record<CuratedDeckId, string> = {
  favorites: '挚爱',
  recent: '最新收录',
  characters: '角色',
  people: '影人',
  quotes: '金句',
};

function getArchetypeClass(archetype: string, isQuoteDeck: boolean): string {
  if (isQuoteDeck) return 'collectible-archetype-quote';
  switch (archetype) {
    case 'favorite':
      return 'collectible-archetype-favorite';
    case 'character':
      return 'collectible-archetype-character';
    case 'person':
      return 'collectible-archetype-person';
    default:
      return '';
  }
}

export function CuratedCardDecks({
  items,
  albums,
  heroItemId,
  hideHeader = false,
  onSelectItem,
  onOpenCardModal,
  onFilterByDeck,
  onJumpToSearch,
}: CuratedCardDecksProps) {
  const decks = useMemo(
    () => buildCuratedDecks(items, 12, { heroItemId }),
    [items, heroItemId]
  );
  const defaultDeckId = useMemo(() => pickDefaultCuratedDeckId(decks), [decks]);
  const [activeDeckId, setActiveDeckId] = useState<CuratedDeckId>(defaultDeckId);
  const railRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!decks.some((d) => d.id === activeDeckId)) {
      setActiveDeckId(defaultDeckId);
    }
  }, [decks, activeDeckId, defaultDeckId]);

  const albumMap = useMemo(
    () => buildItemAlbumMap(items, albums),
    [items, albums]
  );

  const activeDeck = decks.find((d) => d.id === activeDeckId) ?? decks[0];

  if (items.length === 0 || !activeDeck) return null;

  const scrollRail = (direction: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    const distance = Math.max(240, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  const isQuoteDeck = activeDeck.id === 'quotes';

  return (
    <section
      aria-label="精选卡组"
      data-testid="curated-card-decks-section"
      className={hideHeader ? 'mt-0' : 'mt-5 sm:mt-8'}
    >
      {/* Mobile Compact Header + Tight Non-Clipped Tab Row (< sm) */}
      <div className="sm:hidden">
        {!hideHeader && (
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-editorial text-[17px] font-semibold tracking-[0.02em] text-[#242221] dark:text-[#F4EFE6]">
              精选卡组
            </h2>
            {activeDeck.items.length > 0 && onFilterByDeck && (
              <button
                type="button"
                onClick={() => onFilterByDeck(activeDeck.id)}
                className="inline-flex items-center gap-0.5 text-[11.5px] text-[#6C6763] transition-colors hover:text-[#242221] cursor-pointer dark:text-[#A0978A] dark:hover:text-[#DFBF7A]"
              >
                <span>看全部</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Single-row non-clipped tabs sized to fit 370px cleanly */}
        <div
          role="tablist"
          aria-label="切换精选卡组"
          data-testid="mobile-deck-tablist"
          className="mt-2 flex items-center justify-between border-b border-[#E5E2DD] dark:border-[#2C261F]"
        >
          {decks.map((deck) => {
            const active = deck.id === activeDeck.id;
            return (
              <button
                key={deck.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`curated-deck-tab-${deck.id}`}
                onClick={() => setActiveDeckId(deck.id)}
                className={`relative flex min-h-[34px] items-baseline gap-1 px-1 pb-2 pt-1 text-[12.5px] whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'font-semibold text-[#8E2825] dark:text-[#ECCB81]'
                    : 'font-normal text-[#6C6763] hover:text-[#242221] dark:text-[#9D9487]'
                }`}
              >
                <span>{MOBILE_DECK_LABELS[deck.id]}</span>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active
                      ? 'text-[#8E2825]/85 dark:text-[#ECCB81]/85'
                      : 'text-[#6C6763]/80 dark:text-[#7E766B]'
                  }`}
                >
                  {deck.items.length}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[1px] h-[2px] rounded-full bg-[#8E2825] dark:bg-[#E4C37A]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Section Header + Deck Switcher (sm+) */}
      <div className="hidden flex-col gap-3 sm:flex sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#6C6763] uppercase dark:text-[#D9B66B]">
              CURATED DECKS
            </span>
            <span
              aria-hidden="true"
              className="h-px w-6 bg-[#E5E2DD] dark:bg-[#3A332B]"
            />
          </div>
          <h2 className="mt-0.5 font-editorial text-[22px] font-semibold tracking-[-0.015em] text-[#242221] dark:text-[#F4EFE6]">
            精选卡组
          </h2>
        </div>

        {/* Desktop Deck Tabs */}
        <div
          role="tablist"
          aria-label="切换精选卡组"
          className="deck-scroll-rail -mx-1 flex items-center gap-1 overflow-x-auto px-1 pb-0.5"
        >
          {decks.map((deck) => {
            const active = deck.id === activeDeck.id;
            const Icon = DECK_ICONS[deck.id];
            return (
              <button
                key={deck.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`curated-deck-tab-desktop-${deck.id}`}
                onClick={() => {
                  setActiveDeckId(deck.id);
                  railRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
                }}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'border border-[#8E2825] bg-[#8E2825] text-[#FFFDFC] dark:border-[#E4C37A]/55 dark:bg-[#F3EFE6] dark:text-[#141210]'
                    : 'border border-transparent text-[#6C6763] hover:border-[#E5E2DD] hover:bg-[#FFFDFC] hover:text-[#242221] dark:text-[#A9A093] dark:hover:border-[#322C25] dark:hover:bg-[#1E1A16] dark:hover:text-[#F3EFE6]'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${
                    active ? 'text-[#FFFDFC] dark:text-[#141210]' : 'opacity-75'
                  }`}
                  aria-hidden="true"
                />
                <span>{deck.title}</span>
                <span
                  className={`font-mono text-[10.5px] tabular-nums ${
                    active ? 'opacity-85' : 'text-[#6C6763]/80 dark:text-[#8E8578]'
                  }`}
                >
                  {deck.items.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Active Deck Subheader + Scroll Controls (sm+ only) */}
      <div className="mt-3 hidden items-center justify-between gap-2 border-b border-[#E5E2DD] pb-2.5 sm:flex dark:border-[#2B251F]">
        <p className="truncate text-xs text-[#6C6763] dark:text-[#A0978A]">
          {activeDeck.subtitle}
        </p>
        <div className="flex shrink-0 items-center gap-1.5">
          {activeDeck.items.length > 0 && onFilterByDeck && (
            <button
              type="button"
              onClick={() => onFilterByDeck(activeDeck.id)}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-md px-2 text-[11.5px] font-medium text-[#6C6763] transition-colors hover:bg-[#ECEAE5] hover:text-[#242221] cursor-pointer dark:text-[#DFBF7A] dark:hover:bg-[#252019]"
            >
              <span>在馆藏中筛选</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {activeDeck.items.length > 2 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="向左滑动卡组"
                onClick={() => scrollRail(-1)}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E5E2DD] bg-[#FFFDFC] text-[#6C6763] transition-colors hover:border-[#CFCBC4] hover:text-[#242221] cursor-pointer dark:border-[#342E27] dark:bg-[#1C1814] dark:text-[#C4BCB0] dark:hover:border-[#D4AF6A] dark:hover:text-[#F3EFE6]"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="向右滑动卡组"
                onClick={() => scrollRail(1)}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E5E2DD] bg-[#FFFDFC] text-[#6C6763] transition-colors hover:border-[#CFCBC4] hover:text-[#242221] cursor-pointer dark:border-[#342E27] dark:bg-[#1C1814] dark:text-[#C4BCB0] dark:hover:border-[#D4AF6A] dark:hover:text-[#F3EFE6]"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Empty State */}
      {activeDeck.items.length === 0 ? (
        <div className="mt-3 flex flex-col items-start justify-between gap-2.5 rounded-xl border border-dashed border-[#E5E2DD] bg-[#FFFDFC] px-4 py-3.5 sm:mt-3.5 sm:flex-row sm:items-center sm:py-4 dark:border-[#342E27] dark:bg-[#191612]">
          <div className="flex items-center gap-2.5 text-xs text-[#6C6763] dark:text-[#A49B8E]">
            <Film className="h-4 w-4 shrink-0 text-[#6C6763] dark:text-[#D4AF6A]" aria-hidden="true" />
            <span>{activeDeck.emptyHint}</span>
          </div>
          {onJumpToSearch &&
            (activeDeck.id === 'characters' || activeDeck.id === 'people') && (
              <button
                type="button"
                onClick={() =>
                  onJumpToSearch(
                    activeDeck.id === 'characters' ? 'character' : 'person'
                  )
                }
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg border border-[#E5E2DD] bg-[#FFFDFC] px-3 text-xs font-medium text-[#242221] transition-colors hover:border-[#CFCBC4] cursor-pointer dark:border-[#3B342B] dark:bg-[#221D17] dark:text-[#F3EFE6] dark:hover:border-[#E4C37A]"
              >
                <span>去收录</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
        </div>
      ) : (
        <>
          {/* Mobile Uniform 2-Column Album Card Grid (< sm) */}
          <div
            data-testid={`curated-deck-grid-mobile-${activeDeck.id}`}
            className="mt-3 grid grid-cols-2 gap-3 sm:hidden"
          >
            {activeDeck.items.map((item) => {
              const meta = resolveCollectibleCardMeta(item);
              if (isQuoteDeck) {
                return (
                  <article
                    key={item.id}
                    onClick={() => onSelectItem(item)}
                    data-testid={`curated-deck-card-mobile-${item.id}`}
                    className="foil-album-card flex aspect-[3/4] flex-col justify-between overflow-hidden p-3 cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[9.5px] tracking-[0.08em] text-[#6C6763] tabular-nums dark:text-[#C5AE7E]">
                        {item.accessionNo}
                      </span>
                      <span className="text-[9.5px] font-medium text-[#6C6763] dark:text-[#A89A84]">
                        金句
                      </span>
                    </div>
                    <blockquote className="line-clamp-5 font-editorial text-[13px] leading-[1.65] text-[#242221] dark:text-[#F3ECE1]">
                      “{item.quote}”
                    </blockquote>
                    <div className="border-t border-[#E5E2DD] pt-2 dark:border-[#2F2821]">
                      <p className="truncate font-editorial text-[12.5px] font-semibold text-[#242221] dark:text-[#F4EFE6]">
                        {item.title}
                      </p>
                    </div>
                  </article>
                );
              }

              const cardSubline =
                item.category === 'character' && item.relatedWorkTitle
                  ? item.relatedWorkTitle
                  : item.year || getStatusLabel(item.status, item.category);

              return (
                <article
                  key={item.id}
                  onClick={() => onSelectItem(item)}
                  data-testid={`curated-deck-card-mobile-${item.id}`}
                  className="foil-album-card group flex flex-col overflow-hidden cursor-pointer"
                >
                  {/* Uniform 3:4 full-bleed photo/poster window (original colors) */}
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#EFEDE9] dark:bg-[#221E1A]">
                    <ArchivalImage
                      src={item.coverUrl}
                      alt={`${item.title}封面`}
                      category={item.category}
                      title={item.title}
                      className="h-full w-full"
                      objectPositionClassName={
                        item.category === 'film'
                          ? 'object-center'
                          : 'object-[50%_18%]'
                      }
                    />

                    {/* Minimal top edge scrim strictly for corner numerals */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-9 bg-gradient-to-b from-black/34 to-transparent"
                    />

                    <div className="pointer-events-none absolute inset-x-2 top-1.5 z-10 flex items-center justify-between gap-1">
                      <span className="rounded-[3px] bg-black/48 px-1.5 py-[1px] font-mono text-[9.5px] font-medium tracking-[0.06em] text-[#FFFDFC] tabular-nums backdrop-blur-[2px]">
                        {item.accessionNo}
                      </span>
                      <span className="rounded-[3px] bg-black/48 px-1.5 py-[1px] text-[9.5px] font-medium tracking-[0.04em] text-[#FFFDFC] backdrop-blur-[2px]">
                        {meta.categoryLabel}
                      </span>
                    </div>
                  </div>

                  {/* Clean compact letterpress nameplate */}
                  <div className="foil-card-nameplate flex flex-1 flex-col justify-center px-2.5 py-2">
                    <h3 className="truncate font-editorial text-[13.5px] font-semibold leading-snug text-[#242221] dark:text-[#F4EFE6]">
                      {item.title}
                    </h3>
                    <div className="mt-0.5 flex items-center justify-between gap-1 text-[10.5px] text-[#6C6763] dark:text-[#9E9587]">
                      <span className="truncate">{cardSubline}</span>
                      {item.rating > 0 ? (
                        <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] font-semibold text-[#242221] tabular-nums dark:text-[#E8C574]">
                          <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                          {item.rating}.0
                        </span>
                      ) : (
                        <span className="shrink-0 font-mono text-[9.5px] font-semibold text-[#B58C38] dark:text-[#D9B66B]">
                          {meta.rarityCode}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop Horizontal Swipeable Deck Rail (sm+ preserved) */}
          <div
            ref={railRef}
            data-testid={`curated-deck-rail-${activeDeck.id}`}
            className="deck-scroll-rail mt-3.5 hidden gap-3.5 overflow-x-auto pb-2 sm:flex"
          >
            {activeDeck.items.map((item) => {
              const meta = resolveCollectibleCardMeta(item);
              const belongingAlbums = albumMap.get(item.id) ?? [];
              const primaryAlbum = belongingAlbums[0];
              const archetypeClass = getArchetypeClass(meta.archetype, isQuoteDeck);

              if (isQuoteDeck) {
                return (
                  <article
                    key={item.id}
                    onClick={() => onSelectItem(item)}
                    className={`collectible-card-frame ${archetypeClass} group flex w-[276px] shrink-0 snap-start flex-col justify-between p-4 cursor-pointer`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 border-b border-[#E5E2DD] pb-2 dark:border-[#352E25]">
                        <span className="font-mono text-[10px] tracking-[0.12em] text-[#6C6763] tabular-nums dark:text-[#B7A68E]">
                          {item.accessionNo} · QUOTE
                        </span>
                        <span className="collectible-stamp collectible-stamp-masterpiece">
                          金句藏卡
                        </span>
                      </div>
                      <blockquote className="mt-3 line-clamp-4 font-editorial text-[14.5px] leading-[1.7] text-[#242221] dark:text-[#F2ECE1]">
                        “{item.quote}”
                      </blockquote>
                    </div>

                    <div className="mt-4 flex items-center gap-2.5 border-t border-[#E5E2DD] pt-2.5 dark:border-[#2F2821]">
                      <div className="h-10 w-7 shrink-0 overflow-hidden rounded-[4px] border border-[#E5E2DD] bg-[#EFEDE9] dark:border-[#3A3229] dark:bg-[#231F1B]">
                        <ArchivalImage
                          src={item.coverUrl}
                          alt={`${item.title}封面`}
                          category={item.category}
                          title={item.title}
                          compact
                          className="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-editorial text-[13px] font-semibold text-[#242221] dark:text-[#F3EFE6]">
                          {item.title}
                        </p>
                        <p className="truncate font-mono text-[10.5px] text-[#6C6763] dark:text-[#A39A8C]">
                          {[item.year, meta.categoryLabel].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              }

              return (
                <article
                  key={item.id}
                  onClick={() => onSelectItem(item)}
                  data-testid={`curated-deck-card-${item.id}`}
                  className={`collectible-card-frame ${archetypeClass} group flex w-[184px] shrink-0 snap-start flex-col overflow-hidden p-2.5 cursor-pointer`}
                >
                  {/* Engraved Card Header Bar: Accession + Gold Rarity Code */}
                  <div className="mb-2 flex items-center justify-between gap-1 px-0.5">
                    <span className="font-mono text-[10px] font-medium tracking-[0.06em] text-[#6C6763] tabular-nums dark:text-[#A79E90]">
                      {item.accessionNo}
                    </span>
                    <span className="font-mono text-[9.5px] font-semibold tracking-[0.08em]">
                      <span className="text-[#B58C38] dark:text-[#EAC97F]">
                        {meta.rarityCode}
                      </span>
                      <span className="text-[#6C6763] dark:text-[#9A9184]">
                        {' '}· {meta.rarityLabel}
                      </span>
                    </span>
                  </div>

                  {/* Framed Artwork Window (True Colors) */}
                  <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[9px] border border-[#E5E2DD] bg-[#EFEDE9] dark:border-[#322C25] dark:bg-[#221E1A]">
                    <ArchivalImage
                      src={item.coverUrl}
                      alt={`${item.title}封面`}
                      category={item.category}
                      title={item.title}
                      className="h-full w-full"
                      imgClassName="transition-transform duration-300 group-hover:scale-[1.03]"
                    />

                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/62 via-black/18 to-transparent"
                    />

                    {/* Top-left Micro-Stamp (neutral dark translucent on photo) */}
                    {meta.badges[0] && (
                      <span className="absolute top-1.5 left-1.5 rounded-[4px] bg-black/60 px-1.5 py-0.5 text-[9.5px] font-medium tracking-[0.04em] text-[#FFFDFC] backdrop-blur-xs">
                        {meta.badges[0].label}
                      </span>
                    )}

                    {/* Quick Card Inspect Trigger */}
                    {onOpenCardModal && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenCardModal(item);
                        }}
                        aria-label={`赏析《${item.title}》实体藏卡`}
                        title="赏析实体藏卡"
                        className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-md bg-black/55 text-[#FFFDFC] opacity-0 backdrop-blur-xs transition-opacity hover:bg-black/80 hover:opacity-100 cursor-pointer group-hover:opacity-100"
                      >
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}

                    {/* Bottom Poster Overlay: Status + Rating */}
                    <div className="absolute inset-x-2 bottom-1.5 flex items-center justify-between gap-1 text-[10.5px] text-white/95">
                      <span className="truncate font-medium">
                        {getStatusLabel(item.status, item.category)}
                      </span>
                      {item.rating > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 font-mono font-semibold text-white/95 tabular-nums">
                          <Star
                            className="h-2.5 w-2.5 fill-current"
                            aria-hidden="true"
                          />
                          {item.rating}.0
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Footplate: Title, Meta, Set Affiliation */}
                  <div className="mt-2.5 flex flex-1 flex-col justify-between px-0.5">
                    <div>
                      <h3 className="line-clamp-1 font-editorial text-[14px] font-semibold text-[#242221] transition-opacity group-hover:opacity-75 dark:text-[#F3EFE6] dark:group-hover:text-[#E8C574]">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 truncate text-[11px] text-[#6C6763] dark:text-[#A39A8C]">
                        {item.category === 'character' && item.relatedWorkTitle
                          ? `出自《${item.relatedWorkTitle}》`
                          : item.category === 'person' && item.relatedWorkTitle
                            ? item.relatedWorkTitle
                            : [item.year, item.region || meta.categoryLabel]
                                .filter(Boolean)
                                .join(' · ')}
                      </p>
                    </div>

                    {primaryAlbum ? (
                      <div className="mt-2 flex items-center justify-between gap-1 border-t border-[#E5E2DD] pt-1.5 text-[10px] text-[#6C6763] dark:border-[#2E2821] dark:text-[#DFBF7A]">
                        <span className="truncate">套组 · {primaryAlbum.name}</span>
                        {primaryAlbum.isComplete && (
                          <span className="shrink-0 font-semibold text-[#242221] dark:text-[#DFBF7A]">齐</span>
                        )}
                      </div>
                    ) : (
                      <div className="mt-2 flex items-center justify-between gap-1 border-t border-[#E5E2DD] pt-1.5 text-[10px] text-[#6C6763] dark:border-[#2E2821] dark:text-[#968D80]">
                        <span className="truncate">{meta.archetypeLabel}</span>
                        <span className="font-mono tabular-nums">
                          {meta.completenessPercent}%
                        </span>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
