import type { ArchiveItem } from '../types/archive';
import { extractTimelineDateParts } from './timeline';
import { formatHalfStarRating } from './richArchive';

export type CalendarSourceMode = 'watched' | 'collected';
export type CalendarExportTheme = 'darkroom' | 'dawn' | 'vintage';

export interface CalendarDayEntry {
  item: ArchiveItem;
  dateKey: string; // YYYY-MM-DD
  isRewatch?: boolean;
  venue?: string;
}

export interface CalendarDayCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  entries: CalendarDayEntry[];
}

export interface PosterCalendarMonthModel {
  year: number;
  month: number; // 1..12
  monthKey: string; // YYYY-MM
  label: string; // e.g. 2026年12月
  englishMonth: string;
  sourceMode: CalendarSourceMode;
  cells: CalendarDayCell[];
  totalEntries: number;
  activeDays: number;
  uniqueItemsCount: number;
  averageRating: number;
  topItem: ArchiveItem | null;
}

const ENGLISH_MONTHS = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatYearMonthKey(year: number, month: number): string {
  return `${year}-${pad2(month)}`;
}

export function stepYearMonth(
  year: number,
  month: number,
  deltaMonths: number
): { year: number; month: number } {
  const total = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12 + 1;
  return { year: nextYear, month: nextMonth };
}

function collectEntriesForMode(
  items: ArchiveItem[],
  sourceMode: CalendarSourceMode
): CalendarDayEntry[] {
  const entries: CalendarDayEntry[] = [];

  for (const item of items) {
    if (sourceMode === 'watched') {
      const logs = Array.isArray(item.watchLogs) ? item.watchLogs : [];
      if (logs.length > 0) {
        const sortedLogs = [...logs].sort((a, b) =>
          a.watchedAt.localeCompare(b.watchedAt)
        );
        sortedLogs.forEach((log, idx) => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(log.watchedAt)) return;
          entries.push({
            item,
            dateKey: log.watchedAt,
            isRewatch: idx > 0,
            venue: log.venue,
          });
        });
      } else if (
        item.category === 'film' &&
        (item.status === 'watched' || item.status === 'favorite')
      ) {
        const parts = extractTimelineDateParts(item.createdAt);
        entries.push({
          item,
          dateKey: parts.dateKey,
        });
      }
    } else {
      const parts = extractTimelineDateParts(item.createdAt);
      entries.push({
        item,
        dateKey: parts.dateKey,
      });
    }
  }

  return entries;
}

export function listAvailableCalendarMonths(
  items: ArchiveItem[],
  sourceMode: CalendarSourceMode
): Array<{ year: number; month: number; monthKey: string; label: string; count: number }> {
  const entries = collectEntriesForMode(items, sourceMode);
  const counts = new Map<string, { year: number; month: number; count: number }>();

  for (const entry of entries) {
    const [yStr, mStr] = entry.dateKey.split('-');
    const year = Number.parseInt(yStr, 10);
    const month = Number.parseInt(mStr, 10);
    if (!Number.isFinite(year) || !Number.isFinite(month)) continue;
    const key = formatYearMonthKey(year, month);
    const prev = counts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(key, { year, month, count: 1 });
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([monthKey, meta]) => ({
      year: meta.year,
      month: meta.month,
      monthKey,
      label: `${meta.year}年${meta.month}月`,
      count: meta.count,
    }));
}

/**
 * Builds a Monday-first calendar grid for the given (year, month) with embedded archive entries.
 */
