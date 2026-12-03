import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Plus,
  Settings2,
  Trash2,
  Tv,
} from 'lucide-react';
import type { ProgressUnit, WatchProgress } from '../types/archive';
import {
  computeProgressPercent,
  formatProgressVerbose,
  getProgressUnitShortLabel,
  incrementWatchProgress,
  normalizeWatchProgress,
} from '../utils/watchProgress';

interface WatchProgressSectionProps {
  progress?: WatchProgress;
  onChangeProgress: (next: WatchProgress | undefined) => Promise<void> | void;
}

export function WatchProgressSection({
  progress,
  onChangeProgress,
}: WatchProgressSectionProps) {
  const [editing, setEditing] = useState(false);
  const [unit, setUnit] = useState<ProgressUnit>(progress?.unit ?? 'episode');
  const [season, setSeason] = useState(progress?.season ? String(progress.season) : '1');
  const [current, setCurrent] = useState(
    progress ? String(progress.current) : '1'
  );
  const [total, setTotal] = useState(progress?.total ? String(progress.total) : '12');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setUnit(progress?.unit ?? 'episode');
    setSeason(progress?.season ? String(progress.season) : '1');
    setCurrent(progress ? String(progress.current) : '1');
    setTotal(progress?.total ? String(progress.total) : '');
    setEditing(false);
  }, [progress]);

  const pct = computeProgressPercent(progress);
  const isCompleted =
    Boolean(progress?.total && progress.current >= progress.total);

  const handleStep = async (delta: number) => {
    if (!progress || saving) return;
    const { next, changed } = incrementWatchProgress(progress, delta);
    if (!changed) return;
    setSaving(true);
    try {
      await onChangeProgress(next);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const next = normalizeWatchProgress({
      unit,
      season: unit === 'episode' && season.trim() ? Number(season) : undefined,
      current: current.trim() ? Number(current) : 0,
      total:
        unit === 'percent'
          ? 100
          : total.trim()
            ? Number(total)
            : undefined,
      updatedAt: new Date().toISOString(),
    });
    setSaving(true);
    try {
      await onChangeProgress(next);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onChangeProgress(undefined);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      data-testid="watch-progress-section"
      className="rounded-xl border border-[#E6E0D5] bg-[#FBF9F4] p-3.5 dark:border-[#322D27] dark:bg-[#1E1B17]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Tv className="h-3.5 w-3.5 text-[#B43B2B] dark:text-[#E27B6A]" />
          <h4 className="text-xs font-semibold tracking-wide text-[#1A1816] dark:text-[#F3EFE6]">
            追更与阅读进度
          </h4>
        </div>

        {progress && !editing ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[#7A7369] transition-colors hover:bg-[#EFEAE0] hover:text-[#1A1816] dark:text-[#9A9184] dark:hover:bg-[#2A251F] dark:hover:text-[#F3EFE6]"
            >
              <Settings2 className="h-3 w-3" />
              调整
            </button>
          </div>
        ) : !progress && !editing ? (
          <button
            type="button"
            onClick={() => {
              setUnit('episode');
              setSeason('1');
              setCurrent('1');
              setTotal('12');
              setEditing(true);
            }}
            data-testid="watch-progress-enable-btn"
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#DCD5C8] bg-[#FFFDF9] px-2.5 py-1 text-[11px] font-medium text-[#4D4740] transition-colors hover:border-[#1A1816] hover:text-[#1A1816] dark:border-[#3A332A] dark:bg-[#24201B] dark:text-[#D5CEC2] dark:hover:border-[#D4AF6A]/60 dark:hover:text-[#F3EFE6]"
          >
            <Plus className="h-3 w-3" />
            开启追更 / 阅读追踪
          </button>
        ) : null}
      </div>

      {!progress && !editing && (
        <p className="mt-1.5 text-[11px] leading-relaxed text-[#8C857B] dark:text-[#9A9184]">
          适用于剧集分季追更、系列电影或原著章节进度记录，支持快捷更新。
        </p>
      )}

      {progress && !editing && (
        <div className="mt-2.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              {isCompleted && (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              <span
                data-testid="watch-progress-label"
                className="truncate text-xs font-medium text-[#1A1816] tabular-nums dark:text-[#F3EFE6]"
              >
                {formatProgressVerbose(progress)}
              </span>
            </div>
            {pct !== null && (
              <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-[#B43B2B] dark:text-[#E27B6A]">
                {pct}%
              </span>
            )}
          </div>

          {pct !== null && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E8E2D6] dark:bg-[#2B2620]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isCompleted
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-[#B43B2B] dark:bg-[#C9A45C]'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                disabled={saving || progress.current <= 0}
                aria-label="进度回退"
                data-testid="watch-progress-dec-btn"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#DCD5C8] bg-[#FFFDF9] text-[#4D4740] transition-colors hover:border-[#1A1816] hover:text-[#1A1816] disabled:opacity-40 dark:border-[#3A332A] dark:bg-[#24201B] dark:text-[#D5CEC2] dark:hover:border-[#D4AF6A]/60"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                disabled={
                  saving ||
                  (progress.total !== undefined && progress.current >= progress.total)
                }
                data-testid="watch-progress-inc-btn"
                className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md bg-[#1A1816] px-2.5 text-xs font-medium text-[#F7F5F0] transition-colors hover:bg-[#B43B2B] disabled:opacity-40 dark:bg-[#C9A45C] dark:text-[#161310] dark:hover:bg-[#DFBD78]"
              >
                <Plus className="h-3.5 w-3.5" />
                {progress.unit === 'part'
                  ? '看完下一部'
                  : progress.unit === 'chapter'
                    ? '读完下一章'
                    : progress.unit === 'percent'
                      ? '推进 10%'
                      : '追完下一集'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleClear}
              disabled={saving}
              aria-label="移除追更进度"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[#9A9287] transition-colors hover:bg-[#F3ECE2] hover:text-[#B43B2B] dark:hover:bg-[#2A231F] dark:hover:text-[#E27B6A]"
            >
              <Trash2 className="h-3 w-3" />
              清除
            </button>
          </div>
        </div>
      )}

      {editing && (
        <form onSubmit={handleSaveForm} className="mt-3 space-y-3">
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#EFEAE0] p-1 dark:bg-[#15120F]">
            {(
              [
                ['episode', '剧集(集)'],
                ['part', '系列(部)'],
                ['chapter', '阅读(章)'],
                ['percent', '进度(%)'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setUnit(val);
                  if (val === 'percent') setTotal('100');
                }}
                className={`rounded-md py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  unit === val
                    ? 'bg-[#FFFDF9] text-[#1A1816] shadow-xs dark:bg-[#29241E] dark:text-[#F3EFE6]'
                    : 'text-[#736C62] dark:text-[#9A9184]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div
            className={`grid gap-2 ${
              unit === 'episode'
                ? 'grid-cols-3'
                : unit === 'percent'
                  ? 'grid-cols-1'
                  : 'grid-cols-2'
            }`}
          >
            {unit === 'episode' && (
              <label className="block">
                <span className="mb-1 block text-[11px] text-[#7A7369] dark:text-[#9A9184]">
                  第几季
                </span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  className="w-full rounded-lg border border-[#DCD5C8] bg-[#FFFDF9] px-2.5 py-1.5 font-mono text-xs text-[#1A1816] dark:border-[#3A332A] dark:bg-[#15120F] dark:text-[#F3EFE6]"
                />
              </label>
            )}
            <label className="block">
              <span className="mb-1 block text-[11px] text-[#7A7369] dark:text-[#9A9184]">
                当前（{getProgressUnitShortLabel(unit)}）
              </span>
              <input
                type="number"
                min={0}
                max={unit === 'percent' ? 100 : 9999}
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                data-testid="watch-progress-current-input"
                className="w-full rounded-lg border border-[#DCD5C8] bg-[#FFFDF9] px-2.5 py-1.5 font-mono text-xs text-[#1A1816] dark:border-[#3A332A] dark:bg-[#15120F] dark:text-[#F3EFE6]"
              />
            </label>
            {unit !== 'percent' && (
              <label className="block">
                <span className="mb-1 block text-[11px] text-[#7A7369] dark:text-[#9A9184]">
                  总计（选填）
                </span>
                <input
                  type="number"
                  min={1}
                  max={9999}
                  placeholder="如 12"
                  value={total}
                  onChange={(e) => setTotal(e.target.value)}
                  data-testid="watch-progress-total-input"
                  className="w-full rounded-lg border border-[#DCD5C8] bg-[#FFFDF9] px-2.5 py-1.5 font-mono text-xs text-[#1A1816] dark:border-[#3A332A] dark:bg-[#15120F] dark:text-[#F3EFE6]"
                />
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-lg px-3 py-1.5 text-xs text-[#736C62] hover:bg-[#EFEAE0] dark:text-[#A9A094] dark:hover:bg-[#2A251F]"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              data-testid="watch-progress-save-btn"
              className="rounded-lg bg-[#1A1816] px-3.5 py-1.5 text-xs font-medium text-[#F7F5F0] hover:bg-[#B43B2B] disabled:opacity-50 dark:bg-[#C9A45C] dark:text-[#161310] dark:hover:bg-[#DFBD78]"
            >
              保存进度
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
