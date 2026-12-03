import type { ProgressUnit, WatchProgress } from '../types/archive';

export interface NormalizedProgressOptions {
  season?: number;
  current: number;
  total?: number;
  unit?: ProgressUnit;
  updatedAt?: string;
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
