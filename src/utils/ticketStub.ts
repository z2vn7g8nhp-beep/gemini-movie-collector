import type { ArchiveItem, WatchLogEntry, WatchMedium } from '../types/archive';
import { WATCH_MEDIUM_LABELS } from './curation';
import { extractTimelineDateParts } from './timeline';

export type TicketFilterMode = 'all' | 'cinema' | 'rewatch';

export interface ArchivalTicketStub {
  ticketId: string;
  serialNo: string;
  item: ArchiveItem;
  watchedAt: string; // YYYY-MM-DD
  dateDisplay: string; // YYYY.MM.DD
  weekdayLabel: string;
  watchNumber: number;
  totalWatches: number;
  medium: WatchMedium;
  mediumLabel: string;
  venue: string;
  seat?: string;
  companion?: string;
  note?: string;
  isExplicitLog: boolean;
  isCinemaFormat: boolean;
  barcodePattern: number[];
}

export function generateTicketSerial(
  accessionNo: string,
  dateKey: string,
  watchNumber: number
): string {
  const cleanAcc = (accessionNo || 'CA000').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const compactDate = dateKey.replace(/-/g, '').slice(2, 8) || '000000';
  const seq = String(Math.max(1, watchNumber)).padStart(2, '0');
  return `${cleanAcc}-${compactDate}-${seq}`;
}

/**
 * Generates deterministic bar widths (1 | 2 | 3) for rendering a crisp retro cinema barcode.
 */
export function generateBarcodePattern(seed: string, barCount = 28): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < barCount; i += 1) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const mod = Math.abs(hash) % 5;
    bars.push(mod === 0 ? 3 : mod <= 2 ? 2 : 1);
  }
  return bars;
}

export function buildSingleTicketStub(
  item: ArchiveItem,
  log: WatchLogEntry,
  watchNumber: number,
  totalWatches: number
): ArchivalTicketStub {
  const safeWatchedAt =
    typeof log.watchedAt === 'string' && log.watchedAt.trim()
      ? log.watchedAt.trim()
      : item.createdAt.slice(0, 10);
  const parts = extractTimelineDateParts(`${safeWatchedAt}T12:00:00`);
  const medium: WatchMedium = log.medium ?? 'streaming';
  const mediumLabel = WATCH_MEDIUM_LABELS[medium] ?? '银幕放映';
  const isCinemaFormat = medium === 'cinema' || medium === 'imax';
  const serialNo = generateTicketSerial(item.accessionNo, safeWatchedAt, watchNumber);

  return {
    ticketId: `${item.id}-${log.id}`,
    serialNo,
    item,
    watchedAt: safeWatchedAt,
    dateDisplay: parts.dotDateLabel,
    weekdayLabel: parts.weekdayLabel,
    watchNumber,
    totalWatches,
    medium,
    mediumLabel,
    venue:
      log.venue?.trim() ||
      (isCinemaFormat ? `${mediumLabel}放映厅` : `私人放映室 · ${mediumLabel}`),
    seat: log.seat?.trim() || undefined,
    companion: log.companion?.trim() || undefined,
    note: log.note?.trim() || undefined,
    isExplicitLog: true,
    isCinemaFormat,
    barcodePattern: generateBarcodePattern(`${serialNo}-${item.title}`),
  };
}

export function collectTicketStubs(
  items: ArchiveItem[],
  options: {
    order?: 'desc' | 'asc';
    filter?: TicketFilterMode;
  } = {}
): {
  stubs: ArchivalTicketStub[];
  totalCount: number;
  cinemaCount: number;
  rewatchCount: number;
  explicitCount: number;
} {
  const order = options.order ?? 'desc';
  const filter = options.filter ?? 'all';
  const allStubs: ArchivalTicketStub[] = [];

  for (const item of items) {
    const logs = Array.isArray(item.watchLogs) ? item.watchLogs : [];
    if (logs.length > 0) {
      const ascLogs = [...logs].sort((a, b) =>
        (a.watchedAt || '').localeCompare(b.watchedAt || '')
      );
      ascLogs.forEach((log, idx) => {
        allStubs.push(buildSingleTicketStub(item, log, idx + 1, ascLogs.length));
      });
    } else if (
      item.category === 'film' &&
      (item.status === 'watched' || item.status === 'favorite')
    ) {
      const parts = extractTimelineDateParts(item.createdAt);
      const serialNo = generateTicketSerial(item.accessionNo, parts.dateKey, 1);
      allStubs.push({
        ticketId: `${item.id}-archive-stub`,
        serialNo,
        item,
        watchedAt: parts.dateKey,
        dateDisplay: parts.dotDateLabel,
        weekdayLabel: parts.weekdayLabel,
        watchNumber: 1,
        totalWatches: 1,
        medium: 'other',
        mediumLabel: '馆藏纪念',
        venue: '光影志私人放映室',
        note: item.quote || undefined,
        isExplicitLog: false,
        isCinemaFormat: false,
        barcodePattern: generateBarcodePattern(`${serialNo}-${item.title}`),
      });
    }
  }

  allStubs.sort((a, b) => {
    const cmp = a.watchedAt.localeCompare(b.watchedAt);
    if (cmp !== 0) return order === 'desc' ? -cmp : cmp;
    return order === 'desc'
      ? b.watchNumber - a.watchNumber
      : a.watchNumber - b.watchNumber;
  });

  const cinemaCount = allStubs.filter((s) => s.isCinemaFormat).length;
  const rewatchCount = allStubs.filter((s) => s.watchNumber > 1).length;
  const explicitCount = allStubs.filter((s) => s.isExplicitLog).length;

  const filtered = allStubs.filter((stub) => {
    if (filter === 'cinema') return stub.isCinemaFormat;
    if (filter === 'rewatch') return stub.watchNumber > 1;
    return true;
  });

  return {
    stubs: filtered,
    totalCount: allStubs.length,
    cinemaCount,
    rewatchCount,
    explicitCount,
  };
}

