import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ArchiveItem } from '../types/archive';
import {
  generateTicketSerial,
  generateBarcodePattern,
  collectTicketStubs,
} from './ticketStub';

const makeFilm = (overrides: Partial<ArchiveItem>): ArchiveItem => ({
  id: 'film-1',
  accessionNo: 'CA-001',
  category: 'film',
  title: '花样年华',
  originalTitle: 'In the Mood for Love',
  subtitle: '导演 王家卫 · 剧情 / 爱情',
  year: '2000',
  region: '中国香港',
  summary: '',
  tags: ['剧情', '爱情'],
  relatedIds: [],
  rating: 5,
  status: 'favorite',
  notes: '',
  createdAt: '2026-01-10T10:00:00.000Z',
  updatedAt: '2026-01-10T10:00:00.000Z',
  ...overrides,
});

describe('ticketStub utilities', () => {
  it('generates deterministic serial numbers and barcode patterns', () => {
    const serial = generateTicketSerial('CA-012', '2026-03-14', 2);
    assert.equal(serial, 'CA012-260314-02');

    const b1 = generateBarcodePattern(serial, 24);
    const b2 = generateBarcodePattern(serial, 24);
    assert.equal(b1.length, 24);
    assert.deepEqual(b1, b2);
    assert.ok(b1.every((w) => w >= 1 && w <= 3));
  });

  it('collects explicit watch logs and fallback archive stubs with cinema/rewatch filters', () => {
    const items: ArchiveItem[] = [
      makeFilm({
        id: 'f1',
        accessionNo: 'CA-001',
        watchLogs: [
          {
            id: 'log-1',
            watchedAt: '2025-11-01',
            medium: 'cinema',
            venue: '百老汇电影中心 1号厅',
            seat: '6排8座',
            companion: '林',
          },
          {
            id: 'log-2',
            watchedAt: '2026-02-14',
            medium: 'imax',
            venue: '资料馆小西天',
            seat: '9排10座',
          },
        ],
      }),
      makeFilm({
        id: 'f2',
        accessionNo: 'CA-002',
        title: '重庆森林',
        status: 'watched',
        watchLogs: [],
        createdAt: '2026-01-20T09:00:00.000Z',
      }),
      makeFilm({
        id: 'f3',
        accessionNo: 'CA-003',
        title: '待看片单',
        status: 'watchlist',
      }),
    ];

    const all = collectTicketStubs(items, { filter: 'all', order: 'desc' });
    assert.equal(all.totalCount, 3);
    assert.equal(all.cinemaCount, 2);
    assert.equal(all.rewatchCount, 1);
    assert.equal(all.explicitCount, 2);
    assert.equal(all.stubs[0].watchedAt, '2026-02-14');
    assert.equal(all.stubs[0].watchNumber, 2);
    assert.equal(all.stubs[0].venue, '资料馆小西天');

    const cinemaOnly = collectTicketStubs(items, { filter: 'cinema' });
    assert.equal(cinemaOnly.stubs.length, 2);

    const rewatchOnly = collectTicketStubs(items, { filter: 'rewatch' });
    assert.equal(rewatchOnly.stubs.length, 1);
    assert.equal(rewatchOnly.stubs[0].watchNumber, 2);
  });
});
