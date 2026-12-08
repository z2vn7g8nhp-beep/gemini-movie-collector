import test from 'node:test';
import assert from 'node:assert/strict';
import type { ArchiveItem } from '../types/archive';
import {
  buildPosterCalendarMonth,
  listAvailableCalendarMonths,
  stepYearMonth,
} from './posterCalendar';

function makeFilm(partial: Partial<ArchiveItem> & { id: string; title: string }): ArchiveItem {
  return {
    accessionNo: 'CA-001',
    category: 'film',
    summary: '',
    notes: '',
    rating: 4.5,
    status: 'watched',
    tags: [],
    relatedIds: [],
    createdAt: '2026-12-03T12:00:00.000Z',
    updatedAt: '2026-12-03T12:00:00.000Z',
    ...partial,
  };
}

test('stepYearMonth rolls over year boundaries cleanly', () => {
  assert.deepEqual(stepYearMonth(2026, 1, -1), { year: 2025, month: 12 });
  assert.deepEqual(stepYearMonth(2026, 12, 1), { year: 2027, month: 1 });
  assert.deepEqual(stepYearMonth(2026, 6, 2), { year: 2026, month: 8 });
});

test('buildPosterCalendarMonth builds Monday-first grid and embeds watched & collected entries', () => {
  const items: ArchiveItem[] = [
    makeFilm({
      id: 'f1',
      title: '花样年华',
      rating: 5,
      status: 'favorite',
      watchLogs: [
        { id: 'w1', watchedAt: '2026-12-07', medium: 'cinema' },
        { id: 'w2', watchedAt: '2026-12-14', medium: 'bluray' },
      ],
    }),
    makeFilm({
      id: 'f2',
      title: '重庆森林',
      rating: 4.5,
      status: 'watched',
      watchLogs: [{ id: 'w3', watchedAt: '2026-12-07', medium: 'streaming' }],
    }),
  ];

  const model = buildPosterCalendarMonth(items, 2026, 12, 'watched', '2026-12-07');
  assert.equal(model.monthKey, '2026-12');
  assert.equal(model.cells.length % 7, 0);
  assert.equal(model.totalEntries, 3);
  assert.equal(model.activeDays, 2);
  assert.equal(model.uniqueItemsCount, 2);
  assert.equal(model.averageRating, 4.8);
  assert.equal(model.topItem?.id, 'f1');

  const dec7 = model.cells.find((c) => c.dateKey === '2026-12-07');
  assert.ok(dec7);
  assert.equal(dec7.isToday, true);
  assert.equal(dec7.entries.length, 2);
  assert.equal(dec7.entries[0].item.id, 'f1'); // favorite sorted first

  const months = listAvailableCalendarMonths(items, 'watched');
  assert.equal(months.length, 1);
  assert.equal(months[0].monthKey, '2026-12');
  assert.equal(months[0].count, 3);
});
