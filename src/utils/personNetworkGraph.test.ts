import test from 'node:test';
import assert from 'node:assert/strict';
import type { ArchiveItem } from '../types/archive';
import type { OnlineRelationsResponse } from '../services/archiveApi';
import {
  buildPersonNetworkGraph,
  collectPersonFilmCandidates,
  computePersonNetworkRingRadii,
  filterPersonNetworkGraph,
  getPersonNetworkFocusContext,
  isSamePersonEntity,
  latinPersonNamesMatch,
  resolvePersonNetworkLimits,
} from './personNetworkGraph';

function makeItem(overrides: Partial<ArchiveItem> & Pick<ArchiveItem, 'id' | 'category' | 'title'>): ArchiveItem {
  return {
    accessionNo: 'NO.001',
    summary: '',
    notes: '',
    rating: 5,
    status: 'favorite',
    tags: [],
    relatedIds: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

test('latinPersonNamesMatch handles omitted middle/Cantonese names without false positives', () => {
  assert.equal(latinPersonNamesMatch('Tony Leung', 'Tony Leung Chiu-wai'), true);
  assert.equal(latinPersonNamesMatch('Wong Kar-wai', 'Wong Kar Wai'), true);
  assert.equal(latinPersonNamesMatch('Tony Leung', 'Maggie Cheung'), false);
  assert.equal(latinPersonNamesMatch('Tony', 'Tony Leung'), false);
});

test('isSamePersonEntity excludes center person across Chinese title, English alias, and Wikidata QID', () => {
  const tony = {
    title: '梁朝伟',
    originalTitle: 'Tony Leung Chiu-wai',
    sourceUrl: 'https://www.imdb.com/name/nm0504897/',
  };
  assert.equal(
    isSamePersonEntity(tony, {
      title: '梁朝伟',
      originalTitle: 'Tony Leung',
      sourceUrl: 'https://www.wikidata.org/wiki/Q16766',
    }),
    true
  );
  assert.equal(
    isSamePersonEntity(tony, {
      title: 'Tony Leung',
      sourceUrl: 'https://www.wikidata.org/wiki/Q16766',
    }),
    true
  );
  assert.equal(
    isSamePersonEntity(tony, {
      title: '张曼玉',
      originalTitle: 'Maggie Cheung',
      sourceUrl: 'https://www.wikidata.org/wiki/Q234778',
    }),
    false
  );
});

test('collectPersonFilmCandidates resolves relatedWorkTitle to local IMDb index and merges collected films', () => {
  const tony = makeItem({
    id: 'p-tony',
    category: 'person',
    title: '梁朝伟',
    originalTitle: 'Tony Leung Chiu-wai',
    subtitle: '演员',
    relatedWorkTitle: '花样年华、重庆森林、无间道',
    relatedIds: ['f-mood'],
  });
  const mood = makeItem({
    id: 'f-mood',
    category: 'film',
    title: '花样年华',
    originalTitle: 'In the Mood for Love',
    year: '2000',
    sourceUrl: 'https://www.imdb.com/title/tt0118694/',
    relatedIds: ['p-tony'],
  });

  const candidates = collectPersonFilmCandidates(tony, [tony, mood]);
  assert.equal(candidates.length, 3);

  const moodCand = candidates.find((c) => c.title === '花样年华');
  assert.ok(moodCand);
  assert.equal(moodCand.collected, true);
  assert.equal(moodCand.imdbId, 'tt0118694');

  const chungking = candidates.find((c) => c.title === '重庆森林');
  assert.ok(chungking);
  assert.equal(chungking.collected, false);
  assert.equal(chungking.imdbId, 'tt0109424');
});

test('buildPersonNetworkGraph ranks recurring & famous collaborators ahead of obscure high-QID extras and excludes center person', () => {
  const tony = makeItem({
    id: 'p-tony',
    category: 'person',
    title: '梁朝伟',
    originalTitle: 'Tony Leung Chiu-wai',
    subtitle: '演员',
    relatedWorkTitle: '花样年华、重庆森林',
    relatedIds: ['f-mood'],
  });
  const mood = makeItem({
    id: 'f-mood',
    category: 'film',
    title: '花样年华',
    originalTitle: 'In the Mood for Love',
    year: '2000',
    sourceUrl: 'https://www.imdb.com/title/tt0118694/',
    relatedIds: ['p-tony'],
  });
  const wkw = makeItem({
    id: 'p-wkw',
    category: 'person',
    title: '王家卫',
    originalTitle: 'Wong Kar-wai',
    subtitle: '导演 · 编剧',
    relatedIds: ['f-mood'],
  });

  const moodCredits: OnlineRelationsResponse = {
    films: [],
    characters: [],
    sources: ['维基数据 Wikidata'],
    people: [
      {
        externalId: 'wd-person-Q99999999',
        category: 'person',
        title: 'Obscure Extra',
        subtitle: '演员',
        tags: ['演员'],
        summary: '',
        sourceName: '维基数据 Wikidata',
        sourceUrl: 'https://www.wikidata.org/wiki/Q99999999',
      },
      {
        externalId: 'wd-person-Q16766',
        category: 'person',
        title: '梁朝伟',
        originalTitle: 'Tony Leung',
        subtitle: '饰 周慕云',
        tags: ['演员'],
        summary: '',
        sourceName: '维基数据 Wikidata',
        sourceUrl: 'https://www.wikidata.org/wiki/Q16766',
      },
      {
        externalId: 'wd-person-Q55431',
        category: 'person',
        title: '王家卫',
        originalTitle: 'Wong Kar-wai',
        subtitle: '导演 / 编剧',
        tags: ['导演', '编剧'],
        summary: '',
        sourceName: '维基数据 Wikidata',
        sourceUrl: 'https://www.wikidata.org/wiki/Q55431',
      },
      {
        externalId: 'wd-person-Q234778',
        category: 'person',
        title: '张曼玉',
        originalTitle: 'Maggie Cheung',
        subtitle: '饰 苏丽珍',
        tags: ['演员'],
        summary: '',
        sourceName: '维基数据 Wikidata',
        sourceUrl: 'https://www.wikidata.org/wiki/Q234778',
      },
    ],
  };

  const chungkingCredits: OnlineRelationsResponse = {
    films: [],
    characters: [],
    sources: ['维基数据 Wikidata'],
    people: [
      {
        externalId: 'wd-person-Q16766',
        category: 'person',
        title: '梁朝伟',
        originalTitle: 'Tony Leung',
        subtitle: '饰 编号663',
        tags: ['演员'],
        summary: '',
        sourceName: '维基数据 Wikidata',
        sourceUrl: 'https://www.wikidata.org/wiki/Q16766',
      },
      {
        externalId: 'wd-person-Q55431',
        category: 'person',
        title: '王家卫',
        originalTitle: 'Wong Kar-wai',
        subtitle: '导演 / 编剧',
        tags: ['导演', '编剧'],
        summary: '',
        sourceName: '维基数据 Wikidata',
        sourceUrl: 'https://www.wikidata.org/wiki/Q55431',
      },
      {
        externalId: 'wd-person-Q270772',
        category: 'person',
        title: '王菲',
        originalTitle: 'Faye Wong',
        subtitle: '饰 阿菲',
        tags: ['演员'],
        summary: '',
        sourceName: '维基数据 Wikidata',
        sourceUrl: 'https://www.wikidata.org/wiki/Q270772',
      },
    ],
  };

  const model = buildPersonNetworkGraph({
    person: tony,
    allItems: [tony, mood, wkw],
    creditsByFilmKey: {
      'imdb:tt0118694': moodCredits,
      'imdb:tt0109424': chungkingCredits,
    },
    maxCollaborators: 3,
  });

  // Center person must never appear in collaborator list
  const collabNodes = model.nodes.filter((n) => n.kind === 'collaborator');
  assert.equal(collabNodes.some((n) => n.label === '梁朝伟'), false);

  // Top 3 collaborators must be 王家卫 (2 films + collected + director), 张曼玉, 王菲 — excluding Obscure Extra
  assert.equal(collabNodes.length, 3);
  assert.equal(collabNodes[0].label, '王家卫');
  assert.equal(collabNodes[0].collaborationCount, 2);
  assert.equal(collabNodes[0].closenessTier, 3);
  assert.equal(collabNodes[0].collected, true);
  assert.equal(collabNodes.some((n) => n.label === 'Obscure Extra'), false);

  // Center person's own film credit role should enrich the film node
  const moodNode = model.nodes.find((n) => n.kind === 'film' && n.label === '花样年华');
  assert.ok(moodNode);
  assert.equal(moodNode.roleLabel, '饰 周慕云');

  // Direct close-collaboration chord should exist for 王家卫 (2 shared films)
  const wkwNode = collabNodes[0];
  const directChord = model.edges.find(
    (e) =>
      e.kind === 'collaborated' &&
      e.source === model.centerId &&
      e.target === wkwNode.id
  );
  assert.ok(directChord);
  assert.equal(directChord.label, '合作 2 部');
});

test('filterPersonNetworkGraph handles mode and collected scope cleanly while preserving connectivity', () => {
  const tony = makeItem({
    id: 'p-tony',
    category: 'person',
    title: '梁朝伟',
    relatedWorkTitle: '花样年华、重庆森林',
    relatedIds: ['f-mood'],
  });
  const mood = makeItem({
    id: 'f-mood',
    category: 'film',
    title: '花样年华',
    sourceUrl: 'https://www.imdb.com/title/tt0118694/',
    relatedIds: ['p-tony'],
  });
  const maggie = makeItem({
    id: 'p-maggie',
    category: 'person',
    title: '张曼玉',
    relatedIds: ['f-mood'],
  });

  const full = buildPersonNetworkGraph({
    person: tony,
    allItems: [tony, mood, maggie],
    creditsByFilmKey: {
      'imdb:tt0109424': {
        films: [],
        characters: [],
        sources: ['维基数据 Wikidata'],
        people: [
          {
            externalId: 'wd-person-Q270772',
            category: 'person',
            title: '王菲',
            subtitle: '饰 阿菲',
            tags: ['演员'],
            summary: '',
            sourceName: '维基数据 Wikidata',
            sourceUrl: 'https://www.wikidata.org/wiki/Q270772',
          },
        ],
      },
    },
  });

  const filmsOnly = filterPersonNetworkGraph(full, 'films', 'all');
  assert.equal(filmsOnly.nodes.every((n) => n.kind !== 'collaborator'), true);
  assert.equal(filmsOnly.stats.totalFilms, 2);

  const collabsOnly = filterPersonNetworkGraph(full, 'collaborators', 'all');
  assert.equal(collabsOnly.nodes.every((n) => n.kind !== 'film'), true);
  assert.equal(collabsOnly.stats.totalCollaborators, 2);
  // Every collaborator gets a direct collaborated edge to center
  for (const col of collabsOnly.nodes.filter((n) => n.kind === 'collaborator')) {
    assert.ok(
      collabsOnly.edges.some(
        (e) =>
          e.kind === 'collaborated' &&
          e.source === collabsOnly.centerId &&
          e.target === col.id
      )
    );
  }

  const collectedOnly = filterPersonNetworkGraph(full, 'all', 'collected');
  assert.equal(collectedOnly.stats.totalFilms, 1);
  assert.equal(collectedOnly.stats.totalCollaborators, 1);
  assert.equal(
    collectedOnly.nodes.every((n) => n.collected),
    true
  );
});

test('getPersonNetworkFocusContext highlights direct neighbors and incident edges', () => {
  const tony = makeItem({
    id: 'p-tony',
    category: 'person',
    title: '梁朝伟',
    relatedIds: ['f-mood'],
  });
  const mood = makeItem({
    id: 'f-mood',
    category: 'film',
    title: '花样年华',
    sourceUrl: 'https://www.imdb.com/title/tt0118694/',
    relatedIds: ['p-tony', 'p-wkw'],
  });
  const wkw = makeItem({
    id: 'p-wkw',
    category: 'person',
    title: '王家卫',
    relatedIds: ['f-mood'],
  });

  const model = buildPersonNetworkGraph({
    person: tony,
    allItems: [tony, mood, wkw],
  });
  const filmNode = model.nodes.find((n) => n.kind === 'film')!;
  const ctx = getPersonNetworkFocusContext(model, filmNode.id);

  assert.equal(ctx.focusedNode?.id, filmNode.id);
  assert.equal(ctx.highlightedNodeIds.has(model.centerId), true);
  assert.equal(ctx.highlightedNodeIds.has(filmNode.id), true);
  assert.equal(ctx.connectedNodes.length, 2);
  assert.equal(ctx.highlightedEdgeIds.size, 2);
});

test('resolvePersonNetworkLimits focuses compact mobile graph until expanded', () => {
  assert.deepEqual(
    resolvePersonNetworkLimits({
      compactMobile: true,
      networkExpanded: false,
      modalExpanded: false,
    }),
    { maxFilms: 3, maxCollaborators: 3 }
  );

  assert.deepEqual(
    resolvePersonNetworkLimits({
      compactMobile: true,
      networkExpanded: true,
      modalExpanded: false,
    }),
    { maxFilms: 8, maxCollaborators: 12 }
  );

  assert.deepEqual(
    resolvePersonNetworkLimits({
      compactMobile: false,
      networkExpanded: false,
      modalExpanded: false,
    }),
    { maxFilms: 8, maxCollaborators: 12 }
  );

  assert.deepEqual(
    resolvePersonNetworkLimits({
      compactMobile: true,
      networkExpanded: false,
      modalExpanded: true,
    }),
    { maxFilms: 12, maxCollaborators: 18 }
  );
});

test('computePersonNetworkRingRadii keeps outer orbit inside 370px mobile canvas bounds', () => {
  const mobile = computePersonNetworkRingRadii(338, 300, false);
  assert.ok(mobile.innerRingR < mobile.outerRingR);
  // 338 / 2 = 169; leaving >= 40px horizontal margin for satellite radii + labels
  assert.ok(mobile.outerRingR <= 169 - 40);
  assert.ok(mobile.outerRingR <= 150 - 38);

  const desktop = computePersonNetworkRingRadii(600, 368, false);
  assert.ok(desktop.outerRingR > mobile.outerRingR);
});

