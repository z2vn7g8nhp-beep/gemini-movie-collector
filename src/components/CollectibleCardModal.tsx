import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Disc3,
  Download,
  Edit3,
  Loader2,
  RotateCw,
  Star,
  X,
} from 'lucide-react';
import type { ArchiveItem } from '../types/archive';
import {
  CATEGORY_LABELS,
  getRelatedItems,
  getStatusLabel,
} from '../utils/archive';
import {
  renderCollectibleCardPng,
  saveOrShareDataUrl,
  type ExportTheme,
} from '../utils/cardCanvasExport';
import { resolveCollectibleCardMeta } from '../utils/cardSystem';
import { computeItemCompleteness } from '../utils/collector';
import { formatHalfStarRating } from '../utils/richArchive';
import { playArchivalSound } from '../utils/soundEffects';
import { ArchivalImage } from './ArchivalImage';
import {
  RoyalCrownEmblem,
  RoyalFiligreeCorners,
} from './RoyalCourtOrnaments';

interface CollectibleCardModalProps {
  item: ArchiveItem | null;
  allItems: ArchiveItem[];
  onClose: () => void;
  onSelectItem: (item: ArchiveItem) => void;
  onOpenDetailEdit: (item: ArchiveItem) => void;
  onNotice?: (message: string) => void;
}

