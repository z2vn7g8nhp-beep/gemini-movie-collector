import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Minus, Plus, Trash2 } from 'lucide-react';
import type { WatchProgress } from '../types/archive';
import {
  findOfficialSeasonEpisodeCount,
  type OfficialSeasonInfo,
} from '../utils/seasonMetadata';
import {
  DEFAULT_EPISODE_TOTAL,
  DEFAULT_SEASON,
  applyEpisodeSliderValue,
  formatEpisodeAriaValueText,
  formatEpisodeCounter,
  normalizeWatchProgress,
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
  const initialSeason = progress?.season ?? officialSeasons[0]?.season ?? DEFAULT_SEASON;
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

  const isDraggingRef = useRef(false);
  const draftCurrentRef = useRef<number | null>(null);

  // Reset local state when switching archive items
  useEffect(() => {
    isDraggingRef.current = false;
    draftCurrentRef.current = null;
    setDraftCurrent(null);
    setIsDragging(false);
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

  // Auto-populate official season episode count as soon as metadata arrives (without overriding explicit user edits)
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

  const commitEpisode = async (targetVal: number) => {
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
    draftCurrentRef.current = nextVal;
    setDraftCurrent(nextVal);
    if (!isDraggingRef.current) {
      void commitEpisode(nextVal);
    }
  };

  const handlePointerStart = () => {
    isDraggingRef.current = true;
    setIsDragging(true);
  };

  const handlePointerCommit = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    const pending = draftCurrentRef.current;
    if (pending !== null) {
      void commitEpisode(pending);
    }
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
    } finally {
      setSaving(false);
    }
  };

  const showOfficialStrip =
    spec.unit === 'episode' && hasOfficialSeasons && !manualOverrideOpen;

  return (
    <div
      data-testid="mobile-top-progress-bar"
      data-has-official-seasons={hasOfficialSeasons ? 'true' : 'false'}
      className="shrink-0 border-b border-[#EAE4D9]/90 bg-[#F7F5F0]/95 md:hidden dark:border-[#2A2520] dark:bg-[#141210]/95"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      {/* Ultra-compact 36px Season · Episode scrubber seamlessly unified with sheet header */}
      <div className="flex h-9 items-center gap-3 px-4 min-[420px]:px-5">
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
          className={`inline-flex h-7 shrink-0 items-center gap-0.5 rounded-md px-1 -ml-1 font-mono text-[12px] font-semibold tabular-nums whitespace-nowrap transition-colors cursor-pointer ${
            panelOpen
              ? 'bg-[#ECE6DC] text-[#1A1816] dark:bg-[#2A2520] dark:text-[#F5DC9B]'
              : 'text-[#3F3A34] hover:bg-[#EFEAE0] dark:text-[#D5CEC2] dark:hover:bg-[#24201C]'
          }`}
        >
          <span>{spec.unit === 'part' ? '系列' : `S${spec.season}`}</span>
          <ChevronDown
            className={`h-3 w-3 opacity-60 transition-transform duration-150 ${
              panelOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {/* Fine-line episode timeline rail with discrete episode ticks */}
        <div className="relative flex h-9 min-w-0 flex-1 items-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 h-[3px] overflow-hidden rounded-full bg-[#E2DBD0] dark:bg-[#2E2924]"
          >
            <div
              className={`h-full rounded-full ${
                isDragging ? '' : 'transition-[width] duration-150 ease-out'
              } ${
                spec.isCompleted
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : 'bg-[#B43B2B] dark:bg-[#D4AF6A]'
              }`}
              style={{ width: `${spec.percent}%` }}
            />
          </div>

          {/* Subtle episode tick marks for seasons up to 24 episodes */}
          {spec.tickCount > 1 && spec.tickCount <= 24 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[6px] flex items-center justify-between"
            >
              {Array.from({ length: spec.tickCount + 1 }, (_, idx) => {
                const passed = idx <= spec.value;
                return (
                  <span
                    key={idx}
                    className={`h-[5px] w-[1px] rounded-full transition-opacity ${
                      idx === 0 || idx === spec.tickCount
                        ? 'opacity-0'
                        : passed
                          ? 'bg-[#F7F5F0]/75 dark:bg-[#141210]/70'
                          : 'bg-[#C4BCAE]/70 dark:bg-[#49423A]/85'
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

        {/* Crisp tabular episode readout */}
        <span
          data-testid="mobile-progress-readout"
          title={
            hasOfficialSeasons && seasonsSource
              ? `已自动同步 ${seasonsSource} 官方分季集数`
              : undefined
          }
          className={`inline-flex shrink-0 items-center gap-1 font-mono text-[12px] font-medium tabular-nums whitespace-nowrap transition-colors ${
            isDragging
              ? 'font-semibold text-[#B43B2B] dark:text-[#F5DC9B]'
              : spec.isCompleted
                ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                : spec.value === 0 && !progress
                  ? 'text-[#8C857B] dark:text-[#8E8578]'
                  : 'text-[#1A1816] dark:text-[#F3EFE6]'
          }`}
        >
          {showFetchingCount ? (
            <Loader2
              className="h-3 w-3 shrink-0 animate-spin opacity-65"
              aria-hidden="true"
            />
          ) : spec.isCompleted ? (
            <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
          ) : null}
          <span>{counterText}</span>
        </span>
      </div>

      {/* Inline Season Bar: Official per-season picker first, manual fallback only when needed */}
      {panelOpen && (
        <div
          data-testid="mobile-progress-config-panel"
          className="border-t border-[#ECE6DC] bg-[#FAF8F3] px-4 py-1.5 min-[420px]:px-5 dark:border-[#26221D] dark:bg-[#191613]"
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
                      className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 font-mono text-[11px] tabular-nums whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1A1816] bg-[#1A1816] font-semibold text-[#F7F5F0] dark:border-[#D4AF6A] dark:bg-[#D4AF6A] dark:text-[#141210]'
                          : 'border-[#E0D9CC] bg-white text-[#4B453E] hover:border-[#1A1816] dark:border-[#342E27] dark:bg-[#221E1A] dark:text-[#C8C0B4] dark:hover:border-[#D4AF6A]'
                      }`}
                    >
                      <span>S{s.season}</span>
                      <span
                        className={`text-[10px] ${
                          active
                            ? 'opacity-80'
                            : 'text-[#8C857B] dark:text-[#8E8578]'
                        }`}
                      >
                        {s.episodeCount}集
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center gap-1 border-l border-[#E6DFD2] pl-2 dark:border-[#2D2822]">
                <button
                  type="button"
                  data-testid="mobile-manual-override-btn"
                  onClick={() => setManualOverrideOpen(true)}
                  className="h-7 rounded-md px-1.5 text-[11px] text-[#7A7268] whitespace-nowrap transition-colors hover:bg-[#EFEAE0] hover:text-[#1A1816] cursor-pointer dark:text-[#9A9184] dark:hover:bg-[#2A2520] dark:hover:text-[#F3EFE6]"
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
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#8C857B] transition-colors hover:bg-[#EFEAE0] hover:text-[#B43B2B] cursor-pointer dark:text-[#9A9184] dark:hover:bg-[#2A2520] dark:hover:text-[#F28C7B]"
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
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-[#DFD8CA] bg-white text-[#4B453E] transition-colors hover:border-[#1A1816] disabled:opacity-35 cursor-pointer dark:border-[#363029] dark:bg-[#221E1A] dark:text-[#D5CEC2]"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span
                    data-testid="mobile-season-label"
                    className="min-w-[42px] text-center font-mono text-[11px] font-medium tabular-nums text-[#1A1816] dark:text-[#F3EFE6]"
                  >
                    第{spec.season}季
                  </span>
                  <button
                    type="button"
                    data-testid="mobile-season-inc-btn"
                    disabled={saving || spec.season >= 99}
                    onClick={() => void handleStepSeason(1)}
                    aria-label="下一季"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-[#DFD8CA] bg-white text-[#4B453E] transition-colors hover:border-[#1A1816] disabled:opacity-35 cursor-pointer dark:border-[#363029] dark:bg-[#221E1A] dark:text-[#D5CEC2]"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              )}

              <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
                {seasonsLoading && !hasOfficialSeasons ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#8C857B] dark:text-[#9A9184]">
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    <span>同步集数…</span>
                  </span>
                ) : hasOfficialSeasons ? (
                  <button
                    type="button"
                    onClick={() => setManualOverrideOpen(false)}
                    className="h-6 rounded px-1.5 text-[11px] font-medium text-[#B43B2B] transition-colors hover:bg-[#EFEAE0] cursor-pointer dark:text-[#E4C37A] dark:hover:bg-[#2A2520]"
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
                          className={`h-6 rounded px-1.5 font-mono text-[11px] tabular-nums transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1A1816] text-[#F7F5F0] dark:bg-[#D4AF6A] dark:text-[#141210]'
                              : 'text-[#7A7268] hover:bg-[#ECE6DC] hover:text-[#1A1816] dark:text-[#9A9184] dark:hover:bg-[#2A2520]'
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                )}

                <label className="flex shrink-0 items-center gap-1 text-[11px] text-[#7A7268] dark:text-[#9A9184]">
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
                    className="h-7 w-11 rounded-md border border-[#DFD8CA] bg-white px-1 text-center font-mono text-xs tabular-nums text-[#1A1816] focus:border-[#1A1816] focus:outline-none dark:border-[#363029] dark:bg-[#221E1A] dark:text-[#F3EFE6] dark:focus:border-[#D4AF6A]"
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
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#8C857B] transition-colors hover:bg-[#EFEAE0] hover:text-[#B43B2B] cursor-pointer dark:text-[#9A9184] dark:hover:bg-[#2A2520] dark:hover:text-[#F28C7B]"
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
