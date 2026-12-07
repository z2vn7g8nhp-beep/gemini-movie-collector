import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ArchiveItem, CollectorAlbum } from '../types/archive';
import {
  buildAlbumBinderSlots,
  buildCuratedDecks,
  buildItemAlbumMap,
  computeCollectionJourneyInsights,
  formatCompactAlbumStatus,
  pickDefaultCuratedDeckId,
  reorderRecentDeckForHero,
  resolveCollectibleCardMeta,
  resolveExpandedAlbumId,
  toggleExpandedAlbumId,
} from './cardSystem';

function makeItem(overrides: Partial<ArchiveItem> = {}): ArchiveItem {
  return {
    id: overrides.id ?? 'item-1',
    accessionNo: overrides.accessionNo ?? 'CA-001',
    category: overrides.category ?? 'film',
    title: overrides.title ?? '花样年华',
    originalTitle: overrides.originalTitle ?? 'In the Mood for Love',
    year: overrides.year ?? '2000',
    region: overrides.region ?? '中国香港',
    status: overrides.status ?? 'watched',
    rating: overrides.rating ?? 0,
    coverUrl: overrides.coverUrl ?? 'https://example.com/poster.jpg',
    tags: overrides.tags ?? ['王家卫', '爱情'],
    relatedIds: overrides.relatedIds ?? [],
    summary: overrides.summary ?? '1960年代香港的克制浪漫',
    notes: overrides.notes ?? '',
    quote: overrides.quote ?? '',
    relatedWorkTitle: overrides.relatedWorkTitle,
    watchLogs: overrides.watchLogs ?? [],
    createdAt: overrides.createdAt ?? '2026-12-01T10:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2026-12-01T10:00:00.000Z',
  };
}

describe('resolveCollectibleCardMeta', () => {
  const fixedNow = new Date('2026-12-03T12:00:00.000Z');

  it('assigns favorite archetype, SP rarity, NEW, rewatch, five-star and quote badges', () => {
    const item = makeItem({
      status: 'favorite',
      rating: 5,
      notes: '在狭长走廊与旗袍光影里流淌的克制深情，每一次重看都有新的余韵。',
      quote: '如果多一张船票，你会不会跟我一起走？',
      watchLogs: [
        { id: 'w1', watchedAt: '2024-05-01', medium: 'cinema' },
        { id: 'w2', watchedAt: '2026-11-20', medium: 'imax' },
      ],
      createdAt: '2026-12-01T08:00:00.000Z',
    });

    const meta = resolveCollectibleCardMeta(item, fixedNow);
    assert.equal(meta.archetype, 'favorite');
    assert.equal(meta.rarityTier, 'beloved');
    assert.equal(meta.rarityCode, 'SP');
    assert.equal(meta.isNew, true);
    assert.equal(meta.watchCount, 2);
    assert.equal(meta.hasQuote, true);

    const badgeKinds = meta.badges.map((b) => b.kind);
    assert.ok(badgeKinds.includes('new'));
    assert.ok(badgeKinds.includes('favorite'));
    assert.ok(badgeKinds.includes('rewatch'));
    assert.ok(badgeKinds.includes('five-star'));
    assert.ok(badgeKinds.includes('quote'));
    assert.equal(
      meta.badges.find((b) => b.kind === 'rewatch')?.label,
      '二刷'
    );
  });

  it('distinguishes character and person cards when not favorite and respects NEW window', () => {
    const oldChar = makeItem({
      id: 'c-1',
      category: 'character',
      status: 'watched',
      rating: 4,
      createdAt: '2026-10-01T08:00:00.000Z',
    });
    const metaChar = resolveCollectibleCardMeta(oldChar, fixedNow);
    assert.equal(metaChar.archetype, 'character');
    assert.equal(metaChar.archetypeLabel, '角色图鉴卡');
    assert.equal(metaChar.isNew, false);

    const person = makeItem({
      id: 'p-1',
      category: 'person',
      status: 'watched',
      createdAt: '2026-11-01T08:00:00.000Z',
    });
    const metaPerson = resolveCollectibleCardMeta(person, fixedNow);
    assert.equal(metaPerson.archetype, 'person');
    assert.equal(metaPerson.archetypeLabel, '影人风采卡');
  });
});

describe('buildItemAlbumMap', () => {
  it('maps items to belonging albums with remaining count and completion status', () => {
    const items = [
      makeItem({ id: 'a1', tags: ['王家卫'] }),
      makeItem({ id: 'a2', tags: ['王家卫'] }),
      makeItem({ id: 'a3', tags: ['科幻'] }),
    ];
    const albums: CollectorAlbum[] = [
      {
        id: 'alb-1',
        name: '王家卫霓虹夜色',
        description: '港片美学',
        tag: '王家卫',
        itemIds: [],
        targetCount: 2,
        createdAt: '2026-11-01T00:00:00.000Z',
      },
      {
        id: 'alb-2',
        name: '太空漫游',
        description: '科幻',
        itemIds: ['a3'],
        targetCount: 4,
        createdAt: '2026-11-02T00:00:00.000Z',
      },
    ];

    const map = buildItemAlbumMap(items, albums);
    assert.equal(map.get('a1')?.length, 1);
    assert.equal(map.get('a1')?.[0]?.isComplete, true);
    assert.equal(map.get('a1')?.[0]?.remainingCount, 0);
    assert.equal(map.get('a3')?.[0]?.remainingCount, 3);
    assert.equal(map.get('a3')?.[0]?.isComplete, false);
  });
});

