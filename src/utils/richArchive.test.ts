import test from 'node:test';
import assert from 'node:assert/strict';
import type { ArchiveItem } from '../types/archive';
import {
  computeDimensionAverage,
  computeDimensionRadarGeometry,
  formatHalfStarRating,
  getBondPresetsForPair,
  getRelationBondLabel,
  getStarVisualState,
  normalizeHalfStarRating,
  removeRelationLabelEntry,
  sanitizeDimensionRatings,
  sanitizeSoundtrack,
  sanitizeStillGallery,
  setBidirectionalRelationLabel,
} from './richArchive';
import {
  buildAmbientWashStyle,
  computeFallbackAmbientPalette,
} from './ambientColor';

function makeItem(partial: Partial<ArchiveItem> & { id: string; title: string }): ArchiveItem {
  return {
    accessionNo: 'CA-001',
    category: 'film',
    summary: '',
    notes: '',
    rating: 0,
    status: 'watched',
    tags: [],
    relatedIds: [],
    createdAt: '2026-05-01T10:00:00.000Z',
    updatedAt: '2026-05-01T10:00:00.000Z',
    ...partial,
  };
}

test('half-star rating normalization and formatting', () => {
  assert.equal(normalizeHalfStarRating(4.4), 4.5);
  assert.equal(normalizeHalfStarRating(4.74), 4.5);
  assert.equal(normalizeHalfStarRating(4.76), 5);
  assert.equal(normalizeHalfStarRating(-2), 0);
  assert.equal(normalizeHalfStarRating(9), 5);
  assert.equal(formatHalfStarRating(4.5), '4.5');
  assert.equal(formatHalfStarRating(4), '4.0');
  assert.equal(formatHalfStarRating(0), '未评');

  assert.equal(getStarVisualState(3.5, 3), 'full');
  assert.equal(getStarVisualState(3.5, 4), 'half');
  assert.equal(getStarVisualState(3.5, 5), 'empty');
});

test('dimension ratings average and 5-axis radar polygon math', () => {
  const cleaned = sanitizeDimensionRatings({
    story: 4.5,
    visuals: 5,
    music: 4,
    acting: 0,
    aftertaste: 4.5,
  });
  assert.deepEqual(cleaned, {
    story: 4.5,
    visuals: 5,
    music: 4,
    aftertaste: 4.5,
  });
  assert.equal(computeDimensionAverage(cleaned), 4.5);
  assert.equal(computeDimensionAverage(undefined), null);

  const radar = computeDimensionRadarGeometry(cleaned, 100, 100, 50);
  assert.equal(radar.vertices.length, 5);
  assert.equal(radar.rings.length, 5);
  assert.equal(radar.vertices[0].key, 'story');
  assert.equal(radar.vertices[0].x, 100);
  assert.equal(radar.vertices[0].y, 55); // 100 - (4.5/5)*50 = 55
});

test('bidirectional relation bond labels update and clean up cleanly', () => {
  const a = makeItem({ id: 'a', title: '花样年华', category: 'film', relatedIds: ['b'] });
  const b = makeItem({ id: 'b', title: '王家卫', category: 'person', relatedIds: ['a'] });

  const updated = setBidirectionalRelationLabel([a, b], 'a', 'b', '导演 / 缪斯');
  assert.equal(getRelationBondLabel(updated[0], updated[1]), '导演 / 缪斯');
  assert.equal(getRelationBondLabel(updated[1], updated[0]), '导演 / 缪斯');

  const cleared = setBidirectionalRelationLabel(updated, 'a', 'b', '   ');
  assert.equal(getRelationBondLabel(cleared[0], cleared[1]), undefined);
  assert.equal(cleared[0].relationLabels, undefined);

  assert.equal(removeRelationLabelEntry({ b: '导演' }, 'b'), undefined);
  assert.ok(getBondPresetsForPair('character', 'character').includes('宿敌'));
  assert.ok(getBondPresetsForPair('film', 'person').includes('导演'));
});

test('still gallery, soundtrack sanitization, and ambient color fallback are deterministic', () => {
  const gallery = sanitizeStillGallery([
    { id: 's1', url: 'https://example.com/1.jpg', caption: '雨夜走廊' },
    { id: 's2', url: 'https://example.com/1.jpg', caption: '重复' },
    { id: 's3', url: '  ', caption: '空' },
  ]);
  assert.equal(gallery?.length, 1);
  assert.equal(gallery?.[0].caption, '雨夜走廊');

  assert.equal(sanitizeSoundtrack({ title: '  ' }), undefined);
  assert.deepEqual(
    sanitizeSoundtrack({ title: 'Yumeji Theme', artist: '梅林茂' }),
    { title: 'Yumeji Theme', artist: '梅林茂' }
  );

  const p1 = computeFallbackAmbientPalette('花样年华', 'film');
  const p2 = computeFallbackAmbientPalette('花样年华', 'film');
  assert.deepEqual(p1, p2);
  assert.ok(buildAmbientWashStyle(p1, 'dark').includes('radial-gradient'));
});
