import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeWatchProgress,
  incrementWatchProgress,
  computeProgressPercent,
  formatProgressCompact,
  formatProgressVerbose,
  resolveProgressSliderSpec,
  applyProgressSliderValue,
  formatProgressSliderReadout,
  formatProgressAriaValueText,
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

  it('drops season when unit is part or chapter and clamps percent to 0..100', () => {
    const partNormalized = normalizeWatchProgress({
      season: 3,
      current: 2,
      total: 4,
      unit: 'part',
    });
    assert.equal(partNormalized.season, undefined);
    assert.equal(partNormalized.unit, 'part');
    assert.equal(partNormalized.current, 2);
    assert.equal(partNormalized.total, 4);

    const chapterNormalized = normalizeWatchProgress({
      season: 2,
      current: 14,
      total: 30,
      unit: 'chapter',
    });
    assert.equal(chapterNormalized.season, undefined);
    assert.equal(chapterNormalized.unit, 'chapter');
    assert.equal(chapterNormalized.current, 14);
    assert.equal(chapterNormalized.total, 30);

    const percentNormalized = normalizeWatchProgress({
      current: 145,
      unit: 'percent',
    });
    assert.deepEqual(percentNormalized, {
      current: 100,
      total: 100,
      unit: 'percent',
    });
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

    const pctStep = incrementWatchProgress(
      { current: 85, total: 100, unit: 'percent' },
      1
    );
    assert.equal(pctStep.next.current, 95);
    assert.equal(pctStep.changed, true);
  });

  it('computes percentage safely and formats compact/verbose strings for all units', () => {
    assert.equal(
      computeProgressPercent({ current: 3, total: 12, unit: 'episode' }),
      25
    );
    assert.equal(computeProgressPercent({ current: 5, unit: 'episode' }), null);
    assert.equal(
      computeProgressPercent({ current: 64, total: 100, unit: 'percent' }),
      64
    );
    assert.equal(
      formatProgressCompact({ season: 2, current: 5, total: 10, unit: 'episode' }),
      'S2 · E5/10'
    );
    assert.equal(
      formatProgressCompact({ current: 3, total: 4, unit: 'part' }),
      '第 3/4 部'
    );
    assert.equal(
      formatProgressCompact({ current: 9, total: 24, unit: 'chapter' }),
      '第 9/24 章'
    );
    assert.equal(
      formatProgressCompact({ current: 48, total: 100, unit: 'percent' }),
      '进度 48%'
    );
    assert.equal(
      formatProgressVerbose({ season: 1, current: 8, total: 8, unit: 'episode' }),
      '第 1 季 · 已追完 8 集'
    );
    assert.equal(
      formatProgressVerbose({ current: 12, total: 12, unit: 'chapter' }),
      '已读完 12 章'
    );
    assert.equal(
      formatProgressVerbose({ current: 42, total: 100, unit: 'percent' }),
      '已观影 / 阅读 42%'
    );
  });

  it('resolves slider specs for uninitialized, bounded, and open-ended progress', () => {
    const emptySpec = resolveProgressSliderSpec(undefined);
    assert.equal(emptySpec.min, 0);
    assert.equal(emptySpec.max, 100);
    assert.equal(emptySpec.value, 0);
    assert.equal(emptySpec.unit, 'percent');
    assert.equal(emptySpec.isInitialized, false);
    assert.equal(emptySpec.isCompleted, false);

    const draftEmptySpec = resolveProgressSliderSpec(undefined, 68);
    assert.equal(draftEmptySpec.value, 68);
    assert.equal(draftEmptySpec.percent, 68);

    const boundedSpec = resolveProgressSliderSpec(
      { season: 1, current: 6, total: 12, unit: 'episode' },
      9
    );
    assert.equal(boundedSpec.max, 12);
    assert.equal(boundedSpec.value, 9);
    assert.equal(boundedSpec.percent, 75);
    assert.equal(boundedSpec.isCompleted, false);

    const openEndedSpec = resolveProgressSliderSpec({
      current: 20,
      unit: 'chapter',
    });
    assert.equal(openEndedSpec.hasExplicitTotal, false);
    assert.equal(openEndedSpec.max, 36);
    assert.equal(openEndedSpec.value, 20);
    assert.equal(openEndedSpec.isCompleted, false);
  });

  it('applies slider drag commits cleanly and formats mobile slider readouts', () => {
    const initCommit = applyProgressSliderValue(
      undefined,
      65,
      '2026-12-02T10:00:00.000Z'
    );
    assert.equal(initCommit.changed, true);
    assert.equal(initCommit.justCompleted, false);
    assert.deepEqual(initCommit.next, {
      current: 65,
      total: 100,
      unit: 'percent',
      updatedAt: '2026-12-02T10:00:00.000Z',
    });

    const epComplete = applyProgressSliderValue(
      { season: 1, current: 5, total: 12, unit: 'episode' },
      12,
      '2026-12-02T11:00:00.000Z'
    );
    assert.equal(epComplete.changed, true);
    assert.equal(epComplete.justCompleted, true);
    assert.equal(epComplete.next.current, 12);
    assert.equal(epComplete.next.season, 1);

    const noOp = applyProgressSliderValue(epComplete.next, 12);
    assert.equal(noOp.changed, false);
    assert.equal(noOp.justCompleted, false);

    assert.equal(formatProgressSliderReadout(undefined, 0), '0%');
    assert.equal(formatProgressSliderReadout(undefined, 70), '70%');
    assert.equal(
      formatProgressSliderReadout(
        { season: 2, current: 4, total: 10, unit: 'episode' },
        7
      ),
      'S2 7/10集'
    );
    assert.equal(
      formatProgressSliderReadout(
        { current: 8, total: 20, unit: 'chapter' },
        15
      ),
      '15/20章'
    );
    assert.equal(
      formatProgressAriaValueText(
        { current: 8, total: 20, unit: 'chapter' },
        10,
        20
      ),
      '已读至第 10 / 20 章（50%）'
    );
  });
});
