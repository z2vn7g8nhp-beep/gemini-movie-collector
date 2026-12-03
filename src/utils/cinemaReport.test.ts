import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ArchiveItem } from '../types/archive';
import {
  buildActivityHeatmap,
  buildDecadeDistribution,
  buildRegionLeaderboard,
  buildFavoriteCreators,
} from './cinemaReport';

const baseItem = (overrides: Partial<ArchiveItem>): ArchiveItem => ({
  id: 'id-1',
  accessionNo: 'CA-001',
  category: 'film',
  title: '作品',
  subtitle: '',
  year: '2000',
  region: '中国香港',
  summary: '',
  tags: [],
  relatedIds: [],
  rating: 5,
  status: 'watched',
  notes: '',
  createdAt: '2026-03-10T10:00:00.000Z',
  updatedAt: '2026-03-10T10:00:00.000Z',
  ...overrides,
});

describe('cinemaReport utilities', () => {
  it('builds a weekly activity heatmap combining collections, watchLogs, and check-ins', () => {
    const items: ArchiveItem[] = [
      baseItem({
        id: 'f1',
        createdAt: '2026-03-10T10:00:00.000Z',
        watchLogs: [
          { id: 'w1', watchedAt: '2026-03-10', medium: 'cinema' },
          { id: 'w2', watchedAt: '2026-03-10', medium: 'streaming' },
        ],
      }),
    ];
    const result = buildActivityHeatmap(items, ['2026-03-10', '2026-03-11'], '2026-03-12', 12);
    assert.equal(result.weeks.length, 12);
    assert.equal(result.totalActiveDays, 2);
    assert.equal(result.totalEvents, 5); // 1 collect + 2 watch + 1 checkin on 03-10, 1 checkin on 03-11
    assert.equal(result.peakDate, '2026-03-10');
    assert.equal(result.peakCount, 4);
  });

  it('computes decade distribution and region leaderboard', () => {
    const items: ArchiveItem[] = [
      baseItem({ id: '1', year: '1994', region: '中国香港 / 法国' }),
      baseItem({ id: '2', year: '2000', region: '中国香港' }),
      baseItem({ id: '3', year: '2001', region: '日本' }),
      baseItem({ id: '4', year: '1972', region: '美国' }),
    ];

    const decades = buildDecadeDistribution(items);
    assert.equal(decades.totalDated, 4);
    assert.equal(decades.peakLabel, '00s');

    const regions = buildRegionLeaderboard(items, 3);
    assert.equal(regions.totalRegions, 4);
    assert.equal(regions.entries[0].name, '中国香港');
    assert.equal(regions.entries[0].count, 2);
  });

  it('ranks favorite directors and actors across person dossiers and credits', () => {
    const items: ArchiveItem[] = [
      baseItem({
        id: 'p1',
        category: 'person',
        title: '王家卫',
        subtitle: '导演 / 编剧',
        status: 'favorite',
        rating: 5,
        relatedIds: ['f1', 'f2'],
      }),
      baseItem({
        id: 'f1',
        category: 'film',
        title: '花样年华',
        subtitle: '导演 王家卫 · 剧情',
        rating: 5,
      }),
      baseItem({
        id: 'f2',
        category: 'film',
        title: '重庆森林',
        subtitle: '王家卫 执导 · 爱情',
        rating: 5,
      }),
      baseItem({
        id: 'c1',
        category: 'character',
        title: '周慕云',
        portrayedBy: '梁朝伟',
        rating: 5,
      }),
    ];

    const top = buildFavoriteCreators(items, 5);
    assert.equal(top[0].name, '王家卫');
    assert.equal(top[0].linkedPersonId, 'p1');
    assert.equal(top[0].workCount, 2);
    assert.ok(top.some((c) => c.name === '梁朝伟'));
  });
});
