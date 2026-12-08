import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Loader2,
  Repeat,
  Share2,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { ArchiveItem } from '../types/archive';
import { CATEGORY_LABELS } from '../utils/archive';
import { saveOrShareDataUrl } from '../utils/cardCanvasExport';
import { formatLocalDateKey } from '../utils/collector';
import {
  buildPosterCalendarMonth,
  listAvailableCalendarMonths,
  renderPosterCalendarPng,
  stepYearMonth,
  type CalendarDayCell,
  type CalendarExportTheme,
  type CalendarSourceMode,
} from '../utils/posterCalendar';
import { formatHalfStarRating } from '../utils/richArchive';
import { playArchivalSound } from '../utils/soundEffects';
import { ArchivalImage } from './ArchivalImage';

interface PosterCalendarViewProps {
  items: ArchiveItem[];
  onSelectItem: (item: ArchiveItem) => void;
}

const WEEKDAY_HEADERS = ['一', '二', '三', '四', '五', '六', '日'];

const EXPORT_THEMES: Array<{
  id: CalendarExportTheme;
  label: string;
  swatch: string;
}> = [
  {
    id: 'darkroom',
    label: '暗房黑金',
    swatch: 'from-[#2A1D42] to-[#130E21] border-[#F6D88C]',
  },
  {
    id: 'dawn',
    label: '晨曦樱白',
    swatch: 'from-[#FFF8FC] to-[#F4E3F1] border-[#D15C8E]',
  },
  {
    id: 'vintage',
    label: '复古胶片',
    swatch: 'from-[#F6EFE2] to-[#E6D7BE] border-[#A4532E]',
  },
];

