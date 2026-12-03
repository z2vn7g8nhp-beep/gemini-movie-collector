import type { ProgressUnit, WatchProgress } from '../types/archive';

export interface NormalizedProgressOptions {
  season?: number;
  current: number;
  total?: number;
  unit?: ProgressUnit;
  updatedAt?: string;
}

export interface ProgressSliderSpec {
  min: number;
  max: number;
  value: number;
  step: number;
  percent: number;
  unit: ProgressUnit;
  isInitialized: boolean;
  hasExplicitTotal: boolean;
  isCompleted: boolean;
}

const VALID_UNITS: readonly ProgressUnit[] = ['episode', 'part', 'chapter', 'percent'];

function normalizeUnit(unit?: ProgressUnit): ProgressUnit {
  if (unit && VALID_UNITS.includes(unit)) return unit;
  return 'episode';
}

export function normalizeWatchProgress(
  input: NormalizedProgressOptions
): WatchProgress {
  const unit = normalizeUnit(input.unit);
  if (unit === 'percent') {
    const rawCurrent = Number.isFinite(input.current)
      ? Math.max(0, Math.min(100, Math.round(input.current)))
      : 0;
    return {
      current: rawCurrent,
      total: 100,
      unit: 'percent',
      ...(input.updatedAt ? { updatedAt: input.updatedAt } : {}),
    };
  }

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
  const effectiveDelta =
    normalized.unit === 'percent' && Math.abs(delta) === 1
      ? delta * 10
      : Math.trunc(delta);
  const target = normalized.current + effectiveDelta;
  const clamped =
    normalized.total !== undefined
      ? Math.max(0, Math.min(normalized.total, target))
      : Math.max(0, target);

  const changed = clamped !== normalized.current;
  const justCompleted =
    changed &&
    effectiveDelta > 0 &&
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
  if (!progress) return null;
  if (progress.unit === 'percent') {
    return Math.max(0, Math.min(100, Math.round(progress.current)));
  }
  if (!progress.total || progress.total <= 0) return null;
  const pct = Math.round((Math.max(0, progress.current) / progress.total) * 100);
  return Math.max(0, Math.min(100, pct));
}

/**
 * Resolves bounded slider geometry for any progress state, including
 * uninitialized items (instant 0..100% scrub) and open-ended series without total.
 */
export function resolveProgressSliderSpec(
  progress?: WatchProgress,
  draftValue?: number | null
): ProgressSliderSpec {
  if (!progress) {
    const value =
      typeof draftValue === 'number' && Number.isFinite(draftValue)
        ? Math.max(0, Math.min(100, Math.round(draftValue)))
        : 0;
    return {
      min: 0,
      max: 100,
      value,
      step: 1,
      percent: value,
      unit: 'percent',
      isInitialized: false,
      hasExplicitTotal: true,
      isCompleted: value >= 100,
    };
  }

  const normalized = normalizeWatchProgress(progress);
  const hasExplicitTotal =
    normalized.unit === 'percent' ||
    (normalized.total !== undefined && normalized.total > 0);
  const dynamicMax = hasExplicitTotal
    ? normalized.total ?? 100
    : Math.max(24, Math.ceil((normalized.current + 6) / 12) * 12);

  const rawValue =
    typeof draftValue === 'number' && Number.isFinite(draftValue)
      ? Math.round(draftValue)
      : normalized.current;
  const value = Math.max(0, Math.min(dynamicMax, rawValue));
  const percent =
    dynamicMax > 0 ? Math.max(0, Math.min(100, Math.round((value / dynamicMax) * 100))) : 0;
  const isCompleted = hasExplicitTotal && value >= dynamicMax && dynamicMax > 0;

  return {
    min: 0,
    max: dynamicMax,
    value,
    step: 1,
    percent,
    unit: normalized.unit,
    isInitialized: true,
    hasExplicitTotal,
    isCompleted,
  };
}

/**
 * Applies a slider drag/commit value directly to an existing or uninitialized WatchProgress.
 */
