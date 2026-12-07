import type { ProgressUnit, WatchProgress } from '../types/archive';
import type { OfficialSeasonInfo } from './seasonMetadata';

export const DEFAULT_SEASON = 1;
export const DEFAULT_EPISODE_TOTAL = 12;

export interface NormalizedProgressOptions {
  season?: number;
  current: number;
  total?: number;
  unit?: ProgressUnit;
  updatedAt?: string;
}

export interface EpisodeSliderSpec {
  unit: ProgressUnit;
  season: number;
  min: number;
  max: number;
  value: number;
  percent: number;
  tickCount: number;
  isInitialized: boolean;
  hasExplicitTotal: boolean;
  isCompleted: boolean;
}

export function normalizeWatchProgress(
  input: NormalizedProgressOptions
): WatchProgress {
  const unit: ProgressUnit = input.unit === 'part' ? 'part' : 'episode';
  const rawTotal =
    typeof input.total === 'number' && Number.isFinite(input.total) && input.total > 0
      ? Math.min(9999, Math.floor(input.total))
      : undefined;
  const rawCurrent = Number.isFinite(input.current)
    ? Math.max(0, Math.floor(input.current))
    : 0;
  const current = rawTotal !== undefined ? Math.min(rawCurrent, rawTotal) : rawCurrent;
  const rawSeason =
    unit === 'episode' &&
    typeof input.season === 'number' &&
    Number.isFinite(input.season) &&
    input.season > 0
      ? Math.min(99, Math.floor(input.season))
      : undefined;

  return {
    ...(rawSeason !== undefined ? { season: rawSeason } : {}),
    current,
    ...(rawTotal !== undefined ? { total: rawTotal } : {}),
    unit,
    ...(input.updatedAt ? { updatedAt: input.updatedAt } : {}),
  };
}

export function incrementWatchProgress(
  progress: WatchProgress,
  delta: number,
  nowIso = new Date().toISOString()
): { next: WatchProgress; changed: boolean; justCompleted: boolean } {
  const normalized = normalizeWatchProgress(progress);
  const target = normalized.current + Math.trunc(delta);
  const clamped =
    normalized.total !== undefined
      ? Math.max(0, Math.min(normalized.total, target))
      : Math.max(0, target);

  const changed = clamped !== normalized.current;
  const justCompleted =
    changed &&
    delta > 0 &&
    normalized.total !== undefined &&
    normalized.current < normalized.total &&
    clamped >= normalized.total;

  return {
    next: {
      ...normalized,
      current: clamped,
      updatedAt: changed ? nowIso : normalized.updatedAt,
    },
    changed,
    justCompleted,
  };
}

export function computeProgressPercent(progress?: WatchProgress): number | null {
  if (!progress || !progress.total || progress.total <= 0) return null;
  const pct = Math.round((Math.max(0, progress.current) / progress.total) * 100);
  return Math.max(0, Math.min(100, pct));
}

function resolveOfficialTotal(
  officialSeasons: OfficialSeasonInfo[] | undefined,
  seasonNumber: number
): number | undefined {
  if (!Array.isArray(officialSeasons) || officialSeasons.length === 0) {
    return undefined;
  }
  const hit = officialSeasons.find((s) => s.season === seasonNumber);
  return hit && hit.episodeCount > 0 ? hit.episodeCount : undefined;
}

/**
 * Resolves season-and-episode slider bounds for the compact mobile scrubber.
 * Prefers official episode counts when available, falling back cleanly to 12 episodes.
 */
export function resolveEpisodeSliderSpec(
  progress?: WatchProgress,
  overrides?: {
    season?: number;
    total?: number;
    draftCurrent?: number | null;
    officialSeasons?: OfficialSeasonInfo[];
  }
): EpisodeSliderSpec {
  const unit: ProgressUnit = progress?.unit === 'part' ? 'part' : 'episode';
  const fallbackSeason =
    overrides?.season && overrides.season > 0
      ? Math.min(99, Math.floor(overrides.season))
      : DEFAULT_SEASON;
  const officialForFallback =
    unit === 'episode'
      ? resolveOfficialTotal(overrides?.officialSeasons, fallbackSeason)
      : undefined;
  const fallbackTotal =
    overrides?.total && overrides.total > 0
      ? Math.min(9999, Math.floor(overrides.total))
      : officialForFallback ?? DEFAULT_EPISODE_TOTAL;

  if (!progress) {
    const max = fallbackTotal;
    const rawVal =
      typeof overrides?.draftCurrent === 'number' && Number.isFinite(overrides.draftCurrent)
        ? Math.round(overrides.draftCurrent)
        : 0;
    const value = Math.max(0, Math.min(max, rawVal));
    const percent = max > 0 ? Math.round((value / max) * 100) : 0;
    return {
      unit: 'episode',
      season: fallbackSeason,
      min: 0,
      max,
      value,
      percent,
      tickCount: max <= 24 ? max : 0,
      isInitialized: false,
      hasExplicitTotal: true,
      isCompleted: value >= max && max > 0,
    };
  }

  const normalized = normalizeWatchProgress(progress);
  const season = normalized.season ?? fallbackSeason;
  const officialForSeason =
    unit === 'episode'
      ? resolveOfficialTotal(overrides?.officialSeasons, season)
      : undefined;
  const effectiveTotal = normalized.total ?? officialForSeason;
  const hasExplicitTotal = effectiveTotal !== undefined && effectiveTotal > 0;
  const max = hasExplicitTotal
    ? Math.max(1, effectiveTotal!)
    : Math.max(DEFAULT_EPISODE_TOTAL, Math.ceil((normalized.current + 6) / 12) * 12);

  const rawVal =
    typeof overrides?.draftCurrent === 'number' && Number.isFinite(overrides.draftCurrent)
      ? Math.round(overrides.draftCurrent)
      : normalized.current;
  const value = Math.max(0, Math.min(max, rawVal));
  const percent = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  const isCompleted = hasExplicitTotal && value >= max && max > 0;

  return {
    unit,
    season,
    min: 0,
    max,
    value,
    percent,
    tickCount: max <= 24 ? max : 0,
    isInitialized: true,
    hasExplicitTotal,
    isCompleted,
  };
}

