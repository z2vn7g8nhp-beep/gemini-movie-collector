import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Disc3,
  ExternalLink,
  Image as ImageIcon,
  Pause,
  Play,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { ArchiveItem } from '../types/archive';
import {
  computeFallbackAmbientPalette,
  extractAmbientPaletteFromImage,
  type AmbientPalette,
} from '../utils/ambientColor';
import { CATEGORY_LABELS, getStatusLabel } from '../utils/archive';
import { formatHalfStarRating } from '../utils/richArchive';
import { playArchivalSound } from '../utils/soundEffects';
import { detectHorizontalSwipe, type TouchPoint } from '../utils/touchGestures';
import { ArchivalImage } from './ArchivalImage';

type DarkroomPool = 'favorites' | 'all' | 'quotes';

interface DarkroomExhibitionModalProps {
  open: boolean;
  items: ArchiveItem[];
  onClose: () => void;
  onInspectItem: (item: ArchiveItem) => void;
}

const SLIDE_DURATION_MS = 8000;

export function DarkroomExhibitionModal({
  open,
  items,
  onClose,
  onInspectItem,
}: DarkroomExhibitionModalProps) {
  const [pool, setPool] = useState<DarkroomPool>('favorites');
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [progressKey, setProgressKey] = useState(0);
  const [activeStillId, setActiveStillId] = useState<string | null>(null);
  const [ambientPalette, setAmbientPalette] = useState<AmbientPalette | null>(
    null
  );
  const swipeStartRef = useRef<TouchPoint | null>(null);

  const favoriteCount = useMemo(
    () => items.filter((i) => i.status === 'favorite' || i.rating >= 5).length,
    [items]
  );
  const quoteCount = useMemo(
    () => items.filter((i) => Boolean(i.quote?.trim())).length,
    [items]
  );

  useEffect(() => {
    if (!open) return;
    if (favoriteCount > 0) setPool('favorites');
    else setPool('all');
    setIndex(0);
    setActiveStillId(null);
    setPlaying(true);
    setProgressKey((k) => k + 1);
  }, [open, favoriteCount]);

  const slides = useMemo(() => {
    if (pool === 'favorites') {
      const favs = items.filter((i) => i.status === 'favorite' || i.rating >= 5);
      return favs.length > 0 ? favs : items;
    }
    if (pool === 'quotes') {
      const quoted = items.filter((i) => Boolean(i.quote?.trim()));
      return quoted.length > 0 ? quoted : items;
    }
    return items;
  }, [items, pool]);

  const safeIndex = slides.length > 0 ? index % slides.length : 0;
  const current = slides[safeIndex];

  // Reset selected still frame & extract ambient color when slide changes
  useEffect(() => {
    setActiveStillId(null);
    if (!open || !current) {
      setAmbientPalette(null);
      return;
    }
    let cancelled = false;
    const fallback = computeFallbackAmbientPalette(
      `${current.id}-${current.title}`,
      current.category
    );
    setAmbientPalette(fallback);
    if (current.coverUrl) {
      void extractAmbientPaletteFromImage(
        current.coverUrl,
        `${current.id}-${current.title}`,
        current.category
      ).then((pal) => {
        if (!cancelled) setAmbientPalette(pal);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [open, current?.id, current?.coverUrl, current?.title, current?.category]);

  const activeStill = useMemo(() => {
    if (!current?.stillGallery || !activeStillId) return null;
    return current.stillGallery.find((s) => s.id === activeStillId) ?? null;
  }, [current?.stillGallery, activeStillId]);

  const goNext = () => {
    if (slides.length <= 1) return;
    playArchivalSound('shutter');
    setIndex((prev) => (prev + 1) % slides.length);
    setProgressKey((k) => k + 1);
  };

  const goPrev = () => {
    if (slides.length <= 1) return;
    playArchivalSound('shutter');
    setIndex((prev) => (prev - 1 + slides.length) % slides.length);
    setProgressKey((k) => k + 1);
  };

  useEffect(() => {
    if (!open || !playing || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
      setProgressKey((k) => k + 1);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [open, playing, slides.length, progressKey]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, slides.length]);

  if (!open) return null;

  const ambientRadialBg = ambientPalette
    ? `radial-gradient(ellipse 72% 58% at 28% 42%, rgba(${ambientPalette.rgbPrimary[0]}, ${ambientPalette.rgbPrimary[1]}, ${ambientPalette.rgbPrimary[2]}, 0.42) 0%, transparent 66%), radial-gradient(ellipse 64% 52% at 78% 72%, rgba(${ambientPalette.rgbSecondary[0]}, ${ambientPalette.rgbSecondary[1]}, ${ambientPalette.rgbSecondary[2]}, 0.26) 0%, transparent 64%)`
    : undefined;

  return (
    <div
      className="fixed inset-0 z-[85] flex flex-col overflow-hidden bg-[#0D0B09] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-[#F5EFE4]"
      role="dialog"
      aria-modal="true"
      aria-label="暗房巡礼全屏展映"
      data-testid="darkroom-exhibition-modal"
      data-ambient-color={ambientPalette?.primary}
    >
      {/* Ambient Color Glow Wash */}
      {ambientRadialBg && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-all duration-700"
          style={{ backgroundImage: ambientRadialBg }}
        />
      )}

      {/* Ambient Blurred Backdrop */}
      {current?.coverUrl && (
        <div
          aria-hidden="true"
          key={`bg-${current.id}`}
          className="pointer-events-none absolute inset-0 overflow-hidden opacity-30 transition-opacity duration-700"
        >
          <ArchivalImage
            src={activeStill?.url || current.coverUrl}
            alt=""
            title={current.title}
            category={current.category}
            className="h-full w-full scale-110 blur-3xl saturate-125"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0D0B09]/70 via-[#0D0B09]/55 to-[#0D0B09]/92" />
        </div>
      )}

      {/* Top Exhibition Control Bar */}
      <header className="relative z-10 flex flex-col gap-2.5 px-4 pt-3.5 pb-1 sm:px-8 sm:pt-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.2em] text-[#D4AF6A] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              暗房巡礼
            </span>
            <span className="hidden font-mono text-[10px] tracking-[0.18em] text-[#A39A8E] uppercase sm:inline">
              DARKROOM
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="退出暗房巡礼"
            data-testid="darkroom-close-btn"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3.5 text-xs font-medium text-[#F5EFE4] transition-colors hover:bg-white/16 md:hidden"
          >
            <X className="h-3.5 w-3.5" />
            退出
          </button>
        </div>

        {/* Pool Switcher */}
        <div className="no-scrollbar flex max-w-full items-center gap-1 self-center overflow-x-auto rounded-full border border-white/12 bg-white/6 p-1 backdrop-blur-md">
          {(
            [
              { id: 'favorites', label: `挚爱 (${favoriteCount})` },
              { id: 'all', label: `全部 (${items.length})` },
              { id: 'quotes', label: `金句 (${quoteCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setPool(tab.id);
                setIndex(0);
                setProgressKey((k) => k + 1);
              }}
              className={`min-h-[30px] whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                pool === tab.id
                  ? 'bg-[#C9A45C] text-[#141210]'
                  : 'text-[#C8BFA8] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="退出暗房巡礼"
          className="hidden min-h-[36px] items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3.5 text-xs font-medium text-[#F5EFE4] transition-colors hover:bg-white/16 md:inline-flex"
        >
          <X className="h-3.5 w-3.5" />
          退出
        </button>
      </header>

      {/* Main Stage (Touch Swipe Left/Right Enabled) */}
      {current ? (
        <main
          className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-4 px-5 py-2 md:flex-row md:gap-12 md:px-10 md:py-4"
          onTouchStart={(e) => {
            const t = e.touches[0];
            if (t) swipeStartRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const start = swipeStartRef.current;
            swipeStartRef.current = null;
            const t = e.changedTouches[0];
            if (!start || !t) return;
            const dir = detectHorizontalSwipe(start, { x: t.clientX, y: t.clientY });
            if (dir === 'left') goNext();
            else if (dir === 'right') goPrev();
          }}
        >
          {/* Ken Burns Framed Poster or Selected Still Frame */}
          <div className="flex shrink-0 flex-col items-center gap-2.5">
            <div
              className={
                activeStill
                  ? 'relative w-[280px] sm:w-[380px] md:w-[440px]'
                  : 'relative w-[178px] min-[400px]:w-[196px] sm:w-[260px] md:w-[320px]'
              }
            >
              <div
                key={`poster-${current.id}-${activeStill?.id ?? 'cover'}-${progressKey}`}
                className={`${
                  activeStill ? 'aspect-[16/10]' : 'aspect-[2/3]'
                } overflow-hidden rounded-[16px] border border-[#D4AF6A]/35 bg-[#1B1815] shadow-[0_32px_70px_-20px_rgba(0,0,0,0.85)]`}
              >
                <ArchivalImage
                  src={activeStill?.url || current.coverUrl}
                  alt={activeStill?.caption || current.title}
                  title={current.title}
                  category={current.category}
                  className="h-full w-full"
                  imgClassName="darkroom-ken-burns"
                />
              </div>
              {activeStill?.caption && (
                <p className="mt-1.5 text-center text-[11px] text-[#DEC8A2]">
                  名场面 · {activeStill.caption}
                </p>
              )}
            </div>

            {/* Optional Still-Frames Strip inside Darkroom */}
            {current.stillGallery && current.stillGallery.length > 0 && (
              <div
                aria-label="切换名场面剧照"
                className="no-scrollbar flex max-w-[300px] items-center gap-1.5 overflow-x-auto rounded-xl border border-white/12 bg-black/35 p-1.5 backdrop-blur-md sm:max-w-[380px]"
              >
                <button
                  type="button"
                  onClick={() => setActiveStillId(null)}
                  className={`inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border px-2 text-[10px] font-medium cursor-pointer transition-colors ${
                    !activeStillId
                      ? 'border-[#D4AF6A] bg-[#D4AF6A]/20 text-[#F8E2B4]'
                      : 'border-white/12 text-[#B8AFA2] hover:text-white'
                  }`}
                >
                  <ImageIcon className="h-3 w-3" />
                  主海报
                </button>
                {current.stillGallery.slice(0, 6).map((frame) => {
                  const selected = activeStillId === frame.id;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => {
                        setPlaying(false);
                        setActiveStillId(frame.id);
                      }}
                      aria-label={frame.caption || '查看名场面剧照'}
                      className={`h-10 w-14 shrink-0 overflow-hidden rounded-lg border cursor-pointer transition-all ${
                        selected
                          ? 'border-[#F5D68E] ring-1 ring-[#F5D68E]/60'
                          : 'border-white/15 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={frame.url}
                        alt={frame.caption || '剧照'}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Editorial Exhibition Plaque */}
          <div className="flex max-w-lg flex-col items-center text-center md:items-start md:text-left">
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-mono text-[10px] tracking-[0.16em] text-[#D4AF6A] uppercase sm:text-[11px] md:justify-start">
              <span>{current.accessionNo}</span>
              <span aria-hidden="true">·</span>
              <span>{CATEGORY_LABELS[current.category]}</span>
              <span aria-hidden="true">·</span>
              <span>{getStatusLabel(current.status, current.category)}</span>
            </div>

            <h2
              data-testid="darkroom-current-title"
              className="mt-2 line-clamp-2 font-editorial text-2xl leading-tight font-medium text-[#F8F3EA] sm:mt-3 sm:text-4xl"
            >
              {current.title}
            </h2>

            {current.originalTitle && (
              <p className="mt-1 line-clamp-1 text-xs text-[#B8AFA2] sm:mt-1.5 sm:text-sm">
                {current.originalTitle}
              </p>
            )}

            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-[#C7BEB0] sm:mt-3 md:justify-start">
              {current.year && <span className="font-mono">{current.year}</span>}
              {current.region && <span>{current.region}</span>}
              {current.subtitle && <span className="line-clamp-1">{current.subtitle}</span>}
              {current.rating > 0 && (
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#E8C882]">
                  <Star className="h-3.5 w-3.5 fill-[#E8C882] text-[#E8C882]" />
                  {formatHalfStarRating(current.rating)}
                </span>
              )}
            </div>

            {/* Impression Soundtrack Vinyl Plaque */}
            {current.soundtrack?.title && (
              <div className="mt-3 inline-flex max-w-full items-center gap-2 rounded-full border border-[#D4AF6A]/35 bg-white/[0.06] px-3 py-1 text-[11.5px] text-[#F5E4C2] backdrop-blur-md">
                <Disc3
                  className="h-3.5 w-3.5 shrink-0 text-[#E8C882]"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {current.soundtrack.title}
                  {current.soundtrack.artist
                    ? ` · ${current.soundtrack.artist}`
                    : ''}
                </span>
              </div>
            )}

            {current.quote?.trim() ? (
              <blockquote className="mt-3.5 line-clamp-3 border-t border-white/12 pt-3 font-editorial text-[15px] leading-relaxed text-[#F3E9D7] sm:mt-6 sm:line-clamp-none sm:pt-5 sm:text-xl">
                “{current.quote.trim()}”
              </blockquote>
            ) : current.notes?.trim() ? (
              <p className="mt-3.5 line-clamp-2 border-t border-white/12 pt-3 text-xs leading-relaxed text-[#D2C9BC] sm:mt-6 sm:line-clamp-3 sm:pt-5 sm:text-sm">
                {current.notes.trim()}
              </p>
            ) : null}

            <div className="mt-4 flex items-center gap-3 sm:mt-7">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onInspectItem(current);
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#D4AF6A]/50 bg-[#D4AF6A]/15 px-5 py-2 text-xs font-medium text-[#F5E2B8] transition-colors hover:bg-[#D4AF6A] hover:text-[#141210]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                查看完整档案
              </button>
            </div>
          </div>
        </main>
      ) : (
        <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
          <p className="font-editorial text-xl text-[#D4CBBF]">
            馆藏尚无作品可供展映
          </p>
          <p className="mt-2 text-xs text-[#9A9184]">
            收录电影、影人或角色后，即可在此开启沉浸式暗房巡礼。
          </p>
        </main>
      )}

      {/* Bottom Playback Bar */}
      {slides.length > 0 && (
        <footer className="relative z-10 px-5 pb-5 pt-2 sm:px-10 sm:pb-6">
          <div className="mx-auto max-w-3xl">
            <div className="mb-3 h-[2px] w-full overflow-hidden rounded-full bg-white/12">
              <div
                key={`bar-${safeIndex}-${playing}`}
                className="h-full bg-[#D4AF6A]"
                style={{
                  width: `${((safeIndex + 1) / slides.length) * 100}%`,
                  transition: 'width 350ms ease-out',
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-xs tabular-nums text-[#B5ACA0]">
                {String(safeIndex + 1).padStart(2, '0')} /{' '}
                {String(slides.length).padStart(2, '0')}
              </span>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={slides.length <= 1}
                  aria-label="上一件展品"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/6 text-[#F5EFE4] transition-colors hover:bg-white/14 disabled:opacity-35 sm:h-9 sm:w-9"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  disabled={slides.length <= 1}
                  aria-label={playing ? '暂停自动轮播' : '继续自动轮播'}
                  data-testid="darkroom-play-toggle"
                  className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#F5EFE4] px-5 text-xs font-medium text-[#141210] transition-colors hover:bg-[#D4AF6A] disabled:opacity-35 sm:h-9 sm:px-4"
                >
                  {playing ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      暂停
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      播放
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  disabled={slides.length <= 1}
                  aria-label="下一件展品"
                  data-testid="darkroom-next-btn"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/6 text-[#F5EFE4] transition-colors hover:bg-white/14 disabled:opacity-35 sm:h-9 sm:w-9"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <span className="font-mono text-[10px] text-[#8E867B] sm:hidden">
                左右滑动切幕
              </span>
              <span className="hidden font-mono text-[11px] text-[#8E867B] sm:inline">
                Space 播放/暂停 · ← → 切幕
              </span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
