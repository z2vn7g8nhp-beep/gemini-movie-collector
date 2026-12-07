import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Loader2,
  Minus,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { WatchProgress } from '../types/archive';
import {
  findOfficialSeasonEpisodeCount,
  type OfficialSeasonInfo,
} from '../utils/seasonMetadata';
import {
  DEFAULT_EPISODE_TOTAL,
  DEFAULT_SEASON,
  applyEpisodeSliderValue,
  computeEpisodeTileToggle,
  formatEpisodeAriaValueText,
  formatEpisodeCounter,
  formatFloatingEpisodeLabel,
  normalizeWatchProgress,
  resolveEpisodeGemColumns,
  resolveEpisodeSliderSpec,
  selectSeasonProgress,
  stepSeasonProgress,
} from '../utils/watchProgress';

interface MobileTopProgressSliderProps {
  itemId: string;
  itemTitle: string;
  progress?: WatchProgress;
  officialSeasons?: OfficialSeasonInfo[];
  seasonsLoading?: boolean;
  seasonsSource?: string;
  onChangeProgress: (next: WatchProgress | undefined) => Promise<void> | void;
}

const TOTAL_PRESETS = [8, 12, 24] as const;

function triggerSoftHaptic(pattern: number | number[] = 10) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore environments without vibration permission
    }
  }
}