export function PosterCalendarView({
  items,
  onSelectItem,
}: PosterCalendarViewProps) {
  const todayKey = useMemo(() => formatLocalDateKey(), []);
  const [sourceMode, setSourceMode] = useState<CalendarSourceMode>('collected');

  const availableMonths = useMemo(
    () => listAvailableCalendarMonths(items, sourceMode),
    [items, sourceMode]
  );

  const initialYM = useMemo(() => {
    if (availableMonths.length > 0) {
      return { year: availableMonths[0].year, month: availableMonths[0].month };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }, []);

  const [cursor, setCursor] = useState<{ year: number; month: number }>(
    initialYM
  );
  const [selectedDayCell, setSelectedDayCell] =
    useState<CalendarDayCell | null>(null);

  // Export modal state
  const [exportOpen, setExportOpen] = useState(false);
  const [exportTheme, setExportTheme] =
    useState<CalendarExportTheme>('darkroom');
  const [exportPreviewUrl, setExportPreviewUrl] = useState('');
  const [exportRendering, setExportRendering] = useState(false);
  const [exportSaving, setExportSaving] = useState(false);
  const [exportFeedback, setExportFeedback] = useState('');

  // When switching source mode, jump to latest populated month if current month becomes empty
  const handleSwitchSourceMode = (nextMode: CalendarSourceMode) => {
    setSourceMode(nextMode);
    setSelectedDayCell(null);
    const nextMonths = listAvailableCalendarMonths(items, nextMode);
    if (nextMonths.length === 0) return;
    const currentKey = `${cursor.year}-${String(cursor.month).padStart(2, '0')}`;
    const stillHasData = nextMonths.some((m) => m.monthKey === currentKey);
    if (!stillHasData) {
      setCursor({ year: nextMonths[0].year, month: nextMonths[0].month });
    }
  };

  const calendarModel = useMemo(
    () =>
      buildPosterCalendarMonth(
        items,
        cursor.year,
        cursor.month,
        sourceMode,
        todayKey
      ),
    [items, cursor.year, cursor.month, sourceMode, todayKey]
  );

  useEffect(() => {
    if (!exportOpen) return;
    let cancelled = false;
    setExportRendering(true);
    setExportFeedback('');
    void renderPosterCalendarPng(calendarModel, exportTheme)
      .then((dataUrl) => {
        if (!cancelled) setExportPreviewUrl(dataUrl);
      })
      .finally(() => {
        if (!cancelled) setExportRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [exportOpen, calendarModel, exportTheme]);

  useEffect(() => {
    if (!exportOpen && !selectedDayCell) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (exportOpen) setExportOpen(false);
        else if (selectedDayCell) setSelectedDayCell(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exportOpen, selectedDayCell]);

  const handleStepMonth = (delta: number) => {
    playArchivalSound('pageFlip');
    setSelectedDayCell(null);
    setCursor((prev) => stepYearMonth(prev.year, prev.month, delta));
  };

  const handleSaveCalendarPng = async () => {
    if (!exportPreviewUrl || exportSaving) return;
    setExportSaving(true);
    try {
      playArchivalSound('shutter');
      const result = await saveOrShareDataUrl(
        exportPreviewUrl,
        `cinearchive-calendar-${calendarModel.monthKey}-${exportTheme}.png`,
        `光影志 · ${calendarModel.label}海报月历`
      );
      setExportFeedback(
        result === 'shared'
          ? '已调起系统分享面板'
          : `已导出 ${calendarModel.label}高清海报月历 PNG`
      );
    } finally {
      setExportSaving(false);
    }
  };

  return (
    <div data-testid="poster-calendar-view" className="space-y-4">
      {/* Control Bar: Source Mode + Month Stepper + Export PNG CTA */}
      <div className="royal-court-card rounded-2xl p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Month Navigator */}
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <button
              type="button"
              data-testid="calendar-prev-month"
              onClick={() => handleStepMonth(-1)}
              aria-label="上一个月"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#ECD6EA] bg-[#FFFBFD] text-[#664A6E] cursor-pointer transition-colors hover:border-[#DDA86B] hover:text-[#3B2640] dark:border-[#493A68] dark:bg-[#241B38] dark:text-[#DFCCF0] dark:hover:border-[#ECC87E]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="min-w-[138px] text-center">
              <p className="font-mono text-[10px] tracking-[0.2em] text-[#9B6B22] uppercase dark:text-[#F6D88C]">
                {calendarModel.englishMonth} {calendarModel.year}
              </p>
              <h3
                data-testid="calendar-month-label"
                className="font-editorial text-[20px] font-semibold leading-tight text-[#3B2640] dark:text-[#FAF4FC]"
              >
                {calendarModel.label}
              </h3>
            </div>

            <button
              type="button"
              data-testid="calendar-next-month"
              onClick={() => handleStepMonth(1)}
              aria-label="下一个月"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#ECD6EA] bg-[#FFFBFD] text-[#664A6E] cursor-pointer transition-colors hover:border-[#DDA86B] hover:text-[#3B2640] dark:border-[#493A68] dark:bg-[#241B38] dark:text-[#DFCCF0] dark:hover:border-[#ECC87E]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Source Mode Switch + Export Button */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="月历日期来源"
              className="inline-flex rounded-xl border border-[#EFE0EE] bg-[#F7EDF7]/85 p-1 dark:border-[#43355F] dark:bg-[#1E1730]"
            >
              <button
                type="button"
                data-testid="calendar-source-watched"
                aria-pressed={sourceMode === 'watched'}
                onClick={() => handleSwitchSourceMode('watched')}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  sourceMode === 'watched'
                    ? 'bg-[#FFFBFD] text-[#BD4E82] shadow-xs dark:bg-[#342650] dark:text-[#F6D88C]'
                    : 'text-[#7D5F84] hover:text-[#3B2640] dark:text-[#BBA7CE] dark:hover:text-[#FAF4FC]'
                }`}
              >
                按观影日期
              </button>
              <button
                type="button"
                data-testid="calendar-source-collected"
                aria-pressed={sourceMode === 'collected'}
                onClick={() => handleSwitchSourceMode('collected')}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  sourceMode === 'collected'
                    ? 'bg-[#FFFBFD] text-[#BD4E82] shadow-xs dark:bg-[#342650] dark:text-[#F6D88C]'
                    : 'text-[#7D5F84] hover:text-[#3B2640] dark:text-[#BBA7CE] dark:hover:text-[#FAF4FC]'
                }`}
              >
                按收录日期
              </button>
            </div>

            <button
              type="button"
              data-testid="calendar-export-btn"
              onClick={() => {
                playArchivalSound('shutter');
                setExportOpen(true);
              }}
              className="hero-dream-cta inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>导出高清月历 PNG</span>
            </button>
          </div>
        </div>

        {/* Quick-Jump Populated Months Strip */}
        {availableMonths.length > 0 && (
          <div className="h-scroll-rail no-scrollbar mt-3 flex items-center gap-1.5 border-t border-[#EFE0EE] pt-3 dark:border-[#3D3158]">
            <span className="shrink-0 font-mono text-[10px] tracking-[0.12em] text-[#9A7A9D] uppercase dark:text-[#9E8AB2]">
              有印记月份
            </span>
            {availableMonths.slice(0, 12).map((m) => {
              const active = m.monthKey === calendarModel.monthKey;
              return (
                <button
                  key={m.monthKey}
                  type="button"
                  onClick={() => {
                    playArchivalSound('pageFlip');
                    setSelectedDayCell(null);
                    setCursor({ year: m.year, month: m.month });
                  }}
                  className={`inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'border-[#D15C8E] bg-[#FFF2F8] text-[#B34378] dark:border-[#F6D88C] dark:bg-[#342650] dark:text-[#F6D88C]'
                      : 'border-[#EFE0EE] bg-[#FFFBFD] text-[#6E5377] hover:border-[#DDA86B] dark:border-[#41335E] dark:bg-[#231B36] dark:text-[#CEBBE0]'
                  }`}
                >
                  <span>{m.label}</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-75">
                    {m.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Monthly Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="royal-court-card rounded-2xl px-3.5 py-3 text-center">
          <p className="font-mono text-[19px] font-semibold tabular-nums text-[#3B2640] dark:text-[#FAF4FC]">
            {calendarModel.totalEntries}
          </p>
          <p className="mt-0.5 text-[11.5px] text-[#7D5F84] dark:text-[#BBA7CE]">
            {sourceMode === 'watched' ? '本月观影场次' : '本月收录藏卡'}
          </p>
        </div>
        <div className="royal-court-card rounded-2xl px-3.5 py-3 text-center">
          <p className="font-mono text-[19px] font-semibold tabular-nums text-[#BD4E82] dark:text-[#F6D88C]">
            {calendarModel.activeDays} 天
          </p>
          <p className="mt-0.5 text-[11.5px] text-[#7D5F84] dark:text-[#BBA7CE]">
            点亮光影日期
          </p>
        </div>
        <div className="royal-court-card rounded-2xl px-3.5 py-3 text-center">
          <p className="font-mono text-[19px] font-semibold tabular-nums text-[#3B2640] dark:text-[#FAF4FC]">
            {calendarModel.averageRating > 0
              ? `★ ${calendarModel.averageRating.toFixed(1)}`
              : '—'}
          </p>
          <p className="mt-0.5 truncate text-[11.5px] text-[#7D5F84] dark:text-[#BBA7CE]">
            {calendarModel.topItem
              ? `最佳《${calendarModel.topItem.title}》`
              : '本月平均评分'}
          </p>
        </div>
      </div>

      {/* 7-Column Poster Calendar Grid */}
      <div className="royal-court-card overflow-hidden rounded-2xl p-2.5 sm:p-4">
        <div className="mb-2 grid grid-cols-7 gap-1 text-center sm:gap-2">
          {WEEKDAY_HEADERS.map((wd, i) => (
            <div
              key={wd}
              className={`py-1 font-mono text-[11px] font-semibold tracking-[0.12em] ${
                i >= 5
                  ? 'text-[#BD4E82] dark:text-[#F6D88C]'
                  : 'text-[#8E6F94] dark:text-[#BBA7CE]'
              }`}
            >
              周{wd}
            </div>
          ))}
        </div>

        <div
          data-testid="poster-calendar-grid"
          className="grid grid-cols-7 gap-1 sm:gap-2"
        >
          {calendarModel.cells.map((cell) => {
            const hasEntries = cell.inCurrentMonth && cell.entries.length > 0;
            const leadEntry = hasEntries ? cell.entries[0] : null;
            const extraCount = cell.entries.length - 1;
            const isFav = leadEntry?.item.status === 'favorite';

            if (!cell.inCurrentMonth) {
              return (
                <div
                  key={cell.dateKey}
                  aria-hidden="true"
                  className="aspect-[3/4] rounded-lg border border-dashed border-[#F0E2EE]/70 bg-[#FAF5FA]/45 p-1 text-right sm:rounded-xl sm:p-1.5 dark:border-[#342A4C]/55 dark:bg-[#191328]/45"
                >
                  <span className="font-mono text-[10px] text-[#B8A2BE]/60 tabular-nums dark:text-[#6D5D84]">
                    {cell.dayNumber}
                  </span>
                </div>
              );
            }

            if (!hasEntries || !leadEntry) {
              return (
                <div
                  key={cell.dateKey}
                  className={`flex aspect-[3/4] flex-col justify-between rounded-lg border p-1 sm:rounded-xl sm:p-1.5 ${
                    cell.isToday
                      ? 'border-[#D49844] bg-[#FFF9EF] dark:border-[#F6D88C] dark:bg-[#2C2242]'
                      : 'border-[#EFE1EE] bg-[#FFFDFC]/90 dark:border-[#392E54] dark:bg-[#201833]/85'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-mono text-[10.5px] tabular-nums sm:text-xs ${
                        cell.isToday
                          ? 'font-semibold text-[#A45D18] dark:text-[#F6D88C]'
                          : 'text-[#9A7FA0] dark:text-[#8E7AA4]'
                      }`}
                    >
                      {String(cell.dayNumber).padStart(2, '0')}
                    </span>
                    {cell.isToday && (
                      <span className="hidden rounded bg-[#F5D68E]/30 px-1 font-mono text-[9px] text-[#9B6B22] sm:inline dark:text-[#F6D88C]">
                        今
                      </span>
                    )}
                  </div>
                </div>
              );
            }

            return (
              <button
                key={cell.dateKey}
                type="button"
                data-testid={`calendar-day-populated-${cell.dateKey}`}
                onClick={() => {
                  if (cell.entries.length === 1) {
                    onSelectItem(leadEntry.item);
                  } else {
                    setSelectedDayCell(cell);
                  }
                }}
                aria-label={`${cell.dateKey}：${leadEntry.item.title}${extraCount > 0 ? ` 等 ${cell.entries.length} 件` : ''}`}
                className={`group relative aspect-[3/4] w-full overflow-hidden rounded-lg border text-left cursor-pointer transition-transform active:scale-[0.97] hover:z-10 hover:scale-[1.03] sm:rounded-xl ${
                  isFav
                    ? 'border-[#DDA86B] ring-1 ring-[#DDA86B]/55 dark:border-[#F6D88C] dark:ring-[#F6D88C]/50'
                    : cell.isToday
                      ? 'border-[#C25686] ring-1 ring-[#C25686]/45 dark:border-[#F6B4D6]'
                      : 'border-[#E6CDE3] dark:border-[#524075]'
                }`}
              >
                <ArchivalImage
                  src={leadEntry.item.coverUrl}
                  alt={leadEntry.item.title}
                  title={leadEntry.item.title}
                  category={leadEntry.item.category}
                  compact
                  className="h-full w-full"
                />

                {/* Top Date Chip & Multi-count */}
                <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/68 via-black/28 to-transparent px-1 pt-1 pb-2.5 sm:px-1.5 sm:pt-1.5">
                  <span className="font-mono text-[10px] font-semibold tabular-nums text-white drop-shadow sm:text-[11px]">
                    {String(cell.dayNumber).padStart(2, '0')}
                  </span>
                  {extraCount > 0 && (
                    <span className="rounded bg-[#C25686]/90 px-1 py-[1px] font-mono text-[9px] font-semibold text-white shadow-xs sm:text-[10px]">
                      +{extraCount}
                    </span>
                  )}
                </div>

                {/* Bottom Title Scrim (sm+) */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-black/82 via-black/45 to-transparent px-1.5 pt-4 pb-1 sm:block">
                  <p className="truncate text-[10.5px] font-medium leading-tight text-white">
                    {leadEntry.item.title}
                  </p>
                  {leadEntry.item.rating > 0 && (
                    <p className="font-mono text-[9.5px] text-[#F6D88C]">
                      ★ {formatHalfStarRating(leadEntry.item.rating)}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {calendarModel.totalEntries === 0 && (
          <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E8D2E8] bg-[#FCF7FC]/75 px-4 py-6 text-center dark:border-[#3E3159] dark:bg-[#1C152E]/65">
            <Calendar
              className="h-6 w-6 text-[#CFA052] dark:text-[#F6D88C]"
              aria-hidden="true"
            />
            <p className="mt-2 text-xs font-medium text-[#52395B] dark:text-[#E5D4F3]">
              {calendarModel.label}在「
              {sourceMode === 'watched' ? '按观影日期' : '按收录日期'}
              」模式下暂无印记
            </p>
            <p className="mt-1 text-[11px] text-[#8E6F94] dark:text-[#BBA7CE]">
              可点击上方有印记的月份快速跳转，或切换日期统计模式查看。
            </p>
          </div>
        )}
      </div>

      {/* Multi-Entry Day Picker Sheet */}
      {selectedDayCell && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedDayCell.dateKey} 光影记录`}
          data-testid="calendar-day-picker"
          onClick={() => setSelectedDayCell(null)}
          className="fixed inset-0 z-[75] flex items-end justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:items-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="royal-court-card w-full max-w-md rounded-2xl p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EFE0EE] pb-3 dark:border-[#3D3158]">
              <div>
                <p className="font-mono text-[11px] text-[#9B6B22] dark:text-[#F6D88C]">
                  {selectedDayCell.dateKey}
                </p>
                <h4 className="font-editorial text-[17px] font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                  当日共记录 {selectedDayCell.entries.length} 件光影
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDayCell(null)}
                aria-label="关闭当日列表"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#8E6F94] hover:bg-[#FAF0F8] hover:text-[#3B2640] cursor-pointer dark:text-[#BBA7CE] dark:hover:bg-[#2B2142]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 max-h-[55vh] space-y-2 overflow-y-auto">
              {selectedDayCell.entries.map((entry, idx) => (
                <button
                  key={`${entry.item.id}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedDayCell(null);
                    onSelectItem(entry.item);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border border-[#EFE0EE] bg-[#FFFBFD] p-2.5 text-left cursor-pointer transition-colors hover:border-[#DDA86B] dark:border-[#41335E] dark:bg-[#221A35] dark:hover:border-[#ECC87E]"
                >
                  <div className="w-11 shrink-0 overflow-hidden rounded-lg">
                    <ArchivalImage
                      src={entry.item.coverUrl}
                      alt={entry.item.title}
                      title={entry.item.title}
                      category={entry.item.category}
                      compact
                      className="aspect-[3/4] w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-editorial text-[15px] font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                      {entry.item.title}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#7D5F84] dark:text-[#BBA7CE]">
                      <span>{CATEGORY_LABELS[entry.item.category]}</span>
                      {entry.isRewatch && (
                        <span className="inline-flex items-center gap-0.5 text-[#9B6B22] dark:text-[#F6D88C]">
                          <Repeat className="h-3 w-3" />
                          重温
                        </span>
                      )}
                      {entry.venue && (
                        <span className="truncate">{entry.venue}</span>
                      )}
                      {entry.item.rating > 0 && (
                        <span className="inline-flex items-center gap-0.5 font-mono text-[#BD4E82] dark:text-[#F6D88C]">
                          <Star className="h-3 w-3 fill-current" />
                          {formatHalfStarRating(entry.item.rating)}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* High-Res Poster Calendar PNG Export Preview Modal */}
      {exportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="导出高清海报月历"
          data-testid="calendar-export-preview-modal"
          onClick={() => setExportOpen(false)}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="royal-court-card flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EFE0EE] px-5 py-3.5 dark:border-[#3D3158]">
              <div className="flex items-center gap-2">
                <Sparkles
                  className="h-4 w-4 text-[#CFA052] dark:text-[#F6D88C]"
                  aria-hidden="true"
                />
                <h4 className="font-editorial text-[17px] font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                  {calendarModel.label} · 典藏海报月历
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setExportOpen(false)}
                aria-label="关闭导出窗口"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#8E6F94] hover:bg-[#FAF0F8] hover:text-[#3B2640] cursor-pointer dark:text-[#BBA7CE] dark:hover:bg-[#2B2142]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Theme Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE0EE] px-5 py-3 dark:border-[#3D3158]">
              <span className="text-xs font-medium text-[#7D5F84] dark:text-[#BBA7CE]">
                月历印制纸色
              </span>
              <div className="flex items-center gap-2">
                {EXPORT_THEMES.map((t) => {
                  const active = exportTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      data-testid={`calendar-export-theme-${t.id}`}
                      aria-pressed={active}
                      onClick={() => setExportTheme(t.id)}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium cursor-pointer transition-all ${
                        active
                          ? 'border-[#C25686] bg-[#FFF2F8] text-[#A83C72] dark:border-[#F6D88C] dark:bg-[#342650] dark:text-[#F6D88C]'
                          : 'border-[#ECD6EA] bg-[#FFFBFD] text-[#664A6E] hover:border-[#DDA86B] dark:border-[#493A68] dark:bg-[#241B38] dark:text-[#DFCCF0]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-3.5 w-3.5 rounded-full border bg-gradient-to-br ${t.swatch}`}
                      />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Canvas Preview */}
            <div className="flex-1 overflow-y-auto bg-[#151022]/10 p-4 dark:bg-black/35">
              {exportRendering || !exportPreviewUrl ? (
                <div className="flex min-h-[280px] flex-col items-center justify-center gap-2 text-xs text-[#7D5F84] dark:text-[#BBA7CE]">
                  <Loader2 className="h-6 w-6 animate-spin text-[#C25686] dark:text-[#F6D88C]" />
                  <span>正在排版渲染 1240px 高清月历海报…</span>
                </div>
              ) : (
                <img
                  src={exportPreviewUrl}
                  alt={`${calendarModel.label} 海报月历预览`}
                  data-testid="calendar-export-preview-img"
                  className="mx-auto max-h-[54vh] w-auto rounded-xl border border-black/10 shadow-xl"
                />
              )}
            </div>

            {/* Footer Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE0EE] px-5 py-3.5 dark:border-[#3D3158]">
              <span className="text-xs text-[#7D5F84] dark:text-[#BBA7CE]">
                {exportFeedback || (
                  <span className="inline-flex items-center gap-1">
                    <Film className="h-3.5 w-3.5" />
                    适合分享至朋友圈 / 小红书 / 存为手机相册纪念
                  </span>
                )}
              </span>
              <button
                type="button"
                data-testid="calendar-download-png-btn"
                disabled={exportRendering || exportSaving || !exportPreviewUrl}
                onClick={() => void handleSaveCalendarPng()}
                className="hero-dream-cta inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-5 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{exportSaving ? '正在保存…' : '保存 / 分享 PNG'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
