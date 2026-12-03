import { extractImdbIdFromUrl } from './imdbParsers';
import { isLikelyMovieItem } from './relationMatching';
import { normalizeEntityKey } from './wikiCast';

export interface OfficialSeasonInfo {
  season: number;
  episodeCount: number;
  name?: string;
}

export interface OfficialSeriesSeasonsResult {
  seasons: OfficialSeasonInfo[];
  source?: string;
  mediaKind: 'series' | 'movie' | 'unknown';
  fetchedAt: string;
}

export interface SeasonLookupParams {
  title: string;
  originalTitle?: string;
  year?: string;
  subtitle?: string;
  tags?: string[];
  sourceUrl?: string;
  imdbId?: string;
}

const SEASON_CACHE_KEY = 'cinearchive.seriesSeasons.v1';
const SEASON_CACHE_MAX_ENTRIES = 80;
const FOUND_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days for resolved series seasons
const EMPTY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours for movies / unresolved items

interface CachedSeasonEntry {
  key: string;
  updatedAt: number;
  data: OfficialSeriesSeasonsResult;
}

const memorySeasonCache = new Map<string, CachedSeasonEntry>();

/**
 * Parses Cinemeta `/meta/series/{imdbId}.json` payload into official per-season episode counts.
 * Deduplicates `(season, episode)` pairs and excludes season 0 (specials).
 */
export function parseCinemetaSeriesSeasons(
  payload: unknown
): OfficialSeasonInfo[] {
  if (!payload || typeof payload !== 'object') return [];
  const meta = (payload as { meta?: unknown }).meta;
  if (!meta || typeof meta !== 'object') return [];
  const videos = (meta as { videos?: unknown }).videos;
  if (!Array.isArray(videos) || videos.length === 0) return [];

  const episodesBySeason = new Map<number, Set<number>>();
  let fallbackIndex = 0;

  for (const row of videos) {
    if (!row || typeof row !== 'object') continue;
    const rawSeason = Number((row as { season?: unknown }).season);
    if (!Number.isFinite(rawSeason) || rawSeason < 1 || rawSeason > 99) continue;
    const season = Math.floor(rawSeason);

    const rawEp = Number(
      (row as { episode?: unknown; number?: unknown }).episode ??
        (row as { number?: unknown }).number
    );
    const epNum =
      Number.isFinite(rawEp) && rawEp > 0
        ? Math.floor(rawEp)
        : -(++fallbackIndex);

    let set = episodesBySeason.get(season);
    if (!set) {
      set = new Set<number>();
      episodesBySeason.set(season, set);
    }
    set.add(epNum);
  }

  return Array.from(episodesBySeason.entries())
    .filter(([, eps]) => eps.size > 0)
    .sort(([a], [b]) => a - b)
    .map(([season, eps]) => ({
      season,
      episodeCount: eps.size,
    }));
}

/**
 * Parses TVMaze `/shows/{id}/seasons` (with optional `/shows/{id}/episodes` fallback
 * when `episodeOrder` is null for ongoing/older seasons).
 */
export function parseTvMazeSeasons(
  seasonsPayload: unknown,
  episodesPayload?: unknown
): OfficialSeasonInfo[] {
  if (!Array.isArray(seasonsPayload) || seasonsPayload.length === 0) return [];

  const episodeCountsFromList = new Map<number, Set<number>>();
  if (Array.isArray(episodesPayload)) {
    let fallbackIdx = 0;
    for (const ep of episodesPayload) {
      if (!ep || typeof ep !== 'object') continue;
      const rawSeason = Number((ep as { season?: unknown }).season);
      if (!Number.isFinite(rawSeason) || rawSeason < 1 || rawSeason > 99) continue;
      const season = Math.floor(rawSeason);
      const rawNum = Number((ep as { number?: unknown }).number);
      const num =
        Number.isFinite(rawNum) && rawNum > 0
          ? Math.floor(rawNum)
          : -(++fallbackIdx);
      let set = episodeCountsFromList.get(season);
      if (!set) {
        set = new Set<number>();
        episodeCountsFromList.set(season, set);
      }
      set.add(num);
    }
  }

  const bySeason = new Map<number, OfficialSeasonInfo>();
  for (const row of seasonsPayload) {
    if (!row || typeof row !== 'object') continue;
    const rawNumber = Number((row as { number?: unknown }).number);
    if (!Number.isFinite(rawNumber) || rawNumber < 1 || rawNumber > 99) continue;
    const season = Math.floor(rawNumber);

    const rawOrder = Number((row as { episodeOrder?: unknown }).episodeOrder);
    const counted = episodeCountsFromList.get(season)?.size ?? 0;
    const episodeCount =
      Number.isFinite(rawOrder) && rawOrder > 0
        ? Math.floor(rawOrder)
        : counted;

    if (episodeCount <= 0) continue;

    const rawName = (row as { name?: unknown }).name;
    const name =
      typeof rawName === 'string' && rawName.trim() ? rawName.trim() : undefined;

    bySeason.set(season, {
      season,
      episodeCount,
      ...(name ? { name } : {}),
    });
  }

  return Array.from(bySeason.values()).sort((a, b) => a.season - b.season);
}