/**
 * Applies a dragged episode/part index directly into a normalized WatchProgress record.
 */
export function applyEpisodeSliderValue(
  progress: WatchProgress | undefined,
  nextCurrent: number,
  options?: {
    season?: number;
    total?: number;
    officialSeasons?: OfficialSeasonInfo[];
    nowIso?: string;
  }
): { next: WatchProgress; changed: boolean; justCompleted: boolean } {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const safeVal = Number.isFinite(nextCurrent) ? Math.max(0, Math.round(nextCurrent)) : 0;

  if (!progress) {
    const season =
      options?.season && options.season > 0
        ? Math.min(99, Math.floor(options.season))
        : DEFAULT_SEASON;
    const officialTotal = resolveOfficialTotal(options?.officialSeasons, season);
    const total =
      options?.total && options.total > 0
        ? Math.min(9999, Math.floor(options.total))
        : officialTotal ?? DEFAULT_EPISODE_TOTAL;
    const clamped = Math.min(total, safeVal);
    return {
      next: normalizeWatchProgress({
        unit: 'episode',
        season,
        current: clamped,
        total,
        updatedAt: nowIso,
      }),
      changed: clamped > 0,
      justCompleted: clamped >= total && total > 0,
    };
  }

  const normalized = normalizeWatchProgress(progress);
  const season =
    normalized.unit === 'episode'
      ? normalized.season ?? options?.season ?? DEFAULT_SEASON
      : undefined;
  const officialTotal =
    season !== undefined
      ? resolveOfficialTotal(options?.officialSeasons, season)
      : undefined;
  const effectiveTotal = normalized.total ?? officialTotal ?? options?.total;
  const clamped =
    effectiveTotal !== undefined
      ? Math.max(0, Math.min(effectiveTotal, safeVal))
      : Math.min(9999, safeVal);

  const changed =
    clamped !== normalized.current ||
    (normalized.total === undefined && effectiveTotal !== undefined);
  const justCompleted =
    clamped !== normalized.current &&
    effectiveTotal !== undefined &&
    normalized.current < effectiveTotal &&
    clamped >= effectiveTotal;

  return {
    next: normalizeWatchProgress({
      ...normalized,
      season,
      current: clamped,
      total: effectiveTotal,
      updatedAt: changed ? nowIso : normalized.updatedAt,
    }),
    changed,
    justCompleted,
  };
}

/**
 * Steps the active season (+1 / -1). Uses the official episode count for the target
 * season when available, and resets episode count to 0 when advancing from a completed season.
 */
export function stepSeasonProgress(
  progress: WatchProgress | undefined,
  delta: number,
  fallbackSeason = DEFAULT_SEASON,
  fallbackTotal = DEFAULT_EPISODE_TOTAL,
  nowIso = new Date().toISOString(),
  officialSeasons?: OfficialSeasonInfo[]
): WatchProgress {
  const baseSeason = progress?.season ?? fallbackSeason;
  const nextSeason = Math.max(1, Math.min(99, baseSeason + Math.trunc(delta)));
  const prevTotal = progress?.total ?? fallbackTotal;
  const nextTotal =
    resolveOfficialTotal(officialSeasons, nextSeason) ?? prevTotal;
  const prevCurrent = progress?.current ?? 0;
  const wasCompleted = prevTotal > 0 && prevCurrent >= prevTotal;
  const nextCurrent =
    delta > 0 && wasCompleted ? 0 : Math.min(prevCurrent, nextTotal);

  return normalizeWatchProgress({
    unit: 'episode',
    season: nextSeason,
    current: nextCurrent,
    total: nextTotal,
    updatedAt: nowIso,
  });
}

