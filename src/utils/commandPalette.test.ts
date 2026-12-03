import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ArchiveItem, CollectorAlbum } from '../types/archive';
import {
  filterCommandPaletteEntries,
  type CommandPaletteAction,
} from './commandPalette';

const sampleItems: ArchiveItem[] = [
  {
    id: '1',
    accessionNo: 'CA-001',
    category: 'film',
    title: '花样年华',
    originalTitle: 'In the Mood for Love',
    subtitle: '导演 王家卫',
    year: '2000',
    summary: '',
    tags: ['香港', '爱情'],
    relatedIds: [],
    rating: 5,
    status: 'favorite',
    notes: '',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: '2',
    accessionNo: 'CA-002',
    category: 'film',
    title: '星际穿越',
    originalTitle: 'Interstellar',
    subtitle: '导演 诺兰',
    year: '2014',
    summary: '',
    tags: ['科幻'],
    relatedIds: [],
    rating: 4,
    status: 'watched',
    notes: '',
    createdAt: '2026-01-02T00:00:00Z',
    updatedAt: '2026-01-02T00:00:00Z',
  },
];

const sampleAlbums: CollectorAlbum[] = [
  {
    id: 'a1',
    name: '港片黄金时代',
    tag: '香港',
    description: '90年代香港电影',
    targetCount: 10,
    createdAt: '2026-01-01T00:00:00Z',
  },
];

const sampleActions: CommandPaletteAction[] = [
  {
    id: 'darkroom',
    label: '开启暗房巡礼',
    keywords: ['暗房', '幻灯片', '全屏', 'darkroom'],
    group: 'action',
  },
  {
    id: 'poster',
    label: '切换纯海报墙',
    keywords: ['海报', 'poster', '视图'],
    group: 'action',
  },
];

describe('commandPalette filtering', () => {
  it('returns default preview entries when query is empty', () => {
    const res = filterCommandPaletteEntries({
      query: '  ',
      items: sampleItems,
      albums: sampleAlbums,
      actions: sampleActions,
    });
    assert.equal(res.matchedItems.length, 2);
    assert.equal(res.matchedAlbums.length, 1);
    assert.equal(res.matchedActions.length, 2);
    assert.equal(res.onlineSearchQuery, null);
  });

  it('ranks title matches and returns online search fallback', () => {
    const res = filterCommandPaletteEntries({
      query: '花样',
      items: sampleItems,
      albums: sampleAlbums,
      actions: sampleActions,
    });
    assert.equal(res.matchedItems.length, 1);
    assert.equal(res.matchedItems[0].id, '1');
    assert.equal(res.onlineSearchQuery, '花样');
  });

  it('matches commands by keyword and albums by tag', () => {
    const res = filterCommandPaletteEntries({
      query: '暗房',
      items: sampleItems,
      albums: sampleAlbums,
      actions: sampleActions,
    });
    assert.equal(res.matchedActions.length, 1);
    assert.equal(res.matchedActions[0].id, 'darkroom');

    const albumRes = filterCommandPaletteEntries({
      query: '香港',
      items: sampleItems,
      albums: sampleAlbums,
      actions: sampleActions,
    });
    assert.equal(albumRes.matchedAlbums.length, 1);
    assert.equal(albumRes.matchedItems.length, 1);
  });
});