/**
 * Parses Bangumi `/v0/subjects/{id}` into a season entry when it represents a multi-episode series/anime.
 * Single-episode movies/OVAs (eps <= 1 or theatrical platforms) are excluded.
 */
export function parseBangumiSubjectEpisodes(
  subjectPayload: unknown
): OfficialSeasonInfo[] {
  if (!subjectPayload || typeof subjectPayload !== 'object') return [];
  const obj = subjectPayload as {
    platform?: unknown;
    eps?: unknown;
    total_episodes?: unknown;
  };
  const platform = typeof obj.platform === 'string' ? obj.platform.trim() : '';
  if (/(剧场版|电影|movie)/i.test(platform)) {
    return [];
  }

  const rawEps = Number(obj.eps);
  const rawTotal = Number(obj.total_episodes);
  const episodeCount =
    Number.isFinite(rawEps) && rawEps >= 2
      ? Math.floor(rawEps)
      : Number.isFinite(rawTotal) && rawTotal >= 2
        ? Math.floor(rawTotal)
        : 0;

  if (episodeCount < 2 || episodeCount > 2000) return [];
  return [{ season: 1, episodeCount }];
}

/**
 * Determines whether title-based fallback queries (TVMaze / Bangumi search) should be attempted.
 * Prevents single theatrical movies (e.g. "Thor" / "雷神") from falsely matching unrelated TV series.
 */
export function shouldAttemptTitleSeasonFallback(
  params: SeasonLookupParams & { resolvedMovie?: boolean }
): boolean {
  if (params.resolvedMovie) return false;
  if (
    isLikelyMovieItem({
      tags: params.tags,
      subtitle: params.subtitle,
      sourceUrl: params.sourceUrl,
    })
  ) {
    return false;
  }
  return Boolean(params.title?.trim() || params.originalTitle?.trim());
}

/**
 * Looks up the official episode count for a specific season number.
 */
export function findOfficialSeasonEpisodeCount(
  seasons: OfficialSeasonInfo[] | undefined,
  seasonNumber: number
): number | undefined {
  if (!Array.isArray(seasons) || seasons.length === 0) return undefined;
  const hit = seasons.find((s) => s.season === seasonNumber);
  return hit && hit.episodeCount > 0 ? hit.episodeCount : undefined;
}

export function buildSeasonCacheKey(params: SeasonLookupParams): string {
  const imdb =
    params.imdbId?.trim().toLowerCase() ||
    extractImdbIdFromUrl(params.sourceUrl)?.toLowerCase();
  if (imdb) return `imdb::${imdb}`;
  const bgmMatch = params.sourceUrl
    ? /bgm\.tv\/subject\/(\d+)/i.exec(params.sourceUrl)
    : null;
  if (bgmMatch) return `bgm::${bgmMatch[1]}`;
  const tvmMatch = params.sourceUrl
    ? /tvmaze\.com\/shows\/(\d+)/i.exec(params.sourceUrl)
    : null;
  if (tvmMatch) return `tvm::${tvmMatch[1]}`;
  const titleKey = normalizeEntityKey(params.originalTitle || params.title || '');
  const yearPart = (params.year || '').trim().slice(0, 4);
  return `title::${titleKey}::${yearPart}`;
}

function loadStoredSeasonEntries(): CachedSeasonEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SEASON_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is CachedSeasonEntry =>
        Boolean(entry) &&
        typeof entry.key === 'string' &&
        typeof entry.updatedAt === 'number' &&
        Boolean(entry.data) &&
        Array.isArray(entry.data.seasons)
    );
  } catch {
    return [];
  }
}

function saveStoredSeasonEntries(entries: CachedSeasonEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SEASON_CACHE_KEY,
      JSON.stringify(entries.slice(0, SEASON_CACHE_MAX_ENTRIES))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function readCachedSeasonMetadata(
  params: SeasonLookupParams
): OfficialSeriesSeasonsResult | null {
  const key = buildSeasonCacheKey(params);
  const entry =
    memorySeasonCache.get(key) ||
    loadStoredSeasonEntries().find((row) => row.key === key);
  if (!entry) return null;

  const ttl = entry.data.seasons.length > 0 ? FOUND_TTL_MS : EMPTY_TTL_MS;
  if (Date.now() - entry.updatedAt >= ttl) {
    return null;
  }
  memorySeasonCache.set(key, entry);
  return entry.data;
}

export function writeCachedSeasonMetadata(
  params: SeasonLookupParams,
  data: OfficialSeriesSeasonsResult
): void {
  const key = buildSeasonCacheKey(params);
  const entry: CachedSeasonEntry = {
    key,
    updatedAt: Date.now(),
    data,
  };
  memorySeasonCache.set(key, entry);

  const rest = loadStoredSeasonEntries().filter((e) => e.key !== key);
  saveStoredSeasonEntries([entry, ...rest]);
}