/**
 * Selects a specific season directly (e.g. from the official season chip strip).
 * Automatically loads that season's official episode count and resets episode progress
 * to 0 when switching to a different season.
 */
export function selectSeasonProgress(
  progress: WatchProgress | undefined,
  targetSeason: number,
  officialSeasons?: OfficialSeasonInfo[],
  fallbackTotal = DEFAULT_EPISODE_TOTAL,
  nowIso = new Date().toISOString()
): WatchProgress {
  const safeSeason = Math.max(1, Math.min(99, Math.floor(targetSeason)));
  const officialTotal = resolveOfficialTotal(officialSeasons, safeSeason);
  const nextTotal = officialTotal ?? progress?.total ?? fallbackTotal;
  const isSameSeason = (progress?.season ?? DEFAULT_SEASON) === safeSeason;
  const nextCurrent = isSameSeason
    ? Math.min(progress?.current ?? 0, nextTotal)
    : 0;

  return normalizeWatchProgress({
    unit: 'episode',
    season: safeSeason,
    current: nextCurrent,
    total: nextTotal,
    updatedAt: nowIso,
  });
}

export function formatEpisodeCounter(
  current: number,
  total: number | undefined,
  unit: ProgressUnit = 'episode'
): string {
  const safeVal = Math.max(0, Math.round(current));
  if (unit === 'part') {
    return total ? `${safeVal}/${total}部` : `${safeVal}部`;
  }
  return total ? `E${safeVal}/${total}` : `E${safeVal}`;
}

export function formatEpisodeAriaValueText(
  season: number,
  current: number,
  total: number | undefined,
  unit: ProgressUnit = 'episode'
): string {
  const safeVal = Math.max(0, Math.round(current));
  if (unit === 'part') {
    return total ? `已看第 ${safeVal} / ${total} 部` : `已看第 ${safeVal} 部`;
  }
  return total
    ? `第 ${season} 季 第 ${safeVal} / ${total} 集`
    : `第 ${season} 季 第 ${safeVal} 集`;
}

export function formatProgressCompact(progress?: WatchProgress): string {
  if (!progress) return '';
  if (progress.unit === 'part') {
    return progress.total
      ? `第 ${progress.current}/${progress.total} 部`
      : `已看 ${progress.current} 部`;
  }
  const sPrefix = progress.season ? `S${progress.season} · ` : '';
  return progress.total
    ? `${sPrefix}E${progress.current}/${progress.total}`
    : `${sPrefix}第 ${progress.current} 集`;
}

export function formatProgressVerbose(progress?: WatchProgress): string {
  if (!progress) return '';
  const unitLabel = progress.unit === 'part' ? '部' : '集';
  const seasonPrefix =
    progress.unit === 'episode' && progress.season
      ? `第 ${progress.season} 季 · `
      : '';
  if (progress.total && progress.total > 0) {
    if (progress.current >= progress.total) {
      return `${seasonPrefix}已追完 ${progress.total} ${unitLabel}`;
    }
    return `${seasonPrefix}已追至第 ${progress.current} / ${progress.total} ${unitLabel}`;
  }
  return `${seasonPrefix}已追至第 ${progress.current} ${unitLabel}`;
}

/**
 * Computes the target episode/part index when tapping an interactive episode gem:
 * - Tapping an unlit or earlier gem sets progress directly to that episode.
 * - Tapping the exact current tip gem toggles it back by 1 for effortless undo.
 */
export function computeEpisodeTileToggle(
  current: number,
  clickedEpisode: number
): number {
  const safeCurrent = Math.max(0, Math.floor(current));
  const safeClicked = Math.max(1, Math.floor(clickedEpisode));
  if (safeClicked === safeCurrent) {
    return Math.max(0, safeClicked - 1);
  }
  return safeClicked;
}

/**
 * Picks a balanced column count for compact episode gem grids (<= 12 episodes).
 */
export function resolveEpisodeGemColumns(total: number): number {
  const safeTotal = Math.max(1, Math.floor(total));
  if (safeTotal <= 6) return safeTotal;
  if (safeTotal <= 8) return 4;
  if (safeTotal <= 10) return 5;
  return 6;
}

/**
 * Formats the floating live bubble shown while scrubbing or stepping episodes.
 */
export function formatFloatingEpisodeLabel(
  value: number,
  max: number,
  unit: ProgressUnit = 'episode',
  isCompleted = false
): string {
  const safeVal = Math.max(0, Math.round(value));
  const unitLabel = unit === 'part' ? '部' : '集';
  if (safeVal === 0) return `未开始`;
  if (isCompleted && max > 0) return `全 ${max} ${unitLabel} 已追完`;
  return `第 ${safeVal} ${unitLabel}`;
}