export function CollectibleCardModal({
  item,
  allItems,
  onClose,
  onSelectItem,
  onOpenDetailEdit,
  onNotice,
}: CollectibleCardModalProps) {
  const [flipped, setFlipped] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportTheme, setExportTheme] = useState<ExportTheme>('darkroom');
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setFlipped(false);
    setExportOpen(false);
    setExportUrl(null);
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  }, [item?.id]);

  // Subtle mobile gyroscope tilt when supported & reduced-motion is off
  useEffect(() => {
    if (!item || exportOpen) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof window === 'undefined') return;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      const ry = Math.max(-10, Math.min(10, (e.gamma / 35) * 10));
      const rx = Math.max(-10, Math.min(10, ((e.beta - 45) / 35) * -10));
      const gx = Math.max(8, Math.min(92, 50 + ry * 3.5));
      const gy = Math.max(8, Math.min(92, 50 - rx * 3.5));
      setTilt({ rx, ry, gx, gy, active: true });
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, [item, exportOpen]);

  const handleToggleFlip = (nextFlipped?: boolean) => {
    setFlipped((prev) => {
      const target = typeof nextFlipped === 'boolean' ? nextFlipped : !prev;
      if (target !== prev) playArchivalSound('pageFlip');
      return target;
    });
  };

  useEffect(() => {
    if (!item) return;
    const currentIndex = allItems.findIndex((i) => i.id === item.id);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === ' ' || e.key === 'Enter') {
        if ((e.target as HTMLElement)?.tagName !== 'BUTTON') {
          e.preventDefault();
          handleToggleFlip();
        }
      } else if (e.key === 'ArrowRight' && allItems.length > 1 && currentIndex >= 0) {
        playArchivalSound('pageFlip');
        onSelectItem(allItems[(currentIndex + 1) % allItems.length]);
      } else if (e.key === 'ArrowLeft' && allItems.length > 1 && currentIndex >= 0) {
        playArchivalSound('pageFlip');
        onSelectItem(
          allItems[(currentIndex - 1 + allItems.length) % allItems.length]
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, allItems, onClose, onSelectItem]);

  if (!item) return null;

  const completeness = computeItemCompleteness(item);
  const cardMeta = resolveCollectibleCardMeta(item);
  const isMasterpiece = completeness.tier === 'masterpiece';
  const isHoloRare =
    item.status === 'favorite' || item.rating >= 4.5 || isMasterpiece;
  const related = getRelatedItems(item, allItems);
  const currentIndex = allItems.findIndex((i) => i.id === item.id);
  const hasSiblings = allItems.length > 1 && currentIndex >= 0;

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const ry = (px - 0.5) * 18;
    const rx = (0.5 - py) * 16;
    setTilt({
      rx,
      ry,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  };

  const handleStagePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  const goPrev = () => {
    if (!hasSiblings) return;
    onSelectItem(
      allItems[(currentIndex - 1 + allItems.length) % allItems.length]
    );
  };

  const goNext = () => {
    if (!hasSiblings) return;
    onSelectItem(allItems[(currentIndex + 1) % allItems.length]);
  };

  const checklist: Array<{ key: string; label: string; done: boolean }> = [
    { key: 'cover', label: '封面剧照', done: completeness.criteria.cover },
    { key: 'rating', label: '星级评分', done: completeness.criteria.rating },
    { key: 'story', label: '台词或手记', done: completeness.criteria.story },
    { key: 'tags', label: '标签归类（≥2）', done: completeness.criteria.tags },
    {
      key: 'depth',
      label: item.category === 'character' ? '设定档案 / 关联' : '影人角色关联',
      done: completeness.criteria.depth,
    },
  ];

  const backStory =
    item.quote ||
    item.notes ||
    item.characterProfile?.bio ||
    item.summary ||
    '尚未写下收藏手记或台词，点击下方「去打磨」点亮典藏级档案。';

  const handleGenerateExport = async (theme: ExportTheme = exportTheme) => {
    setExportOpen(true);
    setExportTheme(theme);
    setExporting(true);
    setExportUrl(null);
    try {
      const url = await renderCollectibleCardPng(item, theme);
      setExportUrl(url);
    } finally {
      setExporting(false);
    }
  };

  const handleSaveExport = async () => {
    if (!exportUrl) return;
    const res = await saveOrShareDataUrl(
      exportUrl,
      `cinearchive-card-${item.accessionNo}.png`,
      `${item.title} · 光影志藏卡`
    );
    onNotice?.(
      res === 'shared'
        ? '已唤起系统分享实体藏卡'
        : '已保存高清藏卡图片，手机端也可长按预览图存至相册'
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`实体藏卡赏析：${item.title}`}
      data-testid="collectible-card-modal"
      className="encounter-backdrop-in fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#190F2B]/80 backdrop-blur-md px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Top Bar */}
      <div className="mb-3 flex w-full max-w-[320px] items-center justify-between text-[#F5E8FA] md:max-w-[316px]">
        <div className="flex items-center gap-2 font-mono text-[13px] tabular-nums md:text-xs">
          <RoyalCrownEmblem size={14} className="text-[#F5D68E]" />
          <span>{item.accessionNo}</span>
          <span className="opacity-45">/</span>
          <span>
            {hasSiblings ? `${currentIndex + 1} of ${allItems.length}` : '1 of 1'}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            data-testid="export-card-png-btn"
            onClick={() =>
              exportOpen ? setExportOpen(false) : void handleGenerateExport(exportTheme)
            }
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#F2CE82]/60 bg-[#F2CE82]/16 px-3 text-xs font-medium text-[#FCE5A6] whitespace-nowrap cursor-pointer active:scale-[0.97]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{exportOpen ? '返回藏卡' : '导出高清图'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭藏卡赏析"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#F5E8FA] hover:bg-white/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {exportOpen ? (
        <div
          data-testid="collectible-card-export-panel"
          className="royal-velvet-stage flex w-full max-w-[320px] flex-col gap-3 rounded-3xl p-4 text-[#FFFDFB] shadow-2xl md:max-w-[316px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-editorial text-sm font-medium text-[#FAF7F0]">
              实体藏卡高清长图
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/10 p-0.5">
              <button
                type="button"
                aria-pressed={exportTheme === 'darkroom'}
                onClick={() => void handleGenerateExport('darkroom')}
                className={`min-h-[32px] rounded-lg px-2.5 text-xs font-medium cursor-pointer ${
                  exportTheme === 'darkroom'
                    ? 'bg-[#FAF7F0] text-[#1A1816]'
                    : 'text-[#CFC7B9]'
                }`}
              >
                暗房黑金
              </button>
              <button
                type="button"
                aria-pressed={exportTheme === 'ivory'}
                onClick={() => void handleGenerateExport('ivory')}
                className={`min-h-[32px] rounded-lg px-2.5 text-xs font-medium cursor-pointer ${
                  exportTheme === 'ivory'
                    ? 'bg-[#FAF7F0] text-[#1A1816]'
                    : 'text-[#CFC7B9]'
                }`}
              >
                象牙纸白
              </button>
            </div>
          </div>

          <div className="flex min-h-[340px] items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#12110F] p-2">
            {exporting || !exportUrl ? (
              <div className="flex items-center gap-2 text-xs text-[#CFC7B9]">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>正在绘制高清藏卡…</span>
              </div>
            ) : (
              <img
                src={exportUrl}
                alt={`${item.title}高清藏卡预览`}
                className="max-h-[52dvh] w-auto rounded-xl object-contain"
              />
            )}
          </div>

          <p className="text-center text-[11px] text-[#A59D90]">
            手机端可直接长按图片保存到相册，或点击下方一键保存 / 分享
          </p>

          <button
            type="button"
            disabled={!exportUrl}
            onClick={() => void handleSaveExport()}
            className="hero-dream-cta inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-medium cursor-pointer disabled:opacity-45"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>保存 / 分享藏卡 PNG</span>
          </button>
        </div>
      ) : (
        <>

      {/* 3D Tilt + Flip Holographic Card Stage */}
      <div
        ref={stageRef}
        data-testid="holo-card-stage"
        data-holo-rare={isHoloRare ? 'true' : 'false'}
        onPointerMove={handleStagePointerMove}
        onPointerLeave={handleStagePointerLeave}
        className="card-perspective w-full max-w-[320px] md:max-w-[316px]"
      >
        <div
          style={{
            transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
            transition: tilt.active
              ? 'transform 90ms ease-out'
              : 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1)',
            transformStyle: 'preserve-3d',
          }}
          className="relative h-[min(476px,calc(100dvh-180px))] w-full"
        >
        <div
          className={`card-preserve-3d relative h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            flipped ? 'card-rotate-y-180' : ''
          }`}
        >
          {/* FRONT FACE: European Royal Court Velvet-Amethyst & Holographic Gold Card */}
          <div
            data-testid="collectible-card-front"
            onClick={() => handleToggleFlip(true)}
            className={`royal-velvet-stage card-backface-hidden absolute inset-0 flex flex-col overflow-hidden rounded-3xl border-2 p-4 text-[#FFFDFB] shadow-2xl cursor-pointer ${
              isMasterpiece ? 'border-[#F4D284]' : 'border-[#E6BE86]/75'
            }`}
          >
            {/* Dynamic Holographic Foil Shimmer Overlay */}
            <div
              aria-hidden="true"
              data-testid="holo-foil-layer"
              className="pointer-events-none absolute inset-0 z-20 rounded-3xl transition-opacity duration-200"
              style={{
                opacity: tilt.active ? (isHoloRare ? 0.85 : 0.42) : isHoloRare ? 0.24 : 0.08,
                mixBlendMode: 'color-dodge',
                backgroundImage: isHoloRare
                  ? `radial-gradient(circle 220px at ${tilt.gx}% ${tilt.gy}%, rgba(255, 241, 198, 0.52) 0%, rgba(246, 174, 218, 0.32) 34%, rgba(154, 196, 255, 0.24) 62%, transparent 80%), linear-gradient(${Math.round(115 + tilt.ry * 3)}deg, transparent 22%, rgba(252, 224, 152, 0.34) 48%, rgba(255, 255, 255, 0.28) 52%, transparent 76%)`
                  : `radial-gradient(circle 200px at ${tilt.gx}% ${tilt.gy}%, rgba(255, 244, 220, 0.34) 0%, transparent 72%)`,
              }}
            />

            <RoyalFiligreeCorners variant="velvet" size="md" insetClassName="inset-[6px]" />

            {/* Card Serial Header */}
            <div className="relative z-10 flex items-center justify-between gap-2 pb-2.5 text-[12px] md:text-[11px]">
              <span className="min-w-0 truncate font-mono tracking-[0.1em] text-[#E6D4F4] tabular-nums">
                ✦ {item.accessionNo} · {cardMeta.rarityCode}
              </span>
              <span
                className={`shrink-0 rounded-lg border px-2 py-0.5 font-editorial text-[12px] tracking-[0.12em] md:text-[11px] ${
                  isMasterpiece
                    ? 'border-[#F5D68E] bg-[#F5D68E]/15 text-[#FCE5A6]'
                    : completeness.tier === 'curated'
                      ? 'border-[#E8B6DC]/60 bg-[#E8B6DC]/15 text-[#FAD4EE]'
                      : 'border-white/20 text-[#DEC9EC]'
                }`}
              >
                {completeness.tierLabel}
              </span>
            </div>

            {/* Framed 3:4 Cinema Poster */}
            <div className="gallery-cover-frame relative z-10 min-h-0 flex-1 rounded-2xl border border-[#F5D68E]/35 bg-[#1B122E]">
              <ArchivalImage
                src={item.coverUrl}
                alt={`${item.title}藏卡封面`}
                title={item.title}
                category={item.category}
                className="h-full w-full rounded-2xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#26183F] via-[#26183F]/45 to-transparent"
              />
              {item.status === 'favorite' && (
                <div
                  aria-label="挚爱藏品印记"
                  className="absolute right-3 top-3 rounded-lg border border-[#FAD6A8]/80 bg-gradient-to-r from-[#D45B90]/95 to-[#9B62CA]/95 px-2.5 py-1 font-editorial text-[11px] tracking-[0.16em] text-white shadow-sm"
                >
                  ✦ 挚爱
                </div>
              )}
            </div>

            {/* Title & Archival Footer */}
            <div className="relative z-10 pt-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate font-editorial text-[22px] font-semibold leading-tight text-[#FFFDFB] md:text-xl">
                    {item.title}
                  </h2>
                  {(item.originalTitle || item.year) && (
                    <p className="mt-1 truncate text-[13px] text-[#DEC9EC] md:mt-0.5 md:text-xs">
                      {[item.originalTitle, item.year, item.region]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>
                {item.rating > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-1 pt-0.5 font-mono text-[15px] font-semibold tabular-nums text-[#FCE198] md:text-sm">
                    <Star
                      className="h-3.5 w-3.5 fill-[#FCE198] text-[#FCE198]"
                      aria-hidden="true"
                    />
                    {formatHalfStarRating(item.rating)}
                  </span>
                )}
              </div>

              {/* 5-Tick Completeness Bar */}
              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="grid flex-1 grid-cols-5 gap-1">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <span
                      key={idx}
                      className={`h-1.5 rounded-full ${
                        idx < completeness.score
                          ? isMasterpiece
                            ? 'bg-gradient-to-r from-[#F6D686] to-[#FAD0E6]'
                            : 'bg-gradient-to-r from-[#E674A8] to-[#B484EC]'
                          : 'bg-white/15'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-mono text-[12px] tabular-nums text-[#DEC9EC] md:text-[11px]">
                  完备 {completeness.score}/5 · 点击翻面
                </span>
              </div>
            </div>
          </div>

          {/* BACK FACE: Royal Porcelain Filigree Dossier & Completeness Checklist */}
          <div
            data-testid="collectible-card-back"
            onClick={() => handleToggleFlip(false)}
            className={`royal-court-card card-backface-hidden card-rotate-y-180 absolute inset-0 flex flex-col overflow-hidden rounded-3xl border-2 p-5 text-[#3B2640] shadow-2xl cursor-pointer dark:text-[#FAF4FC] ${
              isMasterpiece
                ? 'border-[#E6C082]'
                : 'border-[#E6CBE2] dark:border-[#554278]'
            }`}
          >
            <RoyalFiligreeCorners variant="gold" size="sm" insetClassName="inset-[6px]" />

            <div className="relative z-10 flex items-center justify-between gap-2 border-b border-[#EFE0EE] pb-3 dark:border-[#3D3158]">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[12px] tracking-[0.08em] text-[#9A6E26] tabular-nums md:text-[11px] dark:text-[#F4D284]">
                  {item.accessionNo} · 宫廷典藏鉴定卡
                </p>
                <h3 className="mt-0.5 truncate font-editorial text-[19px] font-semibold text-[#3B2640] md:text-lg dark:text-[#FAF4FC]">
                  {item.title}
                </h3>
              </div>
              <span
                className={`shrink-0 whitespace-nowrap rounded-lg border px-2 py-0.5 font-editorial text-[13px] md:text-xs ${
                  isMasterpiece
                    ? 'border-[#E6C38A] bg-[#FFFBF2] text-[#9A6820] dark:border-[#ECC87E] dark:bg-[#322446] dark:text-[#FCE1A0]'
                    : 'border-[#E7CCE2] bg-[#FFF6FA] text-[#8A5684] dark:border-[#493A68] dark:bg-[#271F3D] dark:text-[#E5C6E2]'
                }`}
              >
                {completeness.tierLabel} {completeness.score}/5
              </span>
            </div>

            {/* Quote / Story Excerpt */}
            <div className="relative z-10 mt-3.5 border-b border-[#EFE0EE] pb-3.5 dark:border-[#3D3158]">
              <p className="font-editorial text-[15px] italic leading-relaxed text-[#4E3454] line-clamp-4 md:text-sm dark:text-[#EDE2F6]">
                {item.quote ? `“${item.quote}”` : backStory}
              </p>
            </div>

            {/* 5-Point Completeness Checklist */}
            <div className="relative z-10 mt-3.5">
              <p className="text-[12px] font-medium tracking-[0.06em] text-[#8E6F94] md:text-[11px] dark:text-[#BBA7CE]">
                典藏级打磨清单
              </p>
              <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-[13px] md:text-xs">
                {checklist.map((row) => (
                  <li
                    key={row.key}
                    className={`flex items-center gap-1.5 ${
                      row.done
                        ? 'text-[#3B2640] dark:text-[#FAF4FC]'
                        : 'text-[#A086A8] dark:text-[#8E7AA4]'
                    }`}
                  >
                    {row.done ? (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-[#C25686] dark:text-[#F6B4D6]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="h-3.5 w-3.5 shrink-0 text-[#DEC8E2] dark:text-[#4E3F6B]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate">{row.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Metadata Footer */}
            <div className="relative z-10 mt-auto space-y-1.5 border-t border-[#EFE0EE] pt-3 text-[13px] text-[#7A5E82] md:text-xs dark:border-[#3D3158] dark:text-[#C5B2D6]">
              <p className="truncate">
                <span className="text-[#9E80A4] dark:text-[#9884B0]">状态：</span>
                {getStatusLabel(item.status, item.category)}
                {item.rating > 0 ? ` · ${formatHalfStarRating(item.rating)} 星` : ''}
              </p>
              {item.soundtrack?.title && (
                <p className="flex items-center gap-1 truncate">
                  <Disc3 className="h-3 w-3 shrink-0 text-[#C25686] dark:text-[#F6D88C]" aria-hidden="true" />
                  <span className="truncate">
                    {item.soundtrack.title}
                    {item.soundtrack.artist ? ` · ${item.soundtrack.artist}` : ''}
                  </span>
                </p>
              )}
              {item.tags.length > 0 && (
                <p className="truncate">
                  <span className="text-[#9E80A4] dark:text-[#9884B0]">标签：</span>
                  {item.tags.join(' · ')}
                </p>
              )}
              {related.length > 0 && (
                <p className="truncate">
                  <span className="text-[#9E80A4] dark:text-[#9884B0]">关联：</span>
                  {related
                    .slice(0, 3)
                    .map((r) => r.title)
                    .join(' · ')}
                </p>
              )}
              <p className="pt-1 font-mono text-[11px] tabular-nums text-[#9E80A4] md:text-[10px] dark:text-[#9884B0]">
                入藏日期：{item.createdAt.slice(0, 10)} · 点击翻回正面
              </p>
            </div>
          </div>
        </div>
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="mt-4 flex w-full max-w-[320px] items-center justify-between gap-2 md:max-w-[316px]">
        <button
          type="button"
          disabled={!hasSiblings}
          onClick={() => {
            playArchivalSound('pageFlip');
            goPrev();
          }}
          aria-label="上一张藏卡"
          className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-[#F2CE82]/35 bg-white/10 text-[#FFFDFB] cursor-pointer disabled:opacity-30 md:h-11 md:w-11"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => handleToggleFlip()}
          aria-label={flipped ? '翻回正面封面' : '翻面查看档案'}
          className="inline-flex h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#F2CE82]/40 bg-white/12 px-3 text-[13px] font-medium text-[#FFFDFB] whitespace-nowrap cursor-pointer active:scale-[0.98] md:h-11 md:text-xs"
        >
          <RotateCw className="h-4 w-4 md:h-3.5 md:w-3.5" aria-hidden="true" />
          <span>{flipped ? '翻回正面' : '翻面查看'}</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenDetailEdit(item)}
          className="hero-dream-cta inline-flex h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-[13px] font-medium whitespace-nowrap cursor-pointer md:h-11 md:text-xs"
        >
          <Edit3 className="h-4 w-4 md:h-3.5 md:w-3.5" aria-hidden="true" />
          <span>{isMasterpiece ? '打开档案' : '去打磨'}</span>
        </button>

        <button
          type="button"
          disabled={!hasSiblings}
          onClick={goNext}
          aria-label="下一张藏卡"
          className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl border border-[#F2CE82]/35 bg-white/10 text-[#FFFDFB] cursor-pointer transition-colors hover:bg-white/20 disabled:opacity-30 md:h-11 md:w-11"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      <p className="mt-2.5 hidden font-mono text-[11px] text-[#DEC9EC]/80 md:block">
        {hasSiblings ? '← → 切换藏卡 · 空格翻面 · Esc 关闭' : '空格翻面 · Esc 关闭'}
      </p>
        </>
      )}
    </div>
  );
}
