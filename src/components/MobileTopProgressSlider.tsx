import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Settings2, Trash2, X } from 'lucide-react';
import type { ProgressUnit, WatchProgress } from '../types/archive';
import {
  applyProgressSliderValue,
  formatProgressAriaValueText,
  formatProgressSliderReadout,
  getProgressUnitShortLabel,
  normalizeWatchProgress,
  resolveProgressSliderSpec,
} from '../utils/watchProgress';

interface MobileTopProgressSliderProps {
  itemId: string;
  itemTitle: string;
  progress?: WatchProgress;
  onChangeProgress: (next: WatchProgress | undefined) => Promise<void> | void;
}

const UNIT_OPTIONS: Array<{ value: ProgressUnit; label: string }> = [
  { value: 'percent', label: '进度 %' },
  { value: 'episode', label: '剧集 · 集' },
  { value: 'part', label: '系列 · 部' },
  { value: 'chapter', label: '阅读 · 章' },
];

export function MobileTopProgressSlider({
  itemId,
  itemTitle,
  progress,
  onChangeProgress,
}: MobileTopProgressSliderProps) {
  const [draftValue, setDraftValue] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);

  const [unit, setUnit] = useState<ProgressUnit>(progress?.unit ?? 'percent');
  const [season, setSeason] = useState(progress?.season ? String(progress.season) : '1');
  const [currentInput, setCurrentInput] = useState(
    progress ? String(progress.current) : '0'
  );
  const [totalInput, setTotalInput] = useState(
    progress?.total ? String(progress.total) : '12'
  );

  const isDraggingRef = useRef(false);
  const draftValueRef = useRef<number | null>(null);

  useEffect(() => {
    isDraggingRef.current = false;
    draftValueRef.current = null;
    setDraftValue(null);
    setIsDragging(false);
    setConfigOpen(false);
  }, [itemId]);

  useEffect(() => {
    if (!isDraggingRef.current) {
      draftValueRef.current = null;
      setDraftValue(null);
    }
    setUnit(progress?.unit ?? 'percent');
    setSeason(progress?.season ? String(progress.season) : '1');
    setCurrentInput(progress ? String(progress.current) : '0');
    setTotalInput(
      progress?.unit === 'percent'
        ? '100'
        : progress?.total
          ? String(progress.total)
          : ''
    );
  }, [progress]);

  const spec = resolveProgressSliderSpec(progress, draftValue);
  const readoutText = formatProgressSliderReadout(progress, spec.value);
  const modePrefix = spec.unit === 'chapter' ? '阅读' : '进度';
  const showSidePercent =
    spec.unit !== 'percent' && spec.hasExplicitTotal && spec.max > 0;

  const commitSliderValue = async (targetVal: number) => {
    const result = applyProgressSliderValue(progress, targetVal);
    if (!result.changed) {
      draftValueRef.current = null;
      setDraftValue(null);
      return;
    }
    setSaving(true);
    try {
      await onChangeProgress(result.next);
    } finally {
      setSaving(false);
      if (!isDraggingRef.current) {
        draftValueRef.current = null;
        setDraftValue(null);
      }
    }
  };

  const handleRangeChange = (nextVal: number) => {
    draftValueRef.current = nextVal;
    setDraftValue(nextVal);
    if (!isDraggingRef.current) {
      void commitSliderValue(nextVal);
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
    const pending = draftValueRef.current;
    if (pending !== null) {
      void commitSliderValue(pending);
    }
  };

  const handleOpenConfig = () => {
    if (!configOpen) {
      const nextUnit = progress?.unit ?? 'episode';
      setUnit(nextUnit);
      setSeason(progress?.season ? String(progress.season) : '1');
      setCurrentInput(progress ? String(progress.current) : '0');
      setTotalInput(
        nextUnit === 'percent'
          ? '100'
          : progress?.total
            ? String(progress.total)
            : nextUnit === 'chapter'
              ? '24'
              : nextUnit === 'part'
                ? '3'
                : '12'
      );
    }
    setConfigOpen((prev) => !prev);
  };

  const handleSelectUnit = (nextUnit: ProgressUnit) => {
    setUnit(nextUnit);
    if (nextUnit === 'percent') {
      setTotalInput('100');
      const curNum = Number(currentInput);
      if (!Number.isFinite(curNum) || curNum > 100) {
        setCurrentInput('0');
      }
    } else if (!totalInput || totalInput === '100') {
      setTotalInput(nextUnit === 'part' ? '3' : nextUnit === 'chapter' ? '24' : '12');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const next = normalizeWatchProgress({
      unit,
      season: unit === 'episode' && season.trim() ? Number(season) : undefined,
      current: currentInput.trim() ? Number(currentInput) : 0,
      total:
        unit === 'percent'
          ? 100
          : totalInput.trim()
            ? Number(totalInput)
            : undefined,
      updatedAt: new Date().toISOString(),
    });
    setSaving(true);
    try {
      await onChangeProgress(next);
      setConfigOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onChangeProgress(undefined);
      setConfigOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      data-testid="mobile-top-progress-bar"
      className="shrink-0 border-b border-[#EAE4D9] bg-[#F4EFE6]/92 md:hidden dark:border-[#2E2924] dark:bg-[#191613]/96"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      {/* Ultra-compact 40px single-row scrubbing bar */}
      <div className="flex h-10 items-center gap-2.5 px-4 min-[420px]:px-5">
        <div className="flex shrink-0 items-center gap-1.5">
          {spec.isCompleted ? (
            <CheckCircle2
              className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          ) : (
            <span className="text-[11px] font-medium tracking-[0.04em] text-[#7A7268] dark:text-[#9A9184]">
              {modePrefix}
            </span>
          )}
          <span
            data-testid="mobile-progress-readout"
            className={`font-mono text-[12px] font-semibold tabular-nums whitespace-nowrap transition-colors ${
              isDragging
                ? 'text-[#B43B2B] dark:text-[#F5DC9B]'
                : spec.isCompleted
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-[#1A1816] dark:text-[#F3EFE6]'
            }`}
          >
            {readoutText}
          </span>
        </div>

        {/* Tactile Range Slider with GPU-smooth visual rail */}
        <div className="relative flex h-9 min-w-0 flex-1 items-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 h-[5px] overflow-hidden rounded-full bg-[#DFD8CA] dark:bg-[#2F2A24]"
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
          <input
            type="range"
            min={spec.min}
            max={spec.max}
            step={spec.step}
            value={spec.value}
            disabled={saving}
            data-testid="mobile-progress-slider"
            data-completed={spec.isCompleted ? 'true' : 'false'}
            aria-label={`拖动更新「${itemTitle}」观影或阅读进度`}
            aria-valuetext={formatProgressAriaValueText(progress, spec.value, spec.max)}
            onPointerDown={handlePointerStart}
            onPointerUp={handlePointerCommit}
            onPointerCancel={handlePointerCommit}
            onTouchStart={handlePointerStart}
            onTouchEnd={handlePointerCommit}
            onChange={(e) => handleRangeChange(Number(e.target.value))}
            className="mobile-progress-range relative z-10 h-9 w-full cursor-pointer disabled:opacity-60"
          />
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {showSidePercent && (
            <span className="hidden font-mono text-[11px] tabular-nums text-[#7A7268] min-[380px]:inline dark:text-[#A59D90]">
              {spec.percent}%
            </span>
          )}
          <button
            type="button"
            data-testid="mobile-progress-config-btn"
            aria-expanded={configOpen}
            aria-label={configOpen ? '收起进度单位设置' : '设置进度单位与总计'}
            onClick={handleOpenConfig}
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
              configOpen
                ? 'bg-[#1A1816] text-[#F7F5F0] dark:bg-[#E4C37A] dark:text-[#141210]'
                : 'text-[#6E675E] hover:bg-[#E8E2D6] hover:text-[#1A1816] dark:text-[#A59D90] dark:hover:bg-[#2A2520] dark:hover:text-[#F3EFE6]'
            }`}
          >
            {configOpen ? (
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Inline Unit / Total Configurator */}
      {configOpen && (
        <form
          data-testid="mobile-progress-config-form"
          onSubmit={handleSaveConfig}
          className="border-t border-[#E6E0D5] bg-[#FAF8F3] px-4 py-2.5 min-[420px]:px-5 dark:border-[#2C2721] dark:bg-[#161310]"
        >
          <div
            role="group"
            aria-label="选择进度单位"
            className="grid grid-cols-4 gap-1 rounded-lg bg-[#EDE7DC] p-0.5 dark:bg-[#221E1A]"
          >
            {UNIT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                data-testid={`mobile-progress-unit-${opt.value}`}
                aria-pressed={unit === opt.value}
                onClick={() => handleSelectUnit(opt.value)}
                className={`min-h-[30px] rounded-md px-1 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  unit === opt.value
                    ? 'bg-[#FFFDF9] text-[#1A1816] shadow-xs dark:bg-[#312B24] dark:text-[#F5F1E8]'
                    : 'text-[#6E675E] dark:text-[#9A9184]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            className={`mt-2.5 grid gap-2 ${
              unit === 'episode'
                ? 'grid-cols-3'
                : unit === 'percent'
                  ? 'grid-cols-1'
                  : 'grid-cols-2'
            }`}
          >
            {unit === 'episode' && (
              <label className="block">
                <span className="mb-0.5 block text-[11px] text-[#7A7268] dark:text-[#9A9184]">
                  第几季
                </span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  data-testid="mobile-progress-season-input"
                  className="h-9 w-full rounded-lg border border-[#DCD5C8] bg-[#FFFDF9] px-2.5 font-mono text-xs text-[#1A1816] dark:border-[#3A332A] dark:bg-[#1D1A17] dark:text-[#F3EFE6]"
                />
              </label>
            )}
            <label className="block">
              <span className="mb-0.5 block text-[11px] text-[#7A7268] dark:text-[#9A9184]">
                当前（{getProgressUnitShortLabel(unit)}）
              </span>
              <input
                type="number"
                min={0}
                max={unit === 'percent' ? 100 : 9999}
                value={currentInput}
                onChange={(e) => setCurrentInput(e.target.value)}
                data-testid="mobile-progress-current-input"
                className="h-9 w-full rounded-lg border border-[#DCD5C8] bg-[#FFFDF9] px-2.5 font-mono text-xs text-[#1A1816] dark:border-[#3A332A] dark:bg-[#1D1A17] dark:text-[#F3EFE6]"
              />
            </label>
            {unit !== 'percent' && (
              <label className="block">
                <span className="mb-0.5 block text-[11px] text-[#7A7268] dark:text-[#9A9184]">
                  总计（选填）
                </span>
                <input
                  type="number"
                  min={1}
                  max={9999}
                  placeholder="如 12"
                  value={totalInput}
                  onChange={(e) => setTotalInput(e.target.value)}
                  data-testid="mobile-progress-total-input"
                  className="h-9 w-full rounded-lg border border-[#DCD5C8] bg-[#FFFDF9] px-2.5 font-mono text-xs text-[#1A1816] dark:border-[#3A332A] dark:bg-[#1D1A17] dark:text-[#F3EFE6]"
                />
              </label>
            )}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2">
            {progress ? (
              <button
                type="button"
                onClick={handleClear}
                disabled={saving}
                data-testid="mobile-progress-clear-btn"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 text-[11px] text-[#8C857B] transition-colors hover:bg-[#EFEAE0] hover:text-[#B43B2B] cursor-pointer dark:text-[#9A9184] dark:hover:bg-[#2A2520] dark:hover:text-[#F28C7B]"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>清除进度</span>
              </button>
            ) : (
              <span className="text-[11px] text-[#8C857B] dark:text-[#8E8578]">
                设置后可直接拖动顶部滑块更新
              </span>
            )}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfigOpen(false)}
                className="min-h-[34px] rounded-lg px-2.5 text-xs text-[#6E675E] hover:bg-[#EFEAE0] cursor-pointer dark:text-[#A59D90] dark:hover:bg-[#2A2520]"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                data-testid="mobile-progress-save-btn"
                className="min-h-[34px] rounded-lg bg-[#1A1816] px-3 text-xs font-medium text-[#F7F5F0] transition-colors hover:bg-[#B43B2B] disabled:opacity-50 cursor-pointer dark:bg-[#C9A45C] dark:text-[#161310] dark:hover:bg-[#DFBD78]"
              >
                应用
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
