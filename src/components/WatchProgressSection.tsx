import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
  Tv,
} from 'lucide-react';
import type { ProgressUnit, WatchProgress } from '../types/archive';
import {
  findOfficialSeasonEpisodeCount,
  type OfficialSeasonInfo,
} from '../utils/seasonMetadata';
import {
  applyEpisodeSliderValue,
  computeEpisodeTileToggle,
  computeProgressPercent,
  formatProgressVerbose,
  incrementWatchProgress,
  normalizeWatchProgress,
  selectSeasonProgress,
} from '../utils/watchProgress';

interface WatchProgressSectionProps {
  progress?: WatchProgress;
  officialSeasons?: OfficialSeasonInfo[];
  seasonsSource?: string;
  onChangeProgress: (next: WatchProgress | undefined) => Promise<void> | void;
}

export function WatchProgressSection({
  progress,
  officialSeasons = [],
  seasonsSource,
  onChangeProgress,
}: WatchProgressSectionProps) {
  const [editing, setEditing] = useState(false);
  const [unit, setUnit] = useState<ProgressUnit>(progress?.unit ?? 'episode');
  const [season, setSeason] = useState(
    progress?.season ? String(progress.season) : '1'
  );
  const [current, setCurrent] = useState(
    progress ? String(progress.current) : '1'
  );
  const [total, setTotal] = useState(
    progress?.total ? String(progress.total) : '12'
  );
  const [saving, setSaving] = useState(false);
  const [pulseSeq, setPulseSeq] = useState(0);

  useEffect(() => {
    setUnit(progress?.unit ?? 'episode');
    setSeason(progress?.season ? String(progress.season) : '1');
    setCurrent(progress ? String(progress.current) : '1');
    setTotal(progress?.total ? String(progress.total) : '');
    setEditing(false);
  }, [progress]);

  const pct = computeProgressPercent(progress);
  const isCompleted = Boolean(
    progress?.total && progress.current >= progress.total
  );

  const handleStep = async (delta: number) => {
    if (!progress || saving) return;
    const { next, changed } = incrementWatchProgress(progress, delta);
    if (!changed) return;
    setPulseSeq((n) => n + 1);
    setSaving(true);
    try {
      await onChangeProgress(next);
    } finally {
      setSaving(false);
    }
  };

  const handleTapGem = async (ep: number) => {
    if (!progress || saving) return;
    const nextVal = computeEpisodeTileToggle(progress.current, ep);
    const result = applyEpisodeSliderValue(progress, nextVal, {
      season: progress.season,
      total: progress.total,
      officialSeasons,
    });
    if (!result.changed) return;
    setPulseSeq((n) => n + 1);
    setSaving(true);
    try {
      await onChangeProgress(result.next);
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
      total: total.trim() ? Number(total) : undefined,
      updatedAt: new Date().toISOString(),
    });
    setPulseSeq((n) => n + 1);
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

  const showGems = Boolean(
    progress && !editing && progress.total && progress.total > 0 && progress.total <= 24
  );

  return (
    <section
      data-testid="watch-progress-section"
      className="rounded-2xl border border-[#ECD9EA] bg-gradient-to-br from-[#FFFFFF] via-[#FFF8FC] to-[#F7F2FF] p-4 shadow-[0_6px_20px_-12px_rgba(164,92,158,0.2)] dark:border-[#3E3259] dark:from-[#261E3B] dark:via-[#201933] dark:to-[#1B152C]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Tv className="h-3.5 w-3.5 text-[#C25686] dark:text-[#F4A6CE]" />
          <h4 className="text-xs font-semibold tracking-wide text-[#3E2746] dark:text-[#F6EAFD]">
            追更与系列进度
          </h4>
        </div>

        {progress && !editing ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#8B6B92] transition-colors hover:bg-[#F7EBF6] hover:text-[#4C2F56] cursor-pointer dark:text-[#B9A4CF] dark:hover:bg-[#31264A] dark:hover:text-[#F6EAFD]"
            >
              <Settings2 className="h-3 w-3" />
              调整
            </button>
          </div>
        ) : !progress && !editing ? (
          <button
            type="button"
            onClick={() => {
              const firstSeason = officialSeasons[0];
              setUnit('episode');
              setSeason(String(firstSeason?.season ?? 1));
              setCurrent('1');
              setTotal(String(firstSeason?.episodeCount ?? 12));
              setEditing(true);
            }}
            data-testid="watch-progress-enable-btn"
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#E7CEE6] bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#5A3C64] shadow-xs transition-all hover:border-[#D48BB6] hover:bg-[#FFF5FA] hover:text-[#B04578] cursor-pointer active:scale-95 dark:border-[#463864] dark:bg-[#2B2243] dark:text-[#E8DAF6] dark:hover:border-[#E6A3CC]"
          >
            <Plus className="h-3 w-3" />
            开启追剧 / 系列追踪
          </button>
        ) : null}
      </div>

      {!progress && !editing && (
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#927598] dark:text-[#AC98C2]">
          {officialSeasons.length > 0
            ? `已自动同步官方分季数据（共 ${officialSeasons.length} 季${seasonsSource ? ` · ${seasonsSource}` : ''}），点击即可点亮每集星标。`
            : '适用于剧集分季追更或系列电影进度打卡，支持一键点亮集数星标。'}
        </p>
      )}

      {progress && !editing && (
        <div className="mt-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              {isCompleted ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2E987D] dark:text-[#79E5C7]" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#D474A6] dark:text-[#F0A4CE]" />
              )}
              <span
                data-testid="watch-progress-label"
                className="truncate text-xs font-semibold text-[#3E2746] tabular-nums dark:text-[#F6EAFD]"
              >
                {formatProgressVerbose(progress)}
              </span>
            </div>
            {pct !== null && (
              <span
                key={pulseSeq}
                className={`ep-counter-bump shrink-0 font-mono text-[11.5px] font-semibold tabular-nums ${
                  isCompleted
                    ? 'text-[#2C967B] dark:text-[#7BE4C7]'
                    : 'text-[#C25686] dark:text-[#F5A8D0]'
                }`}
              >
                {pct}%
              </span>
            )}
          </div>

          {pct !== null && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFE1F1] shadow-[inset_0_1px_2px_rgba(122,78,130,0.12)] dark:bg-[#312649]">
              <div
                className={`relative h-full overflow-hidden rounded-full transition-all duration-300 ease-out ${
                  isCompleted
                    ? 'bg-gradient-to-r from-[#4CC2A0] via-[#6AB7E6] to-[#A988EB]'
                    : 'bg-gradient-to-r from-[#F38CB9] via-[#CA6BB9] to-[#9276E6]'
                }`}
                style={{ width: `${pct}%` }}
              >
                {pulseSeq > 0 && (
                  <span
                    key={pulseSeq}
                    className="ep-shimmer-sweep absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                  />
                )}
              </div>
            </div>
          )}

          {/* Clickable Starlight Episode Gems for Instant Visual Progress */}
          {showGems && progress.total && (
            <div
              data-testid="watch-progress-gems"
              className="grid grid-cols-6 gap-1.5 sm:grid-cols-8"
            >
              {Array.from({ length: progress.total }, (_, idx) => {
                const ep = idx + 1;
                const isWatched = ep <= progress.current;
                const isTip = ep === progress.current;
                const isNext = ep === progress.current + 1;
                return (
                  <button
                    key={ep}
                    type="button"
                    disabled={saving}
                    aria-pressed={isWatched}
                    aria-label={
                      isTip
                        ? `第 ${ep} ${progress.unit === 'part' ? '部' : '集'}（当前进度，再次点击回退一集）`
                        : `标记至第 ${ep} ${progress.unit === 'part' ? '部' : '集'}`
                    }
                    onClick={() => void handleTapGem(ep)}
                    className={`relative flex h-7 items-center justify-center rounded-lg border font-mono text-[11.5px] font-semibold tabular-nums transition-all duration-150 cursor-pointer active:scale-90 ${
                      isTip && pulseSeq > 0 ? 'ep-gem-pop' : ''
                    } ${
                      isWatched
                        ? isCompleted
                          ? 'border-transparent bg-gradient-to-br from-[#52C4A3] via-[#6AB7E5] to-[#A486E8] text-white shadow-[0_3px_10px_-3px_rgba(76,184,166,0.45)]'
                          : 'border-transparent bg-gradient-to-br from-[#F085B7] via-[#C86BB9] to-[#9377E4] text-white shadow-[0_3px_10px_-3px_rgba(186,86,154,0.42)]'
                        : isNext
                          ? 'border-[#DF9FC2] bg-[#FFF4FA] text-[#B64E81] hover:border-[#C96B9D] dark:border-[#7B518F] dark:bg-[#31244A] dark:text-[#F6B9DB]'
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

          {progress.unit === 'episode' && officialSeasons.length > 1 && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pt-0.5">
              {officialSeasons.map((s) => {
                const active = (progress.season ?? 1) === s.season;
                return (
                  <button
                    key={s.season}
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      const next = selectSeasonProgress(
                        progress,
                        s.season,
                        officialSeasons,
                        s.episodeCount
                      );
                      setSaving(true);
                      try {
                        await onChangeProgress(next);
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className={`inline-flex h-6.5 shrink-0 items-center gap-1 rounded-lg border px-2 font-mono text-[11px] tabular-nums transition-all cursor-pointer active:scale-95 ${
                      active
                        ? 'border-transparent bg-gradient-to-r from-[#DC699E] via-[#BA65B8] to-[#9175E2] font-semibold text-white shadow-xs'
                        : 'border-[#EBD6EA] bg-white text-[#5B4064] hover:border-[#D99BB9] dark:border-[#42355E] dark:bg-[#2A2141] dark:text-[#D9C9EC]'
                    }`}
                  >
                    <span>S{s.season}</span>
                    <span className="text-[10px] opacity-80">
                      {s.episodeCount}集
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                disabled={saving || progress.current <= 0}
                aria-label="进度减 1"
                data-testid="watch-progress-dec-btn"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#EBD6EA] bg-white text-[#64456C] transition-all hover:border-[#D48BB6] hover:text-[#B44A7C] disabled:opacity-35 cursor-pointer active:scale-95 dark:border-[#42355E] dark:bg-[#2A2141] dark:text-[#E2D4F4] dark:hover:border-[#E6A3CC]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                disabled={
                  saving ||
                  (progress.total !== undefined &&
                    progress.current >= progress.total)
                }
                data-testid="watch-progress-inc-btn"
                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#DF6B9F] via-[#BF66BA] to-[#9175E2] px-3.5 text-xs font-semibold text-white shadow-[0_6px_14px_-6px_rgba(184,84,154,0.58)] transition-all hover:brightness-105 disabled:opacity-40 cursor-pointer active:scale-95"
              >
                <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                {progress.unit === 'part' ? '看完下一部' : '追完下一集'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleClear}
              disabled={saving}
              aria-label="移除追更进度"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-[#9D7FA4] transition-colors hover:bg-[#FCECF4] hover:text-[#C25686] cursor-pointer dark:text-[#A995C0] dark:hover:bg-[#3A2542] dark:hover:text-[#F5A3C7]"
            >
              <Trash2 className="h-3 w-3" />
              清除
            </button>
          </div>
        </div>
      )}

      {editing && (
        <form onSubmit={handleSaveForm} className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F4E8F5] p-1 dark:bg-[#19132A]">
            <button
              type="button"
              onClick={() => setUnit('episode')}
              className={`rounded-lg py-1.5 text-xs font-medium transition-all cursor-pointer ${
                unit === 'episode'
                  ? 'bg-white text-[#4A2D54] shadow-xs dark:bg-[#2F2449] dark:text-[#FAF2FE]'
                  : 'text-[#896A90] dark:text-[#A692BC]'
              }`}
            >
              剧集分季（集）
            </button>
            <button
              type="button"
              onClick={() => setUnit('part')}
              className={`rounded-lg py-1.5 text-xs font-medium transition-all cursor-pointer ${
                unit === 'part'
                  ? 'bg-white text-[#4A2D54] shadow-xs dark:bg-[#2F2449] dark:text-[#FAF2FE]'
                  : 'text-[#896A90] dark:text-[#A692BC]'
              }`}
            >
              系列电影（部）
            </button>
          </div>

          <div
            className={`grid gap-2 ${
              unit === 'episode' ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            {unit === 'episode' && (
              <label className="block">
                <span className="mb-1 block text-[11px] text-[#8B6B92] dark:text-[#B39EC8]">
                  第几季
                </span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={season}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setSeason(nextVal);
                    const official = findOfficialSeasonEpisodeCount(
                      officialSeasons,
                      Number(nextVal)
                    );
                    if (official) {
                      setTotal(String(official));
                    }
                  }}
                  className="w-full rounded-xl border border-[#EBD6EA] bg-white px-2.5 py-1.5 font-mono text-xs text-[#3E2746] focus:border-[#C25686] focus:outline-none dark:border-[#42355E] dark:bg-[#1B152C] dark:text-[#F6EAFD]"
                />
              </label>
            )}
            <label className="block">
              <span className="mb-1 block text-[11px] text-[#8B6B92] dark:text-[#B39EC8]">
                已看（{unit === 'part' ? '部' : '集'}）
              </span>
              <input
                type="number"
                min={0}
                max={9999}
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                data-testid="watch-progress-current-input"
                className="w-full rounded-xl border border-[#EBD6EA] bg-white px-2.5 py-1.5 font-mono text-xs text-[#3E2746] focus:border-[#C25686] focus:outline-none dark:border-[#42355E] dark:bg-[#1B152C] dark:text-[#F6EAFD]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] text-[#8B6B92] dark:text-[#B39EC8]">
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
                className="w-full rounded-xl border border-[#EBD6EA] bg-white px-2.5 py-1.5 font-mono text-xs text-[#3E2746] focus:border-[#C25686] focus:outline-none dark:border-[#42355E] dark:bg-[#1B152C] dark:text-[#F6EAFD]"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-xl px-3 py-1.5 text-xs text-[#896A90] hover:bg-[#F5E9F5] cursor-pointer dark:text-[#B6A0CC] dark:hover:bg-[#31264A]"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              data-testid="watch-progress-save-btn"
              className="rounded-xl bg-gradient-to-r from-[#DF6B9F] via-[#BF66BA] to-[#9175E2] px-4 py-1.5 text-xs font-semibold text-white shadow-[0_4px_12px_-4px_rgba(184,84,154,0.55)] hover:brightness-105 disabled:opacity-50 cursor-pointer"
            >
              保存进度
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
