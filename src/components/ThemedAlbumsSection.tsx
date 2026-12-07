import {
  Award,
  BookOpen,
  CheckCircle2,
  Film,
  FolderPlus,
  ImageDown,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react';
import type { ArchiveItem, CollectorAlbum } from '../types/archive';
import { buildAlbumBinderSlots } from '../utils/cardSystem';
import { computeAlbumProgress } from '../utils/collector';
import { ArchivalImage } from './ArchivalImage';
import { RoyalSparkleCluster } from './RoyalCourtOrnaments';

interface ThemedAlbumsSectionProps {
  albums: CollectorAlbum[];
  items: ArchiveItem[];
  activeAlbumId: string;
  onSelectAlbumFilter: (albumId: string) => void;
  onSelectItem: (item: ArchiveItem) => void;
  onOpenAlbumModal: (album?: CollectorAlbum) => void;
  onDeleteAlbum?: (albumId: string) => void;
  onExportAlbumPoster?: (album: CollectorAlbum, matchedItems: ArchiveItem[]) => void;
  onFillMissingCard?: (album: CollectorAlbum, targetQuery?: string) => void;
}

export function ThemedAlbumsSection({
  albums,
  items,
  activeAlbumId,
  onSelectAlbumFilter,
  onSelectItem,
  onOpenAlbumModal,
  onDeleteAlbum,
  onExportAlbumPoster,
  onFillMissingCard,
}: ThemedAlbumsSectionProps) {
  const evaluatedAlbums = albums.map((album) => ({
    album,
    progress: computeAlbumProgress(album, items),
    binderSlots: buildAlbumBinderSlots(album, items),
  }));

  const completedCount = evaluatedAlbums.filter(
    (entry) => entry.progress.isComplete
  ).length;

  return (
    <section
      aria-label="专题收藏册"
      data-testid="collector-albums-section"
      className="mt-3.5 md:mt-10"
    >
      {/* Mobile Editorial Header (< md) */}
      <div className="flex items-center justify-between gap-2 md:hidden">
        <div className="flex items-center gap-1.5">
          <h2 className="font-editorial text-[16.5px] font-semibold tracking-[0.02em] text-[#3B283E] dark:text-[#FAF4FC]">
            专题收藏册
          </h2>
          <RoyalSparkleCluster tone="gold" className="h-3 w-3.5" />
          {albums.length > 0 && (
            <span className="font-mono text-[11px] text-[#8E6F92] tabular-nums dark:text-[#B8A2CA]">
              {completedCount}/{albums.length} 齐
            </span>
          )}
        </div>

        <button
          type="button"
          data-testid="create-album-btn-mobile"
          onClick={() => onOpenAlbumModal()}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-[12px] font-medium text-[#7A426A] transition-colors hover:bg-[#F7EAF5] active:scale-[0.97] cursor-pointer dark:text-[#F4B6D6] dark:hover:bg-[#2B2242]"
        >
          <Plus className="h-3.5 w-3.5 text-[#C25686] dark:text-[#F4B6D6]" aria-hidden="true" />
          <span>新建册</span>
        </button>
      </div>

      {/* Desktop Section Header (md+) */}
      <div className="hidden flex-wrap items-end justify-between gap-3 md:flex">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#9A749C] uppercase dark:text-[#DFB6DC]">
              THEMED CARD BINDERS
            </span>
            <span
              aria-hidden="true"
              className="h-px w-6 bg-[#EAD4E8] dark:bg-[#493A68]"
            />
            {albums.length > 0 && (
              <span className="font-mono text-[11px] text-[#8E6F92] tabular-nums dark:text-[#B8A2CA]">
                已集齐 {completedCount} / {albums.length} 册
              </span>
            )}
          </div>
          <h2 className="mt-0.5 font-editorial text-[22px] font-semibold tracking-[-0.015em] text-[#3B283E] dark:text-[#FAF4FC]">
            专题收藏册
          </h2>
        </div>

        <button
          type="button"
          data-testid="create-album-btn"
          onClick={() => onOpenAlbumModal()}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#ECD6EA] bg-[#FFFBFD] px-3.5 text-xs font-medium text-[#7A3F68] transition-colors hover:border-[#D69AC7] cursor-pointer dark:border-[#493A68] dark:bg-[#251D39] dark:text-[#F6D4EA] dark:hover:border-[#E8A4CE]"
        >
          <FolderPlus className="h-3.5 w-3.5 text-[#C25686] dark:text-[#F4A6CE]" aria-hidden="true" />
          <span>新建专题册</span>
        </button>
      </div>

      {/* Empty State */}
      {evaluatedAlbums.length === 0 ? (
        <div className="royal-court-card mt-3 flex flex-col items-start justify-between gap-3 border-dashed p-4 sm:flex-row sm:items-center md:mt-4 md:p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#EAD4E8] bg-[#FCF4FA] text-[#C25686] dark:border-[#493A68] dark:bg-[#271F3D] dark:text-[#F5D68E]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="font-editorial text-[14.5px] font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                装订你的第一本专题卡册
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#7D5F84] dark:text-[#BBA7CE]">
                设定主题与目标卡槽，追踪已集藏卡与待补空位。
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenAlbumModal()}
            className="hero-dream-cta inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>新建专题册</span>
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Physical Card-Binder Pages (< md): 3.5-cards horizontal swipeable tray */}
          <div className="mt-2 space-y-3 md:hidden" data-testid="mobile-album-binders">
            {evaluatedAlbums.map(({ album, progress, binderSlots }) => {
              const isSelected = activeAlbumId === album.id;
              const remaining = progress.remainingCount;

              return (
                <article
                  key={album.id}
                  data-testid={`mobile-album-binder-${album.id}`}
                  className={`album-binder-page overflow-hidden ${
                    isSelected ? 'album-binder-page-selected' : ''
                  }`}
                >
                  {/* Tactile Left Binder Spine Margin with 3 blush-lilac pearl ring punch holes */}
                  <div className="relative flex">
                    <div
                      aria-hidden="true"
                      className="flex w-[16px] shrink-0 flex-col items-center justify-evenly bg-gradient-to-b from-[#FDF0F7] via-[#F6EEFC] to-[#FCF1F6] py-6 dark:from-[#261D3D] dark:via-[#1E1731] dark:to-[#241B38]"
                    >
                      <span className="h-[6.5px] w-[6.5px] rounded-full border border-[#DFB9D8] bg-[#FFFBFD] shadow-[inset_0_1px_1.5px_rgba(146,88,148,0.18)] dark:border-[#55447A] dark:bg-[#141022]" />
                      <span className="h-[6.5px] w-[6.5px] rounded-full border border-[#DFB9D8] bg-[#FFFBFD] shadow-[inset_0_1px_1.5px_rgba(146,88,148,0.18)] dark:border-[#55447A] dark:bg-[#141022]" />
                      <span className="h-[6.5px] w-[6.5px] rounded-full border border-[#DFB9D8] bg-[#FFFBFD] shadow-[inset_0_1px_1.5px_rgba(146,88,148,0.18)] dark:border-[#55447A] dark:bg-[#141022]" />
                    </div>

                    {/* Right Main Binder Page Content */}
                    <div className="album-binder-spine min-w-0 flex-1 py-3">
                      {/* Page Header */}
                      <div className="flex items-start justify-between gap-2 pl-3.5 pr-2.5">
                        <div className="min-w-0 flex-1 pt-0.5">
                          <div className="flex items-baseline gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onSelectAlbumFilter(isSelected ? '' : album.id)
                              }
                              className={`truncate text-left font-editorial text-[15.5px] font-semibold tracking-[0.02em] transition-colors cursor-pointer ${
                                isSelected
                                  ? 'text-[#BD4E82] dark:text-[#F6B4D6]'
                                  : 'text-[#3B283E] hover:opacity-75 dark:text-[#FAF4FC]'
                              }`}
                            >
                              {album.name}
                            </button>
                            <span
                              className={`shrink-0 font-mono text-[11.5px] font-semibold tabular-nums ${
                                progress.isComplete
                                  ? 'text-[#9A60B8] dark:text-[#DEC6FA]'
                                  : 'text-[#C25686] dark:text-[#F6B4D6]'
                              }`}
                            >
                              {progress.filledCount}/{progress.targetCount}
                            </span>
                          </div>

                          <p className="mt-0.5 truncate text-[11px] text-[#8E6F92] dark:text-[#B5A0C8]">
                            {album.tag ? `#${album.tag} · ` : ''}
                            {progress.isComplete
                              ? '全册已集齐'
                              : `还差 ${remaining} 张`}
                            {album.description ? ` · ${album.description}` : ''}
                          </p>
                        </div>

                        {/* Quiet Utility Icons — 36px mobile touch targets */}
                        <div className="flex shrink-0 items-center">
                          {onExportAlbumPoster && (
                            <button
                              type="button"
                              onClick={() =>
                                onExportAlbumPoster(album, progress.matchedItems)
                              }
                              title="导出套组海报"
                              aria-label={`导出专题册「${album.name}」海报`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#95759A] transition-colors hover:bg-[#FAF0F8] hover:text-[#3B283E] active:scale-[0.95] cursor-pointer dark:text-[#B49EC6] dark:hover:bg-[#31264A]"
                            >
                              <ImageDown className="h-[15px] w-[15px]" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenAlbumModal(album)}
                            title="编辑专题册"
                            aria-label={`编辑专题册「${album.name}」`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#95759A] transition-colors hover:bg-[#FAF0F8] hover:text-[#3B283E] active:scale-[0.95] cursor-pointer dark:text-[#B49EC6] dark:hover:bg-[#31264A]"
                          >
                            <Pencil className="h-[15px] w-[15px]" aria-hidden="true" />
                          </button>
                          {onDeleteAlbum && (
                            <button
                              type="button"
                              onClick={() => onDeleteAlbum(album.id)}
                              title="删除专题册"
                              aria-label={`删除专题册「${album.name}」`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#95759A] transition-colors hover:bg-[#FFF0F6] hover:text-[#C25686] active:scale-[0.95] cursor-pointer dark:text-[#B49EC6] dark:hover:bg-[#3B2340]"
                            >
                              <Trash2 className="h-[15px] w-[15px]" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Iridescent Rose-to-Wisteria Progress Line */}
                      <div className="mt-2 px-3.5">
                        <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#F3E5F2] dark:bg-[#32274B]">
                          <div
                            className={`h-full rounded-full transition-[width] duration-300 ${
                              progress.isComplete
                                ? 'bg-gradient-to-r from-[#E580AE] via-[#C67CE0] to-[#9690F0]'
                                : 'bg-gradient-to-r from-[#E578A6] to-[#B182E4]'
                            }`}
                            style={{ width: `${progress.percent}%` }}
                          />
                        </div>
                      </div>

                      {/* Horizontal Swipeable Card-Pocket Row: crisp 3-card + peek proportions */}
                      <div className="relative mt-2.5">
                        <div
                          data-testid={`mobile-album-slots-rail-${album.id}`}
                          className="deck-scroll-rail flex snap-x snap-proximity scroll-px-3.5 gap-2.5 overflow-x-auto px-3.5 pb-1 pt-0.5"
                        >
                          {binderSlots.map((slot) => {
                            if (slot.kind === 'filled') {
                              const item = slot.item;
                              return (
                                <button
                                  key={`filled-${item.id}`}
                                  type="button"
                                  data-testid={`mobile-binder-slot-filled-${item.id}`}
                                  onClick={() => onSelectItem(item)}
                                  aria-label={`查看已集藏卡《${item.title}》`}
                                  className="foil-album-card-mini group flex w-[92px] shrink-0 snap-start flex-col overflow-hidden text-left cursor-pointer"
                                >
                                  <div className="relative h-[108px] w-full overflow-hidden bg-[#F7EFFA] dark:bg-[#221A34]">
                                    <ArchivalImage
                                      src={item.coverUrl}
                                      alt={item.title}
                                      category={item.category}
                                      title={item.title}
                                      compact
                                      className="h-full w-full"
                                      objectPositionClassName={
                                        item.category === 'film'
                                          ? 'object-center'
                                          : 'object-[50%_18%]'
                                      }
                                    />
                                    <span className="pointer-events-none absolute top-1.5 left-1.5 rounded-[4px] border border-[#F6D88C]/35 bg-[#25173B]/75 px-1.5 py-[0.5px] font-mono text-[8.5px] text-[#FDF6E8] tabular-nums backdrop-blur-[2px]">
                                      {slot.slotNumber}
                                    </span>
                                  </div>
                                  <div className="foil-card-nameplate px-2 py-1.5">
                                    <p className="truncate font-editorial text-[11px] font-semibold leading-tight text-[#3B2640] dark:text-[#FAF4FC]">
                                      {item.title}
                                    </p>
                                  </div>
                                </button>
                              );
                            }

                            if (slot.kind === 'empty-target') {
                              return (
                                <button
                                  key={`target-${album.id}-${slot.slotNumber}`}
                                  type="button"
                                  data-testid={`mobile-binder-slot-target-${slot.slotNumber}`}
                                  onClick={() =>
                                    onFillMissingCard
                                      ? onFillMissingCard(album, slot.title)
                                      : onOpenAlbumModal(album)
                                  }
                                  aria-label={`补齐目标藏卡 ${slot.code} ${slot.title}`}
                                  className="album-binder-pocket album-binder-pocket-target group flex h-[135px] w-[92px] shrink-0 snap-start flex-col justify-between px-2 pb-2 pt-3 text-left cursor-pointer hover:border-[#D99BC4]"
                                >
                                  <span className="font-mono text-[8.5px] font-medium tracking-[0.06em] text-[#A47CA8] tabular-nums dark:text-[#B29BC6]">
                                    {slot.code}
                                  </span>

                                  {/* Silhouette Emblem */}
                                  <div
                                    aria-hidden="true"
                                    className="flex flex-1 items-center justify-center text-[#D4B6DA] transition-colors group-hover:text-[#C25686] dark:text-[#66548A]"
                                  >
                                    {slot.category === 'person' ? (
                                      <UserRound className="h-7 w-7 stroke-[1.25]" />
                                    ) : slot.category === 'character' ? (
                                      <Sparkles className="h-6 w-6 stroke-[1.25]" />
                                    ) : (
                                      <Film className="h-7 w-7 stroke-[1.25]" />
                                    )}
                                  </div>

                                  <p className="line-clamp-2 w-full border-t border-[#EAD7EC] pt-1 text-center font-editorial text-[10.5px] font-medium leading-[1.25] text-[#7A5E80] dark:border-[#3D3156] dark:text-[#C4B2D6]">
                                    {slot.title}
                                  </p>
                                </button>
                              );
                            }

                            // Untargeted open slot -> recessed frosted-lilac pocket with pearl-rose '+' medallion
                            return (
                              <button
                                key={`open-${album.id}-${slot.slotNumber}`}
                                type="button"
                                data-testid={`mobile-binder-slot-open-${slot.slotNumber}`}
                                onClick={() =>
                                  onFillMissingCard
                                    ? onFillMissingCard(album)
                                    : onOpenAlbumModal(album)
                                }
                                aria-label={`补齐专题册「${album.name}」第 ${slot.slotNumber} 号空位`}
                                className="album-binder-pocket group flex h-[135px] w-[92px] shrink-0 snap-start flex-col items-center justify-between px-2 pb-2 pt-3 cursor-pointer hover:border-[#D99BC4]"
                              >
                                <span className="self-start font-mono text-[8.5px] font-medium tracking-[0.06em] text-[#A47CA8] tabular-nums dark:text-[#9F8AB6]">
                                  NO.{slot.slotNumber}
                                </span>
                                <span
                                  aria-hidden="true"
                                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[#E6C9E4] bg-[#FFFFFF] text-[#C26D9E] shadow-[0_2px_6px_rgba(182,112,164,0.14)] transition-colors group-hover:border-[#D074A8] group-hover:text-[#BD4E82] dark:border-[#4B3B6B] dark:bg-[#271F3D] dark:text-[#D5A6CE] dark:group-hover:text-[#F6B4D6]"
                                >
                                  <Plus className="h-3.5 w-3.5 stroke-[1.8]" />
                                </span>
                                <span
                                  aria-hidden="true"
                                  className="h-[1px] w-7 bg-gradient-to-r from-transparent via-[#DFC2E0] to-transparent dark:via-[#4A3B6A]"
                                />
                              </button>
                            );
                          })}
                        </div>
                        {/* Subtle right-edge pearl fade indicating swipeable cards ahead */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-[#FFFBFD] to-transparent dark:from-[#231C35]"
                        />
                      </div>

                      {/* Quiet Binder Footer with 36px touch-friendly actions */}
                      <div className="mt-2 flex items-center justify-between gap-2 pl-3.5 pr-2 text-[11px] text-[#8E6F92] dark:text-[#B4A0C6]">
                        <span className="truncate">
                          {progress.isComplete
                            ? '已加盖全册典藏印'
                            : '左滑翻槽 · 点空位补卡'}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          {!progress.isComplete && onFillMissingCard && (
                            <button
                              type="button"
                              onClick={() => onFillMissingCard(album)}
                              className="inline-flex min-h-[36px] items-center rounded-lg px-2 text-[12px] font-medium text-[#BD4E82] transition-colors hover:bg-[#FDF0F7] cursor-pointer dark:text-[#F6B4D6] dark:hover:bg-[#31254A]"
                            >
                              去补卡
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onSelectAlbumFilter(isSelected ? '' : album.id)
                            }
                            className={`inline-flex min-h-[36px] items-center rounded-lg px-2 text-[12px] font-medium transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#FDF0F7] text-[#BD4E82] dark:bg-[#34254E] dark:text-[#F6B4D6]'
                                : 'text-[#7F6482] hover:bg-[#FAF0F8] hover:text-[#3B283E] dark:text-[#CDBBDD] dark:hover:bg-[#31254A]'
                            }`}
                          >
                            {isSelected ? '取消筛选' : '只看本册'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop Grid Layout (md+) */}
          <div className="mt-4 hidden grid-cols-2 gap-4 md:grid">
            {evaluatedAlbums.map(({ album, progress }) => {
              const isSelected = activeAlbumId === album.id;
              const remaining = progress.remainingCount;
              const maxVisibleSlots = Math.min(Math.max(progress.targetCount, 4), 6);
              const shownItems = progress.matchedItems.slice(0, maxVisibleSlots);
              const overflowCount = Math.max(
                0,
                progress.matchedItems.length - shownItems.length
              );
              const emptySlotsCount = Math.max(
                0,
                Math.min(remaining, maxVisibleSlots - shownItems.length)
              );

              return (
                <article
                  key={album.id}
                  data-testid={`album-card-${album.id}`}
                  className={`album-binder-sheet flex flex-col justify-between p-5 ${
                    progress.isComplete ? 'album-binder-complete' : ''
                  } ${
                    isSelected
                      ? 'ring-2 ring-[#C25686] ring-offset-2 ring-offset-[#FDF8FC] dark:ring-[#F5D68E] dark:ring-offset-[#161024]'
                      : ''
                  }`}
                >
                  <div>
                    {/* Binder Top Row */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onSelectAlbumFilter(isSelected ? '' : album.id)
                            }
                            className={`truncate text-left font-editorial text-[17px] font-semibold transition-colors cursor-pointer ${
                              isSelected
                                ? 'text-[#BD4E82] dark:text-[#F6D88C]'
                                : 'text-[#3B2640] hover:opacity-75 dark:text-[#FAF4FC] dark:hover:text-[#F6D88C]'
                            }`}
                          >
                            {album.name}
                          </button>

                          {progress.isComplete ? (
                            <span
                              data-testid={`album-complete-badge-${album.id}`}
                              className="album-complete-seal"
                            >
                              <Award className="h-3 w-3" aria-hidden="true" />
                              <span>已集齐</span>
                            </span>
                          ) : (
                            <span className="collectible-stamp collectible-stamp-new">
                              差 {remaining} 张
                            </span>
                          )}
                        </div>

                        {album.description ? (
                          <p className="mt-1 line-clamp-1 text-xs text-[#8E6F94] dark:text-[#BBA7CE]">
                            {album.description}
                          </p>
                        ) : album.tag ? (
                          <p className="mt-1 truncate text-[11.5px] text-[#8E6F94] dark:text-[#BBA7CE]">
                            关联标签自动入册：#{album.tag}
                          </p>
                        ) : null}
                      </div>

                      {/* Utility Actions */}
                      <div className="flex shrink-0 items-center gap-0.5">
                        {onExportAlbumPoster && (
                          <button
                            type="button"
                            onClick={() =>
                              onExportAlbumPoster(album, progress.matchedItems)
                            }
                            title="导出套组收藏海报"
                            aria-label={`导出专题册「${album.name}」海报`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#95759A] transition-colors hover:bg-[#FAF0F8] hover:text-[#3B2640] cursor-pointer dark:text-[#B49EC6] dark:hover:bg-[#31264A] dark:hover:text-[#FAF4FC]"
                          >
                            <ImageDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenAlbumModal(album)}
                          title="编辑专题册"
                          aria-label={`编辑专题册「${album.name}」`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#95759A] transition-colors hover:bg-[#FAF0F8] hover:text-[#3B2640] cursor-pointer dark:text-[#B49EC6] dark:hover:bg-[#31264A] dark:hover:text-[#FAF4FC]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        {onDeleteAlbum && (
                          <button
                            type="button"
                            onClick={() => onDeleteAlbum(album.id)}
                            title="删除专题册"
                            aria-label={`删除专题册「${album.name}」`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#95759A] transition-colors hover:bg-[#FFF0F6] hover:text-[#C25686] cursor-pointer dark:text-[#B49EC6] dark:hover:bg-[#3B2340] dark:hover:text-[#F6B4D6]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Progress Meter */}
                    <div className="mt-3.5">
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="font-mono font-medium text-[#3B2640] tabular-nums dark:text-[#E8DDF2]">
                          已收 {progress.filledCount} / {progress.targetCount} 张
                        </span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            progress.isComplete
                              ? 'text-[#9F6E22] dark:text-[#F6D88C]'
                              : 'text-[#C25686] dark:text-[#F6B4D6]'
                          }`}
                        >
                          {progress.percent}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F1E2F1] dark:bg-[#32274B]">
                        <div
                          className={`h-full rounded-full transition-[width] duration-300 ${
                            progress.isComplete
                              ? 'bg-gradient-to-r from-[#E478A8] via-[#C678E2] to-[#E8B862]'
                              : 'bg-gradient-to-r from-[#E578A6] to-[#B182E4]'
                          }`}
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>
                    </div>

                    {/* Card-Slot Binder Tray */}
                    <div
                      className={`mt-4 grid gap-2 ${
                        shownItems.length + emptySlotsCount <= 4
                          ? 'grid-cols-4'
                          : shownItems.length + emptySlotsCount === 5
                            ? 'grid-cols-5'
                            : 'grid-cols-6'
                      }`}
                    >
                      {shownItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectItem(item)}
                          title={`${item.accessionNo} · ${item.title}`}
                          className="group relative aspect-[2/3] overflow-hidden rounded-[8px] border border-[#E7CCE2] bg-[#F7EFFA] transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#DDA86B] cursor-pointer dark:border-[#493A68] dark:bg-[#241C38] dark:hover:border-[#F5D68E]"
                        >
                          <ArchivalImage
                            src={item.coverUrl}
                            alt={item.title}
                            category={item.category}
                            title={item.title}
                            compact
                            className="h-full w-full"
                          />
                        </button>
                      ))}

                      {Array.from({ length: emptySlotsCount }).map((_, idx) => (
                        <button
                          key={`empty-slot-${album.id}-${idx}`}
                          type="button"
                          onClick={() =>
                            onFillMissingCard
                              ? onFillMissingCard(album)
                              : onOpenAlbumModal(album)
                          }
                          title={`补齐「${album.name}」空卡槽`}
                          aria-label={`补齐专题册「${album.name}」第 ${shownItems.length + idx + 1} 号空卡槽`}
                          className="group flex aspect-[2/3] flex-col items-center justify-center gap-1 rounded-[8px] border border-dashed border-[#E6CCE4] bg-[#FCF6FC] text-[#9A7A9E] transition-colors hover:border-[#D48CB8] hover:bg-[#FFFBFD] hover:text-[#BD4E82] cursor-pointer dark:border-[#4B3B6B] dark:bg-[#211934] dark:text-[#A490BC] dark:hover:border-[#F5D68E] dark:hover:text-[#F5D68E]"
                        >
                          <Plus className="h-3.5 w-3.5 transition-transform group-hover:scale-110" aria-hidden="true" />
                          <span className="text-[9px] font-medium tracking-[0.04em]">
                            补卡
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Binder Footer Actions */}
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#EFE0EE] pt-3 dark:border-[#3D3158]">
                    <div className="flex items-center gap-1.5 text-[11.5px] text-[#8E6F94] dark:text-[#BBA7CE]">
                      {progress.isComplete ? (
                        <>
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-[#CFA052] dark:text-[#F5D68E]"
                            aria-hidden="true"
                          />
                          <span className="font-medium text-[#9B6B22] dark:text-[#F6D88C]">
                            本册全套入藏，已加盖宫廷典藏印
                          </span>
                        </>
                      ) : overflowCount > 0 ? (
                        <span>另有 {overflowCount} 张藏卡在册</span>
                      ) : (
                        <span>点击空卡槽搜片补卡，或从馆藏中编入</span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {!progress.isComplete && onFillMissingCard && (
                        <button
                          type="button"
                          onClick={() => onFillMissingCard(album)}
                          className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#E7CCE2] bg-[#FFFBFD] px-2.5 text-[11px] font-medium text-[#7A3F68] transition-colors hover:border-[#D498C4] cursor-pointer dark:border-[#4D3D6E] dark:bg-[#292040] dark:text-[#F6B4D6] dark:hover:border-[#ECC87E]"
                        >
                          <Sparkles className="h-3 w-3 text-[#C25686] dark:text-[#F5D68E]" aria-hidden="true" />
                          <span>去补卡</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onSelectAlbumFilter(isSelected ? '' : album.id)
                        }
                        className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? 'hero-dream-cta'
                            : 'text-[#7F6482] hover:bg-[#FAF0F8] hover:text-[#3B2640] dark:text-[#CDBBDD] dark:hover:bg-[#31264A] dark:hover:text-[#FAF4FC]'
                        }`}
                      >
                        <span>{isSelected ? '取消筛选' : '只看本册'}</span>
                      </button>
                    </div>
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
