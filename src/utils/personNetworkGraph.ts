import type { ArchiveItem, OnlineSearchResult } from '../types/archive';
import type { OnlineRelationsResponse } from '../services/archiveApi';
import { discoverMetadataFilmographyLinks } from './filmographyInference';
import { findIndexedFilmByTitle } from './filmIndex';
import { extractImdbIdFromUrl, hasCjkCharacters } from './imdbParsers';
import {
  entityNamesMatch,
  extractEntityNames,
  isExplicitlyLinked,
} from './smartLink';
import { normalizeEntityKey } from './wikiCast';

export type PersonNetworkNodeKind = 'center' | 'film' | 'collaborator';
export type PersonNetworkEdgeKind = 'participated' | 'co_worked' | 'collaborated';
export type PersonNetworkFilterMode = 'all' | 'films' | 'collaborators';
export type PersonNetworkScope = 'all' | 'collected';

export interface PersonFilmCandidate {
  key: string;
  title: string;
  originalTitle?: string;
  year?: string;
  subtitle?: string;
  coverUrl?: string;
  sourceUrl?: string;
  imdbId?: string;
  collected: boolean;
  archiveItem?: ArchiveItem;
  onlineCandidate?: OnlineSearchResult;
  roleLabel?: string;
  priority: number;
}

export interface PersonNetworkNode {
  id: string;
  key: string;
  kind: PersonNetworkNodeKind;
  label: string;
  originalTitle?: string;
  subtitle?: string;
  year?: string;
  coverUrl?: string;
  sourceUrl?: string;
  imdbId?: string;
  collected: boolean;
  archiveItem?: ArchiveItem;
  onlineCandidate?: OnlineSearchResult;
  roleLabel?: string;
  roles: string[];
  collaborationCount: number;
  sharedFilms: string[];
  closenessTier: 1 | 2 | 3;
  score: number;
  radius: number;
  initialX: number;
  initialY: number;
}

export interface PersonNetworkEdge {
  id: string;
  source: string;
  target: string;
  kind: PersonNetworkEdgeKind;
  weight: number;
  label?: string;
  sharedFilms?: string[];
}

export interface PersonNetworkGraphStats {
  totalFilms: number;
  collectedFilms: number;
  totalCollaborators: number;
  collectedCollaborators: number;
  closeCollaborators: number;
  edgeCount: number;
}

export interface PersonNetworkGraphModel {
  centerId: string;
  nodes: PersonNetworkNode[];
  edges: PersonNetworkEdge[];
  stats: PersonNetworkGraphStats;
  filmCandidates: PersonFilmCandidate[];
}

export interface PersonNetworkFocusContext {
  focusedNode: PersonNetworkNode | null;
  highlightedNodeIds: Set<string>;
  highlightedEdgeIds: Set<string>;
  connectedNodes: PersonNetworkNode[];
}

const ROLE_ORDER = ['导演', '编剧', '监制', '制片人', '演员', '主演', '配音'];

function extractCanonicalPersonIds(url?: string): Set<string> {
  const out = new Set<string>();
  if (!url) return out;
  const wd = /wikidata\.org\/wiki\/(Q\d+)/i.exec(url);
  if (wd) out.add(`wd:${wd[1].toUpperCase()}`);
  const nm = /imdb\.com\/name\/(nm\d{5,10})/i.exec(url);
  if (nm) out.add(`imdb:${nm[1].toLowerCase()}`);
  const douban = /douban\.com\/(?:celebrity|personage)\/(\d{5,12})/i.exec(url);
  if (douban) out.add(`douban:${douban[1]}`);
  return out;
}

function extractWikidataNumericId(url?: string, externalId?: string): number | null {
  const fromUrl = url ? /wikidata\.org\/wiki\/Q(\d+)/i.exec(url)?.[1] : undefined;
  const fromExt = externalId ? /^wd-person-Q(\d+)$/i.exec(externalId)?.[1] : undefined;
  const raw = fromUrl || fromExt;
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function tokenizeLatinName(raw?: string): string[] {
  if (!raw || hasCjkCharacters(raw)) return [];
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2);
}

/**
 * Checks whether two Latin person names refer to the same individual even when one
 * omits a middle/cantonese given name (e.g. "Tony Leung" vs "Tony Leung Chiu-wai").
 */
export function latinPersonNamesMatch(a?: string, b?: string): boolean {
  const tokA = tokenizeLatinName(a);
  const tokB = tokenizeLatinName(b);
  if (tokA.length < 2 || tokB.length < 2) return false;
  const shorter = tokA.length <= tokB.length ? tokA : tokB;
  const longerSet = new Set(tokA.length <= tokB.length ? tokB : tokA);
  return shorter.every((token) => longerSet.has(token));
}

export function isSamePersonEntity(
  ref: { title: string; originalTitle?: string; sourceUrl?: string },
  cand: { title: string; originalTitle?: string; sourceUrl?: string }
): boolean {
  const refIds = extractCanonicalPersonIds(ref.sourceUrl);
  const candIds = extractCanonicalPersonIds(cand.sourceUrl);
  for (const id of refIds) {
    if (candIds.has(id)) return true;
  }

  const refNames = [ref.title, ref.originalTitle].filter((s): s is string =>
    Boolean(s?.trim())
  );
  const candNames = [cand.title, cand.originalTitle].filter((s): s is string =>
    Boolean(s?.trim())
  );

  for (const a of refNames) {
    const keyA = normalizeEntityKey(a);
    for (const b of candNames) {
      const keyB = normalizeEntityKey(b);
      if (keyA && keyB && keyA === keyB) return true;
      if (entityNamesMatch(a, b)) return true;
      if (latinPersonNamesMatch(a, b)) return true;
    }
  }
  return false;
}