function loadCanvasImage(src?: string): Promise<HTMLImageElement | null> {
  if (!src || typeof window === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const chars = Array.from(text);
  let line = '';
  let drawnLines = 0;

  for (let i = 0; i < chars.length; i += 1) {
    const testLine = line + chars[i];
    if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
      drawnLines += 1;
      if (drawnLines >= maxLines) {
        ctx.fillText(`${line.slice(0, Math.max(1, line.length - 1))}…`, x, y);
        return y + lineHeight;
      }
      ctx.fillText(line, x, y);
      line = chars[i];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

/**
 * Exports a high-DPI vintage cinema ticket stub PNG with perforated cutouts, seal, and barcode.
 */
export async function exportTicketStubPng(
  stub: ArchivalTicketStub
): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const width = 1040;
  const height = 460;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  // Background paper mat
  ctx.fillStyle = '#EFE9DD';
  ctx.fillRect(0, 0, width, height);

  // Ticket body with semicircular perforation cutouts
  const tx = 36;
  const ty = 32;
  const tw = width - 72;
  const th = height - 64;
  const tearX = tx + tw - 252;
  const notchR = 16;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(tx, ty, tw, th, 18);
  ctx.fillStyle = '#FFFDF7';
  ctx.shadowColor = 'rgba(24, 18, 12, 0.14)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fill();
  ctx.restore();

  // Ticket subtle border
  ctx.strokeStyle = '#D9CFBE';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(tx, ty, tw, th, 18);
  ctx.stroke();

  // Left accent strip (cinematic dark ink)
  ctx.fillStyle = '#1A1816';
  ctx.beginPath();
  ctx.roundRect(tx, ty, 14, th, [18, 0, 0, 18]);
  ctx.fill();

  // Poster thumbnail on left
  const posterX = tx + 38;
  const posterY = ty + 34;
  const posterW = 166;
  const posterH = 224;
  const coverImg = await loadCanvasImage(stub.item.coverUrl);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(posterX, posterY, posterW, posterH, 10);
  ctx.clip();
  if (coverImg) {
    const scale = Math.max(posterW / coverImg.width, posterH / coverImg.height);
    const drawW = coverImg.width * scale;
    const drawH = coverImg.height * scale;
    ctx.drawImage(
      coverImg,
      posterX + (posterW - drawW) / 2,
      posterY + (posterH - drawH) / 2,
      drawW,
      drawH
    );
  } else {
    ctx.fillStyle = '#25211D';
    ctx.fillRect(posterX, posterY, posterW, posterH);
    ctx.fillStyle = '#E4C37A';
    ctx.font = '600 26px "Noto Serif SC", Georgia, serif';
    ctx.fillText(stub.item.title.slice(0, 4), posterX + 20, posterY + 118);
  }
  ctx.restore();

  ctx.strokeStyle = '#DDD4C3';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(posterX, posterY, posterW, posterH, 10);
  ctx.stroke();

  // Main ticket text area
  const mainX = posterX + posterW + 30;
  const mainMaxW = tearX - mainX - 28;

  ctx.fillStyle = '#8C857B';
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText(
    `CINÉARCHIVE ADMIT ONE · ${stub.item.accessionNo}`,
    mainX,
    ty + 54
  );

  ctx.fillStyle = '#1A1816';
  ctx.font = '600 34px "Noto Serif SC", Georgia, serif';
  const afterTitleY = drawWrappedText(
    ctx,
    stub.item.title,
    mainX,
    ty + 102,
    mainMaxW,
    42,
    2
  );

  if (stub.item.originalTitle) {
    ctx.fillStyle = '#7A7268';
    ctx.font = '400 17px "Noto Sans SC", sans-serif';
    ctx.fillText(stub.item.originalTitle.slice(0, 38), mainX, afterTitleY + 2);
  }

  // Metadata rows
  const metaY = ty + 204;
  ctx.strokeStyle = '#EAE3D6';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(mainX, metaY - 22);
  ctx.lineTo(tearX - 28, metaY - 22);
  ctx.stroke();

  const drawMetaCell = (label: string, val: string, x: number, y: number) => {
    ctx.fillStyle = '#8C857B';
    ctx.font = '500 13px "Noto Sans SC", sans-serif';
    ctx.fillText(label, x, y);
    ctx.fillStyle = '#1A1816';
    ctx.font = '600 18px "JetBrains Mono", "Noto Sans SC", monospace';
    ctx.fillText(val, x, y + 26);
  };

  drawMetaCell('放映日期', `${stub.dateDisplay} ${stub.weekdayLabel}`, mainX, metaY);
  drawMetaCell(
    '观影媒介',
    `${stub.mediumLabel}${stub.watchNumber > 1 ? ` · 第${stub.watchNumber}刷` : ''}`,
    mainX + 220,
    metaY
  );
  drawMetaCell('影院 / 场所', stub.venue.slice(0, 22), mainX, metaY + 64);
  if (stub.seat || stub.companion) {
    drawMetaCell(
      stub.seat ? '座位 / 同行' : '同行人',
      [stub.seat, stub.companion].filter(Boolean).join(' · ').slice(0, 18),
      mainX + 220,
      metaY + 64
    );
  }

  // Bottom short note / quote
  if (stub.note) {
    ctx.fillStyle = '#564F47';
    ctx.font = 'italic 16px "Noto Serif SC", Georgia, serif';
    drawWrappedText(
      ctx,
      `“${stub.note}”`,
      posterX,
      ty + th - 66,
      tearX - posterX - 28,
      24,
      2
    );
  }

  // Perforated vertical tear line
  ctx.save();
  ctx.strokeStyle = '#CFC6B6';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(tearX, ty + notchR + 6);
  ctx.lineTo(tearX, ty + th - notchR - 6);
  ctx.stroke();
  ctx.restore();

  // Semicircular ticket notches (top & bottom at tearX)
  ctx.fillStyle = '#EFE9DD';
  ctx.beginPath();
  ctx.arc(tearX, ty, notchR, 0, Math.PI);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(tearX, ty + th, notchR, Math.PI, Math.PI * 2);
  ctx.fill();

  // Right stub section: Vermilion seal + Rating + Serial + Barcode
  const stubCenterX = tearX + (tx + tw - tearX) / 2;

  // Vintage circular vermilion stamp
  ctx.save();
  ctx.translate(stubCenterX, ty + 96);
  ctx.rotate(-0.14);
  ctx.strokeStyle = '#B43B2B';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#B43B2B';
  ctx.textAlign = 'center';
  ctx.font = '600 14px "Noto Serif SC", Georgia, serif';
  ctx.fillText('光影志检票', 0, -4);
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillText(stub.watchNumber === 1 ? '首映留念' : `第${stub.watchNumber}刷印`, 0, 16);
  ctx.restore();

  // Rating line
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1A1816';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(
    stub.item.rating > 0 ? `★ ${stub.item.rating}.0 / 5.0` : 'ARCHIVE STUB',
    stubCenterX,
    ty + 190
  );

  // Barcode
  const barcodeW = 176;
  const barcodeH = 68;
  const barcodeStartX = stubCenterX - barcodeW / 2;
  const barcodeY = ty + 232;
  const totalUnits = stub.barcodePattern.reduce((acc, w) => acc + w + 1, 0);
  const unitPx = barcodeW / Math.max(1, totalUnits);
  let cursorX = barcodeStartX;
  ctx.fillStyle = '#1A1816';
  for (const w of stub.barcodePattern) {
    ctx.fillRect(cursorX, barcodeY, Math.max(1.5, w * unitPx), barcodeH);
    cursorX += (w + 1) * unitPx;
  }

  ctx.fillStyle = '#7A7268';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText(stub.serialNo, stubCenterX, barcodeY + barcodeH + 26);

  const link = document.createElement('a');
  link.download = `ticket-${stub.serialNo}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  return true;
}
