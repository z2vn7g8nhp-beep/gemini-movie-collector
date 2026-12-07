import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectDownwardDismiss,
  detectHorizontalSwipe,
  getMobileQuickActionTiles,
  resolveInitialSpotlightCollapsed,
} from './touchGestures.ts';

describe('touchGestures helpers', () => {
  it('detects clean left and right horizontal swipes', () => {
    assert.equal(
      detectHorizontalSwipe({ x: 240, y: 200 }, { x: 160, y: 212 }),
      'left'
    );
    assert.equal(
      detectHorizontalSwipe({ x: 100, y: 200 }, { x: 185, y: 210 }),
      'right'
    );
  });

  it('ignores short taps and vertical scrolling gestures', () => {
    assert.equal(
      detectHorizontalSwipe({ x: 100, y: 200 }, { x: 130, y: 202 }),
      null
    );
    assert.equal(
      detectHorizontalSwipe({ x: 100, y: 200 }, { x: 160, y: 310 }),
      null
    );
  });

  it('detects downward dismiss only when vertical travel clearly dominates', () => {
    assert.equal(
      detectDownwardDismiss({ x: 180, y: 80 }, { x: 192, y: 170 }),
      true
    );
    assert.equal(
      detectDownwardDismiss({ x: 180, y: 80 }, { x: 185, y: 120 }),
      false
    );
    assert.equal(
      detectDownwardDismiss({ x: 180, y: 80 }, { x: 260, y: 150 }),
      false
    );
    assert.equal(
      detectDownwardDismiss({ x: 180, y: 200 }, { x: 180, y: 100 }),
      false
    );
  });

  it('defaults spotlight to expanded when unsaved while honoring explicit storage values', () => {
    assert.equal(resolveInitialSpotlightCollapsed(null, true), false);
    assert.equal(resolveInitialSpotlightCollapsed(null, false), false);
    assert.equal(resolveInitialSpotlightCollapsed('0', true), false);
    assert.equal(resolveInitialSpotlightCollapsed('1', false), true);
    assert.equal(resolveInitialSpotlightCollapsed('1', true), true);
  });

  it('builds 6 thumb quick action tiles reflecting theme and spotlight state', () => {
    const tiles = getMobileQuickActionTiles({
      spotlightCollapsed: true,
      theme: 'dark',
    });
    assert.equal(tiles.length, 6);
    assert.equal(tiles[0].id, 'darkroom');
    assert.equal(tiles[4].label, '暖纸日间');
    assert.equal(tiles[5].label, '展开策展台');
  });
});
