import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeWatchProgress,
  incrementWatchProgress,
  computeProgressPercent,
  formatProgressCompact,
  formatProgressVerbose,
} from './watchProgress';

describe('watchProgress utilities', () => {
  it('normalizes episode progress and clamps current to total', () => {
    const normalized = normalizeWatchProgress({
      season: 2,
      current: 18,
      total: 12,
      unit: 'episode',
    });
    assert.deepEqual(normalized, {
      season: 2,
      current: 12,
      total: 12,
      unit: 'episode',
    });
  });

  it('drops season when unit is part', () => {
    const normalized = normalizeWatchProgress({
      season: 3,
      current: 2,
      total: 4,
      unit: 'part',
    });
    assert.equal(normalized.season, undefined);
    assert.equal(normalized.unit, 'part');
    assert.equal(normalized.current, 2);
    assert.equal(normalized.total, 4);
  });

  it('increments progress and detects completion boundary', () => {
    const step1 = incrementWatchProgress(
      { season: 1, current: 7, total: 8, unit: 'episode' },
      1,
      '2026-04-01T12:00:00.000Z'
    );
    assert.equal(step1.changed, true);
    assert.equal(step1.justCompleted, true);
    assert.equal(step1.next.current, 8);
    assert.equal(step1.next.updatedAt, '2026-04-01T12:00:00.000Z');

    const step2 = incrementWatchProgress(step1.next, 1);
    assert.equal(step2.changed, false);
    assert.equal(step2.justCompleted, false);
    assert.equal(step2.next.current, 8);

    const stepDown = incrementWatchProgress(step1.next, -2);
    assert.equal(stepDown.changed, true);
    assert.equal(stepDown.justCompleted, false);
    assert.equal(stepDown.next.current, 6);
  });

  it('computes percentage safely and formats compact/verbose strings', () => {
    assert.equal(
      computeProgressPercent({ current: 3, total: 12, unit: 'episode' }),
      25
    );
    assert.equal(computeProgressPercent({ current: 5, unit: 'episode' }), null);
    assert.equal(
      formatProgressCompact({ season: 2, current: 5, total: 10, unit: 'episode' }),
      'S2 · E5/10'
    );
    assert.equal(
      formatProgressCompact({ current: 3, total: 4, unit: 'part' }),
      '第 3/4 部'
    );
    assert.equal(
      formatProgressVerbose({ season: 1, current: 8, total: 8, unit: 'episode' }),
      '第 1 季 · 已追完 8 集'
    );
  });
});