export function buildPosterCalendarMonth(
  items: ArchiveItem[],
  year: number,
  month: number,
  sourceMode: CalendarSourceMode,
  todayKey?: string
): PosterCalendarMonthModel {
  const safeMonth = Math.max(1, Math.min(12, month));
  const monthKey = formatYearMonthKey(year, safeMonth);
  const entries = collectEntriesForMode(items, sourceMode);
  const byDate = new Map<string, CalendarDayEntry[]>();

  for (const entry of entries) {
    if (!entry.dateKey.startsWith(`${monthKey}-`)) continue;
    const list = byDate.get(entry.dateKey) ?? [];
    list.push(entry);
    byDate.set(entry.dateKey, list);
  }

  // Sort entries within each day: favorites & higher ratings first so the featured poster shines
  for (const [key, list] of byDate.entries()) {
    list.sort((a, b) => {
      const favDiff =
        (b.item.status === 'favorite' ? 1 : 0) -
        (a.item.status === 'favorite' ? 1 : 0);
      if (favDiff !== 0) return favDiff;
      if (b.item.rating !== a.item.rating) return b.item.rating - a.item.rating;
      return Boolean(b.item.coverUrl) === Boolean(a.item.coverUrl)
        ? 0
        : b.item.coverUrl
          ? 1
          : -1;
    });
    byDate.set(key, list);
  }

  const firstDayDate = new Date(year, safeMonth - 1, 1);
  // Convert Sun=0..Sat=6 to Mon=0..Sun=6
  const leadingBlanks = (firstDayDate.getDay() + 6) % 7;
  const daysInMonth = new Date(year, safeMonth, 0).getDate();
  const prevMonthInfo = stepYearMonth(year, safeMonth, -1);
  const daysInPrevMonth = new Date(
    prevMonthInfo.year,
    prevMonthInfo.month,
    0
  ).getDate();

  const totalCells = Math.ceil((leadingBlanks + daysInMonth) / 7) * 7;
  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < totalCells; i += 1) {
    const dayOffset = i - leadingBlanks + 1;
    if (dayOffset <= 0) {
      const d = daysInPrevMonth + dayOffset;
      const dk = `${formatYearMonthKey(prevMonthInfo.year, prevMonthInfo.month)}-${pad2(d)}`;
      cells.push({
        dateKey: dk,
        dayNumber: d,
        inCurrentMonth: false,
        isToday: dk === todayKey,
        entries: [],
      });
    } else if (dayOffset > daysInMonth) {
      const nextMonthInfo = stepYearMonth(year, safeMonth, 1);
      const d = dayOffset - daysInMonth;
      const dk = `${formatYearMonthKey(nextMonthInfo.year, nextMonthInfo.month)}-${pad2(d)}`;
      cells.push({
        dateKey: dk,
        dayNumber: d,
        inCurrentMonth: false,
        isToday: dk === todayKey,
        entries: [],
      });
    } else {
      const dk = `${monthKey}-${pad2(dayOffset)}`;
      cells.push({
        dateKey: dk,
        dayNumber: dayOffset,
        inCurrentMonth: true,
        isToday: dk === todayKey,
        entries: byDate.get(dk) ?? [],
      });
    }
  }

  const monthEntries = Array.from(byDate.values()).flat();
  const uniqueMap = new Map<string, ArchiveItem>();
  let ratingSum = 0;
  let ratedCount = 0;
  let topItem: ArchiveItem | null = null;

  for (const entry of monthEntries) {
    if (!uniqueMap.has(entry.item.id)) {
      uniqueMap.set(entry.item.id, entry.item);
      if (entry.item.rating > 0) {
        ratingSum += entry.item.rating;
        ratedCount += 1;
      }
      if (
        !topItem ||
        entry.item.rating > topItem.rating ||
        (entry.item.rating === topItem.rating &&
          entry.item.status === 'favorite' &&
          topItem.status !== 'favorite')
      ) {
        topItem = entry.item;
      }
    }
  }

  return {
    year,
    month: safeMonth,
    monthKey,
    label: `${year}年${safeMonth}月`,
    englishMonth: ENGLISH_MONTHS[safeMonth - 1] ?? '',
    sourceMode,
    cells,
    totalEntries: monthEntries.length,
    activeDays: byDate.size,
    uniqueItemsCount: uniqueMap.size,
    averageRating:
      ratedCount > 0 ? Math.round((ratingSum / ratedCount) * 10) / 10 : 0,
    topItem,
  };
}