export function MobileTopProgressSlider({
  itemId,
  itemTitle,
  progress,
  officialSeasons = [],
  seasonsLoading = false,
  seasonsSource,
  onChangeProgress,
}: MobileTopProgressSliderProps) {
  const hasOfficialSeasons = officialSeasons.length > 0;
  const initialSeason =
    progress?.season ?? officialSeasons[0]?.season ?? DEFAULT_SEASON;
  const initialOfficialTotal = findOfficialSeasonEpisodeCount(
    officialSeasons,
    initialSeason
  );

  const [draftCurrent, setDraftCurrent] = useState<number | null>(null);
  const [localSeason, setLocalSeason] = useState<number>(initialSeason);
  const [localTotal, setLocalTotal] = useState<number>(
    progress?.total ?? initialOfficialTotal ?? DEFAULT_EPISODE_TOTAL
  );
  const [totalText, setTotalText] = useState<string>(
    String(progress?.total ?? initialOfficialTotal ?? DEFAULT_EPISODE_TOTAL)
  );
  const [hasCustomTotal, setHasCustomTotal] = useState<boolean>(false);
  const [manualOverrideOpen, setManualOverrideOpen] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [pulseSeq, setPulseSeq] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [floatingVisible, setFloatingVisible] = useState(false);

  const isDraggingRef = useRef(false);
  const draftCurrentRef = useRef<number | null>(null);
  const floatingTimerRef = useRef<number | null>(null);
  const celebrateTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (floatingTimerRef.current !== null) {
      window.clearTimeout(floatingTimerRef.current);
      floatingTimerRef.current = null;
    }
    if (celebrateTimerRef.current !== null) {
      window.clearTimeout(celebrateTimerRef.current);
      celebrateTimerRef.current = null;
    }
  };

  useEffect(() => () => clearTimers(), []);

  const flashFloatingHint = () => {
    setFloatingVisible(true);
    if (floatingTimerRef.current !== null) {
      window.clearTimeout(floatingTimerRef.current);
    }
    floatingTimerRef.current = window.setTimeout(() => {
      if (!isDraggingRef.current) {
        setFloatingVisible(false);
      }
      floatingTimerRef.current = null;
    }, 900);
  };

  const triggerCelebration = () => {
    setCelebrating(true);
    if (celebrateTimerRef.current !== null) {
      window.clearTimeout(celebrateTimerRef.current);
    }
    celebrateTimerRef.current = window.setTimeout(() => {
      setCelebrating(false);
      celebrateTimerRef.current = null;
    }, 1500);
  };

  // Reset local state when switching archive items
  useEffect(() => {
    clearTimers();
    isDraggingRef.current = false;
    draftCurrentRef.current = null;
    setDraftCurrent(null);
    setIsDragging(false);
    setFloatingVisible(false);
    setCelebrating(false);
    setPanelOpen(false);
    setManualOverrideOpen(false);
    setHasCustomTotal(false);
    const nextSeason = progress?.season ?? DEFAULT_SEASON;
    setLocalSeason(nextSeason);
    const officialForSeason = findOfficialSeasonEpisodeCount(
      officialSeasons,
      nextSeason
    );
    const nextTotal =
      progress?.total ?? officialForSeason ?? DEFAULT_EPISODE_TOTAL;
    setLocalTotal(nextTotal);
    setTotalText(String(nextTotal));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  // Sync saved progress updates
  useEffect(() => {
    if (!isDraggingRef.current) {
      draftCurrentRef.current = null;
      setDraftCurrent(null);
    }
    if (progress) {
      const nextSeason = progress.season ?? DEFAULT_SEASON;
      setLocalSeason(nextSeason);
      const officialForSeason = findOfficialSeasonEpisodeCount(
        officialSeasons,
        nextSeason
      );
      const nextTotal =
        progress.total ?? officialForSeason ?? DEFAULT_EPISODE_TOTAL;
      setLocalTotal(nextTotal);
      setTotalText(String(nextTotal));
    }
  }, [progress, officialSeasons]);

  // Auto-populate official season episode count as soon as metadata arrives
  useEffect(() => {
    if (progress?.total || hasCustomTotal) return;
    const officialForSeason = findOfficialSeasonEpisodeCount(
      officialSeasons,
      localSeason
    );
    if (officialForSeason) {
      setLocalTotal(officialForSeason);
      setTotalText(String(officialForSeason));
    } else if (officialSeasons.length > 0 && !progress) {
      const first = officialSeasons[0];
      setLocalSeason(first.season);
      setLocalTotal(first.episodeCount);
      setTotalText(String(first.episodeCount));
    }
  }, [officialSeasons, localSeason, progress, hasCustomTotal]);

  const spec = resolveEpisodeSliderSpec(progress, {
    season: localSeason,
    total: localTotal,
    draftCurrent,
    officialSeasons,
  });

  const showFetchingCount =
    seasonsLoading && !progress && !hasOfficialSeasons && !hasCustomTotal;

  const counterText = showFetchingCount
    ? `E${spec.value}/…`
    : formatEpisodeCounter(
        spec.value,
        spec.hasExplicitTotal ? spec.max : undefined,
        spec.unit
      );

  const floatingLabel = formatFloatingEpisodeLabel(
    spec.value,
    spec.max,
    spec.unit,
    spec.isCompleted
  );

  const commitEpisode = async (targetVal: number, withFeedback = true) => {
    const result = applyEpisodeSliderValue(progress, targetVal, {
      season: localSeason,
      total: localTotal,
      officialSeasons,
    });
    if (!result.changed) {
      draftCurrentRef.current = null;
      setDraftCurrent(null);
      return;
    }

    if (withFeedback) {
      setPulseSeq((n) => n + 1);
      if (result.justCompleted) {
        triggerSoftHaptic([12, 36, 18]);
        triggerCelebration();
      } else {
        triggerSoftHaptic(8);
      }
      flashFloatingHint();
    }

    // Optimistic visual draft so rapid taps feel instantaneous with zero lag
    draftCurrentRef.current = result.next.current;
    setDraftCurrent(result.next.current);
    setSaving(true);
    try {
      await onChangeProgress(result.next);
    } finally {
      setSaving(false);
      if (!isDraggingRef.current) {
        draftCurrentRef.current = null;
        setDraftCurrent(null);
      }
    }
  };

  const handleRangeChange = (nextVal: number) => {
    const prevVal = draftCurrentRef.current ?? spec.value;
    draftCurrentRef.current = nextVal;
    setDraftCurrent(nextVal);
    if (nextVal !== prevVal) {
      triggerSoftHaptic(5);
    }
    if (!isDraggingRef.current) {
      void commitEpisode(nextVal, true);
    }
  };

  const handlePointerStart = () => {
    isDraggingRef.current = true;
    setIsDragging(true);
    setFloatingVisible(true);
  };

  const handlePointerCommit = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    const pending = draftCurrentRef.current;
    if (pending !== null) {
      void commitEpisode(pending, true);
    } else {
      flashFloatingHint();
    }
  };

  const handleQuickStep = (delta: number) => {
    if (saving) return;
    const nextVal = Math.max(0, Math.min(spec.max, spec.value + delta));
    if (nextVal === spec.value) return;
    void commitEpisode(nextVal, true);
  };

  const handleTapEpisodeGem = (episodeNum: number) => {
    if (saving) return;
    const nextVal = computeEpisodeTileToggle(spec.value, episodeNum);
    void commitEpisode(nextVal, true);
  };

  const handleSelectOfficialSeason = async (targetSeason: OfficialSeasonInfo) => {
    if (saving) return;
    setHasCustomTotal(false);
    setLocalSeason(targetSeason.season);
    setLocalTotal(targetSeason.episodeCount);
    setTotalText(String(targetSeason.episodeCount));

    if (progress) {
      const next = selectSeasonProgress(
        progress,
        targetSeason.season,
        officialSeasons,
        targetSeason.episodeCount
      );
      setSaving(true);
      try {
        await onChangeProgress(next);
      } finally {
        setSaving(false);
      }
    }
  };

  const handleStepSeason = async (delta: number) => {
    if (saving) return;
    const next = stepSeasonProgress(
      progress,
      delta,
      localSeason,
      localTotal,
      new Date().toISOString(),
      officialSeasons
    );
    const nextSeasonNum = next.season ?? DEFAULT_SEASON;
    const nextTotalNum = next.total ?? localTotal;
    setLocalSeason(nextSeasonNum);
    setLocalTotal(nextTotalNum);
    setTotalText(String(nextTotalNum));

    if (progress) {
      setSaving(true);
      try {
        await onChangeProgress(next);
      } finally {
        setSaving(false);
      }
    }
  };

  const applyTotalEpisodes = async (rawTotal: number) => {
    if (!Number.isFinite(rawTotal) || rawTotal < 1) return;
    const clampedTotal = Math.min(999, Math.max(1, Math.floor(rawTotal)));
    setHasCustomTotal(true);
    setLocalTotal(clampedTotal);
    setTotalText(String(clampedTotal));
    if (progress) {
      const next = normalizeWatchProgress({
        ...progress,
        season:
          progress.unit === 'episode'
            ? progress.season ?? localSeason
            : undefined,
        total: clampedTotal,
        updatedAt: new Date().toISOString(),
      });
      setSaving(true);
      try {
        await onChangeProgress(next);
      } finally {
        setSaving(false);
      }
    }
  };

  const handleClear = async () => {
    if (saving || !progress) return;
    setSaving(true);
    try {
      await onChangeProgress(undefined);
      const resetSeason = officialSeasons[0]?.season ?? DEFAULT_SEASON;
      const resetTotal =
        findOfficialSeasonEpisodeCount(officialSeasons, resetSeason) ??
        DEFAULT_EPISODE_TOTAL;
      setHasCustomTotal(false);
      setLocalSeason(resetSeason);
      setLocalTotal(resetTotal);
      setTotalText(String(resetTotal));
      setPanelOpen(false);
      setManualOverrideOpen(false);
      setCelebrating(false);
    } finally {
      setSaving(false);
    }
  };

  const showOfficialStrip =
    spec.unit === 'episode' && hasOfficialSeasons && !manualOverrideOpen;

  const showEpisodeGems = spec.max > 0 && spec.max <= 24;
  const gemGridCols = resolveEpisodeGemColumns(spec.max);
  const useCompactGrid = spec.max <= 12;
  const clampedBubbleLeft = Math.max(10, Math.min(90, spec.percent));

  return (
    <div
      data-testid="mobile-top-progress-bar"
      data-has-official-seasons={hasOfficialSeasons ? 'true' : 'false'}
      data-completed={spec.isCompleted ? 'true' : 'false'}
      className="relative shrink-0 bg-gradient-to-br from-[#FFFFFF] via-[#FFF8FC] to-[#F6F1FF] md:hidden dark:from-[#261E3B] dark:via-[#201933] dark:to-[#1B152C]"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      {/* Top Row: Season Pill · Status · Live Counter · Tactile +1 Crystal CTA */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-1">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            data-testid="mobile-progress-season-btn"
            aria-expanded={panelOpen}
            aria-label={
              spec.unit === 'part'
                ? '调整系列总部数'
                : hasOfficialSeasons
                  ? `第 ${spec.season} 季（官方共 ${officialSeasons.length} 季），点击切换分季`
                  : `第 ${spec.season} 季，点击调整季数或总集数`
            }
            onClick={() => setPanelOpen((v) => !v)}
            className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2 font-mono text-[12px] font-semibold tabular-nums whitespace-nowrap transition-all cursor-pointer active:scale-95 ${
              panelOpen
                ? 'border-[#D988B4] bg-[#FCEBF5] text-[#9E3D70] shadow-[0_2px_8px_-3px_rgba(194,86,134,0.28)] dark:border-[#DF95C6] dark:bg-[#3B2A52] dark:text-[#FCD6EE]'
                : 'border-[#EBD6EA] bg-white/90 text-[#4F3558] hover:border-[#DDA3C6] dark:border-[#42355E] dark:bg-[#2C2344] dark:text-[#E8DAF5]'
            }`}
          >
            <span>{spec.unit === 'part' ? '系列' : `S${spec.season}`}</span>
            <ChevronDown
              className={`h-3 w-3 text-[#B679A4] transition-transform duration-200 dark:text-[#D1B5E8] ${
                panelOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {celebrating || spec.isCompleted ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2F9379] dark:text-[#7CE5C8]">
              <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">本季已点亮</span>
            </span>
          ) : spec.value > 0 ? (
            <span className="truncate text-[11px] font-medium text-[#94739A] dark:text-[#B9A4CF]">
              已追 {spec.percent}%
            </span>
          ) : (
            <span className="truncate text-[11px] text-[#A285A6] dark:text-[#9E8BB5]">
              点按或滑动标记
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Animated Tabular Episode Readout */}
          <span
            key={pulseSeq}
            data-testid="mobile-progress-readout"
            title={
              hasOfficialSeasons && seasonsSource
                ? `已自动同步 ${seasonsSource} 官方分季集数`
                : undefined
            }
            className={`ep-counter-bump inline-flex shrink-0 items-center gap-1 font-mono text-[12.5px] font-semibold tabular-nums whitespace-nowrap transition-colors ${
              isDragging
                ? 'text-[#C25686] dark:text-[#F8B6D8]'
                : spec.isCompleted
                  ? 'text-[#2C967B] dark:text-[#7BE4C7]'
                  : spec.value === 0 && !progress
                    ? 'text-[#9F83A4] dark:text-[#9C88B4]'
                    : 'text-[#4B2E54] dark:text-[#F8ECFC]'
            }`}
          >
            {showFetchingCount ? (
              <Loader2
                className="h-3 w-3 shrink-0 animate-spin opacity-65"
                aria-hidden="true"
              />
            ) : spec.isCompleted ? (
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : null}
            <span>{counterText}</span>
          </span>

          {/* Tactile One-Tap +1 Crystal Button */}
          <button
            type="button"
            data-testid="mobile-progress-quick-inc-btn"
            disabled={saving || spec.isCompleted}
            onClick={() => handleQuickStep(1)}
            aria-label={
              spec.isCompleted
                ? '本季已追完'
                : spec.unit === 'part'
                  ? '进度加 1 部'
                  : '进度加 1 集'
            }
            className={`inline-flex h-7 items-center gap-0.5 rounded-lg px-2.5 text-[11.5px] font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer active:scale-90 disabled:cursor-default ${
              spec.isCompleted
                ? 'border border-[#BFEAD9] bg-[#EEFCF6] text-[#288B72] dark:border-[#396F62] dark:bg-[#1E3A36] dark:text-[#86EED1]'
                : 'bg-gradient-to-r from-[#DF6B9F] via-[#BF66BA] to-[#9175E2] text-white shadow-[0_4px_12px_-4px_rgba(184,84,154,0.58)] hover:brightness-105'
            }`}
          >
            {spec.isCompleted ? (
              <>
                <Check className="h-3 w-3" aria-hidden="true" />
                <span>完结</span>
              </>
            ) : (
              <>
                <Plus className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                <span className="font-mono">1</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Middle Row: Silky Iridescent Aurora Scrubber + Live Floating Tooltip */}
      <div className="px-3.5 pt-1 pb-2">
        <div className="relative flex h-9 items-center">
          {/* Floating Live Episode Bubble while Dragging / Stepping */}
          <div
            aria-hidden="true"
            style={{ left: `${clampedBubbleLeft}%` }}
            className={`pointer-events-none absolute -top-6 z-20 -translate-x-1/2 transition-all duration-150 ${
              isDragging || floatingVisible
                ? 'translate-y-0 opacity-100 scale-100'
                : 'translate-y-1 opacity-0 scale-95'
            }`}
          >
            <div
              className={`rounded-md px-2 py-0.5 font-mono text-[10.5px] font-semibold whitespace-nowrap text-white shadow-[0_4px_12px_-3px_rgba(162,78,148,0.45)] ${
                spec.isCompleted
                  ? 'bg-gradient-to-r from-[#36A88A] to-[#6A9CE8]'
                  : 'bg-gradient-to-r from-[#D9659A] via-[#BA65B8] to-[#8F74E0]'
              }`}
            >
              {floatingLabel}
            </div>
          </div>

          {/* Luminous Translucent Track Rail */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 h-[6px] overflow-hidden rounded-full bg-[#EFE2F1] shadow-[inset_0_1px_2px_rgba(122,78,130,0.12)] dark:bg-[#312649]"
          >
            <div
              className={`relative h-full overflow-hidden rounded-full ${
                isDragging ? '' : 'transition-[width] duration-200 ease-out'
              } ${
                spec.isCompleted
                  ? 'bg-gradient-to-r from-[#4CC2A0] via-[#6AB7E6] to-[#A988EB]'
                  : 'bg-gradient-to-r from-[#F38CB9] via-[#CA6BB9] to-[#9276E6]'
              }`}
              style={{ width: `${spec.percent}%` }}
            >
              {/* Sweeping pearl light sheen on every episode step */}
              {pulseSeq > 0 && (
                <span
                  key={pulseSeq}
                  className="ep-shimmer-sweep absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                />
              )}
            </div>
          </div>

          {/* Starlight Milestone Dots along Track (<= 24 episodes) */}
          {spec.tickCount > 1 && spec.tickCount <= 24 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[9px] flex items-center justify-between"
            >
              {Array.from({ length: spec.tickCount + 1 }, (_, idx) => {
                const passed = idx <= spec.value;
                return (
                  <span
                    key={idx}
                    className={`h-[4px] w-[4px] rounded-full transition-all duration-200 ${
                      idx === 0 || idx === spec.tickCount
                        ? 'opacity-0'
                        : passed
                          ? 'bg-white/85 scale-100'
                          : 'bg-[#D6BDD9]/80 scale-75 dark:bg-[#5B4B7D]'
                    }`}
                  />
                );
              })}
            </div>
          )}

          <input
            type="range"
            min={spec.min}
            max={spec.max}
            step={1}
            value={spec.value}
            disabled={saving}
            data-testid="mobile-progress-slider"
            data-completed={spec.isCompleted ? 'true' : 'false'}
            aria-label={`拖动标记「${itemTitle}」剧集进度`}
            aria-valuetext={formatEpisodeAriaValueText(
              spec.season,
              spec.value,
              spec.hasExplicitTotal ? spec.max : undefined,
              spec.unit
            )}
            onPointerDown={handlePointerStart}
            onPointerUp={handlePointerCommit}
            onPointerCancel={handlePointerCommit}
            onTouchStart={handlePointerStart}
            onTouchEnd={handlePointerCommit}
            onChange={(e) => handleRangeChange(Number(e.target.value))}
            className="mobile-progress-range relative z-10 h-9 w-full cursor-pointer disabled:opacity-60"
          />
        </div>

        {/* Interactive Starlight Episode Gems Strip (Tap Any Episode to Light Up Instantly!) */}
        {showEpisodeGems && (
          <div
            data-testid="mobile-episode-gems"
            className={
              useCompactGrid
                ? 'mt-1.5 grid gap-1.5'
                : 'no-scrollbar mt-1.5 flex items-center gap-1.5 overflow-x-auto pb-0.5'
            }
            style={
              useCompactGrid
                ? {
                    gridTemplateColumns: `repeat(${gemGridCols}, minmax(0, 1fr))`,
                  }
                : undefined
            }
          >
            {Array.from({ length: spec.max }, (_, index) => {
              const ep = index + 1;
              const isWatched = ep <= spec.value;
              const isTip = ep === spec.value;
              const isNext = ep === spec.value + 1;
              return (
                <button
                  key={ep}
                  type="button"
                  disabled={saving}
                  data-testid={`mobile-episode-gem-${ep}`}
                  data-watched={isWatched ? 'true' : 'false'}
                  aria-pressed={isWatched}
                  aria-label={
                    isTip
                      ? `第 ${ep} ${spec.unit === 'part' ? '部' : '集'}（当前进度，再次点击回退一集）`
                      : `标记追至第 ${ep} ${spec.unit === 'part' ? '部' : '集'}`
                  }
                  onClick={() => handleTapEpisodeGem(ep)}
                  className={`relative flex h-7 items-center justify-center rounded-lg border font-mono text-[11.5px] font-semibold tabular-nums transition-all duration-150 cursor-pointer active:scale-90 ${
                    useCompactGrid ? 'w-full' : 'min-w-[34px] shrink-0 px-2'
                  } ${
                    isTip && pulseSeq > 0 ? 'ep-gem-pop' : ''
                  } ${
                    isWatched
                      ? spec.isCompleted
                        ? 'border-transparent bg-gradient-to-br from-[#52C4A3] via-[#6AB7E5] to-[#A486E8] text-white shadow-[0_3px_10px_-3px_rgba(76,184,166,0.45)]'
                        : 'border-transparent bg-gradient-to-br from-[#F085B7] via-[#C86BB9] to-[#9377E4] text-white shadow-[0_3px_10px_-3px_rgba(186,86,154,0.42)]'
                      : isNext
                        ? 'border-[#DF9FC2] bg-[#FFF4FA] text-[#B64E81] shadow-[0_2px_8px_-4px_rgba(194,86,134,0.3)] hover:border-[#C96B9D] dark:border-[#7B518F] dark:bg-[#31244A] dark:text-[#F6B9DB]'
                        : 'border-[#EFE0EE] bg-white/85 text-[#987B9D] hover:border-[#DEC0DF] hover:text-[#68466E] dark:border-[#3A2E55] dark:bg-[#271F3C]/85 dark:text-[#9D8AB4] dark:hover:border-[#5D4980]'
                  }`}
                >
                  <span>{ep}</span>
                  {isTip && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-[#FFF7D6] shadow-[0_0_6px_rgba(255,244,196,0.95)]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Expandable Dreamy Season & Total Config Panel */}
      {panelOpen && (
        <div
          data-testid="mobile-progress-config-panel"
          className="border-t border-[#EFE0EE] bg-[#FDF7FC]/95 px-3.5 py-2 dark:border-[#392E54] dark:bg-[#1E1731]/95"
        >
          {showOfficialStrip ? (
            <div className="flex items-center gap-2">
              <div
                data-testid="mobile-official-seasons-strip"
                className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5"
              >
                {officialSeasons.map((s) => {
                  const active = spec.season === s.season;
                  return (
                    <button
                      key={s.season}
                      type="button"
                      disabled={saving}
                      data-testid={`mobile-official-season-${s.season}`}
                      aria-pressed={active}
                      onClick={() => void handleSelectOfficialSeason(s)}
                      className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2.5 font-mono text-[11px] tabular-nums whitespace-nowrap transition-all cursor-pointer active:scale-95 ${
                        active
                          ? 'border-transparent bg-gradient-to-r from-[#DC699E] via-[#BA65B8] to-[#9175E2] font-semibold text-white shadow-[0_3px_10px_-3px_rgba(182,84,154,0.45)]'
                          : 'border-[#EBD6EA] bg-white text-[#5B4064] hover:border-[#D99BB9] dark:border-[#42355E] dark:bg-[#2A2141] dark:text-[#D9C9EC]'
                      }`}
                    >
                      <span>S{s.season}</span>
                      <span
                        className={`text-[10px] ${
                          active
                            ? 'text-white/85'
                            : 'text-[#9B7FA0] dark:text-[#A08DB8]'
                        }`}
                      >
                        {s.episodeCount}集
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center gap-1 border-l border-[#ECD9EA] pl-2 dark:border-[#3D3158]">
                <button
                  type="button"
                  data-testid="mobile-manual-override-btn"
                  onClick={() => setManualOverrideOpen(true)}
                  className="h-7 rounded-lg px-2 text-[11px] font-medium text-[#8B6B92] whitespace-nowrap transition-colors hover:bg-[#F7EBF6] hover:text-[#4F3258] cursor-pointer dark:text-[#B8A2CE] dark:hover:bg-[#31264A] dark:hover:text-[#F6EAFD]"
                >
                  自定义
                </button>

                {progress && (
                  <button
                    type="button"
                    data-testid="mobile-progress-clear-btn"
                    disabled={saving}
                    onClick={() => void handleClear()}
                    aria-label="清除追剧标记"
                    title="清除标记"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#9D7FA4] transition-colors hover:bg-[#FCECF4] hover:text-[#C25686] cursor-pointer dark:text-[#A995C0] dark:hover:bg-[#3A2542] dark:hover:text-[#F5A3C7]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              {spec.unit === 'episode' && (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    data-testid="mobile-season-dec-btn"
                    disabled={saving || spec.season <= 1}
                    onClick={() => void handleStepSeason(-1)}
                    aria-label="上一季"
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EBD6EA] bg-white text-[#5B4064] transition-colors hover:border-[#D289B4] disabled:opacity-35 cursor-pointer dark:border-[#42355E] dark:bg-[#2A2141] dark:text-[#E2D4F4]"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span
                    data-testid="mobile-season-label"
                    className="min-w-[44px] text-center font-mono text-[11.5px] font-semibold tabular-nums text-[#452B4E] dark:text-[#F4E9FA]"
                  >
                    第{spec.season}季
                  </span>
                  <button
                    type="button"
                    data-testid="mobile-season-inc-btn"
                    disabled={saving || spec.season >= 99}
                    onClick={() => void handleStepSeason(1)}
                    aria-label="下一季"
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EBD6EA] bg-white text-[#5B4064] transition-colors hover:border-[#D289B4] disabled:opacity-35 cursor-pointer dark:border-[#42355E] dark:bg-[#2A2141] dark:text-[#E2D4F4]"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              )}

              <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                {seasonsLoading && !hasOfficialSeasons ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#9A7CA0] dark:text-[#A995C0]">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    <span>同步集数…</span>
                  </span>
                ) : hasOfficialSeasons ? (
                  <button
                    type="button"
                    onClick={() => setManualOverrideOpen(false)}
                    className="h-6 rounded-md px-2 text-[11px] font-medium text-[#C25686] transition-colors hover:bg-[#FCEBF5] cursor-pointer dark:text-[#F4A6CE] dark:hover:bg-[#35264A]"
                  >
                    官方分季
                  </button>
                ) : (
                  <div className="hidden items-center gap-1 min-[360px]:flex">
                    {TOTAL_PRESETS.map((preset) => {
                      const active = spec.max === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          data-testid={`mobile-total-preset-${preset}`}
                          onClick={() => void applyTotalEpisodes(preset)}
                          className={`h-6 rounded-md px-2 font-mono text-[11px] tabular-nums transition-all cursor-pointer ${
                            active
                              ? 'bg-gradient-to-r from-[#DC699E] to-[#9877E2] font-semibold text-white shadow-xs'
                              : 'text-[#8B6B92] hover:bg-[#F7EBF6] hover:text-[#4F3258] dark:text-[#B39EC8] dark:hover:bg-[#31264A]'
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                )}

                <label className="flex shrink-0 items-center gap-1 text-[11px] text-[#8B6B92] dark:text-[#B39EC8]">
                  <span>共</span>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={totalText}
                    data-testid="mobile-progress-total-input"
                    aria-label={spec.unit === 'part' ? '总计部数' : '本季总集数'}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTotalText(val);
                      const num = Number(val);
                      if (Number.isFinite(num) && num >= 1 && num <= 999) {
                        void applyTotalEpisodes(num);
                      }
                    }}
                    onBlur={() => {
                      const num = Number(totalText);
                      if (!Number.isFinite(num) || num < 1) {
                        setTotalText(String(localTotal));
                      }
                    }}
                    className="h-7 w-11 rounded-lg border border-[#EBD6EA] bg-white px-1 text-center font-mono text-xs tabular-nums text-[#3E2746] focus:border-[#C25686] focus:outline-none dark:border-[#42355E] dark:bg-[#2A2141] dark:text-[#F6EAFD] dark:focus:border-[#F0A4CE]"
                  />
                  <span>{spec.unit === 'part' ? '部' : '集'}</span>
                </label>

                {progress && (
                  <button
                    type="button"
                    data-testid="mobile-progress-clear-btn"
                    disabled={saving}
                    onClick={() => void handleClear()}
                    aria-label="清除追剧标记"
                    title="清除标记"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#9D7FA4] transition-colors hover:bg-[#FCECF4] hover:text-[#C25686] cursor-pointer dark:text-[#A995C0] dark:hover:bg-[#3A2542] dark:hover:text-[#F5A3C7]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