describe('buildAlbumBinderSlots', () => {
  it('renders open plus slots without inventing fake titles when an album has no explicit targets', () => {
    const album: CollectorAlbum = {
      id: 'alb-marvel',
      name: '漫威专题图鉴',
      tag: '漫威',
      targetCount: 5,
      createdAt: '2026-11-19T05:05:32.764Z',
    };
    const slots = buildAlbumBinderSlots(album, []);
    assert.equal(slots.length, 5);
    assert.deepEqual(
      slots.map((s) => `${s.kind}:${s.slotNumber}`),
      [
        'empty-open:01',
        'empty-open:02',
        'empty-open:03',
        'empty-open:04',
        'empty-open:05',
      ]
    );
  });

  it('shows filled cards, skips collected target titles, renders remaining explicit targets as silhouette slots, and falls back to open slots', () => {
    const thor = makeItem({
      id: 'thor',
      title: '雷神',
      originalTitle: 'Thor',
      tags: ['漫威'],
    });
    const album: CollectorAlbum = {
      id: 'alb-marvel-targeted',
      name: '复联初代目',
      tag: '漫威',
      targetCount: 4,
      targetSlots: [
        { code: 'MV-01', title: '雷神', category: 'film' },
        { code: 'MV-02', title: '钢铁侠', category: 'film' },
        { code: 'MV-03', title: '托尼·斯塔克', category: 'character' },
      ],
      createdAt: '2026-11-19T05:05:32.764Z',
    };
    const slots = buildAlbumBinderSlots(album, [thor]);
    assert.equal(slots.length, 4);
    assert.equal(slots[0]?.kind, 'filled');
    assert.equal(slots[0]?.slotNumber, '01');
    assert.equal(slots[1]?.kind, 'empty-target');
    if (slots[1]?.kind === 'empty-target') {
      assert.equal(slots[1].code, 'MV-02');
      assert.equal(slots[1].title, '钢铁侠');
      assert.equal(slots[1].category, 'film');
    }
    assert.equal(slots[2]?.kind, 'empty-target');
    if (slots[2]?.kind === 'empty-target') {
      assert.equal(slots[2].code, 'MV-03');
      assert.equal(slots[2].title, '托尼·斯塔克');
      assert.equal(slots[2].category, 'character');
    }
    assert.equal(slots[3]?.kind, 'empty-open');
    assert.equal(slots[3]?.slotNumber, '04');
  });
});

describe('buildCuratedDecks & pickDefaultCuratedDeckId', () => {
  it('builds favorites, recent, characters, people, and quotes decks', () => {
    const items = [
      makeItem({
        id: 'f1',
        category: 'film',
        status: 'favorite',
        rating: 5,
        quote: '念念不忘，必有回响。',
        createdAt: '2026-12-01T10:00:00.000Z',
      }),
      makeItem({
        id: 'c1',
        category: 'character',
        title: '周慕云',
        createdAt: '2026-12-02T10:00:00.000Z',
      }),
      makeItem({
        id: 'p1',
        category: 'person',
        title: '梁朝伟',
        createdAt: '2026-12-03T10:00:00.000Z',
      }),
    ];

    const decks = buildCuratedDecks(items);
    assert.equal(decks.length, 5);
    assert.equal(decks.find((d) => d.id === 'favorites')?.items.length, 1);
    assert.equal(decks.find((d) => d.id === 'recent')?.items[0]?.id, 'p1');
    assert.equal(decks.find((d) => d.id === 'characters')?.items.length, 1);
    assert.equal(decks.find((d) => d.id === 'people')?.items.length, 1);
    assert.equal(decks.find((d) => d.id === 'quotes')?.items.length, 1);
    assert.equal(pickDefaultCuratedDeckId(decks), 'favorites');
  });

  it('falls back to recent when no favorites exist', () => {
    const items = [makeItem({ id: 'f1', status: 'watched' })];
    const decks = buildCuratedDecks(items);
    assert.equal(pickDefaultCuratedDeckId(decks), 'recent');
  });

  it('visually moves the hero showcase card to the end of the recent deck without deleting it', () => {
    const chris = makeItem({
      id: 'chris',
      category: 'person',
      title: '克里斯·海姆斯沃斯',
      createdAt: '2026-12-03T08:08:36.000Z',
    });
    const thor = makeItem({
      id: 'thor',
      category: 'film',
      title: '雷神',
      createdAt: '2026-11-24T03:00:02.484Z',
    });
    const loki = makeItem({
      id: 'loki',
      category: 'character',
      title: '洛基',
      createdAt: '2026-11-20T03:00:02.484Z',
    });

    const originalOrder = [chris, thor, loki];
    const reordered = reorderRecentDeckForHero(originalOrder, 'chris');
    assert.deepEqual(
      reordered.map((it) => it.id),
      ['thor', 'loki', 'chris']
    );
    // Input array is never mutated
    assert.deepEqual(
      originalOrder.map((it) => it.id),
      ['chris', 'thor', 'loki']
    );

    const decks = buildCuratedDecks([chris, thor], 12, { heroItemId: 'chris' });
    const recent = decks.find((d) => d.id === 'recent');
    assert.deepEqual(
      recent?.items.map((it) => it.id),
      ['thor', 'chris']
    );
    assert.equal(recent?.items.length, 2);

    // Single item or missing hero id stays intact
    assert.deepEqual(
      reorderRecentDeckForHero([chris], 'chris').map((it) => it.id),
      ['chris']
    );
    assert.deepEqual(
      reorderRecentDeckForHero([chris, thor], null).map((it) => it.id),
      ['chris', 'thor']
    );
  });
});