function loadCanvasImage(src?: string): Promise<HTMLImageElement | null> {
  if (!src || typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    const timer = window.setTimeout(() => resolve(null), 3500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverFit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const imgRatio = img.width / Math.max(1, img.height);
  const boxRatio = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/**
 * Renders a high-resolution archival monthly poster calendar PNG suitable for sharing.
 */
export async function renderPosterCalendarPng(
  model: PosterCalendarMonthModel,
  theme: CalendarExportTheme = 'darkroom'
): Promise<string> {
  const rows = Math.max(5, Math.ceil(model.cells.length / 7));
  const width = 1240;
  const headerH = 220;
  const weekdayH = 44;
  const cellW = 152;
  const cellH = 212;
  const gap = 14;
  const gridW = cellW * 7 + gap * 6;
  const padX = (width - gridW) / 2;
  const footerH = 98;
  const height = headerH + weekdayH + rows * cellH + (rows - 1) * gap + footerH + 36;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const palette =
    theme === 'dawn'
      ? {
          bgTop: '#FDF8FC',
          bgBottom: '#F7EBF5',
          ink: '#3B2640',
          muted: '#8B6B91',
          accent: '#C25686',
          gold: '#C4943A',
          cellBg: '#FFFBFD',
          cellOutBg: 'rgba(246, 234, 244, 0.5)',
          border: '#E9CFE6',
        }
      : theme === 'vintage'
        ? {
            bgTop: '#F7EFE1',
            bgBottom: '#ECE0CA',
            ink: '#3A2B20',
            muted: '#866D57',
            accent: '#A4532E',
            gold: '#B57B32',
            cellBg: '#FFFDF7',
            cellOutBg: 'rgba(232, 219, 198, 0.5)',
            border: '#DFCCA9',
          }
        : {
            bgTop: '#1A122B',
            bgBottom: '#120C1F',
            ink: '#FAF4FC',
            muted: '#BBA6CD',
            accent: '#F4A6CE',
            gold: '#F5D68E',
            cellBg: '#241B39',
            cellOutBg: 'rgba(30, 22, 48, 0.45)',
            border: '#443566',
          };

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, palette.bgTop);
  grad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative outer frame
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 28);
  ctx.stroke();

  // Header
  ctx.fillStyle = palette.gold;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(
    `CINÉARCHIVE · ${model.englishMonth} ${model.year}`,
    padX,
    82
  );

  ctx.fillStyle = palette.ink;
  ctx.font = '600 48px "Noto Serif SC", Georgia, serif';
  ctx.fillText(`${model.label} · 光影海报月历`, padX, 142);

  ctx.fillStyle = palette.muted;
  ctx.font = '400 20px "Noto Sans SC", sans-serif';
  const modeText = model.sourceMode === 'watched' ? '观影日历' : '收录日历';
  const avgText =
    model.averageRating > 0 ? ` · 均分 ${formatHalfStarRating(model.averageRating)}` : '';
  ctx.fillText(
    `${modeText} · 共 ${model.totalEntries} 条记录 · 点亮 ${model.activeDays} 天${avgText}`,
    padX,
    182
  );

  // Right emblem badge
  ctx.textAlign = 'right';
  ctx.fillStyle = palette.accent;
  ctx.font = '600 22px "Noto Serif SC", Georgia, serif';
  ctx.fillText('光影志', width - padX, 114);
  ctx.fillStyle = palette.muted;
  ctx.font = '500 14px "JetBrains Mono", monospace';
  ctx.fillText('PERSONAL FILM ALBUM', width - padX, 140);

  // Weekday header
  const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  ctx.textAlign = 'center';
  ctx.font = '600 16px "Noto Sans SC", sans-serif';
  ctx.fillStyle = palette.muted;
  weekdays.forEach((wd, i) => {
    const cx = padX + i * (cellW + gap) + cellW / 2;
    ctx.fillText(wd, cx, headerH + 26);
  });

  // Preload unique poster images for cells that have entries
  const coverMap = new Map<string, HTMLImageElement | null>();
  const urlsToLoad = Array.from(
    new Set(
      model.cells
        .map((c) => c.entries[0]?.item.coverUrl)
        .filter((u): u is string => Boolean(u))
    )
  );
  await Promise.all(
    urlsToLoad.map(async (url) => {
      const img = await loadCanvasImage(url);
      coverMap.set(url, img);
    })
  );

  const gridStartY = headerH + weekdayH;

  model.cells.forEach((cell, idx) => {
    const col = idx % 7;
    const row = Math.floor(idx / 7);
    const x = padX + col * (cellW + gap);
    const y = gridStartY + row * (cellH + gap);

    ctx.save();
    drawRoundedRect(ctx, x, y, cellW, cellH, 14);
    ctx.fillStyle = cell.inCurrentMonth ? palette.cellBg : palette.cellOutBg;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = cell.entries.length > 0 ? 1.8 : 1;
    ctx.stroke();

    const featured = cell.entries[0];
    if (featured) {
      ctx.clip();
      const img = featured.item.coverUrl
        ? coverMap.get(featured.item.coverUrl) ?? null
        : null;
      if (img) {
        drawCoverFit(ctx, img, x, y, cellW, cellH);
      } else {
        const fbGrad = ctx.createLinearGradient(x, y, x + cellW, y + cellH);
        fbGrad.addColorStop(0, '#5A3668');
        fbGrad.addColorStop(1, '#261938');
        ctx.fillStyle = fbGrad;
        ctx.fillRect(x, y, cellW, cellH);
      }

      // Contrast scrim at top and bottom
      const topScrim = ctx.createLinearGradient(x, y, x, y + 60);
      topScrim.addColorStop(0, 'rgba(18, 12, 30, 0.72)');
      topScrim.addColorStop(1, 'rgba(18, 12, 30, 0)');
      ctx.fillStyle = topScrim;
      ctx.fillRect(x, y, cellW, 60);

      const botScrim = ctx.createLinearGradient(x, y + cellH - 86, x, y + cellH);
      botScrim.addColorStop(0, 'rgba(18, 12, 30, 0)');
      botScrim.addColorStop(1, 'rgba(18, 12, 30, 0.88)');
      ctx.fillStyle = botScrim;
      ctx.fillRect(x, y + cellH - 86, cellW, 86);

      // Day badge
      ctx.fillStyle = '#FFFDF9';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(pad2(cell.dayNumber), x + 12, y + 28);

      if (cell.entries.length > 1) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#F6D88C';
        ctx.font = '700 14px "JetBrains Mono", monospace';
        ctx.fillText(`+${cell.entries.length - 1}`, x + cellW - 12, y + 27);
      }

      // Film title at bottom
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFBFD';
      ctx.font = '600 14px "Noto Serif SC", Georgia, serif';
      const titleChars = Array.from(featured.item.title);
      const truncated =
        titleChars.length > 8 ? `${titleChars.slice(0, 7).join('')}…` : featured.item.title;
      ctx.fillText(truncated, x + 10, y + cellH - 28);

      if (featured.item.rating > 0) {
        ctx.fillStyle = '#F6D88C';
        ctx.font = '600 12px "JetBrains Mono", monospace';
        ctx.fillText(`★ ${formatHalfStarRating(featured.item.rating)}`, x + 10, y + cellH - 10);
      }
    } else {
      ctx.fillStyle = cell.inCurrentMonth ? palette.muted : `${palette.muted}55`;
      ctx.font = '500 17px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(pad2(cell.dayNumber), x + 12, y + 28);
    }

    ctx.restore();
  });

  // Footer
  const footerY = height - 48;
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.muted;
  ctx.font = '400 16px "Noto Sans SC", sans-serif';
  const topNote = model.topItem
    ? `本月最佳 ·《${model.topItem.title}》${model.topItem.rating > 0 ? ` (${formatHalfStarRating(model.topItem.rating)}★)` : ''}`
    : '愿每一帧光影都有处安放';
  ctx.fillText(topNote, padX, footerY);

  ctx.textAlign = 'right';
  ctx.fillStyle = palette.gold;
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText(`GENERATED BY 光影志 · ${model.monthKey}`, width - padX, footerY);

  return canvas.toDataURL('image/png');
}
