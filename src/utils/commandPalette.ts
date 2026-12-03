import type { ArchiveItem, CollectorAlbum } from '../types/archive';

export interface CommandPaletteAction {
  id: string;
  label: string;
  subtitle?: string;
  keywords: string[];
  shortcut?: string;
  group: 'action' | 'navigate';
}

export interface CommandPaletteFilterResult {
  matchedItems: ArchiveItem[];
  matchedAlbums: CollectorAlbum[];
  matchedActions: CommandPaletteAction[];
  onlineSearchQuery: string | null;
}

export function filterCommandPaletteEntries(params: {
  query: string;
  items: ArchiveItem[];
  albums: CollectorAlbum[];
  actions: CommandPaletteAction[];
  maxItems?: number;
}): CommandPaletteFilterResult {
  const q = params.query.trim().toLowerCase();
  const maxItems = params.maxItems ?? 6;

  if (!q) {
    return {
      matchedItems: params.items.slice(0, Math.min(4, maxItems)),
      matchedAlbums: params.albums.slice(0, 3),
      matchedActions: params.actions,
      onlineSearchQuery: null,
    };
  }

  const matchedItems = params.items
    .map((item) => {
      const titleLower = item.title.toLowerCase();
      const origLower = (item.originalTitle || '').toLowerCase();
      const hay = [
        item.title,
        item.originalTitle,
        item.subtitle,
        item.accessionNo,
        item.year,
        item.region,
        item.quote,
        item.relatedWorkTitle,
        item.portrayedBy,
        ...item.tags,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (!hay.includes(q)) return null;
      let rank = 1;
      if (titleLower === q || origLower === q) rank = 4;
      else if (titleLower.startsWith(q) || origLower.startsWith(q)) rank = 3;
      else if (titleLower.includes(q) || origLower.includes(q)) rank = 2;
      return { item, rank };
    })
    .filter((entry): entry is { item: ArchiveItem; rank: number } => entry !== null)
    .sort((a, b) => b.rank - a.rank || b.item.rating - a.item.rating)
    .slice(0, maxItems)
    .map((entry) => entry.item);

  const matchedAlbums = params.albums.filter((album) => {
    const hay = [album.name, album.tag, album.description]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });

  const matchedActions = params.actions.filter((act) => {
    const hay = [act.label, act.subtitle, ...act.keywords]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });

  return {
    matchedItems,
    matchedAlbums,
    matchedActions,
    onlineSearchQuery: params.query.trim(),
  };
}
