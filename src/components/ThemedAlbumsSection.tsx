import { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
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
import {
  buildAlbumBinderSlots,
  formatCompactAlbumStatus,
  resolveExpandedAlbumId,
  toggleExpandedAlbumId,
} from '../utils/cardSystem';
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
  const [rawExpandedAlbumId, setRawExpandedAlbumId] = useState<string | null>(
    null
  );
  const expandedAlbumId = resolveExpandedAlbumId(rawExpandedAlbumId, albums);

  const evaluatedAlbums = albums.map((album) => ({
    album,
    progress: computeAlbumProgress(album, items),
    binderSlots: buildAlbumBinderSlots(album, items),
  }));

  const completedCount = evaluatedAlbums.filter(
    (entry) => entry.progress.isComplete
  ).length;

  const expandedEntry =
    evaluatedAlbums.find((entry) => entry.album.id === expandedAlbumId) ?? null;

  const handleToggleExpand = (albumId: string) => {
    setRawExpandedAlbumId((prev) => toggleExpandedAlbumId(prev, albumId));
  };

  return (
    <section
      aria-label="专题收藏册"
      data-testid="collector-albums-section"
      className="mt-3.5 md:mt-5"
    >
      {/* Quiet Understated Shelf Header (Mobile & Desktop) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 text-[#7E6084] dark:text-[#BBA7CE]">
          <BookOpen
            className="h-3.5 w-3.5 shrink-0 text-[#B484AE] dark:text-[#C8B2D8]"
            aria-hidden="true"
          />
          <h2 className="text-[12.5px] font-medium tracking-[0.04em] text-[#7A5E82] md:text-[13px] dark:text-[#C5B2D4]">
            专题收藏册
          </h2>
          {albums.length > 0 && (
            <>
              <span
                aria-hidden="true"
                className="text-[#D4B8D4] dark:text-[#5B4A78]"
              >
                ·
              </span>
              <span className="font-mono text-[11px] text-[#9A7A9D] tabular-nums dark:text-[#9E8AB2]">
                {completedCount}/{albums.length} 齐
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          data-testid="create-album-btn"
          onClick={() => onOpenAlbumModal()}
          className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg px-2 text-[12px] font-medium text-[#8C6892] whitespace-nowrap transition-colors hover:bg-[#F7EAF5]/80 hover:text-[#BD4E82] active:scale-[0.97] cursor-pointer dark:text-[#BBA7CE] dark:hover:bg-[#2B2242] dark:hover:text-[#F6B4D6]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>新建册</span>
        </button>
      </div>

      {/* Empty State: Whisper-Quiet Single-Row Bar */}
      {evaluatedAlbums.length === 0 ? (
        <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-dashed border-[#EBD6EA]/90 bg-[#FFFBFD]/65 px-3.5 py-2.5 dark:border-[#3E3159] dark:bg-[#211934]/60">
          <p className="truncate text-[12px] text-[#8E6F94] dark:text-[#BBA7CE]">
            按主题整理系列藏卡与补卡进度
          </p>
          <button
            type="button"
            onClick={() => onOpenAlbumModal()}
            className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg border border-[#E7CCE2] bg-[#FFFBFD] px-2.5 text-[11.5px] font-medium text-[#7A3F68] whitespace-nowrap transition-colors hover:border-[#D498C4] cursor-pointer dark:border-[#493A68] dark:bg-[#271F3D] dark:text-[#F6D4EA]"
          >
            <FolderPlus className="h-3 w-3" aria-hidden="true" />
            <span>创建</span>
          </button>
        </div>
      ) : (
        <>
          {/* Tactile Mini-Binder Shelf (Default View on Both Mobile & Desktop) */}
          <div
            data-testid="compact-albums-shelf"
            className={`deck-scroll-rail mt-2 flex items-stretch gap-2.5 overflow-x-auto pb-0.5 md:grid md:overflow-visible ${
              evaluatedAlbums.length === 1
                ? 'md:grid-cols-1'
                : evaluatedAlbums.length === 2
                  ? 'md:grid-cols-2'
                  : 'md:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {evaluatedAlbums.map(({ album, progress }) => {
              const isExpanded = expandedAlbumId === album.id;
              const isSelected = activeAlbumId === album.id;
              const previewItem = progress.matchedItems[0] ?? null;
              const desktopSlotCap = evaluatedAlbums.length === 1 ? 5 : 4;
              const miniSlotTotal = Math.min(Math.max(progress.targetCount, 3), desktopSlotCap);
              const filledMiniItems = progress.matchedItems.slice(0, miniSlotTotal);
              const emptyMiniSlots = Math.max(0, miniSlotTotal - filledMiniItems.length);

              return (
                <button
                  key={album.id}
                  type="button"
                  data-testid={`compact-album-trigger-${album.id}`}
                  aria-expanded={isExpanded}
                  aria-label={`${isExpanded ? '收起' : '展开'}专题收藏册「${album.name}」，当前进度 ${progress.filledCount}/${progress.targetCount}`}
                  onClick={() => handleToggleExpand(album.id)}
                  className={`group relative flex min-h-[56px] shrink-0 items-center justify-between gap-3 overflow-hidden rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    evaluatedAlbums.length === 1
                      ? 'w-full'
                      : 'min-w-[248px] max-w-[290px] md:min-w-0 md:max-w-none'
                  } ${
                    isExpanded || isSelected
                      ? 'border-[#DFB4D6] bg-[#FFFBFD] text-[#3B2640] shadow-[0_4px_14px_-10px_rgba(176,92,150,0.28)] dark:border-[#6C5294] dark:bg-[#28203E] dark:text-[#FAF4FC]'
                      : 'border-[#EFE0EE]/90 bg-[#FFFBFD]/78 text-[#4B3650] hover:border-[#E2C2DF] hover:bg-[#FFFBFD] dark:border-[#3A2F54]/90 dark:bg-[#201833]/78 dark:text-[#E8DCF2] dark:hover:border-[#534276] dark:hover:bg-[#251D39]'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    {/* Lead Cover Thumbnail or Subtle Book Emblem */}
                    <div className="relative h-9 w-[26px] shrink-0 overflow-hidden rounded-[5px] border border-[#EAD4E8] bg-[#F8EFF9] dark:border-[#473866] dark:bg-[#2A2140]">
                      {previewItem ? (
                        <ArchivalImage
                          src={previewItem.coverUrl}
                          alt={previewItem.title}
                          category={previewItem.category}
                          title={previewItem.title}
                          compact
                          className="h-full w-full"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#B890BA] dark:text-[#8E79AE]">
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        </div>
                      )}
                    </div>

                    {/* Title + Tag & Tabular Progress */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`truncate text-[13.5px] font-medium leading-tight ${
                            isSelected
                              ? 'text-[#BD4E82] dark:text-[#F6D88C]'
                              : 'text-[#3F2A45] dark:text-[#F5ECFA]'
                          }`}
                        >
                          {album.name}
                        </span>
                        {progress.isComplete && (
                          <Award
                            className="h-3.5 w-3.5 shrink-0 text-[#CFA052] dark:text-[#F5D68E]"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[10.5px] text-[#947698] tabular-nums dark:text-[#A996BE]">
                        {album.tag ? `#${album.tag} · ` : ''}
                        {formatCompactAlbumStatus(progress)}
                      </p>
                    </div>
                  </div>

                  {/* Tactile Mini Card-Slot Preview Strip (Filled Posters + Dashed Empty Pockets) */}
                  <div className="flex shrink-0 items-center gap-2">
                    <div
                      aria-hidden="true"
                      className="flex items-center gap-1"
                    >
                      {filledMiniItems.map((item) => (
                        <span
                          key={item.id}
                          className="block h-8 w-[22px] overflow-hidden rounded-[4px] border border-[#E5C6E2] bg-[#F7EFFA] shadow-2xs md:h-9 md:w-[25px] dark:border-[#534276] dark:bg-[#251D3A]"
                        >
                          <ArchivalImage
                            src={item.coverUrl}
                            alt=""
                            category={item.category}
                            title={item.title}
                            compact
                            className="h-full w-full"
                          />
                        </span>
                      ))}
                      {Array.from({ length: emptyMiniSlots }).map((_, idx) => (
                        <span
                          key={`mini-empty-${album.id}-${idx}`}
                          className={`flex h-8 w-[22px] items-center justify-center rounded-[4px] border border-dashed border-[#E5CCE3] bg-[#FCF6FC]/90 text-[#C6A2C8] md:h-9 md:w-[25px] dark:border-[#493A68] dark:bg-[#1D162F]/80 dark:text-[#766396] ${
                            idx >= 3 ? 'hidden sm:flex' : ''
                          }`}
                        >
                          <Plus className="h-2.5 w-2.5 opacity-75" />
                        </span>
                      ))}
                    </div>

                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-[#A484A8] transition-transform duration-200 dark:text-[#9E8AB2] ${
                        isExpanded ? 'rotate-180 text-[#BD4E82] dark:text-[#F6B4D6]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </div>

                  {/* Hairline Progress Sliver Along Bottom Edge */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[#F3E6F2] dark:bg-[#31264A]"
                  >
                    <span
                      className={`block h-full transition-[width] duration-300 ${
                        progress.isComplete
                          ? 'bg-gradient-to-r from-[#E580AE] via-[#C67CE0] to-[#E8B862]'
                          : 'bg-gradient-to-r from-[#E578A6] to-[#B182E4]'
                      }`}
                      style={{ width: `${progress.percent}%` }}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          {/* On-Demand Expanded Card Binder Drawer (Only Visible When User Expands an Album) */}
          {expandedEntry && (() => {
            const { album, progress, binderSlots } = expandedEntry;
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
              <div
                data-testid="expanded-album-binder"
                className="mt-2.5"
              >
                {/* Mobile Expanded Card-Binder Page (< md) */}
                <article
                  data-testid={`mobile-album-binder-${album.id}`}
                  className={`album-binder-page overflow-hidden md:hidden ${
                    isSelected ? 'album-binder-page-selected' : ''
                  }`}
                >
                  <div className="relative flex">
                    {/* Tactile Left Binder Spine Margin */}
                    <div
                      aria-hidden="true"
                      className="flex w-[15px] shrink-0 flex-col items-center justify-evenly bg-gradient-to-b from-[#FDF0F7] via-[#F6EEFC] to-[#FCF1F6] py-5 dark:from-[#261D3D] dark:via-[#1E1731] dark:to-[#241B38]"
                    >
                      <span className="h-[6px] w-[6px] rounded-full border border-[#DFB9D8] bg-[#FFFBFD] dark:border-[#55447A] dark:bg-[#141022]" />
                      <span className="h-[6px] w-[6px] rounded-full border border-[#DFB9D8] bg-[#FFFBFD] dark:border-[#55447A] dark:bg-[#141022]" />
                      <span className="h-[6px] w-[6px] rounded-full border border-[#DFB9D8] bg-[#FFFBFD] dark:border-[#55447A] dark:bg-[#141022]" />
                    </div>

                    <div className="album-binder-spine min-w-0 flex-1 py-3">
                      <div className="flex items-start justify-between gap-2 pl-3 pr-2">
                        <div className="min-w-0 flex-1 pt-0.5">
                          <div className="flex items-baseline gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onSelectAlbumFilter(isSelected ? '' : album.id)
                              }
                              className={`truncate text-left font-editorial text-[15px] font-semibold tracking-[0.02em] transition-colors cursor-pointer ${
                                isSelected
                                  ? 'text-[#BD4E82] dark:text-[#F6B4D6]'
                                  : 'text-[#3B283E] hover:opacity-75 dark:text-[#FAF4FC]'
                              }`}
                            >
                              {album.name}
                            </button>
                            <span
                              className={`shrink-0 font-mono text-[11px] font-semibold tabular-nums ${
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

                        <div className="flex shrink-0 items-center">
                          {onExportAlbumPoster && (
                            <button
                              type="button"
                              onClick={() =>
                                onExportAlbumPoster(album, progress.matchedItems)
                              }
                              title="导出套组海报"
                              aria-label={`导出专题册「${album.name}」海报`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#95759A] transition-colors hover:bg-[#FAF0F8] hover:text-[#3B283E] cursor-pointer dark:text-[#B49EC6] dark:hover:bg-[#31264A]"
                            >
                              <ImageDown className="h-[14px] w-[14px]" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenAlbumModal(album)}
                            title="编辑专题册"
                            aria-label={`编辑专题册「${album.name}」`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#95759A] transition-colors hover:bg-[#FAF0F8] hover:text-[#3B283E] cursor-pointer dark:text-[#B49EC6] dark:hover:bg-[#31264A]"
                          >
                            <Pencil className="h-[14px] w-[14px]" aria-hidden="true" />
                          </button>
                          {onDeleteAlbum && (
                            <button
                              type="button"
                              onClick={() => onDeleteAlbum(album.id)}
                              title="删除专题册"
                              aria-label={`删除专题册「${album.name}」`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#95759A] transition-colors hover:bg-[#FFF0F6] hover:text-[#C25686] cursor-pointer dark:text-[#B49EC6] dark:hover:bg-[#3B2340]"
                            >
                              <Trash2 className="h-[14px] w-[14px]" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Horizontal Swipeable Card-Pocket Row */}
                      <div className="relative mt-2.5">
                        <div
                          data-testid={`mobile-album-slots-rail-${album.id}`}
                          className="deck-scroll-rail flex snap-x snap-proximity scroll-px-3 gap-2.5 overflow-x-auto px-3 pb-1 pt-0.5"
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
                                  className="foil-album-card-mini group flex w-[88px] shrink-0 snap-start flex-col overflow-hidden text-left cursor-pointer"
                                >
                                  <div className="relative h-[102px] w-full overflow-hidden bg-[#F7EFFA] dark:bg-[#221A34]">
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
                                  <div className="foil-card-nameplate px-2 py-1">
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
                                  className="album-binder-pocket album-binder-pocket-target group flex h-[126px] w-[88px] shrink-0 snap-start flex-col justify-between px-2 pb-2 pt-3 text-left cursor-pointer hover:border-[#D99BC4]"
                                >
                                  <span className="font-mono text-[8.5px] font-medium tracking-[0.06em] text-[#A47CA8] tabular-nums dark:text-[#B29BC6]">
                                    {slot.code}
                                  </span>
                                  <div
                                    aria-hidden="true"
                                    className="flex flex-1 items-center justify-center text-[#D4B6DA] transition-colors group-hover:text-[#C25686] dark:text-[#66548A]"
                                  >
                                    {slot.category === 'person' ? (
                                      <UserRound className="h-6 w-6 stroke-[1.25]" />
                                    ) : slot.category === 'character' ? (
                                      <Sparkles className="h-5 w-5 stroke-[1.25]" />
                                    ) : (
                                      <Film className="h-6 w-6 stroke-[1.25]" />
                                    )}
                                  </div>
                                  <p className="line-clamp-2 w-full border-t border-[#EAD7EC] pt-1 text-center font-editorial text-[10px] font-medium leading-[1.25] text-[#7A5E80] dark:border-[#3D3156] dark:text-[#C4B2D6]">
                                    {slot.title}
                                  </p>
                                </button>
                              );
                            }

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
                                className="album-binder-pocket group flex h-[126px] w-[88px] shrink-0 snap-start flex-col items-center justify-between px-2 pb-2 pt-3 cursor-pointer hover:border-[#D99BC4]"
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
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-[#FFFBFD] to-transparent dark:from-[#231C35]"
                        />
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 pl-3 pr-2 text-[11px] text-[#8E6F92] dark:text-[#B4A0C6]">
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
                              className="inline-flex min-h-[34px] items-center rounded-lg px-2 text-[12px] font-medium text-[#BD4E82] transition-colors hover:bg-[#FDF0F7] cursor-pointer dark:text-[#F6B4D6] dark:hover:bg-[#31254A]"
                            >
                              去补卡
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onSelectAlbumFilter(isSelected ? '' : album.id)
                            }
                            className={`inline-flex min-h-[34px] items-center rounded-lg px-2 text-[12px] font-medium transition-colors cursor-pointer ${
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

                {/* Desktop Expanded Card-Binder Sheet (md+) */}
                <article
                  data-testid={`album-card-${album.id}`}
                  className={`album-binder-sheet hidden flex-col justify-between p-5 md:flex ${
                    progress.isComplete ? 'album-binder-complete' : ''
                  } ${
                    isSelected
                      ? 'ring-2 ring-[#C25686] ring-offset-2 ring-offset-[#FDF8FC] dark:ring-[#F5D68E] dark:ring-offset-[#161024]'
                      : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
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
                          <span className="font-mono text-[12px] text-[#8E6F94] tabular-nums dark:text-[#BBA7CE]">
                            {formatCompactAlbumStatus(progress)}
                          </span>
                          {progress.isComplete && (
                            <span
                              data-testid={`album-complete-badge-${album.id}`}
                              className="album-complete-seal"
                            >
                              <Award className="h-3 w-3" aria-hidden="true" />
                              <span>已集齐</span>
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

                      <div className="flex shrink-0 items-center gap-1">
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

                    {/* Card-Slot Binder Tray */}
                    <div
                      className={`mt-4 grid gap-2.5 ${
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
                          className="group flex aspect-[2/3] max-h-[156px] flex-col items-center justify-center gap-1 rounded-[8px] border border-dashed border-[#E6CCE4] bg-[#FCF6FC] text-[#9A7A9E] transition-colors hover:border-[#D48CB8] hover:bg-[#FFFBFD] hover:text-[#BD4E82] cursor-pointer dark:border-[#4B3B6B] dark:bg-[#211934] dark:text-[#A490BC] dark:hover:border-[#F5D68E] dark:hover:text-[#F5D68E]"
                        >
                          <Plus className="h-3.5 w-3.5 transition-transform group-hover:scale-110" aria-hidden="true" />
                          <span className="text-[10px] font-medium tracking-[0.04em]">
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
                            : 'text-[#7F6482] hover:bg-[#FAF0F8] hover:text-[#3B2640] dark:text-[#CDBBDD] dark:hover:bg-[#31254A] dark:hover:text-[#FAF4FC]'
                        }`}
                      >
                        <span>{isSelected ? '取消筛选' : '只看本册'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRawExpandedAlbumId(null)}
                        className="inline-flex min-h-[30px] items-center rounded-lg px-2 text-[11px] text-[#8E6F94] hover:bg-[#FAF0F8] hover:text-[#3B2640] cursor-pointer dark:text-[#BBA7CE] dark:hover:bg-[#31254A]"
                      >
                        收起
                      </button>
                    </div>
                  </div>
                </article>
              </div>
            );
          })()}
        </>
      )}
    </section>
  );
}