describe('computeCollectionJourneyInsights', () => {
  it('computes monthly acquisitions, obsession, album progress, rewatches, and rhythm', () => {
    const now = new Date('2026-12-10T12:00:00.000Z');
    const items = [
      makeItem({
        id: 'm1',
        category: 'film',
        tags: ['悬疑', '烧脑'],
        createdAt: '2026-12-02T10:00:00.000Z',
        watchLogs: [
          { id: 'l1', watchedAt: '2025-01-01', medium: 'cinema' },
          { id: 'l2', watchedAt: '2026-06-01', medium: 'bluray' },
          { id: 'l3', watchedAt: '2026-12-01', medium: 'imax' },
        ],
      }),
      makeItem({
        id: 'm2',
        category: 'character',
        tags: ['悬疑'],
        createdAt: '2026-12-05T10:00:00.000Z',
      }),
      makeItem({
        id: 'm3',
        category: 'person',
        tags: ['悬疑'],
        createdAt: '2026-11-12T10:00:00.000Z',
      }),
    ];
    const albums: CollectorAlbum[] = [
      {
        id: 'a1',
        name: '悬疑迷宫',
        description: '',
        tag: '悬疑',
        itemIds: [],
        targetCount: 4,
        createdAt: '2026-11-01T00:00:00.000Z',
      },
      {
        id: 'a2',
        name: '已齐套组',
        description: '',
        tag: '烧脑',
        itemIds: [],
        targetCount: 1,
        createdAt: '2026-11-01T00:00:00.000Z',
      },
    ];

    const insights = computeCollectionJourneyInsights(items, albums, now);
    assert.equal(insights.thisMonthCount, 2);
    assert.equal(insights.thisMonthFilms, 1);
    assert.equal(insights.thisMonthCharacters, 1);
    assert.equal(insights.recentObsession?.label, '悬疑');
    assert.equal(insights.recentObsession?.count, 3);
    assert.equal(insights.albumTotalCount, 2);
    assert.equal(insights.albumCompletedCount, 1);
    assert.equal(insights.closestAlbum?.name, '悬疑迷宫');
    assert.equal(insights.closestAlbum?.remainingCount, 1);
    assert.equal(insights.totalRewatches, 2);
    assert.equal(insights.mostRewatchedItem?.count, 3);
    assert.equal(insights.rhythmPoints.length, 2);
    assert.equal(insights.rhythmPoints[1]?.ratio, 100);
  });
});

describe('compact album shelf helpers', () => {
  it('defaults collapsed, toggles open/switch/close, and clears deleted album ids', () => {
    const albums = [{ id: 'alb-1' }, { id: 'alb-2' }];
    assert.equal(resolveExpandedAlbumId(null, albums), null);
    assert.equal(resolveExpandedAlbumId('alb-1', albums), 'alb-1');
    assert.equal(resolveExpandedAlbumId('alb-deleted', albums), null);

    const opened = toggleExpandedAlbumId(null, 'alb-1');
    assert.equal(opened, 'alb-1');
    const switched = toggleExpandedAlbumId(opened, 'alb-2');
    assert.equal(switched, 'alb-2');
    const closed = toggleExpandedAlbumId(switched, 'alb-2');
    assert.equal(closed, null);
  });

  it('formats concise compact album status for incomplete and complete albums', () => {
    assert.equal(
      formatCompactAlbumStatus({
        filledCount: 0,
        targetCount: 5,
        remainingCount: 5,
        isComplete: false,
      }),
      '0/5 · 差 5 张'
    );
    assert.equal(
      formatCompactAlbumStatus({
        filledCount: 5,
        targetCount: 5,
        remainingCount: 0,
        isComplete: true,
      }),
      '已集齐 5/5'
    );
  });
});
