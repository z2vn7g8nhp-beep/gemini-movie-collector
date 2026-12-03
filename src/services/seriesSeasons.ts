import { extractImdbIdFromUrl } from '../utils/imdbParsers.ts';
import {
  isLikelyMovieItem,
  matchBangumiSubjectCandidate,
  matchTvmazeShowCandidate,
} from '../utils/relationMatching.ts';
import {
  parseBangumiSubjectEpisodes,
  parseCinemetaSeriesSeasons,
  parseTvMazeSeasons,
  shouldAttemptTitleSeasonFallback,
  type OfficialSeasonInfo,
  type OfficialSeriesSeasonsResult,
  type SeasonLookupParams,
} from '../utils/seasonMetadata.ts';

const SERVER_HEADERS: Record<string, string> = {
  'User-Agent': 'CineArchive/1.0 (+https://cinearchive.local)',
  Accept: 'application/json',
};

async function fetchJsonSafe<T>(
  url: string,
  options: {
    timeoutMs?: number;
    signal?: AbortSignal;
    isServer?: boolean;
  } = {}
): Promise<T | null> {
  const timeoutMs = options.timeoutMs ?? 4500;
  const controller = new AbortController();
  const externalSignal = options.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) return null;
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      ...(options.isServer ? { headers: SERVER_HEADERS } : {}),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

async function fetchTvMazeSeasonsByShowId(
  showId: number,
  isServer: boolean,
  signal?: AbortSignal
): Promise<OfficialSeasonInfo[]> {
  const seasonsJson = await fetchJsonSafe<Array<Record<string, unknown>>>(
    `https://api.tvmaze.com/shows/${showId}/seasons`,
    { timeoutMs: 4200, signal, isServer }
  );
  if (!Array.isArray(seasonsJson) || seasonsJson.length === 0) return [];

  const needsEpisodesFallback = seasonsJson.some(
    (s) =>
      typeof s?.number === 'number' &&
      s.number >= 1 &&
      (!s.episodeOrder || Number(s.episodeOrder) <= 0)
  );

  if (!needsEpisodesFallback) {
    return parseTvMazeSeasons(seasonsJson);
  }

  const episodesJson = await fetchJsonSafe<Array<Record<string, unknown>>>(
    `https://api.tvmaze.com/shows/${showId}/episodes`,
    { timeoutMs: 4500, signal, isServer }
  );
  return parseTvMazeSeasons(seasonsJson, episodesJson);
}

/**
 * Resolves official per-season episode counts from public no-key catalogs:
 * 1. Cinemeta (IMDb series catalog)
 * 2. TVMaze (IMDb lookup or strict title+year search)
 * 3. Bangumi (subject ID or strict title+year search for anime/CJK series)
 *
 * Strictly guards against false matches on theatrical movies.
 */