function isSameFilmEntity(
  a: { title: string; originalTitle?: string; imdbId?: string; sourceUrl?: string },
  b: { title: string; originalTitle?: string; imdbId?: string; sourceUrl?: string }
): boolean {
  const idA = a.imdbId || extractImdbIdFromUrl(a.sourceUrl);
  const idB = b.imdbId || extractImdbIdFromUrl(b.sourceUrl);
  if (idA && idB && idA === idB) return true;

  const namesA = [a.title, a.originalTitle].filter((s): s is string =>
    Boolean(s?.trim())
  );
  const namesB = [b.title, b.originalTitle].filter((s): s is string =>
    Boolean(s?.trim())
  );
  for (const na of namesA) {
    const ka = normalizeEntityKey(na);
    for (const nb of namesB) {
      const kb = normalizeEntityKey(nb);
      if (ka && kb && ka === kb) return true;
      if (entityNamesMatch(na, nb)) return true;
    }
  }
  return false;
}

function inferPersonFilmRole(person: ArchiveItem, filmTitle?: string): string {
  const sub = person.subtitle || '';
  const roles: string[] = [];
  if (/导演|编导|监督/.test(sub)) roles.push('导演');
  if (/编剧|脚本/.test(sub)) roles.push('编剧');
  if (/监制|制片/.test(sub)) roles.push('制片');
  if (/演员|主演|配音|声优/.test(sub)) roles.push('参演');
  if (roles.length > 0) return roles.slice(0, 2).join(' / ');
  return filmTitle ? '参与作品' : '主创';
}

function extractCreditRoles(candidate: OnlineSearchResult): string[] {
  const roles = new Set<string>();
  for (const tag of candidate.tags || []) {
    const cleaned = tag.trim();
    if (ROLE_ORDER.includes(cleaned)) roles.add(cleaned);
  }
  const sub = candidate.subtitle || '';
  if (/导演/.test(sub)) roles.add('导演');
  if (/编剧/.test(sub)) roles.add('编剧');
  if (/监制/.test(sub)) roles.add('监制');
  if (/制片/.test(sub)) roles.add('制片人');
  if (/饰\s*[^/·]+/.test(sub) || /演员|主演/.test(sub)) roles.add('演员');
  return Array.from(roles).sort(
    (a, b) =>
      (ROLE_ORDER.indexOf(a) === -1 ? 99 : ROLE_ORDER.indexOf(a)) -
      (ROLE_ORDER.indexOf(b) === -1 ? 99 : ROLE_ORDER.indexOf(b))
  );
}

function extractArchivePersonRoles(item: ArchiveItem): string[] {
  const roles = new Set<string>();
  const combined = `${item.subtitle || ''} ${(item.tags || []).join(' ')}`;
  if (/导演|编导/.test(combined)) roles.add('导演');
  if (/编剧/.test(combined)) roles.add('编剧');
  if (/监制/.test(combined)) roles.add('监制');
  if (/制片/.test(combined)) roles.add('制片人');
  if (/演员|主演/.test(combined)) roles.add('演员');
  if (/配音|声优/.test(combined)) roles.add('配音');
  return Array.from(roles);
}

function cleanRoleSnippet(subtitle?: string): string | undefined {
  if (!subtitle) return undefined;
  const trimmed = subtitle.trim();
  if (!trimmed) return undefined;
  const charMatch = /饰\s*([^/·|]+)/.exec(trimmed);
  if (charMatch?.[1]?.trim()) {
    return `饰 ${charMatch[1].trim()}`;
  }
  return trimmed.length > 26 ? `${trimmed.slice(0, 25)}…` : trimmed;
}

function makeFilmKey(imdbId: string | undefined, archiveId: string | undefined, title: string): string {
  if (imdbId) return `imdb:${imdbId.toLowerCase()}`;
  if (archiveId) return `item:${archiveId}`;
  return `title:${normalizeEntityKey(title) || title.trim().toLowerCase()}`;
}

