import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bookmark,
  Command,
  Compass,
  Globe,
  Image as ImageIcon,
  Layers,
  MonitorPlay,
  Moon,
  Search,
  Sparkles,
  Sun,
  Ticket,
  X,
} from 'lucide-react';
import type { ArchiveItem, CollectorAlbum } from '../types/archive';
import { CATEGORY_LABELS } from '../utils/archive';
import {
  filterCommandPaletteEntries,
  type CommandPaletteAction,
} from '../utils/commandPalette';
import {
  detectDownwardDismiss,
  getMobileQuickActionTiles,
  type TouchPoint,
} from '../utils/touchGestures';
import { ArchivalImage } from './ArchivalImage';

interface CommandPaletteModalProps {
  open: boolean;
  items: ArchiveItem[];
  albums: CollectorAlbum[];
  actions: CommandPaletteAction[];
  spotlightCollapsed?: boolean;
  theme?: 'light' | 'dark';
  onClose: () => void;
  onSelectItem: (item: ArchiveItem) => void;
  onSelectAlbum: (album: CollectorAlbum) => void;
  onRunAction: (actionId: string) => void;
  onOnlineSearch: (query: string) => void;
}

type FlatRow =
  | { kind: 'item'; key: string; item: ArchiveItem }
  | { kind: 'album'; key: string; album: CollectorAlbum }
  | { kind: 'action'; key: string; action: CommandPaletteAction }
  | { kind: 'online'; key: string; query: string };