export async function fetchOfficialSeriesSeasons(
  params: SeasonLookupParams & {
    mode?: 'server' | 'browser';
    signal?: AbortSignal;
  }
): Promise<OfficialSeriesSeasonsResult> {
  const isServer = params.mode === 'server';
  const fetchedAt = new Date().toISOString();
  const signal = params.signal;

  const imdbId =
    params.imdbId?.trim() || extractImdbIdFromUrl(params.sourceUrl) || undefined;
  const tvmMatch = params.sourceUrl
    ? /tvmaze\.com\/shows\/(\d+)/i.exec(params.sourceUrl)
    : null;
  const bgmMatch = params.sourceUrl
    ? /bgm\.tv\/subject\/(\d+)/i.exec(params.sourceUrl)
    : null;

  // 0. Direct TVMaze show URL
  if (tvmMatch && !signal?.aborted) {
    const seasons = await fetchTvMazeSeasonsByShowId(
      Number(tvmMatch[1]),
      isServer,
      signal
    );
    if (seasons.length > 0) {
      return {
        seasons,
        source: 'TVMaze',
        mediaKind: 'series',
        fetchedAt,
      };
    }
  }

  let resolvedMovie = false;

  // 1. IMDb-linked lookup: Cinemeta series + TVMaze IMDb lookup
  if (imdbId && /^tt\d{5,}$/i.test(imdbId) && !signal?.aborted) {
    const cinemetaSeries = await fetchJsonSafe<Record<string, unknown>>(
      `https://v3-cinemeta.strem.io/meta/series/${encodeURIComponent(imdbId)}.json`,
      { timeoutMs: 4200, signal, isServer }
    );
    const cinemetaSeasons = parseCinemetaSeriesSeasons(cinemetaSeries);
    if (cinemetaSeasons.length > 0) {
      return {
        seasons: cinemetaSeasons,
        source: 'IMDb',
        mediaKind: 'series',
        fetchedAt,
      };
    }

    if (!signal?.aborted) {
      const tvmShow = await fetchJsonSafe<{ id?: number }>(
        `https://api.tvmaze.com/lookup/shows?imdb=${encodeURIComponent(imdbId)}`,
        { timeoutMs: 4200, signal, isServer }
      );
      if (tvmShow?.id) {
        const tvmSeasons = await fetchTvMazeSeasonsByShowId(
          tvmShow.id,
          isServer,
          signal
        );
        if (tvmSeasons.length > 0) {
          return {
            seasons: tvmSeasons,
            source: 'TVMaze',
            mediaKind: 'series',
            fetchedAt,
          };
        }
      }
    }

    // Confirm whether this IMDb ID is a theatrical movie so we don't fall back to title search
    if (!signal?.aborted) {
      const cinemetaMovie = await fetchJsonSafe<{
        meta?: { type?: string; id?: string };
      }>(
        `https://v3-cinemeta.strem.io/meta/movie/${encodeURIComponent(imdbId)}.json`,
        { timeoutMs: 3200, signal, isServer }
      );
      if (cinemetaMovie?.meta?.type === 'movie' || cinemetaMovie?.meta?.id) {
        resolvedMovie = true;
      }
    }
  }

  // 2. Direct Bangumi subject URL
  if (bgmMatch && !resolvedMovie && !signal?.aborted) {
    const bgmSubject = await fetchJsonSafe<Record<string, unknown>>(
      `https://api.bgm.tv/v0/subjects/${bgmMatch[1]}`,
      { timeoutMs: 4200, signal, isServer }
    );
    const bgmSeasons = parseBangumiSubjectEpisodes(bgmSubject);
    if (bgmSeasons.length > 0) {
      return {
        seasons: bgmSeasons,
        source: 'Bangumi',
        mediaKind: 'series',
        fetchedAt,
      };
    }
  }

  // 3. Strict title-based fallback for non-movie items without IMDb/TVMaze hits
  if (
    !signal?.aborted &&
    shouldAttemptTitleSeasonFallback({ ...params, resolvedMovie })
  ) {
    const queryCandidates = Array.from(
      new Set(
        [params.originalTitle, params.title]
          .map((q) => (typeof q === 'string' ? q.trim() : ''))
          .filter(Boolean)
      )
    ).slice(0, 2);

    // 3a. TVMaze strict title+year lookup (works well for Western + Chinese dramas with English titles)
    for (const q of queryCandidates) {
      if (signal?.aborted) break;
      const searchRows = await fetchJsonSafe<
        Array<{ show?: { id?: number; name?: string; premiered?: string | null } }>
      >(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`, {
        timeoutMs: 3800,
        signal,
        isServer,
      });
      const matchedShow = matchTvmazeShowCandidate(
        (searchRows || []).map((r) => r.show),
        {
          titles: [params.title, params.originalTitle],
          year: params.year,
          isMovie: false,
        }
      );
      if (matchedShow?.id) {
        const tvmSeasons = await fetchTvMazeSeasonsByShowId(
          matchedShow.id,
          isServer,
          signal
        );
        if (tvmSeasons.length > 0) {
          return {
            seasons: tvmSeasons,
            source: 'TVMaze',
            mediaKind: 'series',
            fetchedAt,
          };
        }
      }
    }

    // 3b. Bangumi strict title+year lookup (anime & CJK series)
    const isAnimeHint = /(动画|动漫|番剧|anime)/i.test(
      `${params.subtitle || ''} ${(params.tags || []).join(' ')}`
    );
    for (const q of queryCandidates) {
      if (signal?.aborted) break;
      const typesToTry = isAnimeHint ? [2, 6] : [6, 2];
      for (const subjectType of typesToTry) {
        if (signal?.aborted) break;
        const legacy = await fetchJsonSafe<{
          list?: Array<{
            id?: number;
            type?: number;
            name?: string;
            name_cn?: string;
            air_date?: string;
          }>;
        }>(
          `https://api.bgm.tv/search/subject/${encodeURIComponent(q)}?type=${subjectType}&responseGroup=small`,
          { timeoutMs: 3600, signal, isServer }
        );
        const candidates = (legacy?.list || [])
          .filter((r): r is Required<Pick<typeof r, 'id'>> & typeof r => typeof r.id === 'number')
          .map((r) => ({
            id: r.id,
            type: typeof r.type === 'number' ? r.type : subjectType,
            name: r.name,
            name_cn: r.name_cn,
            date: r.air_date,
          }));
        const matchedId = matchBangumiSubjectCandidate(candidates, {
          title: params.title,
          originalTitle: params.originalTitle,
          year: params.year,
          isAnimeHint,
        });
        if (matchedId) {
          const detail = await fetchJsonSafe<Record<string, unknown>>(
            `https://api.bgm.tv/v0/subjects/${matchedId}`,
            { timeoutMs: 4000, signal, isServer }
          );
          const bgmSeasons = parseBangumiSubjectEpisodes(detail);
          if (bgmSeasons.length > 0) {
            return {
              seasons: bgmSeasons,
              source: 'Bangumi',
              mediaKind: 'series',
              fetchedAt,
            };
          }
        }
      }
    }
  }

  return {
    seasons: [],
    mediaKind:
      resolvedMovie ||
      isLikelyMovieItem({
        tags: params.tags,
        subtitle: params.subtitle,
        sourceUrl: params.sourceUrl,
      })
        ? 'movie'
        : 'unknown',
    fetchedAt,
  };
}
