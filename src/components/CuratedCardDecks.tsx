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
import { formatHalfStarRating } from '../utils/richArchive';
import {
  buildCuratedDecks,
  buildItemAlbumMap,
  pickDefaultCuratedDeckId,
  resolveCollectibleCardMeta,
  type CuratedDeckId,
} from '../utils/cardSystem';
import { ArchivalImage } from './ArchivalImage';
import { RoyalSparkleCluster } from './RoyalCourtOrnaments';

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
            <div className="flex items-center gap-1.5">
              <RoyalSparkleCluster size={13} className="shrink-0" />
              <h2 className="font-editorial text-[17px] font-semibold tracking-[0.02em] text-[#3B2640] dark:text-[#FAF4FC]">
                精选卡组
              </h2>
            </div>
            {activeDeck.items.length > 0 && onFilterByDeck && (
              <button
                type="button"
                onClick={() => onFilterByDeck(activeDeck.id)}
                className="inline-flex items-center gap-0.5 text-[11.5px] text-[#8E6F94] transition-colors hover:text-[#BD4E82] cursor-pointer dark:text-[#BBA7CE] dark:hover:text-[#F6D88C]"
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
          className="mt-2 flex items-center justify-between border-b border-[#EFE0EE] dark:border-[#3D3158]"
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
                    ? 'font-semibold text-[#BD4E82] dark:text-[#F6D88C]'
                    : 'font-normal text-[#8E6F94] hover:text-[#3B2640] dark:text-[#BBA7CE]'
                }`}
              >
                <span>{MOBILE_DECK_LABELS[deck.id]}</span>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active
                      ? 'text-[#BD4E82]/85 dark:text-[#F6D88C]/85'
                      : 'text-[#9A7A9D]/80 dark:text-[#9884AC]'
                  }`}
                >
                  {deck.items.length}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[1px] h-[2px] rounded-full bg-gradient-to-r from-[#E57CA8] via-[#E5BE78] to-[#9E7AE0] dark:from-[#F4A6CE] dark:via-[#F6D88C] dark:to-[#C6A8FA]"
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
            <RoyalSparkleCluster size={14} className="shrink-0" />
            <span className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#9B6B22] uppercase dark:text-[#F6D88C]">
              CURATED DECKS
            </span>
            <span
              aria-hidden="true"
              className="h-px w-6 bg-gradient-to-r from-[#E2BF7D] to-transparent dark:from-[#F2D38B]/60"
            />
          </div>
          <h2 className="mt-0.5 font-editorial text-[22px] font-semibold tracking-[-0.015em] text-[#3B2640] dark:text-[#FAF4FC]">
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
                    ? 'hero-dream-cta'
                    : 'border border-transparent text-[#7D5F84] hover:border-[#ECD6EA] hover:bg-[#FFFBFD] hover:text-[#3B2640] dark:text-[#BBA7CE] dark:hover:border-[#493A68] dark:hover:bg-[#241B38] dark:hover:text-[#FAF4FC]'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${
                    active ? 'text-white' : 'text-[#CFA052] dark:text-[#F6D88C]'
                  }`}
                  aria-hidden="true"
                />
                <span>{deck.title}</span>
                <span
                  className={`font-mono text-[10.5px] tabular-nums ${
                    active ? 'opacity-90' : 'text-[#9A7A9D] dark:text-[#9884AC]'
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
      <div className="mt-3 hidden items-center justify-between gap-2 border-b border-[#EFE0EE] pb-2.5 sm:flex dark:border-[#3D3158]">
        <p className="truncate text-xs text-[#7D5F84] dark:text-[#BBA7CE]">
          {activeDeck.subtitle}
        </p>
        <div className="flex shrink-0 items-center gap-1.5">
          {activeDeck.items.length > 0 && onFilterByDeck && (
            <button
              type="button"
              onClick={() => onFilterByDeck(activeDeck.id)}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-md px-2 text-[11.5px] font-medium text-[#7D5F84] transition-colors hover:bg-[#FAF1FA] hover:text-[#BD4E82] cursor-pointer dark:text-[#F6D88C] dark:hover:bg-[#2B2042]"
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
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[#ECD6EA] bg-[#FFFBFD] text-[#7D5F84] transition-colors hover:border-[#DDA86B] hover:text-[#3B2640] cursor-pointer dark:border-[#493A68] dark:bg-[#241B38] dark:text-[#DFCCF0] dark:hover:border-[#ECC87E] dark:hover:text-[#FAF4FC]"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="向右滑动卡组"
                onClick={() => scrollRail(1)}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[#ECD6EA] bg-[#FFFBFD] text-[#7D5F84] transition-colors hover:border-[#DDA86B] hover:text-[#3B2640] cursor-pointer dark:border-[#493A68] dark:bg-[#241B38] dark:text-[#DFCCF0] dark:hover:border-[#ECC87E] dark:hover:text-[#FAF4FC]"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Empty State */}
      {activeDeck.items.length === 0 ? (
        <div className="mt-3 flex flex-col items-start justify-between gap-2.5 rounded-xl border border-dashed border-[#E6CCE6] bg-[#FFFBFD]/90 px-4 py-3.5 sm:mt-3.5 sm:flex-row sm:items-center sm:py-4 dark:border-[#493A68] dark:bg-[#221A34]">
          <div className="flex items-center gap-2.5 text-xs text-[#7D5F84] dark:text-[#BBA7CE]">
            <Film className="h-4 w-4 shrink-0 text-[#CFA052] dark:text-[#F6D88C]" aria-hidden="true" />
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
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg border border-[#ECD6EA] bg-[#FFFBFD] px-3 text-xs font-medium text-[#3B2640] transition-colors hover:border-[#DDA86B] cursor-pointer dark:border-[#493A68] dark:bg-[#2B2042] dark:text-[#FAF4FC] dark:hover:border-[#ECC87E]"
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
                      <span className="font-mono text-[9.5px] tracking-[0.08em] text-[#8E6F94] tabular-nums dark:text-[#F6D88C]">
                        {item.accessionNo}
                      </span>
                      <span className="text-[9.5px] font-medium text-[#BD4E82] dark:text-[#F6B4D6]">
                        金句
                      </span>
                    </div>
                    <blockquote className="line-clamp-5 font-editorial text-[13px] leading-[1.65] text-[#3B2640] dark:text-[#FAF4FC]">
                      “{item.quote}”
                    </blockquote>
                    <div className="border-t border-[#EFE0EE] pt-2 dark:border-[#3D3158]">
                      <p className="truncate font-editorial text-[12.5px] font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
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
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F4E8F5] dark:bg-[#221A34]">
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
                      <span className="rounded-[4px] border border-[#F6D88C]/30 bg-[#25173B]/72 px-1.5 py-[1px] font-mono text-[9.5px] font-medium tracking-[0.06em] text-[#FFF8FC] tabular-nums backdrop-blur-[2px]">
                        {item.accessionNo}
                      </span>
                      <span className="rounded-[4px] border border-[#F6D88C]/30 bg-[#25173B]/72 px-1.5 py-[1px] text-[9.5px] font-medium tracking-[0.04em] text-[#FFF8FC] backdrop-blur-[2px]">
                        {meta.categoryLabel}
                      </span>
                    </div>
                  </div>

                  {/* Clean compact letterpress nameplate */}
                  <div className="foil-card-nameplate flex flex-1 flex-col justify-center px-2.5 py-2">
                    <h3 className="truncate font-editorial text-[13.5px] font-semibold leading-snug text-[#3B2640] dark:text-[#FAF4FC]">
                      {item.title}
                    </h3>
                    <div className="mt-0.5 flex items-center justify-between gap-1 text-[10.5px] text-[#8E6F94] dark:text-[#BBA7CE]">
                      <span className="truncate">{cardSubline}</span>
                      {item.rating > 0 ? (
                        <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] font-semibold text-[#BD4E82] tabular-nums dark:text-[#F6D88C]">
                          <Star className="h-2.5 w-2.5 fill-[#E0A745] text-[#D49838] dark:fill-[#F6D88C] dark:text-[#F6D88C]" aria-hidden="true" />
                          {formatHalfStarRating(item.rating)}
                        </span>
                      ) : (
                        <span className="shrink-0 font-mono text-[9.5px] font-semibold text-[#9B6B22] dark:text-[#F6D88C]">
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
                      <div className="flex items-center justify-between gap-2 border-b border-[#EFE0EE] pb-2 dark:border-[#3D3158]">
                        <span className="font-mono text-[10px] tracking-[0.12em] text-[#8E6F94] tabular-nums dark:text-[#BBA7CE]">
                          {item.accessionNo} · QUOTE
                        </span>
                        <span className="collectible-stamp collectible-stamp-masterpiece">
                          金句藏卡
                        </span>
                      </div>
                      <blockquote className="mt-3 line-clamp-4 font-editorial text-[14.5px] leading-[1.7] text-[#3B2640] dark:text-[#FAF4FC]">
                        “{item.quote}”
                      </blockquote>
                    </div>

                    <div className="mt-4 flex items-center gap-2.5 border-t border-[#EFE0EE] pt-2.5 dark:border-[#3D3158]">
                      <div className="h-10 w-7 shrink-0 overflow-hidden rounded-[4px] border border-[#ECD6EA] bg-[#F4E8F5] dark:border-[#493A68] dark:bg-[#231B36]">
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
                        <p className="truncate font-editorial text-[13px] font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                          {item.title}
                        </p>
                        <p className="truncate font-mono text-[10.5px] text-[#8E6F94] dark:text-[#BBA7CE]">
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
                    <span className="font-mono text-[10px] font-medium tracking-[0.06em] text-[#8E6F94] tabular-nums dark:text-[#BBA7CE]">
                      {item.accessionNo}
                    </span>
                    <span className="font-mono text-[9.5px] font-semibold tracking-[0.08em]">
                      <span className="text-[#9B6B22] dark:text-[#F6D88C]">
                        {meta.rarityCode}
                      </span>
                      <span className="text-[#8E6F94] dark:text-[#BBA7CE]">
                        {' '}· {meta.rarityLabel}
                      </span>
                    </span>
                  </div>

                  {/* Framed Artwork Window (True Colors) */}
                  <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[9px] border border-[#ECD6EA] bg-[#F4E8F5] dark:border-[#493A68] dark:bg-[#221A34]">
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

                    {/* Top-left Micro-Stamp (royal velvet translucent on photo) */}
                    {meta.badges[0] && (
                      <span className="absolute top-1.5 left-1.5 rounded-[5px] border border-[#F6D88C]/35 bg-[#25173B]/78 px-1.5 py-0.5 text-[9.5px] font-medium tracking-[0.04em] text-[#FFF8FC] backdrop-blur-xs">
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
                        className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-md border border-[#F6D88C]/35 bg-[#25173B]/78 text-[#F6D88C] opacity-0 backdrop-blur-xs transition-opacity hover:bg-[#25173B] hover:opacity-100 cursor-pointer group-hover:opacity-100"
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
                          {formatHalfStarRating(item.rating)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Footplate: Title, Meta, Set Affiliation */}
                  <div className="mt-2.5 flex flex-1 flex-col justify-between px-0.5">
                    <div>
                      <h3 className="line-clamp-1 font-editorial text-[14px] font-semibold text-[#3B2640] transition-colors group-hover:text-[#BD4E82] dark:text-[#FAF4FC] dark:group-hover:text-[#F6D88C]">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 truncate text-[11px] text-[#8E6F94] dark:text-[#BBA7CE]">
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
                      <div className="mt-2 flex items-center justify-between gap-1 border-t border-[#EFE0EE] pt-1.5 text-[10px] text-[#8E6F94] dark:border-[#3D3158] dark:text-[#F6D88C]">
                        <span className="truncate">套组 · {primaryAlbum.name}</span>
                        {primaryAlbum.isComplete && (
                          <span className="shrink-0 font-semibold text-[#BD4E82] dark:text-[#F6D88C]">齐</span>
                        )}
                      </div>
                    ) : (
                      <div className="mt-2 flex items-center justify-between gap-1 border-t border-[#EFE0EE] pt-1.5 text-[10px] text-[#8E6F94] dark:border-[#3D3158] dark:text-[#A894BC]">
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
