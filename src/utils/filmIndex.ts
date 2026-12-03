import labels from '../data/film-labels.json';
import profilesJson from '../data/release-profiles.json';
import type { ArchiveItem, OnlineSearchResult } from '../types/archive';
import { extractImdbIdFromUrl, hasCjkCharacters, parseImdbUrlOrId, rankImdbResults } from './imdbParsers';
import { normalizeEntityKey } from './wikiCast';

// Mainland theatrical titles for entries whose Wikidata label uses the Taiwan release name.
const mainlandTitles: Record<string, string> = {
  tt13623126: '钢铁之心',
  tt1951265: '饥饿游戏3：嘲笑鸟（上）',
  tt1951266: '饥饿游戏3：嘲笑鸟（下）',
  tt10545296: '饥饿游戏：鸣鸟与蛇之歌',
};

interface ReleaseProfile {
  title: string; alias: string; original: string; year: string; kind: string; summary: string; revision: number;
}
const profiles: Record<string, ReleaseProfile> = profilesJson;
const titles = new Map(labels.map(row => [row[0], row]));
for (const [id, p] of Object.entries(profiles)) {
  if (!titles.has(id)) titles.set(id, [id, p.title, p.original, p.year, p.kind]);
}
const records = [...titles.values()].map(([id, label, original, year, kind]) => {
  const profile = profiles[id];
  const title = mainlandTitles[id] || profile?.title || label;
  const originalTitle = original || profile?.original || '';
  return {
    id, title, originalTitle, year: year || profile?.year, kind: kind || profile?.kind,
    keys: [label, title, originalTitle, profile?.alias || '', profile?.original || ''].filter(Boolean).map(normalizeEntityKey),
  };
});
const byId = new Map(records.map(record => [record.id, record]));

function localizedSummary(id: string, summary: string) {
  const profile = profiles[id];
  return profile?.summary && !hasCjkCharacters(summary)
    ? { summary: profile.summary, summaryRevision: profile.revision } : {};
}

export function localizeFilm(item: OnlineSearchResult): OnlineSearchResult {
  const record = byId.get(item.externalId.replace(/^imdb-/, ''));
  if (!record || item.category !== 'film') return item;
  return {
    ...item,
    ...localizedSummary(record.id, item.summary),
    title: record.title,
    originalTitle: item.originalTitle || record.originalTitle || (item.title !== record.title ? item.title : undefined),
    year: item.year || record.year || undefined,
  };
}

// Derive a library view from the exact source ID. Keep the user's stored snapshot intact.
export function localizeArchivedFilm(item: ArchiveItem): ArchiveItem {
  if (item.category !== 'film' || !item.sourceName?.includes('IMDb')) return item;
  const id = extractImdbIdFromUrl(item.sourceUrl);
  const record = id && byId.get(id);
  if (!record) return item;
  const rename = !hasCjkCharacters(item.title) && [record.originalTitle, item.originalTitle]
    .some(original => original && normalizeEntityKey(original) === normalizeEntityKey(item.title));
  return {
    ...item, ...localizedSummary(record.id, item.summary || ''),
    title: rename ? record.title : item.title,
    originalTitle: rename ? item.originalTitle || item.title : item.originalTitle,
  };
}

// Imported archives may have no provider link. Only resolve a unique exact name/year pair.
export function findIndexedFilmId(title: string, originalTitle?: string, year?: string): string | undefined {
  if (!year || !/^\d{4}$/.test(year)) return undefined;
  const names = [title, originalTitle].filter((s): s is string => Boolean(s?.trim()))
    .map(s => s.normalize('NFKC').trim().toLowerCase());
  const matches = records.filter(row => row.year === year && names.every(name =>
    [row.title, row.originalTitle].some(s => s?.normalize('NFKC').trim().toLowerCase() === name)
  ));
  return names.length && matches.length === 1 ? matches[0].id : undefined;
}

export interface IndexedFilmSummary {
  id: string;
  title: string;
  originalTitle?: string;
  year?: string;
  kind?: string;
}

/**
 * Resolves a film title (and optional originalTitle / year) to a local indexed IMDb record
 * for zero-latency credit lookups when building person collaboration networks.
 */
export function findIndexedFilmByTitle(
  title: string,
  originalTitle?: string,
  year?: string
): IndexedFilmSummary | undefined {
  const exactWithYear = findIndexedFilmId(title, originalTitle, year);
  if (exactWithYear) {
    const rec = byId.get(exactWithYear);
    if (rec) {
      return {
        id: rec.id,
        title: rec.title,
        originalTitle: rec.originalTitle || undefined,
        year: rec.year || undefined,
        kind: rec.kind || undefined,
      };
    }
  }

  const candidateKeys = [title, originalTitle]
    .filter((s): s is string => Boolean(s?.trim()))
    .map((s) => normalizeEntityKey(s))
    .filter((k) => k.length >= 2);
  if (candidateKeys.length === 0) return undefined;

  const exactMatches = records.filter((rec) =>
    candidateKeys.some((key) => rec.keys.includes(key))
  );
  if (exactMatches.length === 0) return undefined;

  if (year && /^\d{4}$/.test(year)) {
    const sameYear = exactMatches.find((rec) => rec.year === year);
    if (sameYear) {
      return {
        id: sameYear.id,
        title: sameYear.title,
        originalTitle: sameYear.originalTitle || undefined,
        year: sameYear.year || undefined,
        kind: sameYear.kind || undefined,
      };
    }
    const nearYear = exactMatches.find(
      (rec) => rec.year && Math.abs(Number(rec.year) - Number(year)) <= 1
    );
    if (nearYear) {
      return {
        id: nearYear.id,
        title: nearYear.title,
        originalTitle: nearYear.originalTitle || undefined,
        year: nearYear.year || undefined,
        kind: nearYear.kind || undefined,
      };
    }
  }

  // Prefer movie over series if ambiguous, and prefer records with exact title match
  const primaryKey = candidateKeys[0];
  const ranked = [...exactMatches].sort((a, b) => {
    const aDirect = normalizeEntityKey(a.title) === primaryKey ? 2 : 0;
    const bDirect = normalizeEntityKey(b.title) === primaryKey ? 2 : 0;
    if (bDirect !== aDirect) return bDirect - aDirect;
    const aMovie = a.kind === 'movie' ? 1 : 0;
    const bMovie = b.kind === 'movie' ? 1 : 0;
    if (bMovie !== aMovie) return bMovie - aMovie;
    return Number(b.year || 0) - Number(a.year || 0);
  });

  const best = ranked[0];
  return best
    ? {
        id: best.id,
        title: best.title,
        originalTitle: best.originalTitle || undefined,
        year: best.year || undefined,
        kind: best.kind || undefined,
      }
    : undefined;
}


export function searchFilmIndex(query: string): OnlineSearchResult[] {
  const direct = parseImdbUrlOrId(query);
  const key = normalizeEntityKey(query);
  if (!key) return [];
  const matches = records.filter(record => direct
    ? direct.id === record.id
    : record.keys.some(k => k === key || (key.length >= 2 && k.includes(key))));
  return rankImdbResults(matches.map(record => ({
    externalId: 'imdb-' + record.id,
    category: 'film',
    title: record.title,
    originalTitle: record.originalTitle || undefined,
    year: record.year || undefined,
    subtitle: record.kind === 'series' ? '剧集' : record.kind === 'movie' ? '电影' : undefined,
    sourceName: 'IMDb · 中文片名索引',
    sourceUrl: 'https://www.imdb.com/title/' + record.id + '/',
    summary: '',
    ...localizedSummary(record.id, ''),
    tags: [],
  })), query).slice(0, 12);
}
