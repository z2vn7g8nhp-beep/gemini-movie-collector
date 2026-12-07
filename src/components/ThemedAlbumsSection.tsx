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
      className="mt-6 md:mt-10"
    >
      {/* Mobile Editorial Header (< md) */}
      <div className="flex items-baseline justify-between gap-2 md:hidden">
        <div className="flex items-baseline gap-2">
          <h2 className="font-editorial text-[17.5px] font-semibold tracking-[0.02em] text-[#242221] dark:text-[#F4EFE6]">
            专题收藏册
          </h2>
          {albums.length > 0 && (
            <span className="font-mono text-[11px] text-[#6C6763] tabular-nums dark:text-[#9D9487]">
              {completedCount}/{albums.length} 齐
            </span>
          )}
        </div>

        <button
          type="button"
          data-testid="create-album-btn-mobile"
          onClick={() => onOpenAlbumModal()}
          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-[12px] font-medium text-[#242221] transition-colors hover:bg-[#ECEAE5] cursor-pointer dark:text-[#E8C574] dark:hover:bg-[#241F19]"
        >
          <Plus className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#E8C574]" aria-hidden="true" />
          <span>新建册</span>
        </button>
      </div>

      {/* Desktop Section Header (md+) */}
      <div className="hidden flex-wrap items-end justify-between gap-3 md:flex">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#6C6763] uppercase dark:text-[#D9B66B]">
              THEMED CARD BINDERS
            </span>
            <span
              aria-hidden="true"
              className="h-px w-6 bg-[#E5E2DD] dark:bg-[#3A332B]"
            />
            {albums.length > 0 && (
              <span className="font-mono text-[11px] text-[#6C6763] tabular-nums dark:text-[#A39A8C]">
                已集齐 {completedCount} / {albums.length} 册
              </span>
            )}
          </div>
          <h2 className="mt-0.5 font-editorial text-[22px] font-semibold tracking-[-0.015em] text-[#242221] dark:text-[#F4EFE6]">
            专题收藏册
          </h2>
        </div>

        <button
          type="button"
          data-testid="create-album-btn"
          onClick={() => onOpenAlbumModal()}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E2DD] bg-[#FFFDFC] px-3.5 text-xs font-medium text-[#242221] transition-colors hover:border-[#CFCBC4] cursor-pointer dark:border-[#3B342B] dark:bg-[#1E1A16] dark:text-[#F3EFE6] dark:hover:border-[#E4C37A] dark:hover:text-[#F0D28D]"
        >
          <FolderPlus className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#E4C37A]" aria-hidden="true" />
          <span>新建专题册</span>
        </button>
      </div>

      {/* Empty State */}
      {evaluatedAlbums.length === 0 ? (
        <div className="mt-3 flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-[#E5E2DD] bg-[#FFFDFC] p-4 sm:flex-row sm:items-center md:mt-4 md:rounded-2xl md:p-5 dark:border-[#352F27] dark:bg-[#191612]">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E2DD] bg-[#F6F5F2] text-[#6C6763] dark:border-[#3A332B] dark:bg-[#221D17] dark:text-[#E4C37A]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="font-editorial text-[14.5px] font-semibold text-[#242221] dark:text-[#F3EFE6]">
                装订你的第一本专题卡册
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#6C6763] dark:text-[#A39A8C]">
                设定主题与目标卡槽，追踪已集藏卡与待补空位。
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenAlbumModal()}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-[#8E2825] px-3.5 text-xs font-medium text-[#FFFDFC] transition-colors hover:bg-[#741F1D] cursor-pointer dark:bg-[#E4C37A] dark:text-[#161310]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>新建专题册</span>
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Physical Card-Binder Pages (< md): 3.5-cards horizontal swipeable tray */}
          <div className="mt-3 space-y-3.5 md:hidden" data-testid="mobile-album-binders">
            {evaluatedAlbums.map(({ album, progress, binderSlots }) => {
              const isSelected = activeAlbumId === album.id;
              const remaining = progress.remainingCount;

              return (
                <article
                  key={album.id}
                  data-testid={`mobile-album-binder-${album.id}`}
                  className={`album-binder-page overflow-hidden ${
                    isSelected
                      ? 'ring-1.5 ring-[#8E2825] ring-offset-2 ring-offset-[#F6F5F2] dark:ring-[#E4C37A] dark:ring-offset-[#141210]'
                      : ''
                  }`}
                >
                  {/* Tactile Left Binder Spine Margin with 3 neutral ring punch holes */}
                  <div className="relative flex">
                    <div
                      aria-hidden="true"
                      className="flex w-[16px] shrink-0 flex-col items-center justify-evenly bg-[#F6F5F2] py-6 dark:bg-[#15120F]"
                    >
                      <span className="h-[7px] w-[7px] rounded-full border border-[#E5E2DD] bg-[#ECEAE5] shadow-[inset_0_1px_1px_rgba(0,0,0,0.08)] dark:border-[#463C2F] dark:bg-[#0D0B09]" />
                      <span className="h-[7px] w-[7px] rounded-full border border-[#E5E2DD] bg-[#ECEAE5] shadow-[inset_0_1px_1px_rgba(0,0,0,0.08)] dark:border-[#463C2F] dark:bg-[#0D0B09]" />
                      <span className="h-[7px] w-[7px] rounded-full border border-[#E5E2DD] bg-[#ECEAE5] shadow-[inset_0_1px_1px_rgba(0,0,0,0.08)] dark:border-[#463C2F] dark:bg-[#0D0B09]" />
                    </div>

                    {/* Right Main Binder Page Content */}
                    <div className="album-binder-spine min-w-0 flex-1 py-3.5">
                      {/* Page Header */}
                      <div className="flex items-start justify-between gap-2 px-3.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onSelectAlbumFilter(isSelected ? '' : album.id)
                              }
                              className={`truncate text-left font-editorial text-[16px] font-semibold tracking-[0.02em] transition-colors cursor-pointer ${
                                isSelected
                                  ? 'text-[#8E2825] dark:text-[#E8C574]'
                                  : 'text-[#242221] hover:opacity-75 dark:text-[#F4EFE6]'
                              }`}
                            >
                              {album.name}
                            </button>
                            <span
                              className={`shrink-0 font-mono text-[11.5px] font-semibold tabular-nums ${
                                progress.isComplete
                                  ? 'text-[#242221] dark:text-[#E8C574]'
                                  : 'text-[#6C6763] dark:text-[#F09A8A]'
                              }`}
                            >
                              {progress.filledCount}/{progress.targetCount}
                            </span>
                          </div>

                          <p className="mt-0.5 truncate text-[11px] text-[#6C6763] dark:text-[#9C9386]">
                            {album.tag ? `#${album.tag} · ` : ''}
                            {progress.isComplete
                              ? '全册已集齐'
                              : `还差 ${remaining} 张`}
                            {album.description ? ` · ${album.description}` : ''}
                          </p>
                        </div>

                        {/* Quiet Utility Icons */}
                        <div className="flex shrink-0 items-center gap-0.5 opacity-80">
                          {onExportAlbumPoster && (
                            <button
                              type="button"
                              onClick={() =>
                                onExportAlbumPoster(album, progress.matchedItems)
                              }
                              title="导出套组海报"
                              aria-label={`导出专题册「${album.name}」海报`}
                              className="flex h-7 w-7 items-center justify-center rounded-md text-[#6C6763] transition-colors hover:bg-[#F6F5F2] hover:text-[#242221] cursor-pointer dark:text-[#9D9487] dark:hover:bg-[#28231D]"
                            >
                              <ImageDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenAlbumModal(album)}
                            title="编辑专题册"
                            aria-label={`编辑专题册「${album.name}」`}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-[#6C6763] transition-colors hover:bg-[#F6F5F2] hover:text-[#242221] cursor-pointer dark:text-[#9D9487] dark:hover:bg-[#28231D]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          {onDeleteAlbum && (
                            <button
                              type="button"
                              onClick={() => onDeleteAlbum(album.id)}
                              title="删除专题册"
                              aria-label={`删除专题册「${album.name}」`}
                              className="flex h-7 w-7 items-center justify-center rounded-md text-[#6C6763] transition-colors hover:bg-[#F6F5F2] hover:text-[#242221] cursor-pointer dark:text-[#8E8578] dark:hover:bg-[#321E1B]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Hair-thin Progress Line */}
                      <div className="mt-2.5 px-3.5">
                        <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#E5E2DD] dark:bg-[#2B251F]">
                          <div
                            className={`h-full rounded-full transition-[width] duration-300 ${
                              progress.isComplete
                                ? 'bg-[#242221] dark:bg-[#E4C37A]'
                                : 'bg-[#242221] dark:bg-[#D46254]'
                            }`}
                            style={{ width: `${progress.percent}%` }}
                          />
                        </div>
                      </div>

                      {/* Horizontal Swipeable Card-Pocket Row: ~3.5 cards visible at 370px */}
                      <div className="relative mt-3">
                        <div
                          data-testid={`mobile-album-slots-rail-${album.id}`}
                          className="deck-scroll-rail flex snap-x snap-mandatory gap-[8px] overflow-x-auto px-3.5 pb-1 pt-0.5"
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
                                  className="foil-album-card-mini group flex w-[80px] shrink-0 snap-start flex-col overflow-hidden text-left cursor-pointer"
                                >
                                  <div className="relative h-[96px] w-full overflow-hidden bg-[#EFEDE9] dark:bg-[#221E1A]">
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
                                    <span className="pointer-events-none absolute top-1 left-1 rounded-[2px] bg-black/55 px-1 py-[0.5px] font-mono text-[8.5px] text-[#FFFDFC] tabular-nums">
                                      {slot.slotNumber}
                                    </span>
                                  </div>
                                  <div className="foil-card-nameplate px-1.5 py-1.5">
                                    <p className="truncate font-editorial text-[11px] font-semibold leading-tight text-[#242221] dark:text-[#F4EFE6]">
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
                                  className="album-binder-pocket album-binder-pocket-target group flex h-[122px] w-[80px] shrink-0 snap-start flex-col justify-between px-2 pb-2 pt-3 text-left cursor-pointer hover:border-[#CFCBC4]"
                                >
                                  <span className="font-mono text-[8.5px] font-medium tracking-[0.06em] text-[#6C6763] tabular-nums dark:text-[#9A9082]">
                                    {slot.code}
                                  </span>

                                  {/* Silhouette Emblem */}
                                  <div
                                    aria-hidden="true"
                                    className="flex flex-1 items-center justify-center text-[#B8B3AC] transition-colors group-hover:text-[#242221] dark:text-[#4F473D]"
                                  >
                                    {slot.category === 'person' ? (
                                      <UserRound className="h-7 w-7 stroke-[1.25]" />
                                    ) : slot.category === 'character' ? (
                                      <Sparkles className="h-6 w-6 stroke-[1.25]" />
                                    ) : (
                                      <Film className="h-7 w-7 stroke-[1.25]" />
                                    )}
                                  </div>

                                  <p className="line-clamp-2 w-full border-t border-[#E5E2DD] pt-1 text-center font-editorial text-[10.5px] font-medium leading-[1.25] text-[#6C6763] dark:border-[#2E2821] dark:text-[#ACA294]">
                                    {slot.title}
                                  </p>
                                </button>
                              );
                            }

                            // Untargeted open slot -> recessed numbered sleeve pocket with clean '+'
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
                                className="album-binder-pocket group flex h-[122px] w-[80px] shrink-0 snap-start flex-col items-center justify-between px-2 pb-2 pt-3 cursor-pointer hover:border-[#CFCBC4]"
                              >
                                <span className="self-start font-mono text-[8.5px] tracking-[0.06em] text-[#6C6763] tabular-nums dark:text-[#7D7468]">
                                  NO.{slot.slotNumber}
                                </span>
                                <span
                                  aria-hidden="true"
                                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[#E5E2DD] bg-[#FFFDFC] text-[#6C6763] transition-colors group-hover:border-[#CFCBC4] group-hover:text-[#242221] dark:border-[#302A22] dark:bg-[#1E1A15] dark:text-[#7E7569] dark:group-hover:text-[#E4C37A]"
                                >
                                  <Plus className="h-3.5 w-3.5 stroke-[1.8]" />
                                </span>
                                <span
                                  aria-hidden="true"
                                  className="h-[1px] w-7 bg-[#E5E2DD] dark:bg-[#2C261F]"
                                />
                              </button>
                            );
                          })}
                        </div>
                        {/* Subtle right-edge paper fade indicating swipeable cards ahead */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-[#FFFDFC] to-transparent dark:from-[#1B1814]"
                        />
                      </div>

                      {/* Quiet Binder Footer */}
                      <div className="mt-2.5 flex items-center justify-between gap-2 px-3.5 pt-1 text-[11px] text-[#6C6763] dark:text-[#968D80]">
                        <span>
                          {progress.isComplete
                            ? '已加盖全册典藏印'
                            : '左滑翻槽 · 点空位补卡'}
                        </span>
                        <div className="flex shrink-0 items-center gap-3">
                          {!progress.isComplete && onFillMissingCard && (
                            <button
                              type="button"
                              onClick={() => onFillMissingCard(album)}
                              className="font-medium text-[#242221] transition-opacity hover:opacity-75 cursor-pointer dark:text-[#F09A8A]"
                            >
                              去补卡
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onSelectAlbumFilter(isSelected ? '' : album.id)
                            }
                            className={`font-medium transition-colors cursor-pointer ${
                              isSelected
                                ? 'text-[#8E2825] dark:text-[#E8C574]'
                                : 'text-[#6C6763] hover:text-[#242221] dark:text-[#BEB5A7]'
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
                      ? 'ring-2 ring-[#8E2825] ring-offset-2 ring-offset-[#F6F5F2] dark:ring-[#E4C37A] dark:ring-offset-[#141210]'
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
                                ? 'text-[#8E2825] dark:text-[#F0D28D]'
                                : 'text-[#242221] hover:opacity-75 dark:text-[#F4EFE6] dark:hover:text-[#F0D28D]'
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
                          <p className="mt-1 line-clamp-1 text-xs text-[#6C6763] dark:text-[#A39A8C]">
                            {album.description}
                          </p>
                        ) : album.tag ? (
                          <p className="mt-1 truncate text-[11.5px] text-[#6C6763] dark:text-[#988F82]">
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
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6C6763] transition-colors hover:bg-[#F6F5F2] hover:text-[#242221] cursor-pointer dark:text-[#9F9689] dark:hover:bg-[#2A241D] dark:hover:text-[#F3EFE6]"
                          >
                            <ImageDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenAlbumModal(album)}
                          title="编辑专题册"
                          aria-label={`编辑专题册「${album.name}」`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6C6763] transition-colors hover:bg-[#F6F5F2] hover:text-[#242221] cursor-pointer dark:text-[#9F9689] dark:hover:bg-[#2A241D] dark:hover:text-[#F3EFE6]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        {onDeleteAlbum && (
                          <button
                            type="button"
                            onClick={() => onDeleteAlbum(album.id)}
                            title="删除专题册"
                            aria-label={`删除专题册「${album.name}」`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6C6763] transition-colors hover:bg-[#F6F5F2] hover:text-[#242221] cursor-pointer dark:text-[#8E8578] dark:hover:bg-[#321E1B] dark:hover:text-[#F28C7B]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Progress Meter */}
                    <div className="mt-3.5">
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="font-mono font-medium text-[#242221] tabular-nums dark:text-[#D5CEC2]">
                          已收 {progress.filledCount} / {progress.targetCount} 张
                        </span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            progress.isComplete
                              ? 'text-[#242221] dark:text-[#F0D28D]'
                              : 'text-[#6C6763] dark:text-[#EB8B7A]'
                          }`}
                        >
                          {progress.percent}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E2DD] dark:bg-[#2B251F]">
                        <div
                          className={`h-full rounded-full transition-[width] duration-300 ${
                            progress.isComplete
                              ? 'bg-[#242221] dark:bg-gradient-to-r dark:from-[#B88934] dark:via-[#DFB763] dark:to-[#A67825]'
                              : 'bg-[#242221] dark:bg-gradient-to-r dark:from-[#B43B2B] dark:to-[#C98E4B]'
                          }`}
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>
                    </div>

                    {/* Card-Slot Binder Tray (卡槽缩略图 + 空位补卡) */}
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
                          className="group relative aspect-[2/3] overflow-hidden rounded-[7px] border border-[#E5E2DD] bg-[#EFEDE9] transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#C5A052] cursor-pointer dark:border-[#3A332A] dark:bg-[#231F1A] dark:hover:border-[#E4C37A]"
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
                          className="group flex aspect-[2/3] flex-col items-center justify-center gap-1 rounded-[7px] border border-dashed border-[#E5E2DD] bg-[#F6F5F2] text-[#6C6763] transition-colors hover:border-[#CFCBC4] hover:bg-[#FFFDFC] hover:text-[#242221] cursor-pointer dark:border-[#3E372E] dark:bg-[#191612] dark:text-[#7D756A] dark:hover:border-[#E4C37A] dark:hover:text-[#E4C37A]"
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
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E5E2DD] pt-3 dark:border-[#2C261F]">
                    <div className="flex items-center gap-1.5 text-[11.5px] text-[#6C6763] dark:text-[#A39A8C]">
                      {progress.isComplete ? (
                        <>
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-[#242221] dark:text-[#E4C37A]"
                            aria-hidden="true"
                          />
                          <span className="font-medium text-[#242221] dark:text-[#E8C882]">
                            本册全套入藏，已加盖典藏印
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
                          className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#E5E2DD] bg-[#FFFDFC] px-2.5 text-[11px] font-medium text-[#242221] transition-colors hover:border-[#CFCBC4] cursor-pointer dark:border-[#3C352C] dark:bg-[#221D17] dark:text-[#F09A8A] dark:hover:border-[#E4C37A]"
                        >
                          <Sparkles className="h-3 w-3 text-[#6C6763] dark:text-[#F09A8A]" aria-hidden="true" />
                          <span>去补卡</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onSelectAlbumFilter(isSelected ? '' : album.id)
                        }
                        className={`inline-flex min-h-[30px] items-center gap-1 rounded-md px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#8E2825] text-[#FFFDFC] dark:bg-[#E4C37A] dark:text-[#141210]'
                            : 'text-[#6C6763] hover:bg-[#F6F5F2] hover:text-[#242221] dark:text-[#C7BFB2] dark:hover:bg-[#29231C] dark:hover:text-[#F3EFE6]'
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
