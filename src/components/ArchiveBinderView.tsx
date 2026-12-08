import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Heart,
  Layers,
  Star,
} from 'lucide-react';
import type { ArchiveItem, CollectionStatus } from '../types/archive';
import { CATEGORY_LABELS, getStatusLabel } from '../utils/archive';
import { resolveCollectibleCardMeta } from '../utils/cardSystem';
import { computeItemCompleteness } from '../utils/collector';
import { formatHalfStarRating } from '../utils/richArchive';
import { playArchivalSound } from '../utils/soundEffects';
import { ArchivalImage } from './ArchivalImage';
import { RoyalCrownEmblem, RoyalFiligreeCorners } from './RoyalCourtOrnaments';

interface ArchiveBinderViewProps {
  items: ArchiveItem[];
  onSelectItem: (item: ArchiveItem) => void;
  onOpenCardModal?: (item: ArchiveItem) => void;
  onQuickUpdateStatus?: (item: ArchiveItem, status: CollectionStatus) => void;
}

const SLOTS_PER_PAGE = 4;
const SLOTS_PER_SPREAD = SLOTS_PER_PAGE * 2;

export function ArchiveBinderView({
  items,
  onSelectItem,
  onOpenCardModal,
  onQuickUpdateStatus,
}: ArchiveBinderViewProps) {
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [turnDir, setTurnDir] = useState<'next' | 'prev' | null>(null);

  const totalSpreads = Math.max(1, Math.ceil(items.length / SLOTS_PER_SPREAD));
  const safeSpread = Math.min(spreadIndex, totalSpreads - 1);

  useEffect(() => {
    if (spreadIndex >= totalSpreads) {
      setSpreadIndex(Math.max(0, totalSpreads - 1));
    }
  }, [spreadIndex, totalSpreads]);

  const goToSpread = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(totalSpreads - 1, nextIdx));
    if (clamped === safeSpread) return;
    setTurnDir(clamped > safeSpread ? 'next' : 'prev');
    setSpreadIndex(clamped);
    playArchivalSound('pageFlip');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        goToSpread(safeSpread + 1);
      } else if (e.key === 'ArrowLeft') {
        goToSpread(safeSpread - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [safeSpread, totalSpreads]);

  const { leftSlots, rightSlots, leftPageNo, rightPageNo } = useMemo(() => {
    const start = safeSpread * SLOTS_PER_SPREAD;
    const left: Array<ArchiveItem | null> = [];
    const right: Array<ArchiveItem | null> = [];
    for (let i = 0; i < SLOTS_PER_PAGE; i += 1) {
      left.push(items[start + i] ?? null);
      right.push(items[start + SLOTS_PER_PAGE + i] ?? null);
    }
    return {
      leftSlots: left,
      rightSlots: right,
      leftPageNo: safeSpread * 2 + 1,
      rightPageNo: safeSpread * 2 + 2,
    };
  }, [items, safeSpread]);

  const renderPocket = (
    item: ArchiveItem | null,
    slotIndex: number,
    pageSide: 'L' | 'R'
  ) => {
    if (!item) {
      return (
        <div
          key={`empty-${pageSide}-${slotIndex}`}
          className="flex aspect-[3/4.35] flex-col items-center justify-center rounded-xl border border-dashed border-[#DFC7DE]/80 bg-[#FAF2FA]/45 p-3 text-center dark:border-[#493A68]/70 dark:bg-[#1A132B]/45"
        >
          <span className="font-mono text-[10px] tracking-[0.18em] text-[#A98BAD] dark:text-[#7D6A94]">
            SLOT {String(slotIndex + 1).padStart(2, '0')}
          </span>
          <span className="mt-1.5 font-editorial text-xs text-[#9C7EA1] dark:text-[#88749E]">
            虚位以待
          </span>
        </div>
      );
    }

    const cardMeta = resolveCollectibleCardMeta(item);
    const completeness = computeItemCompleteness(item);
    const isHighRarity =
      item.status === 'favorite' ||
      item.rating >= 4.5 ||
      completeness.tier === 'masterpiece';
    const isFavorite = item.status === 'favorite';

    return (
      <div
        key={item.id}
        data-binder-card={item.id}
        className={`binder-pocket group relative flex flex-col overflow-hidden rounded-xl border p-1.5 transition-all duration-200 hover:-translate-y-0.5 ${
          isHighRarity
            ? 'border-[#DEB168]/85 bg-gradient-to-b from-[#FFFDF8] to-[#FCF2F7] shadow-[0_8px_18px_-12px_rgba(182,118,54,0.45)] dark:border-[#ECC87E]/55 dark:from-[#2A2040] dark:to-[#201733]'
            : 'border-[#E6CFE5] bg-[#FFFBFD] shadow-[0_6px_14px_-12px_rgba(122,74,132,0.3)] dark:border-[#443563] dark:bg-[#231B36]'
        }`}
      >
        {/* Pocket corner photo-mount tabs */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1 top-1 h-2.5 w-2.5 rounded-tl-[4px] border-l-2 border-t-2 border-[#D4A657]/60"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-1 top-1 h-2.5 w-2.5 rounded-tr-[4px] border-r-2 border-t-2 border-[#D4A657]/60"
        />

        <button
          type="button"
          onClick={() => onSelectItem(item)}
          aria-label={`翻阅卡册条目「${item.title}」`}
          className="flex flex-1 flex-col text-left cursor-pointer"
        >
          <div className="mb-1 flex items-center justify-between px-1 font-mono text-[9.5px] tabular-nums">
            <span className="text-[#8E7092] dark:text-[#B4A0C6]">
              {item.accessionNo}
            </span>
            <span
              className={
                isHighRarity
                  ? 'font-semibold text-[#B67A25] dark:text-[#F6D88C]'
                  : 'text-[#9B7EA0] dark:text-[#9E8BB3]'
              }
            >
              {cardMeta.rarityCode}
            </span>
          </div>

          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[8px] ring-1 ring-black/6 dark:ring-white/10">
            <ArchivalImage
              src={item.coverUrl}
              alt={`${item.title}封面`}
              title={item.title}
              category={item.category}
              className="h-full w-full"
              imgClassName="transition-transform duration-300 group-hover:scale-[1.04]"
            />
            {isHighRarity && (
              <div
                aria-hidden="true"
                className="binder-foil-sheen pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              />
            )}
          </div>

          <div className="mt-1.5 px-1 pb-0.5">
            <h3 className="line-clamp-1 font-editorial text-[13px] font-medium text-[#3B2640] group-hover:text-[#BD4E82] dark:text-[#FAF4FC] dark:group-hover:text-[#F6D88C]">
              {item.title}
            </h3>
            <div className="mt-0.5 flex items-center justify-between gap-1 font-mono text-[10px] tabular-nums text-[#8B6D91] dark:text-[#B4A0C6]">
              <span className="truncate">
                {item.year || CATEGORY_LABELS[item.category]} ·{' '}
                {getStatusLabel(item.status, item.category)}
              </span>
              {item.rating > 0 && (
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[#B67A25] dark:text-[#F6D88C]">
                  <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                  {formatHalfStarRating(item.rating)}
                </span>
              )}
            </div>
            {item.soundtrack?.title && (
              <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-[#9A729D] dark:text-[#CCAAD2]">
                <Disc3 className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.soundtrack.title}</span>
              </p>
            )}
          </div>
        </button>

        {/* Subtle pocket hover controls */}
        {(onOpenCardModal || onQuickUpdateStatus) && (
          <div className="absolute right-2.5 top-7 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
            {onQuickUpdateStatus && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickUpdateStatus(item, isFavorite ? 'watched' : 'favorite');
                }}
                aria-label={isFavorite ? `取消挚爱「${item.title}」` : `标记挚爱「${item.title}」`}
                className={`flex h-7 w-7 items-center justify-center rounded-lg border backdrop-blur-xs cursor-pointer ${
                  isFavorite
                    ? 'border-[#F6B4D6]/65 bg-[#25173B]/85 text-[#F6B4D6]'
                    : 'border-white/25 bg-[#25173B]/75 text-white/90 hover:text-[#F6B4D6]'
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
              </button>
            )}
            {onOpenCardModal && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCardModal(item);
                }}
                aria-label={`实体藏卡「${item.title}」`}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#F6D88C]/40 bg-[#25173B]/80 text-[#F6D88C] backdrop-blur-xs cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      aria-label="实体卡册双页翻阅"
      data-testid="archive-binder-view"
      className="mx-auto max-w-[1180px] px-4 pt-3 pb-10 min-[420px]:px-5 md:px-8"
    >
      {/* Hardcover Album Outer Frame */}
      <div className="binder-cover-shell relative overflow-hidden rounded-[24px] border border-[#DFC0DC] bg-gradient-to-br from-[#F7EAF6] via-[#FFFBFD] to-[#F4E7F5] p-2.5 shadow-[0_24px_48px_-28px_rgba(116,58,128,0.34)] sm:p-4 dark:border-[#4D3D70] dark:from-[#1B132C] dark:via-[#221938] dark:to-[#181128]">
        <RoyalFiligreeCorners size={22} variant="gold" />

        {/* Binder Top Running Header */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-2 pt-1">
          <div className="flex items-center gap-2 text-xs text-[#7B5D82] dark:text-[#C5B1D9]">
            <BookOpen className="h-4 w-4 text-[#B67A25] dark:text-[#F6D88C]" aria-hidden="true" />
            <span className="font-editorial text-[14px] font-medium text-[#3B2640] dark:text-[#FAF4FC]">
              私人精装集卡册
            </span>
            <span aria-hidden="true" className="opacity-45">·</span>
            <span className="font-mono text-[11px] tabular-nums">
              第 {safeSpread + 1} / {totalSpreads} 跨页 · 共 {items.length} 枚
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="binder-prev-spread"
              disabled={safeSpread === 0}
              onClick={() => goToSpread(safeSpread - 1)}
              aria-label="翻到上一跨页"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E5CBE3] bg-[#FFFBFD] px-3 text-xs font-medium text-[#4D3354] cursor-pointer transition-colors hover:border-[#DDA86B] hover:text-[#BD4E82] disabled:opacity-40 disabled:cursor-not-allowed dark:border-[#493A68] dark:bg-[#241B38] dark:text-[#EFE4F8] dark:hover:border-[#F6D88C]"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>上一页</span>
            </button>
            <button
              type="button"
              data-testid="binder-next-spread"
              disabled={safeSpread >= totalSpreads - 1}
              onClick={() => goToSpread(safeSpread + 1)}
              aria-label="翻到下一跨页"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E5CBE3] bg-[#FFFBFD] px-3 text-xs font-medium text-[#4D3354] cursor-pointer transition-colors hover:border-[#DDA86B] hover:text-[#BD4E82] disabled:opacity-40 disabled:cursor-not-allowed dark:border-[#493A68] dark:bg-[#241B38] dark:text-[#EFE4F8] dark:hover:border-[#F6D88C]"
            >
              <span>下一页</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Open Two-Page Book Spread */}
        <div
          key={`spread-${safeSpread}`}
          className={`relative grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-0 ${
            turnDir === 'next'
              ? 'binder-spread-next'
              : turnDir === 'prev'
                ? 'binder-spread-prev'
                : ''
          }`}
        >
          {/* Left Page */}
          <div className="binder-page-left relative rounded-2xl border border-[#E9D4E8] bg-[#FFFDFB] p-3.5 shadow-[inset_-14px_0_24px_-18px_rgba(88,48,96,0.18)] sm:p-5 md:rounded-r-none md:border-r-0 dark:border-[#463765] dark:bg-[#221A35] dark:shadow-[inset_-18px_0_28px_-14px_rgba(0,0,0,0.45)]">
            <div className="mb-3 flex items-center justify-between border-b border-[#EFE0EE] pb-2 font-mono text-[10px] tracking-[0.16em] text-[#9A7B9E] dark:border-[#3A2E56] dark:text-[#9D8AB3]">
              <span>CINÉARCHIVE VOL. I</span>
              <span className="tabular-nums">P.{String(leftPageNo).padStart(2, '0')}</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {leftSlots.map((slotItem, idx) => renderPocket(slotItem, idx, 'L'))}
            </div>
            <div className="mt-3.5 flex items-center justify-between border-t border-[#EFE0EE] pt-2 text-[10.5px] text-[#9A7B9E] dark:border-[#3A2E56] dark:text-[#9D8AB3]">
              <span className="font-editorial italic">光影志 · 典藏正页</span>
              <span className="font-mono tabular-nums">— {leftPageNo} —</span>
            </div>
          </div>

          {/* Center Spine Crease & Binding Rings (Desktop) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-3 left-1/2 z-10 hidden w-7 -translate-x-1/2 flex-col items-center justify-evenly md:flex"
          >
            <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-gradient-to-b from-transparent via-[#CFA66A]/65 to-transparent" />
            {[0, 1, 2].map((ring) => (
              <span
                key={ring}
                className="relative h-3 w-6 rounded-full border border-[#D4A657]/60 bg-gradient-to-b from-[#FAF0DC] via-[#D9AE62] to-[#9E7130] shadow-xs dark:from-[#524075] dark:via-[#D9B66A] dark:to-[#3E2F59]"
              />
            ))}
          </div>

          {/* Right Page */}
          <div className="binder-page-right relative rounded-2xl border border-[#E9D4E8] bg-[#FFFDFB] p-3.5 shadow-[inset_14px_0_24px_-18px_rgba(88,48,96,0.18)] sm:p-5 md:rounded-l-none dark:border-[#463765] dark:bg-[#221A35] dark:shadow-[inset_18px_0_28px_-14px_rgba(0,0,0,0.45)]">
            <div className="mb-3 flex items-center justify-between border-b border-[#EFE0EE] pb-2 font-mono text-[10px] tracking-[0.16em] text-[#9A7B9E] dark:border-[#3A2E56] dark:text-[#9D8AB3]">
              <span className="inline-flex items-center gap-1">
                <RoyalCrownEmblem size={11} className="text-[#C79744] dark:text-[#F6D88C]" />
                <span>FOLIO EDITION</span>
              </span>
              <span className="tabular-nums">P.{String(rightPageNo).padStart(2, '0')}</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {rightSlots.map((slotItem, idx) => renderPocket(slotItem, idx, 'R'))}
            </div>
            <div className="mt-3.5 flex items-center justify-between border-t border-[#EFE0EE] pt-2 text-[10.5px] text-[#9A7B9E] dark:border-[#3A2E56] dark:text-[#9D8AB3]">
              <span className="font-mono tabular-nums">— {rightPageNo} —</span>
              <span className="font-editorial italic">左右方向键可快速翻页</span>
            </div>
          </div>
        </div>

        {/* Spread Index Dots */}
        {totalSpreads > 1 && (
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
            {Array.from({ length: totalSpreads }).map((_, idx) => {
              const active = idx === safeSpread;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => goToSpread(idx)}
                  aria-label={`跳至第 ${idx + 1} 跨页`}
                  aria-current={active ? 'page' : undefined}
                  className={`h-7 min-w-[28px] rounded-lg px-2 font-mono text-[11px] tabular-nums transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#BD4E82] text-[#FFFBFD] dark:bg-[#F6D88C] dark:text-[#231438]'
                      : 'border border-[#E8D2E8] bg-[#FFFBFD]/80 text-[#7E6184] hover:border-[#DDA86B] dark:border-[#493A68] dark:bg-[#231B36] dark:text-[#BBA7CE]'
                  }`}
                >
                  {idx * 2 + 1}-{idx * 2 + 2}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