function splitRelatedWorkTitles(raw?: string): string[] {
  if (!raw) return [];
  const parts = raw
    .split(/[,，、/／;；\n|]+/)
    .map((s) => s.replace(/^[《「『"'\s]+|[》」』"'\s]+$/g, '').trim())
    .filter((s) => s.length >= 2);
  return Array.from(new Set(parts));
}

/**
 * Extracts deduplicated film candidates associated with `person`, fusing:
 * 1) explicitly linked collected films,
 * 2) metadata-inferred collected films,
 * 3) online relation films (`onlineRelations.films`),
 * 4) `person.relatedWorkTitle` titles (resolved against local IMDb index when possible).
 */
export function collectPersonFilmCandidates(
  person: ArchiveItem,
  allItems: ArchiveItem[],
  onlineRelations?: OnlineRelationsResponse | null
): PersonFilmCandidate[] {
  const collectedFilms = allItems.filter((it) => it.category === 'film');
  const inferredEdges = discoverMetadataFilmographyLinks(allItems);
  const inferredFilmById = new Map<
    string,
    { roleLabel: string; characterName?: string }
  >();
  for (const edge of inferredEdges) {
    const otherId =
      edge.sourceId === person.id
        ? edge.targetId
        : edge.targetId === person.id
          ? edge.sourceId
          : null;
    if (!otherId) continue;
    const targetFilm = collectedFilms.find((f) => f.id === otherId);
    if (!targetFilm) continue;
    const roleLabel = edge.roleCharacterName
      ? `饰 ${edge.roleCharacterName}`
      : edge.roleType === 'directs'
        ? '导演'
        : edge.roleType === 'writes'
          ? '编剧'
          : '参演';
    inferredFilmById.set(targetFilm.id, {
      roleLabel,
      characterName: edge.roleCharacterName,
    });
  }

  const candidates: PersonFilmCandidate[] = [];

  const upsertCandidate = (incoming: Omit<PersonFilmCandidate, 'key'>) => {
    const resolvedImdbId =
      incoming.imdbId ||
      extractImdbIdFromUrl(incoming.sourceUrl) ||
      findIndexedFilmByTitle(
        incoming.title,
        incoming.originalTitle,
        incoming.year
      )?.id;

    const existing = candidates.find((c) =>
      isSameFilmEntity(c, { ...incoming, imdbId: resolvedImdbId })
    );

    if (existing) {
      if (!existing.collected && incoming.collected) {
        existing.collected = true;
        existing.archiveItem = incoming.archiveItem;
      }
      if (!existing.imdbId && resolvedImdbId) {
        existing.imdbId = resolvedImdbId;
        existing.key = makeFilmKey(resolvedImdbId, existing.archiveItem?.id, existing.title);
      }
      if (!existing.coverUrl && incoming.coverUrl) existing.coverUrl = incoming.coverUrl;
      if (!existing.year && incoming.year) existing.year = incoming.year;
      if (!existing.originalTitle && incoming.originalTitle) {
        existing.originalTitle = incoming.originalTitle;
      }
      if (!existing.sourceUrl && incoming.sourceUrl) {
        existing.sourceUrl = incoming.sourceUrl;
      }
      if (!existing.onlineCandidate && incoming.onlineCandidate) {
        existing.onlineCandidate = incoming.onlineCandidate;
      }
      if (
        (!existing.roleLabel || existing.roleLabel === '参与作品' || existing.roleLabel === '参演') &&
        incoming.roleLabel
      ) {
        existing.roleLabel = incoming.roleLabel;
      }
      existing.priority = Math.max(existing.priority, incoming.priority);
      return;
    }

    const key = makeFilmKey(resolvedImdbId, incoming.archiveItem?.id, incoming.title);
    candidates.push({
      ...incoming,
      imdbId: resolvedImdbId,
      key,
    });
  };

  // 1. Explicitly linked collected films
  for (const film of collectedFilms) {
    if (!isExplicitlyLinked(person, film)) continue;
    const indexed =
      extractImdbIdFromUrl(film.sourceUrl) ||
      findIndexedFilmByTitle(film.title, film.originalTitle, film.year)?.id;
    upsertCandidate({
      title: film.title,
      originalTitle: film.originalTitle,
      year: film.year,
      subtitle: film.subtitle,
      coverUrl: film.coverUrl,
      sourceUrl: film.sourceUrl,
      imdbId: indexed,
      collected: true,
      archiveItem: film,
      roleLabel: inferredFilmById.get(film.id)?.roleLabel || inferPersonFilmRole(person, film.title),
      priority: 120 + (film.rating || 0) * 3,
    });
  }

  // 2. Metadata-inferred collected films (including character-bridged films)
  for (const film of collectedFilms) {
    const inferred = inferredFilmById.get(film.id);
    if (!inferred) continue;
    const indexed =
      extractImdbIdFromUrl(film.sourceUrl) ||
      findIndexedFilmByTitle(film.title, film.originalTitle, film.year)?.id;
    upsertCandidate({
      title: film.title,
      originalTitle: film.originalTitle,
      year: film.year,
      subtitle: film.subtitle,
      coverUrl: film.coverUrl,
      sourceUrl: film.sourceUrl,
      imdbId: indexed,
      collected: true,
      archiveItem: film,
      roleLabel: inferred.roleLabel,
      priority: 105 + (film.rating || 0) * 2,
    });
  }

  // 3. Online relation films from person's live/cached filmography
  for (let idx = 0; idx < (onlineRelations?.films || []).length; idx += 1) {
    const onlineFilm = onlineRelations!.films[idx];
    const imdbId =
      extractImdbIdFromUrl(onlineFilm.sourceUrl) ||
      findIndexedFilmByTitle(
        onlineFilm.title,
        onlineFilm.originalTitle,
        onlineFilm.year
      )?.id;
    const matchedCollected = collectedFilms.find((f) =>
      isSameFilmEntity(f, {
        title: onlineFilm.title,
        originalTitle: onlineFilm.originalTitle,
        sourceUrl: onlineFilm.sourceUrl,
        imdbId,
      })
    );
    upsertCandidate({
      title: matchedCollected?.title || onlineFilm.title,
      originalTitle: matchedCollected?.originalTitle || onlineFilm.originalTitle,
      year: matchedCollected?.year || onlineFilm.year,
      subtitle: matchedCollected?.subtitle || onlineFilm.subtitle,
      coverUrl: matchedCollected?.coverUrl || onlineFilm.coverUrl,
      sourceUrl: matchedCollected?.sourceUrl || onlineFilm.sourceUrl,
      imdbId,
      collected: Boolean(matchedCollected),
      archiveItem: matchedCollected,
      onlineCandidate: onlineFilm,
      roleLabel: cleanRoleSnippet(onlineFilm.subtitle) || inferPersonFilmRole(person, onlineFilm.title),
      priority: (matchedCollected ? 112 : 76) - Math.min(idx, 20),
    });
  }

  // 4. `person.relatedWorkTitle` representative works (enables immediate credit enrichment!)
  const repTitles = splitRelatedWorkTitles(person.relatedWorkTitle);
  for (let idx = 0; idx < repTitles.length; idx += 1) {
    const workTitle = repTitles[idx];
    const indexed = findIndexedFilmByTitle(workTitle);
    const matchedCollected = collectedFilms.find((f) =>
      isSameFilmEntity(f, {
        title: indexed?.title || workTitle,
        originalTitle: indexed?.originalTitle,
        imdbId: indexed?.id,
      })
    );
    const resolvedTitle = matchedCollected?.title || indexed?.title || workTitle;
    const syntheticOnline: OnlineSearchResult | undefined = matchedCollected
      ? undefined
      : {
          externalId: indexed
            ? `imdb-${indexed.id}`
            : `work-${normalizeEntityKey(resolvedTitle) || idx}`,
          category: 'film',
          title: resolvedTitle,
          originalTitle: indexed?.originalTitle,
          year: indexed?.year,
          subtitle: indexed?.kind === 'series' ? '剧集' : '代表作品',
          summary: `${person.title}参与的代表影视作品《${resolvedTitle}》。`,
          sourceName: indexed ? 'IMDb · 中文片名索引' : '影人代表作索引',
          sourceUrl: indexed
            ? `https://www.imdb.com/title/${indexed.id}/`
            : undefined,
          tags: [indexed?.kind === 'series' ? '剧集' : '电影'],
        };

    upsertCandidate({
      title: resolvedTitle,
      originalTitle: matchedCollected?.originalTitle || indexed?.originalTitle,
      year: matchedCollected?.year || indexed?.year,
      subtitle: matchedCollected?.subtitle || syntheticOnline?.subtitle,
      coverUrl: matchedCollected?.coverUrl,
      sourceUrl: matchedCollected?.sourceUrl || syntheticOnline?.sourceUrl,
      imdbId: indexed?.id,
      collected: Boolean(matchedCollected),
      archiveItem: matchedCollected,
      onlineCandidate: syntheticOnline,
      roleLabel: inferPersonFilmRole(person, resolvedTitle),
      priority: (matchedCollected ? 108 : indexed ? 84 : 62) - idx * 2,
    });
  }

  return candidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return Number(b.year || 0) - Number(a.year || 0);
  });
}

interface CollaboratorAccumulator {
  key: string;
  label: string;
  originalTitle?: string;
  subtitle?: string;
  coverUrl?: string;
  sourceUrl?: string;
  collected: boolean;
  archiveItem?: ArchiveItem;
  onlineCandidate?: OnlineSearchResult;
  explicitlyLinked: boolean;
  roles: Set<string>;
  roleSnippets: string[];
  sharedFilmKeys: Set<string>;
  sharedFilmTitles: string[];
  wikidataQNum: number | null;
}

export interface BuildPersonNetworkOptions {
  person: ArchiveItem;
  allItems: ArchiveItem[];
  onlineRelations?: OnlineRelationsResponse | null;
  creditsByFilmKey?: Record<string, OnlineRelationsResponse | null | undefined>;
  maxFilms?: number;
  maxCollaborators?: number;
}

/**
 * Pure builder for the Person Dynamic Relation Network Graph (D3.js data model).
 * Produces the center person node, participated film nodes, ranked close-collaborator nodes,
 * and weighted bipartite + direct close-collaboration edges.
 */
export function buildPersonNetworkGraph(
  options: BuildPersonNetworkOptions
): PersonNetworkGraphModel {
  const {
    person,
    allItems,
    onlineRelations,
    creditsByFilmKey = {},
    maxFilms = 8,
    maxCollaborators = 12,
  } = options;

  const centerId = `center:${person.id}`;
  const allFilmCandidates = collectPersonFilmCandidates(
    person,
    allItems,
    onlineRelations
  );
  const selectedFilms = allFilmCandidates.slice(0, maxFilms);
  const selectedFilmByKey = new Map(selectedFilms.map((f) => [f.key, f]));

  const collectedPeople = allItems.filter(
    (it) => it.category === 'person' && it.id !== person.id && !isSamePersonEntity(person, it)
  );
  const inferredEdges = discoverMetadataFilmographyLinks(allItems);

  const collabs: CollaboratorAccumulator[] = [];

  const findExistingCollab = (probe: {
    title: string;
    originalTitle?: string;
    sourceUrl?: string;
    archiveId?: string;
  }): CollaboratorAccumulator | undefined => {
    if (probe.archiveId) {
      const byArchive = collabs.find((c) => c.archiveItem?.id === probe.archiveId);
      if (byArchive) return byArchive;
    }
    return collabs.find((c) =>
      isSamePersonEntity(
        { title: c.label, originalTitle: c.originalTitle, sourceUrl: c.sourceUrl },
        probe
      )
    );
  };

  const upsertCollaborator = (input: {
    title: string;
    originalTitle?: string;
    subtitle?: string;
    coverUrl?: string;
    sourceUrl?: string;
    archiveItem?: ArchiveItem;
    onlineCandidate?: OnlineSearchResult;
    explicitlyLinked?: boolean;
    roles?: string[];
    roleSnippet?: string;
    sharedFilmKey?: string;
    sharedFilmTitle?: string;
  }) => {
    if (isSamePersonEntity(person, input)) return;

    const matchedArchive =
      input.archiveItem ||
      collectedPeople.find((p) => isSamePersonEntity(p, input));

    const existing = findExistingCollab({
      title: matchedArchive?.title || input.title,
      originalTitle: matchedArchive?.originalTitle || input.originalTitle,
      sourceUrl: matchedArchive?.sourceUrl || input.sourceUrl,
      archiveId: matchedArchive?.id,
    });

    const qNum = extractWikidataNumericId(
      input.sourceUrl || matchedArchive?.sourceUrl,
      input.onlineCandidate?.externalId
    );

    if (existing) {
      if (!existing.collected && matchedArchive) {
        existing.collected = true;
        existing.archiveItem = matchedArchive;
        existing.label = matchedArchive.title;
        existing.originalTitle = matchedArchive.originalTitle || existing.originalTitle;
        existing.coverUrl = matchedArchive.coverUrl || existing.coverUrl;
        existing.sourceUrl = matchedArchive.sourceUrl || existing.sourceUrl;
      } else {
        // Prefer Chinese localized label when available
        if (!hasCjkCharacters(existing.label) && hasCjkCharacters(input.title)) {
          existing.originalTitle ||= existing.label;
          existing.label = input.title;
        }
        if (!existing.originalTitle && input.originalTitle) {
          existing.originalTitle = input.originalTitle;
        }
        if (!existing.coverUrl && input.coverUrl) existing.coverUrl = input.coverUrl;
        if (!existing.sourceUrl && input.sourceUrl) existing.sourceUrl = input.sourceUrl;
      }
      if (!existing.onlineCandidate && input.onlineCandidate) {
        existing.onlineCandidate = input.onlineCandidate;
      }
      if (input.explicitlyLinked) existing.explicitlyLinked = true;
      for (const r of input.roles || []) existing.roles.add(r);
      if (input.roleSnippet && !existing.roleSnippets.includes(input.roleSnippet)) {
        existing.roleSnippets.push(input.roleSnippet);
      }
      if (input.sharedFilmKey && !existing.sharedFilmKeys.has(input.sharedFilmKey)) {
        existing.sharedFilmKeys.add(input.sharedFilmKey);
        if (input.sharedFilmTitle && !existing.sharedFilmTitles.includes(input.sharedFilmTitle)) {
          existing.sharedFilmTitles.push(input.sharedFilmTitle);
        }
      }
      if (qNum !== null && (existing.wikidataQNum === null || qNum < existing.wikidataQNum)) {
        existing.wikidataQNum = qNum;
      }
      return;
    }

    const displayTitle = matchedArchive?.title || input.title;
    const key = matchedArchive
      ? `item:${matchedArchive.id}`
      : qNum !== null
        ? `wd:Q${qNum}`
        : `name:${normalizeEntityKey(displayTitle) || displayTitle.toLowerCase()}`;

    const roleSet = new Set<string>([
      ...(input.roles || []),
      ...(matchedArchive ? extractArchivePersonRoles(matchedArchive) : []),
    ]);

    collabs.push({
      key,
      label: displayTitle,
      originalTitle: matchedArchive?.originalTitle || input.originalTitle,
      subtitle: matchedArchive?.subtitle || input.subtitle,
      coverUrl: matchedArchive?.coverUrl || input.coverUrl,
      sourceUrl: matchedArchive?.sourceUrl || input.sourceUrl,
      collected: Boolean(matchedArchive),
      archiveItem: matchedArchive,
      onlineCandidate: input.onlineCandidate,
      explicitlyLinked: Boolean(
        input.explicitlyLinked || (matchedArchive && isExplicitlyLinked(person, matchedArchive))
      ),
      roles: roleSet,
      roleSnippets: input.roleSnippet ? [input.roleSnippet] : [],
      sharedFilmKeys: input.sharedFilmKey ? new Set([input.sharedFilmKey]) : new Set(),
      sharedFilmTitles: input.sharedFilmTitle ? [input.sharedFilmTitle] : [],
      wikidataQNum: qNum,
    });
  };

  // A. Collected people directly linked or sharing collected films with `person`
  for (const other of collectedPeople) {
    const directLinked = isExplicitlyLinked(person, other);
    if (directLinked) {
      upsertCollaborator({
        title: other.title,
        originalTitle: other.originalTitle,
        subtitle: other.subtitle,
        coverUrl: other.coverUrl,
        sourceUrl: other.sourceUrl,
        archiveItem: other,
        explicitlyLinked: true,
        roles: extractArchivePersonRoles(other),
      });
    }

    // Check shared collected films (both explicit & inferred)
    for (const filmCand of allFilmCandidates) {
      if (!filmCand.archiveItem) continue;
      const filmItem = filmCand.archiveItem;
      const otherLinkedToFilm =
        isExplicitlyLinked(other, filmItem) ||
        inferredEdges.some(
          (e) =>
            (e.sourceId === other.id && e.targetId === filmItem.id) ||
            (e.targetId === other.id && e.sourceId === filmItem.id)
        );
      if (otherLinkedToFilm) {
        upsertCollaborator({
          title: other.title,
          originalTitle: other.originalTitle,
          subtitle: other.subtitle,
          coverUrl: other.coverUrl,
          sourceUrl: other.sourceUrl,
          archiveItem: other,
          explicitlyLinked: directLinked,
          roles: extractArchivePersonRoles(other),
          sharedFilmKey: filmCand.key,
          sharedFilmTitle: filmCand.title,
        });
      }
    }
  }

  // B. Metadata-inferred co-stars in collection (e.g. sharing relatedWorkTitle)
  for (const edge of inferredEdges) {
    if (edge.roleType !== 'co_stars') continue;
    const otherId =
      edge.sourceId === person.id
        ? edge.targetId
        : edge.targetId === person.id
          ? edge.sourceId
          : null;
    if (!otherId) continue;
    const other = collectedPeople.find((p) => p.id === otherId);
    if (!other) continue;
    const bridgeFilm = edge.bridgeTitle
      ? allFilmCandidates.find((f) =>
          isSameFilmEntity(f, { title: edge.bridgeTitle! })
        )
      : undefined;
    upsertCollaborator({
      title: other.title,
      originalTitle: other.originalTitle,
      subtitle: other.subtitle,
      coverUrl: other.coverUrl,
      sourceUrl: other.sourceUrl,
      archiveItem: other,
      roles: extractArchivePersonRoles(other),
      sharedFilmKey: bridgeFilm?.key,
      sharedFilmTitle: bridgeFilm?.title || edge.bridgeTitle,
    });
  }

  // C. Film credit shards & cached film cast/crew across candidate films
  for (const filmCand of allFilmCandidates) {
    const bundle = creditsByFilmKey[filmCand.key];
    if (!bundle || !bundle.people?.length) continue;

    for (const creditPerson of bundle.people) {
      // If this credit entry IS the center person, enrich the film's roleLabel!
      if (isSamePersonEntity(person, creditPerson)) {
        const snippet = cleanRoleSnippet(creditPerson.subtitle);
        if (snippet) {
          filmCand.roleLabel = snippet;
        }
        continue;
      }

      const roles = extractCreditRoles(creditPerson);
      upsertCollaborator({
        title: creditPerson.title,
        originalTitle: creditPerson.originalTitle,
        subtitle: creditPerson.subtitle,
        coverUrl: creditPerson.coverUrl,
        sourceUrl: creditPerson.sourceUrl,
        onlineCandidate: {
          ...creditPerson,
          relatedWorkTitle: creditPerson.relatedWorkTitle || filmCand.title,
        },
        roles,
        roleSnippet: cleanRoleSnippet(creditPerson.subtitle),
        sharedFilmKey: filmCand.key,
        sharedFilmTitle: filmCand.title,
      });
    }
  }

  // Score & rank collaborators so famous / recurring / collected / key-creative partners come first
  const scoredCollabs = collabs
    .map((c) => {
      const collabCount = Math.max(c.sharedFilmKeys.size, c.sharedFilmTitles.length);
      const isDirectorOrWriter = c.roles.has('导演') || c.roles.has('编剧');
      const hasNamedChar = c.roleSnippets.some((s) => s.startsWith('饰 '));
      const cjkBonus = hasCjkCharacters(c.label) ? 18 : 0;
      const coverBonus = c.coverUrl ? 14 : 0;
      const qBonus =
        c.wikidataQNum === null
          ? 0
          : c.wikidataQNum < 100_000
            ? 30
            : c.wikidataQNum < 500_000
              ? 22
              : c.wikidataQNum < 2_000_000
                ? 14
                : c.wikidataQNum < 10_000_000
                  ? 6
                  : 0;

      const score =
        (c.collected ? 125 : 0) +
        Math.min(collabCount, 6) * 90 +
        (c.explicitlyLinked ? 48 : 0) +
        (isDirectorOrWriter ? 34 : 0) +
        (hasNamedChar ? 20 : 0) +
        cjkBonus +
        coverBonus +
        qBonus;

      const closenessTier: 1 | 2 | 3 =
        collabCount >= 2 || (c.explicitlyLinked && collabCount >= 1)
          ? 3
          : c.collected || isDirectorOrWriter || c.explicitlyLinked
            ? 2
            : 1;

      return { ...c, collabCount, score, closenessTier };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.label.localeCompare(b.label, 'zh-CN');
    });

  const selectedCollabs = scoredCollabs.slice(0, maxCollaborators);

  // Build deterministic initial layout coordinates (Center at 0,0; Inner ring = Films; Outer ring = Collaborators)
  const nodes: PersonNetworkNode[] = [];
  const edges: PersonNetworkEdge[] = [];
  const edgeIds = new Set<string>();

  const pushEdge = (edge: PersonNetworkEdge) => {
    if (edgeIds.has(edge.id)) return;
    edgeIds.add(edge.id);
    edges.push(edge);
  };

  nodes.push({
    id: centerId,
    key: `person:${person.id}`,
    kind: 'center',
    label: person.title,
    originalTitle: person.originalTitle,
    subtitle: person.subtitle || (person.region ? `${person.region}影人` : '影人档案'),
    year: person.year,
    coverUrl: person.coverUrl,
    sourceUrl: person.sourceUrl,
    collected: true,
    archiveItem: person,
    roles: extractArchivePersonRoles(person),
    collaborationCount: selectedCollabs.length,
    sharedFilms: selectedFilms.map((f) => f.title),
    closenessTier: 3,
    score: 999,
    radius: 27,
    initialX: 0,
    initialY: 0,
  });

  // Count how many selected collaborators touch each film
  const filmCollabCount = new Map<string, number>();
  for (const col of selectedCollabs) {
    for (const fk of col.sharedFilmKeys) {
      if (selectedFilmByKey.has(fk)) {
        filmCollabCount.set(fk, (filmCollabCount.get(fk) || 0) + 1);
      }
    }
  }

  const filmAngleByKey = new Map<string, number>();
  const filmRingRadius = selectedFilms.length <= 4 ? 102 : 114;

  selectedFilms.forEach((film, idx) => {
    const angle =
      -Math.PI / 2 + (idx / Math.max(selectedFilms.length, 1)) * Math.PI * 2;
    filmAngleByKey.set(film.key, angle);
    const touchedCollabs = filmCollabCount.get(film.key) || 0;
    const nodeId = `film:${film.key}`;
    nodes.push({
      id: nodeId,
      key: film.key,
      kind: 'film',
      label: film.title,
      originalTitle: film.originalTitle,
      subtitle: film.subtitle,
      year: film.year,
      coverUrl: film.coverUrl,
      sourceUrl: film.sourceUrl,
      imdbId: film.imdbId,
      collected: film.collected,
      archiveItem: film.archiveItem,
      onlineCandidate: film.onlineCandidate,
      roleLabel: film.roleLabel,
      roles: film.roleLabel ? [film.roleLabel] : [],
      collaborationCount: touchedCollabs,
      sharedFilms: [film.title],
      closenessTier: film.collected ? 3 : touchedCollabs >= 2 ? 2 : 1,
      score: film.priority,
      radius: film.collected ? 20 : 17,
      initialX: Math.cos(angle) * filmRingRadius,
      initialY: Math.sin(angle) * filmRingRadius,
    });

    pushEdge({
      id: `edge:${centerId}->${nodeId}`,
      source: centerId,
      target: nodeId,
      kind: 'participated',
      weight: film.collected ? 2.4 : 1.6,
      label: film.roleLabel || '参与作品',
    });
  });

  // Position collaborators near the angular average of their shared films on the outer orbit
  selectedCollabs.forEach((col, idx) => {
    const nodeId = `collab:${col.key}`;
    const matchedFilmKeys = Array.from(col.sharedFilmKeys).filter((fk) =>
      selectedFilmByKey.has(fk)
    );

    let angle =
      -Math.PI / 2 +
      ((idx + 0.5) / Math.max(selectedCollabs.length, 1)) * Math.PI * 2;
    if (matchedFilmKeys.length > 0) {
      let sx = 0;
      let sy = 0;
      for (const fk of matchedFilmKeys) {
        const a = filmAngleByKey.get(fk) ?? 0;
        sx += Math.cos(a);
        sy += Math.sin(a);
      }
      if (Math.hypot(sx, sy) > 0.05) {
        // Small deterministic angular fan-out so co-stars of the same film don't overlap
        const fanOffset = ((idx % 5) - 2) * 0.16;
        angle = Math.atan2(sy, sx) + fanOffset;
      }
    }

    const orbitRadius =
      col.closenessTier === 3 ? 168 : col.closenessTier === 2 ? 196 : 214;
    const roleList = Array.from(col.roles);
    const primaryRoleLabel =
      roleList.length > 0
        ? roleList.slice(0, 2).join(' · ')
        : col.roleSnippets[0] || col.subtitle || '合作影人';

    const radius =
      col.closenessTier === 3
        ? Math.min(22, 18 + Math.min(col.collabCount, 3))
        : col.collected
          ? 18
          : 15;

    nodes.push({
      id: nodeId,
      key: col.key,
      kind: 'collaborator',
      label: col.label,
      originalTitle: col.originalTitle,
      subtitle: col.subtitle,
      coverUrl: col.coverUrl,
      sourceUrl: col.sourceUrl,
      collected: col.collected,
      archiveItem: col.archiveItem,
      onlineCandidate: col.onlineCandidate,
      roleLabel: primaryRoleLabel,
      roles: roleList,
      collaborationCount: Math.max(col.collabCount, col.explicitlyLinked ? 1 : 0),
      sharedFilms: col.sharedFilmTitles,
      closenessTier: col.closenessTier,
      score: col.score,
      radius,
      initialX: Math.cos(angle) * orbitRadius,
      initialY: Math.sin(angle) * orbitRadius,
    });

    // Bipartite edges: collaborator <-> displayed shared films
    for (const fk of matchedFilmKeys) {
      const filmNodeId = `film:${fk}`;
      const filmObj = selectedFilmByKey.get(fk);
      pushEdge({
        id: `edge:${nodeId}->${filmNodeId}`,
        source: nodeId,
        target: filmNodeId,
        kind: 'co_worked',
        weight: col.closenessTier === 3 ? 1.8 : 1.15,
        label: filmObj ? `共创《${filmObj.title}》` : '共同参与',
      });
    }

    // Direct close-collaboration chord to center when recurring (2+ films), explicitly linked,
    // or when no shared film is currently displayed as a bridge node.
    if (
      col.collabCount >= 2 ||
      col.explicitlyLinked ||
      matchedFilmKeys.length === 0
    ) {
      const sharedCount = Math.max(col.collabCount, 1);
      pushEdge({
        id: `edge:${centerId}->${nodeId}`,
        source: centerId,
        target: nodeId,
        kind: 'collaborated',
        weight: Math.min(4.2, 1.5 + sharedCount * 0.75),
        label:
          col.collabCount >= 2
            ? `合作 ${col.collabCount} 部`
            : col.sharedFilmTitles[0]
              ? `合作《${col.sharedFilmTitles[0]}》`
              : '关联影人',
        sharedFilms: col.sharedFilmTitles,
      });
    }
  });

  const filmNodes = nodes.filter((n) => n.kind === 'film');
  const collabNodes = nodes.filter((n) => n.kind === 'collaborator');

  return {
    centerId,
    nodes,
    edges,
    stats: {
      totalFilms: filmNodes.length,
      collectedFilms: filmNodes.filter((n) => n.collected).length,
      totalCollaborators: collabNodes.length,
      collectedCollaborators: collabNodes.filter((n) => n.collected).length,
      closeCollaborators: collabNodes.filter((n) => n.closenessTier === 3).length,
      edgeCount: edges.length,
    },
    filmCandidates: allFilmCandidates,
  };
}

/**
 * Filters a built PersonNetworkGraphModel by view mode (`all` | `films` | `collaborators`)
 * and scope (`all` | `collected`). In `collaborators` mode, synthesizes direct weighted
 * `collaborated` edges so every visible collaborator orbits the center person cleanly.
 */
export function filterPersonNetworkGraph(
  model: PersonNetworkGraphModel,
  mode: PersonNetworkFilterMode,
  scope: PersonNetworkScope
): PersonNetworkGraphModel {
  const keptNodes = model.nodes.filter((node) => {
    if (node.kind === 'center') return true;
    if (scope === 'collected' && !node.collected) return false;
    if (mode === 'films') return node.kind === 'film';
    if (mode === 'collaborators') return node.kind === 'collaborator';
    return true;
  });

  const keptIds = new Set(keptNodes.map((n) => n.id));
  const keptEdges: PersonNetworkEdge[] = [];
  const edgeIds = new Set<string>();

  for (const edge of model.edges) {
    if (!keptIds.has(edge.source) || !keptIds.has(edge.target)) continue;
    if (mode === 'films' && edge.kind !== 'participated') continue;
    if (mode === 'collaborators' && edge.kind !== 'collaborated') continue;
    edgeIds.add(edge.id);
    keptEdges.push(edge);
  }

  // Ensure every collaborator stays directly connected to center when films are hidden
  // or when a collaborator's only bridging film was filtered out by `collected` scope.
  for (const node of keptNodes) {
    if (node.kind !== 'collaborator') continue;
    const hasAnyIncidentEdge = keptEdges.some(
      (e) => e.source === node.id || e.target === node.id
    );
    if (!hasAnyIncidentEdge) {
      const directId = `edge:${model.centerId}->${node.id}`;
      if (!edgeIds.has(directId)) {
        edgeIds.add(directId);
        const count = Math.max(node.collaborationCount, 1);
        keptEdges.push({
          id: directId,
          source: model.centerId,
          target: node.id,
          kind: 'collaborated',
          weight: Math.min(4.2, 1.3 + count * 0.7),
          label:
            node.collaborationCount >= 2
              ? `合作 ${node.collaborationCount} 部`
              : node.sharedFilms[0]
                ? `合作《${node.sharedFilms[0]}》`
                : '合作影人',
          sharedFilms: node.sharedFilms,
        });
      }
    }
  }

  const filmNodes = keptNodes.filter((n) => n.kind === 'film');
  const collabNodes = keptNodes.filter((n) => n.kind === 'collaborator');

  return {
    ...model,
    nodes: keptNodes,
    edges: keptEdges,
    stats: {
      totalFilms: filmNodes.length,
      collectedFilms: filmNodes.filter((n) => n.collected).length,
      totalCollaborators: collabNodes.length,
      collectedCollaborators: collabNodes.filter((n) => n.collected).length,
      closeCollaborators: collabNodes.filter((n) => n.closenessTier === 3).length,
      edgeCount: keptEdges.length,
    },
  };
}

/**
 * Computes direct neighborhood highlighting for hover/selection states.
 */
export function getPersonNetworkFocusContext(
  model: PersonNetworkGraphModel,
  focusedNodeId: string | null
): PersonNetworkFocusContext {
  if (!focusedNodeId) {
    return {
      focusedNode: null,
      highlightedNodeIds: new Set(),
      highlightedEdgeIds: new Set(),
      connectedNodes: [],
    };
  }

  const nodeById = new Map(model.nodes.map((n) => [n.id, n]));
  const focusedNode = nodeById.get(focusedNodeId) || null;
  if (!focusedNode) {
    return {
      focusedNode: null,
      highlightedNodeIds: new Set(),
      highlightedEdgeIds: new Set(),
      connectedNodes: [],
    };
  }

  const highlightedNodeIds = new Set<string>([focusedNode.id]);
  const highlightedEdgeIds = new Set<string>();
  const connectedNodes: PersonNetworkNode[] = [];
  const seenConnected = new Set<string>([focusedNode.id]);

  for (const edge of model.edges) {
    if (edge.source === focusedNode.id || edge.target === focusedNode.id) {
      highlightedEdgeIds.add(edge.id);
      const otherId = edge.source === focusedNode.id ? edge.target : edge.source;
      highlightedNodeIds.add(otherId);
      if (!seenConnected.has(otherId)) {
        seenConnected.add(otherId);
        const other = nodeById.get(otherId);
        if (other) connectedNodes.push(other);
      }
    }
  }

  return {
    focusedNode,
    highlightedNodeIds,
    highlightedEdgeIds,
    connectedNodes,
  };
}

export interface PersonNetworkDensityLimits {
  maxFilms: number;
  maxCollaborators: number;
}

/**
 * Resolves how many satellite film and collaborator nodes to include in the
 * person network graph. On mobile compact mode, defaults to the center person
 * plus the most relevant few items until the user explicitly taps "展开".
 */
export function resolvePersonNetworkLimits(params: {
  compactMobile: boolean;
  networkExpanded: boolean;
  modalExpanded: boolean;
}): PersonNetworkDensityLimits {
  const { compactMobile, networkExpanded, modalExpanded } = params;
  if (modalExpanded) {
    return { maxFilms: 12, maxCollaborators: 18 };
  }
  if (compactMobile && !networkExpanded) {
    return { maxFilms: 3, maxCollaborators: 3 };
  }
  return { maxFilms: 8, maxCollaborators: 12 };
}

export interface PersonNetworkRingRadii {
  scaleFactor: number;
  innerRingR: number;
  outerRingR: number;
  maxSafeR: number;
}

/**
 * Computes viewport-safe orbital radii so narrow mobile viewports (e.g. 370px)
 * never clip satellite nodes or labels outside the SVG canvas bounds.
 */
export function computePersonNetworkRingRadii(
  width: number,
  height: number,
  expanded: boolean
): PersonNetworkRingRadii {
  const halfW = width / 2;
  const halfH = height / 2;
  const isNarrow = !expanded && width < 440;

  if (isNarrow) {
    const maxSafeR = Math.max(74, Math.min(halfW - 34, halfH - 44));
    const innerRingR = Math.round(maxSafeR * 0.64);
    const outerRingR = Math.round(maxSafeR * 0.98);
    const scaleFactor = Math.min(0.92, maxSafeR / 160);
    return { scaleFactor, innerRingR, outerRingR, maxSafeR };
  }

  const scaleFactor = expanded
    ? Math.min(1.18, Math.min(width, height) / 480)
    : Math.min(1, Math.min(width, height) / 420);
  const innerRingR = Math.round(104 * scaleFactor);
  const outerRingR = Math.round(182 * scaleFactor);
  const maxSafeR = Math.max(outerRingR, Math.min(halfW - 36, halfH - 36));
  return { scaleFactor, innerRingR, outerRingR, maxSafeR };
}