export function CommandPaletteModal({
  open,
  items,
  albums,
  actions,
  spotlightCollapsed = false,
  theme = 'light',
  onClose,
  onSelectItem,
  onSelectAlbum,
  onRunAction,
  onOnlineSearch,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const sheetDragStartRef = useRef<TouchPoint | null>(null);

  const filtered = useMemo(
    () =>
      filterCommandPaletteEntries({
        query,
        items,
        albums,
        actions,
        maxItems: 6,
      }),
    [query, items, albums, actions]
  );

  const mobileTiles = useMemo(
    () => getMobileQuickActionTiles({ spotlightCollapsed, theme }),
    [spotlightCollapsed, theme]
  );

  const flatRows = useMemo<FlatRow[]>(() => {
    const rows: FlatRow[] = [];
    for (const item of filtered.matchedItems) {
      rows.push({ kind: 'item', key: `item-${item.id}`, item });
    }
    for (const album of filtered.matchedAlbums) {
      rows.push({ kind: 'album', key: `album-${album.id}`, album });
    }
    for (const action of filtered.matchedActions) {
      rows.push({ kind: 'action', key: `action-${action.id}`, action });
    }
    if (filtered.onlineSearchQuery) {
      rows.push({
        kind: 'online',
        key: 'online-search',
        query: filtered.onlineSearchQuery,
      });
    }
    return rows;
  }, [filtered]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    // Avoid popping virtual keyboard immediately on mobile so thumb quick-action tiles stay unobstructed
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      const raf = window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const executeRow = (row: FlatRow) => {
    onClose();
    if (row.kind === 'item') {
      onSelectItem(row.item);
    } else if (row.kind === 'album') {
      onSelectAlbum(row.album);
    } else if (row.kind === 'action') {
      onRunAction(row.action.id);
    } else {
      onOnlineSearch(row.query);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          flatRows.length > 0 ? (prev + 1) % flatRows.length : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          flatRows.length > 0
            ? (prev - 1 + flatRows.length) % flatRows.length
            : 0
        );
      } else if (e.key === 'Enter' && flatRows[activeIndex]) {
        e.preventDefault();
        executeRow(flatRows[activeIndex]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, flatRows, activeIndex, onClose]);

  if (!open) return null;

  let runningIndex = 0;

  const renderTileIcon = (id: string) => {
    switch (id) {
      case 'darkroom':
        return <MonitorPlay className="h-4 w-4 text-[#A67C37] dark:text-[#E4C37A]" />;
      case 'view-poster':
        return <ImageIcon className="h-4 w-4 text-[#B43B2B] dark:text-[#EB7865]" />;
      case 'nav-timeline':
        return <Ticket className="h-4 w-4 text-[#B43B2B] dark:text-[#EB7865]" />;
      case 'nav-profile':
        return <Activity className="h-4 w-4 text-[#467362] dark:text-[#7AB59E]" />;
      case 'toggle-theme':
        return theme === 'dark' ? (
          <Sun className="h-4 w-4 text-[#E4C37A]" />
        ) : (
          <Moon className="h-4 w-4 text-[#4B453E]" />
        );
      default:
        return <Layers className="h-4 w-4 text-[#9B7228] dark:text-[#E4C37A]" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-[#141210]/65 backdrop-blur-[3px] sm:items-start sm:px-4 sm:pt-[10vh]"
      role="dialog"
      aria-modal="true"
      aria-label="快捷指令与检索面板"
      data-testid="command-palette-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[#DDD5C7] bg-[#FFFDF9] pb-[env(safe-area-inset-bottom)] shadow-[0_-18px_48px_-14px_rgba(18,14,10,0.45)] sm:max-h-none sm:max-w-xl sm:rounded-[20px] sm:pb-0 sm:shadow-[0_28px_64px_-20px_rgba(18,14,10,0.48)] dark:border-[#3A332A] dark:bg-[#1B1815]">
        {/* Mobile Pull-to-Dismiss Handle */}
        <div
          className="flex shrink-0 flex-col items-center pt-2.5 pb-1 sm:hidden"
          onTouchStart={(e) => {
            const t = e.touches[0];
            if (t) sheetDragStartRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const start = sheetDragStartRef.current;
            sheetDragStartRef.current = null;
            const t = e.changedTouches[0];
            if (start && t && detectDownwardDismiss(start, { x: t.clientX, y: t.clientY })) {
              onClose();
            }
          }}
        >
          <div className="h-1.5 w-10 rounded-full bg-[#D3CCC0] dark:bg-[#423B33]" />
        </div>

        {/* Search Input Bar */}
        <div className="flex shrink-0 items-center gap-2.5 border-b border-[#EAE3D6] px-4 py-3 sm:gap-3 sm:py-3.5 dark:border-[#2E2923]">
          <Search className="h-4 w-4 shrink-0 text-[#B43B2B] dark:text-[#E27B6A]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜藏品、影单、快捷指令，或联网搜片…"
            data-testid="command-palette-input"
            className="min-w-0 flex-1 bg-transparent text-[16px] text-[#1A1816] placeholder:text-[#9A9287] focus:outline-none sm:text-sm dark:text-[#F3EFE6] dark:placeholder:text-[#7E766B]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="清空搜索词"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#8C857B] hover:bg-[#EFEAE0] hover:text-[#1A1816] dark:hover:bg-[#2A251F] dark:hover:text-[#F3EFE6]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭快捷面板"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#7A7268] hover:bg-[#EFEAE0] hover:text-[#1A1816] sm:hidden dark:text-[#A59D90] dark:hover:bg-[#2A251F] dark:hover:text-[#F3EFE6]"
          >
            <X className="h-4 w-4" />
          </button>
          <kbd className="hidden rounded border border-[#E0D9CC] bg-[#F5F1E9] px-1.5 py-0.5 font-mono text-[10px] text-[#8C857B] dark:border-[#3A332A] dark:bg-[#25211C] dark:text-[#9A9184] sm:inline-block">
            ESC
          </kbd>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:max-h-[60vh] sm:p-2.5">
          {/* Mobile 2x3 One-Tap Quick Action Grid (Shown when query is empty) */}
          {!query.trim() && (
            <div
              data-testid="mobile-quick-action-grid"
              className="mb-3 sm:hidden"
            >
              <div className="px-1 pb-2 text-[10px] font-medium tracking-[0.16em] text-[#8C857B] uppercase dark:text-[#9A9184]">
                一触直达
              </div>
              <div className="grid grid-cols-2 gap-2">
                {mobileTiles.map((tile) => (
                  <button
                    key={tile.id}
                    type="button"
                    data-testid={`mobile-quick-tile-${tile.id}`}
                    onClick={() => {
                      onClose();
                      onRunAction(tile.id);
                    }}
                    className="flex min-h-[58px] items-center gap-2.5 rounded-2xl border border-[#E7E0D3] bg-[#FAF7F1] px-3 py-2.5 text-left transition-colors active:scale-[0.98] active:bg-[#EFEAE0] dark:border-[#312B24] dark:bg-[#231F1B] dark:active:bg-[#2E2923]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-2xs dark:bg-[#171411]">
                      {renderTileIcon(tile.id)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-[#1A1816] dark:text-[#F3EFE6]">
                        {tile.label}
                      </span>
                      <span className="block truncate text-[10px] text-[#8C857B] dark:text-[#9A9184]">
                        {tile.caption}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {filtered.matchedItems.length > 0 && (
            <div className="mb-2">
              <div className="px-2 py-1 text-[10px] font-medium tracking-[0.16em] text-[#8C857B] uppercase dark:text-[#9A9184]">
                馆藏档案
              </div>
              <div className="space-y-0.5">
                {filtered.matchedItems.map((item) => {
                  const idx = runningIndex++;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() =>
                        executeRow({ kind: 'item', key: `item-${item.id}`, item })
                      }
                      className={`flex min-h-[52px] w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors sm:min-h-0 ${
                        isActive
                          ? 'bg-[#F3EDE2] text-[#1A1816] dark:bg-[#28231D] dark:text-[#F3EFE6]'
                          : 'text-[#3A352F] hover:bg-[#F7F3EB] dark:text-[#D5CEC2] dark:hover:bg-[#231F1A]'
                      }`}
                    >
                      <div className="h-10 w-7 shrink-0 overflow-hidden rounded-[6px] border border-[#E5DEC9] dark:border-[#342E27]">
                        <ArchivalImage
                          src={item.coverUrl}
                          alt={item.title}
                          title={item.title}
                          category={item.category}
                          compact
                          className="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-editorial text-sm font-medium text-[#1A1816] dark:text-[#F3EFE6]">
                            {item.title}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-[#8C857B] dark:text-[#9A9184]">
                            {CATEGORY_LABELS[item.category]}
                            {item.year ? ` · ${item.year}` : ''}
                          </span>
                        </div>
                        {(item.subtitle || item.originalTitle) && (
                          <p className="truncate text-[11px] text-[#8C857B] dark:text-[#9A9184]">
                            {item.subtitle || item.originalTitle}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-[#8C857B] dark:text-[#9A9184]">
                        {item.accessionNo}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filtered.matchedAlbums.length > 0 && (
            <div className="mb-2">
              <div className="px-2 py-1 text-[10px] font-medium tracking-[0.16em] text-[#8C857B] uppercase dark:text-[#9A9184]">
                主题影单
              </div>
              <div className="space-y-0.5">
                {filtered.matchedAlbums.map((album) => {
                  const idx = runningIndex++;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={album.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() =>
                        executeRow({
                          kind: 'album',
                          key: `album-${album.id}`,
                          album,
                        })
                      }
                      className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors sm:min-h-0 ${
                        isActive
                          ? 'bg-[#F3EDE2] text-[#1A1816] dark:bg-[#28231D] dark:text-[#F3EFE6]'
                          : 'text-[#3A352F] hover:bg-[#F7F3EB] dark:text-[#D5CEC2] dark:hover:bg-[#231F1A]'
                      }`}
                    >
                      <Bookmark className="h-4 w-4 shrink-0 text-[#C9A45C]" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">
                          {album.name}
                        </div>
                        <div className="truncate text-[11px] text-[#8C857B] dark:text-[#9A9184]">
                          标签 #{album.tag}
                          {album.description ? ` · ${album.description}` : ''}
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#9A9287]" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filtered.matchedActions.length > 0 && (
            <div className="mb-1">
              <div className="px-2 py-1 text-[10px] font-medium tracking-[0.16em] text-[#8C857B] uppercase dark:text-[#9A9184]">
                更多快捷操作与导航
              </div>
              <div className="space-y-0.5">
                {filtered.matchedActions.map((action) => {
                  const idx = runningIndex++;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      data-testid={`command-action-${action.id}`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() =>
                        executeRow({
                          kind: 'action',
                          key: `action-${action.id}`,
                          action,
                        })
                      }
                      className={`flex min-h-[46px] w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors sm:min-h-0 ${
                        isActive
                          ? 'bg-[#F3EDE2] text-[#1A1816] dark:bg-[#28231D] dark:text-[#F3EFE6]'
                          : 'text-[#3A352F] hover:bg-[#F7F3EB] dark:text-[#D5CEC2] dark:hover:bg-[#231F1A]'
                      }`}
                    >
                      {action.group === 'navigate' ? (
                        <Compass className="h-4 w-4 shrink-0 text-[#8C857B] dark:text-[#9A9184]" />
                      ) : (
                        <Sparkles className="h-4 w-4 shrink-0 text-[#B43B2B] dark:text-[#E27B6A]" />
                      )}
                      <div className="min-w-0 flex-1">
                        <span className="text-sm font-medium">{action.label}</span>
                        {action.subtitle && (
                          <span className="ml-2 hidden text-xs text-[#8C857B] sm:inline dark:text-[#9A9184]">
                            {action.subtitle}
                          </span>
                        )}
                      </div>
                      {action.shortcut && (
                        <kbd className="hidden rounded border border-[#E0D9CC] bg-[#F5F1E9] px-1.5 py-0.5 font-mono text-[10px] text-[#7A7369] sm:inline-block dark:border-[#3A332A] dark:bg-[#24201B] dark:text-[#9A9184]">
                          {action.shortcut}
                        </kbd>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filtered.onlineSearchQuery && (
            <div className="mt-2 border-t border-[#EAE3D6] pt-2 dark:border-[#2E2923]">
              {(() => {
                const idx = runningIndex++;
                const isActive = idx === activeIndex;
                return (
                  <button
                    type="button"
                    data-testid="command-online-search-btn"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() =>
                      executeRow({
                        kind: 'online',
                        key: 'online-search',
                        query: filtered.onlineSearchQuery!,
                      })
                    }
                    className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors ${
                      isActive
                        ? 'bg-[#B43B2B]/10 text-[#B43B2B] dark:bg-[#C9A45C]/15 dark:text-[#E8C882]'
                        : 'text-[#4D4740] hover:bg-[#F7F3EB] dark:text-[#D5CEC2] dark:hover:bg-[#231F1A]'
                    }`}
                  >
                    <Globe className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      联网搜片与收录 “{filtered.onlineSearchQuery}”
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                );
              })()}
            </div>
          )}

          {flatRows.length === 0 && (
            <div className="py-10 text-center text-sm text-[#8C857B] dark:text-[#9A9184]">
              没有找到匹配的档案或指令
            </div>
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex shrink-0 items-center justify-between border-t border-[#EAE3D6] bg-[#F9F6F0] px-4 py-2.5 text-[11px] text-[#8C857B] sm:py-2 dark:border-[#2E2923] dark:bg-[#161310] dark:text-[#9A9184]">
          <div className="flex items-center gap-3">
            <span className="sm:hidden">轻点直达 · 下滑收起</span>
            <span className="hidden items-center gap-1 sm:inline-flex">
              <Command className="h-3 w-3" />K 随时呼出
            </span>
            <span className="hidden sm:inline">↑↓ 选择 · Enter 确认</span>
          </div>
          <span className="font-mono tabular-nums">
            {items.length} 件馆藏
          </span>
        </div>
      </div>
    </div>
  );
}
