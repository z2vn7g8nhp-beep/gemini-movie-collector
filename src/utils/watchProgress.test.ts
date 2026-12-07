import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeWatchProgress,
  incrementWatchProgress,
  computeProgressPercent,
  formatProgressCompact,
  formatProgressVerbose,
  resolveEpisodeSliderSpec,
  applyEpisodeSliderValue,
  stepSeasonProgress,
  selectSeasonProgress,
  formatEpisodeCounter,
  formatEpisodeAriaValueText,
  computeEpisodeTileToggle,
  resolveEpisodeGemColumns,
  formatFloatingEpisodeLabel,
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

  it('resolves season-episode slider specs with ticks for standard seasons', () => {
    const emptySpec = resolveEpisodeSliderSpec(undefined);
    assert.equal(emptySpec.unit, 'episode');
    assert.equal(emptySpec.season, 1);
    assert.equal(emptySpec.max, 12);
    assert.equal(emptySpec.value, 0);
    assert.equal(emptySpec.tickCount, 12);
    assert.equal(emptySpec.isInitialized, false);

    const activeSpec = resolveEpisodeSliderSpec(
      { season: 2, current: 6, total: 24, unit: 'episode' },
      { draftCurrent: 12 }
    );
    assert.equal(activeSpec.season, 2);
    assert.equal(activeSpec.value, 12);
    assert.equal(activeSpec.percent, 50);
    assert.equal(activeSpec.tickCount, 24);

    const longSpec = resolveEpisodeSliderSpec({
      season: 1,
      current: 15,
      total: 40,
      unit: 'episode',
    });
    assert.equal(longSpec.tickCount, 0);
  });

  it('applies episode drags and steps seasons cleanly', () => {
    const firstDrag = applyEpisodeSliderValue(undefined, 5, {
      season: 1,
      total: 12,
      nowIso: '2026-12-02T10:00:00.000Z',
    });
    assert.equal(firstDrag.changed, true);
    assert.equal(firstDrag.justCompleted, false);
    assert.deepEqual(firstDrag.next, {
      unit: 'episode',
      season: 1,
      current: 5,
      total: 12,
      updatedAt: '2026-12-02T10:00:00.000Z',
    });

    const completed = applyEpisodeSliderValue(firstDrag.next, 12, {
      nowIso: '2026-12-02T10:05:00.000Z',
    });
    assert.equal(completed.changed, true);
    assert.equal(completed.justCompleted, true);
    assert.equal(completed.next.current, 12);

    // Advancing season after completing S1 resets episode to 0 for S2
    const nextSeason = stepSeasonProgress(
      completed.next,
      1,
      1,
      12,
      '2026-12-02T10:10:00.000Z'
    );
    assert.equal(nextSeason.season, 2);
    assert.equal(nextSeason.current, 0);
    assert.equal(nextSeason.total, 12);

    // Stepping season while mid-season keeps current episode
    const midStep = stepSeasonProgress(firstDrag.next, 1);
    assert.equal(midStep.season, 2);
    assert.equal(midStep.current, 5);

    assert.equal(formatEpisodeCounter(4, 12, 'episode'), 'E4/12');
    assert.equal(formatEpisodeCounter(2, 3, 'part'), '2/3部');
    assert.equal(
      formatEpisodeAriaValueText(2, 4, 12, 'episode'),
      '第 2 季 第 4 / 12 集'
    );
  });

  it('auto-populates official per-season episode counts on scrub and season switch', () => {
    const breakingBadSeasons = [
      { season: 1, episodeCount: 7 },
      { season: 2, episodeCount: 13 },
      { season: 5, episodeCount: 16 },
    ];

    const initialSpec = resolveEpisodeSliderSpec(undefined, {
      officialSeasons: breakingBadSeasons,
    });
    assert.equal(initialSpec.season, 1);
    assert.equal(initialSpec.max, 7);
    assert.equal(initialSpec.tickCount, 7);

    const scrubbed = applyEpisodeSliderValue(undefined, 7, {
      officialSeasons: breakingBadSeasons,
      nowIso: '2026-12-02T12:00:00.000Z',
    });
    assert.equal(scrubbed.next.total, 7);
    assert.equal(scrubbed.justCompleted, true);

    const stepped = stepSeasonProgress(
      scrubbed.next,
      1,
      1,
      12,
      '2026-12-02T12:01:00.000Z',
      breakingBadSeasons
    );
    assert.equal(stepped.season, 2);
    assert.equal(stepped.total, 13);
    assert.equal(stepped.current, 0);

    const jumped = selectSeasonProgress(
      stepped,
      5,
      breakingBadSeasons,
      12,
      '2026-12-02T12:02:00.000Z'
    );
    assert.equal(jumped.season, 5);
    assert.equal(jumped.total, 16);
    assert.equal(jumped.current, 0);
  });

  it('toggles episode gems cleanly and formats floating labels', () => {
    assert.equal(computeEpisodeTileToggle(0, 4), 4);
    assert.equal(computeEpisodeTileToggle(4, 4), 3);
    assert.equal(computeEpisodeTileToggle(1, 1), 0);
    assert.equal(computeEpisodeTileToggle(6, 2), 2);

    assert.equal(resolveEpisodeGemColumns(6), 6);
    assert.equal(resolveEpisodeGemColumns(8), 4);
    assert.equal(resolveEpisodeGemColumns(9), 5);
    assert.equal(resolveEpisodeGemColumns(12), 6);

    assert.equal(formatFloatingEpisodeLabel(0, 9, 'episode', false), '未开始');
    assert.equal(formatFloatingEpisodeLabel(3, 9, 'episode', false), '第 3 集');
    assert.equal(
      formatFloatingEpisodeLabel(9, 9, 'episode', true),
      '全 9 集 已追完'
    );
    assert.equal(formatFloatingEpisodeLabel(2, 4, 'part', false), '第 2 部');
  });
});
