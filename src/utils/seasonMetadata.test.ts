import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSeasonCacheKey,
  findOfficialSeasonEpisodeCount,
  parseBangumiSubjectEpisodes,
  parseCinemetaSeriesSeasons,
  parseTvMazeSeasons,
  shouldAttemptTitleSeasonFallback,
} from './seasonMetadata.ts';

test('parseCinemetaSeriesSeasons counts unique episodes per season and excludes season 0 specials', () => {
  const payload = {
    meta: {
      videos: [
        { season: 0, episode: 1 },
        { season: 0, episode: 2 },
        { season: 2, episode: 1 },
        { season: 2, episode: 2 },
        { season: 2, episode: 2 }, // duplicate
        { season: 1, episode: 1 },
        { season: 1, episode: 2 },
        { season: 1, episode: 3 },
      ],
    },
  };

  assert.deepEqual(parseCinemetaSeriesSeasons(payload), [
    { season: 1, episodeCount: 3 },
    { season: 2, episodeCount: 2 },
  ]);
});

test('parseTvMazeSeasons uses episodeOrder and falls back to episodes list when episodeOrder is null', () => {
  const seasons = [
    { number: 1, episodeOrder: 7, name: '' },
    { number: 2, episodeOrder: null, name: 'Second' },
    { number: 0, episodeOrder: 3, name: 'Specials' },
  ];
  const episodes = [
    { season: 2, number: 1 },
    { season: 2, number: 2 },
    { season: 2, number: 3 },
    { season: 2, number: 3 }, // duplicate
  ];

  assert.deepEqual(parseTvMazeSeasons(seasons, episodes), [
    { season: 1, episodeCount: 7 },
    { season: 2, episodeCount: 3, name: 'Second' },
  ]);
});

test('parseBangumiSubjectEpisodes extracts multi-episode anime/series and skips theatrical movies', () => {
  assert.deepEqual(
    parseBangumiSubjectEpisodes({ platform: 'TV', eps: 25, total_episodes: 26 }),
    [{ season: 1, episodeCount: 25 }]
  );
  assert.deepEqual(
    parseBangumiSubjectEpisodes({ platform: 'WEB', eps: 0, total_episodes: 12 }),
    [{ season: 1, episodeCount: 12 }]
  );
  assert.deepEqual(
    parseBangumiSubjectEpisodes({ platform: '剧场版', eps: 1, total_episodes: 1 }),
    []
  );
  assert.deepEqual(
    parseBangumiSubjectEpisodes({ platform: 'TV', eps: 1, total_episodes: 1 }),
    []
  );
});

test('shouldAttemptTitleSeasonFallback blocks theatrical movies from mismatched TV lookups', () => {
  assert.equal(
    shouldAttemptTitleSeasonFallback({
      title: '雷神',
      originalTitle: 'Thor',
      subtitle: '电影 · IMDb 7.0 · 导演 Kenneth Branagh',
      tags: ['电影', '动作'],
    }),
    false
  );

  assert.equal(
    shouldAttemptTitleSeasonFallback({
      title: '雷神',
      originalTitle: 'Thor',
      resolvedMovie: true,
    }),
    false
  );

  assert.equal(
    shouldAttemptTitleSeasonFallback({
      title: '漫长的季节',
      originalTitle: 'The Long Season',
      subtitle: '剧集 · 悬疑 / 剧情',
      tags: ['剧集', '悬疑'],
    }),
    true
  );
});

test('findOfficialSeasonEpisodeCount and buildSeasonCacheKey behave deterministically', () => {
  const seasons = [
    { season: 1, episodeCount: 7 },
    { season: 2, episodeCount: 13 },
  ];
  assert.equal(findOfficialSeasonEpisodeCount(seasons, 1), 7);
  assert.equal(findOfficialSeasonEpisodeCount(seasons, 2), 13);
  assert.equal(findOfficialSeasonEpisodeCount(seasons, 3), undefined);

  assert.equal(
    buildSeasonCacheKey({
      title: '绝命毒师',
      sourceUrl: 'https://www.imdb.com/title/tt0903747/',
    }),
    'imdb::tt0903747'
  );
  assert.equal(
    buildSeasonCacheKey({
      title: '漫长的季节',
      originalTitle: 'The Long Season',
      year: '2023',
    }),
    'title::thelongseason::2023'
  );
});