export function applyProgressSliderValue(
  progress: WatchProgress | undefined,
  nextValue: number,
  nowIso = new Date().toISOString()
): { next: WatchProgress; changed: boolean; justCompleted: boolean } {
  const safeVal = Number.isFinite(nextValue) ? Math.max(0, Math.round(nextValue)) : 0;

  if (!progress) {
    const clamped = Math.min(100, safeVal);
    return {
      next: {
        current: clamped,
        total: 100,
        unit: 'percent',
        updatedAt: nowIso,
      },
      changed: clamped > 0,
      justCompleted: clamped >= 100,
    };
  }

  const normalized = normalizeWatchProgress(progress);
  const clamped =
    normalized.total !== undefined
      ? Math.max(0, Math.min(normalized.total, safeVal))
      : Math.min(9999, safeVal);

  const changed = clamped !== normalized.current;
  const justCompleted =
    changed &&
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

export function getProgressUnitShortLabel(unit: ProgressUnit): string {
  if (unit === 'part') return '部';
  if (unit === 'chapter') return '章';
  if (unit === 'percent') return '%';
  return '集';
}

export function formatProgressCompact(progress?: WatchProgress): string {
  if (!progress) return '';
  if (progress.unit === 'percent') {
    const pct = Math.max(0, Math.min(100, Math.round(progress.current)));
    return `进度 ${pct}%`;
  }
  if (progress.unit === 'part') {
    return progress.total
      ? `第 ${progress.current}/${progress.total} 部`
      : `已看 ${progress.current} 部`;
  }
  if (progress.unit === 'chapter') {
    return progress.total
      ? `第 ${progress.current}/${progress.total} 章`
      : `已读 ${progress.current} 章`;
  }
  const sPrefix = progress.season ? `S${progress.season} · ` : '';
  return progress.total
    ? `${sPrefix}E${progress.current}/${progress.total}`
    : `${sPrefix}第 ${progress.current} 集`;
}

export function formatProgressSliderReadout(
  progress: WatchProgress | undefined,
  value: number
): string {
  const safeVal = Math.max(0, Math.round(value));
  if (!progress || progress.unit === 'percent') {
    const pct = Math.min(100, safeVal);
    return pct === 0 && !progress ? '0%' : `${pct}%`;
  }
  if (progress.unit === 'part') {
    return progress.total ? `${safeVal}/${progress.total}部` : `${safeVal}部`;
  }
  if (progress.unit === 'chapter') {
    return progress.total ? `${safeVal}/${progress.total}章` : `${safeVal}章`;
  }
  const sPrefix = progress.season ? `S${progress.season} ` : '';
  return progress.total
    ? `${sPrefix}${safeVal}/${progress.total}集`
    : `${sPrefix}${safeVal}集`;
}

export function formatProgressAriaValueText(
  progress: WatchProgress | undefined,
  value: number,
  max: number
): string {
  const safeVal = Math.max(0, Math.round(value));
  if (!progress || progress.unit === 'percent') {
    return `观影与阅读进度 ${Math.min(100, safeVal)}%`;
  }
  const unitLabel = getProgressUnitShortLabel(progress.unit);
  const verb = progress.unit === 'chapter' ? '已读至第' : '已看至第';
  const seasonPrefix =
    progress.unit === 'episode' && progress.season
      ? `第 ${progress.season} 季 `
      : '';
  if (progress.total && progress.total > 0) {
    const pct = Math.round((safeVal / progress.total) * 100);
    return `${seasonPrefix}${verb} ${safeVal} / ${progress.total} ${unitLabel}（${pct}%）`;
  }
  return `${seasonPrefix}${verb} ${safeVal} ${unitLabel}（当前上限 ${max}）`;
}

export function formatProgressVerbose(progress?: WatchProgress): string {
  if (!progress) return '';
  if (progress.unit === 'percent') {
    const pct = Math.max(0, Math.min(100, Math.round(progress.current)));
    return pct >= 100 ? '已完成 100%' : `已观影 / 阅读 ${pct}%`;
  }
  const unitLabel = getProgressUnitShortLabel(progress.unit);
  const doneVerb = progress.unit === 'chapter' ? '已读完' : '已追完';
  const activeVerb = progress.unit === 'chapter' ? '已读至第' : '已追至第';
  const seasonPrefix =
    progress.unit === 'episode' && progress.season
      ? `第 ${progress.season} 季 · `
      : '';
  if (progress.total && progress.total > 0) {
    if (progress.current >= progress.total) {
      return `${seasonPrefix}${doneVerb} ${progress.total} ${unitLabel}`;
    }
    return `${seasonPrefix}${activeVerb} ${progress.current} / ${progress.total} ${unitLabel}`;
  }
  return `${seasonPrefix}${activeVerb} ${progress.current} ${unitLabel}`;
}
