import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Command,
  Compass,
  Dices,
  Grid3x3,
  Image,
  LayoutGrid,
  List,
  MonitorPlay,
  Quote,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { AlbumCuratorModal } from './components/AlbumCuratorModal';
import { ArchiveGrid, type ArchiveViewMode } from './components/ArchiveGrid';
import { BatchActionBar } from './components/BatchActionBar';
import { CollectibleCardModal } from './components/CollectibleCardModal';
import { CollectorSpotlightRail } from './components/CollectorSpotlightRail';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { CuratedCardDecks } from './components/CuratedCardDecks';
import { DailyCheckInBanner } from './components/DailyCheckInBanner';
import { DarkroomExhibitionModal } from './components/DarkroomExhibitionModal';
import { DetailDrawer } from './components/DetailDrawer';
import { GlobalRelationMapModal } from './components/GlobalRelationMapModal';
import { ManualCreateView } from './components/ManualCreateView';
import { MobileNavBar, AppTopBar, type AppTab } from './components/MobileNavBar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PostCollectLinkSheet } from './components/PostCollectLinkSheet';
import { PosterWallExportModal } from './components/PosterWallExportModal';
import { ProfileBackupView } from './components/ProfileBackupView';
import { QuotesWallModal } from './components/QuotesWallModal';
import {
  RandomEncounterModal,
  type EncounterMode,
} from './components/RandomEncounterModal';
import { SearchTabView } from './components/SearchTabView';
import { ShowcaseCustomizerModal } from './components/ShowcaseCustomizerModal';
import { ThemedAlbumsSection } from './components/ThemedAlbumsSection';
import { TimelineMemoriesView } from './components/TimelineMemoriesView';
import { detectRuntimeMode, getRuntimeModeSync } from './services/archiveApi';
import type {
  ArchiveCategory,
  ArchiveDraftInput,
  ArchiveItem,
  CollectionStatus,
  CollectorAlbum,
  CollectorState,
  CompletenessFilterOption,
  DecadeFilterOption,
  OnlineSearchResult,
  RatingBucketFilterOption,
  ShowcaseConfig,
  SortOption,
} from './types/archive';
import {
  computeArchiveStats,
  filterAndSortItems,
  findExistingItemByTitle,
  nextAccessionNo,
} from './utils/archive';
import type { CuratedDeckId } from './utils/cardSystem';
import { formatCoverUrlForMode, type RuntimeMode } from './utils/runtimeEnv';
import {
  findRecommendedUnlinkedItems,
  type LinkRecommendation,
} from './utils/smartLink';
import { computeBatchLinkItems } from './utils/filmographyInference';
import {
  computeCheckInStreak,
  computeCollectorStamps,
  formatLocalDateKey,
  pickRandomEncounterItem,
  recordCheckIn,
  resolveAlbumItems,
} from './utils/collector';
import {
  applyBatchAddToAlbum,
  applyBatchStatusUpdate,
  applyBatchTagAdd,
  DECADE_FILTER_OPTIONS,
  extractRegionRegistry,
} from './utils/curation';
import {
  evaluateDailyCheckInReminder,
  getBrowserNotificationPermission,
  loadCheckInReminderPrefs,
  msUntilNextLocalMidnight,
  saveCheckInReminderPrefs,
  sendBrowserCheckInNotification,
  type BrowserNotificationPermissionState,
  type CheckInReminderPrefs,
} from './utils/checkInReminder';
import {
  computeCinemaMedals,
  detectNewOrUpgradedMedals,
  type MedalTier,
} from './utils/medals';
import { localizeArchivedFilm } from './utils/filmIndex';
import { collectTagRegistry } from './utils/tags';
import {
  loadPersistedUiState,
  savePersistedUiState,
} from './utils/relationsCache';
import {
  countActiveLibraryFilters,
  getAdjacentArchiveItem,
} from './utils/uiHelpers';
import {
  buildCrossJumpLibraryState,
  type CrossJumpLibraryState,
} from './utils/drawerNavigation';
import { buildQuickStatusNotice } from './utils/quickStatusMenu';
import {
  DEFAULT_SHOWCASE_CONFIG,
  normalizeShowcaseConfig,
  resolvePrimaryShowcase,
} from './utils/showcase';
import {
  applyThemeToDocument,
  loadSavedTheme,
  saveThemePreference,
  toggleThemeMode,
  type ThemeMode,
} from './utils/theme';
import {
  applyItemPatch,
  pruneDeletedItemReferences,
  serializeClearablePatch,
  shouldAcceptMutationResponse,
} from './utils/interactionHelpers';
import type { CommandPaletteAction } from './utils/commandPalette';
import {
  formatProgressCompact,
  incrementWatchProgress,
} from './utils/watchProgress';
import { resolveInitialSpotlightCollapsed } from './utils/touchGestures';

const LOCAL_STORAGE_KEY = 'cinearchive.collection.v2';
const COLLECTOR_STORAGE_KEY = 'cinearchive.collector.v1';
const VIEW_MODE_STORAGE_KEY = 'cinearchive.viewMode.v1';
const SPOTLIGHT_COLLAPSED_KEY = 'cinearchive.spotlightCollapsed.v1';

function loadViewMode(): ArchiveViewMode {
  try {
    const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (saved === 'list' || saved === 'poster') return saved;
    return 'grid';
  } catch {
    return 'grid';
  }
}

function loadSpotlightCollapsed(): boolean {
  try {
    const saved = window.localStorage.getItem(SPOTLIGHT_COLLAPSED_KEY);
    const isMobile =
      typeof window !== 'undefined' && window.innerWidth < 768;
    return resolveInitialSpotlightCollapsed(saved, isMobile);
  } catch {
    return false;
  }
}

const EMPTY_COLLECTOR: CollectorState = {
  checkInDates: [],
  albums: [],
};

function loadLocalFallback(): ArchiveItem[] | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return (parsed as ArchiveItem[]).filter(
      (item) => typeof item?.id === 'string' && !item.id.startsWith('seed-')
    );
  } catch {
    return null;
  }
}

function saveLocalFallback(items: ArchiveItem[]): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function loadLocalCollector(): CollectorState {
  try {
    const raw = window.localStorage.getItem(COLLECTOR_STORAGE_KEY);
    if (!raw) return EMPTY_COLLECTOR;
    const parsed = JSON.parse(raw) as Partial<CollectorState>;
    return {
      checkInDates: Array.isArray(parsed?.checkInDates)
        ? parsed.checkInDates
        : [],
      albums: Array.isArray(parsed?.albums) ? parsed.albums : [],
      ...(parsed?.showcase
        ? { showcase: normalizeShowcaseConfig(parsed.showcase) }
        : {}),
    };
  } catch {
    return EMPTY_COLLECTOR;
  }
}

function saveLocalCollector(state: CollectorState): void {
  try {
    window.localStorage.setItem(COLLECTOR_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

const LIBRARY_CATS: Array<{ id: 'all' | ArchiveCategory; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'film', label: '影视' },
  { id: 'person', label: '影人' },
  { id: 'character', label: '角色' },
];

export default function App() {
  const initialLocalItemsRef = useRef<ArchiveItem[] | null>(null);
  if (initialLocalItemsRef.current === null) {
    initialLocalItemsRef.current = loadLocalFallback() ?? [];
  }
  const initialLocalCollectorRef = useRef<CollectorState | null>(null);
  if (initialLocalCollectorRef.current === null) {
    initialLocalCollectorRef.current = loadLocalCollector();
  }
  const initialUiStateRef = useRef(loadPersistedUiState());

  const [items, setItems] = useState<ArchiveItem[]>(
    () => initialLocalItemsRef.current ?? []
  );
  const [collector, setCollector] = useState<CollectorState>(
    () => initialLocalCollectorRef.current ?? EMPTY_COLLECTOR
  );
  const itemsRef = useRef<ArchiveItem[]>(items);
  itemsRef.current = items;
  const collectorRef = useRef<CollectorState>(collector);
  collectorRef.current = collector;
  const itemsMutationSeqRef = useRef(0);
  const collectorMutationSeqRef = useRef(0);

  const [activeTab, setActiveTab] = useState<AppTab>(
    () => initialUiStateRef.current.activeTab ?? 'library'
  );

  // Library filters
  const [activeCategory, setActiveCategory] = useState<'all' | ArchiveCategory>(
    () => initialUiStateRef.current.activeCategory ?? 'all'
  );
  const [statusFilter, setStatusFilter] = useState<'all' | CollectionStatus>(
    () => initialUiStateRef.current.statusFilter ?? 'all'
  );
  const [activeTag, setActiveTag] = useState(
    () => initialUiStateRef.current.activeTag ?? ''
  );
  const [activeAlbumId, setActiveAlbumId] = useState(
    () => initialUiStateRef.current.activeAlbumId ?? ''
  );
  const [libraryQuery, setLibraryQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>(
    () => initialUiStateRef.current.sortBy ?? 'recent'
  );
  const [decadeFilter, setDecadeFilter] = useState<DecadeFilterOption>('all');
  const [regionFilter, setRegionFilter] = useState('');
  const [ratingBucketFilter, setRatingBucketFilter] =
    useState<RatingBucketFilterOption>('all');
  const [completenessFilter, setCompletenessFilter] =
    useState<CompletenessFilterOption>('all');
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false);
  const [mobileDecksSheetOpen, setMobileDecksSheetOpen] = useState(false);
  const [mobileSalonOpen, setMobileSalonOpen] = useState(false);

  const [viewMode, setViewMode] = useState<ArchiveViewMode>(() => loadViewMode());
  const [spotlightCollapsed, setSpotlightCollapsed] = useState<boolean>(() =>
    loadSpotlightCollapsed()
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadSavedTheme());
  const quickSearchInputRef = useRef<HTMLInputElement | null>(null);
  const collectionWallRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mobileDecksSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDecksSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileDecksSheetOpen]);

  useEffect(() => {
    applyThemeToDocument(theme);
    saveThemePreference(theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => toggleThemeMode(prev));
  };

  // Batch curation state
  const [batchMode, setBatchMode] = useState(false);
  const [batchSelectedIds, setBatchSelectedIds] = useState<string[]>([]);
  const [locatedItemId, setLocatedItemId] = useState<string | null>(null);
  const [locatedJumpTick, setLocatedJumpTick] = useState(0);
  const skipNextTabScrollTopRef = useRef(false);

  // Handoff state to Search / Create tabs
  const [pendingSearchQuery, setPendingSearchQuery] = useState('');
  const [pendingSearchCategory, setPendingSearchCategory] = useState<ArchiveCategory>('film');
  const [pendingSearchCategoryTick, setPendingSearchCategoryTick] = useState(0);
  const [pendingCreateTitle, setPendingCreateTitle] = useState('');
  const [pendingCreateCategory, setPendingCreateCategory] = useState<ArchiveCategory>('film');
  const [pendingCreateRelatedIds, setPendingCreateRelatedIds] = useState<string[]>([]);
  const [pendingCreateWorkTitle, setPendingCreateWorkTitle] = useState('');

  const [selectedItemId, setSelectedItemId] = useState<string | null>(() => {
    const savedId = initialUiStateRef.current.selectedItemId;
    if (!savedId) return null;
    const localItems = initialLocalItemsRef.current ?? [];
    return localItems.some((it) => it.id === savedId) ? savedId : null;
  });
  const [cardModalItemId, setCardModalItemId] = useState<string | null>(null);
  const [encounterOpen, setEncounterOpen] = useState(false);
  const [encounterInitialMode, setEncounterInitialMode] =
    useState<EncounterMode>('all');
  const [encounterItemId, setEncounterItemId] = useState<string | null>(null);
  const [encounterDrawCount, setEncounterDrawCount] = useState(0);
  const [posterWallConfig, setPosterWallConfig] = useState<{
    open: boolean;
    itemIds?: string[];
    title?: string;
  }>({ open: false });
  const [quotesWallOpen, setQuotesWallOpen] = useState(false);
  const [globalMapOpen, setGlobalMapOpen] = useState(false);
  const [globalMapInitialId, setGlobalMapInitialId] = useState<string | null>(null);
  const [showcaseCustomizerOpen, setShowcaseCustomizerOpen] = useState(false);
  const [showcaseCustomizerTab, setShowcaseCustomizerTab] = useState<
    'primary' | 'secondary'
  >('primary');
  const [spotlightShuffleOffset, setSpotlightShuffleOffset] = useState(0);
  const [editingAlbum, setEditingAlbum] = useState<CollectorAlbum | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [darkroomOpen, setDarkroomOpen] = useState(false);
  const [pendingLinkSuggestion, setPendingLinkSuggestion] = useState<{
    sourceItemId: string;
    recommendations: LinkRecommendation[];
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [runtimeMode, setRuntimeMode] = useState<RuntimeMode>(() =>
    getRuntimeModeSync()
  );
  const [hydrated, setHydrated] = useState(
    () =>
      getRuntimeModeSync() === 'static' ||
      (initialLocalItemsRef.current?.length ?? 0) > 0
  );
  const runtimeModeRef = useRef<RuntimeMode>(runtimeMode);
  const [todayKey, setTodayKey] = useState(() => formatLocalDateKey());
  const [reminderPrefs, setReminderPrefs] = useState<CheckInReminderPrefs>(() =>
    loadCheckInReminderPrefs()
  );
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermissionState>(() =>
      getBrowserNotificationPermission()
    );
  const hydratedRef = useRef(
    getRuntimeModeSync() === 'static' ||
      (initialLocalItemsRef.current?.length ?? 0) > 0
  );
  const unlockedStampsRef = useRef<Set<string>>(
    new Set(
      computeCollectorStamps(
        initialLocalItemsRef.current ?? [],
        initialLocalCollectorRef.current ?? EMPTY_COLLECTOR,
        formatLocalDateKey()
      )
        .filter((s) => s.unlocked)
        .map((s) => s.id)
    )
  );
  const medalTiersRef = useRef<Map<string, MedalTier>>(
    new Map(
      computeCinemaMedals(initialLocalItemsRef.current ?? []).map((m) => [
        m.id,
        m.tier,
      ])
    )
  );

  useEffect(() => {
    if (skipNextTabScrollTopRef.current) {
      skipNextTabScrollTopRef.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab]);

  // Persist lightweight UI session state so returning to the iOS PWA restores
  // the exact tab, filters, and open detail drawer without feeling like a reload.
  useEffect(() => {
    savePersistedUiState({
      activeTab,
      activeCategory,
      statusFilter,
      activeTag,
      activeAlbumId,
      sortBy,
      selectedItemId,
    });
  }, [
    activeTab,
    activeCategory,
    statusFilter,
    activeTag,
    activeAlbumId,
    sortBy,
    selectedItemId,
  ]);

  // Sync collection & collector rituals with Express backend when available,
  // or operate instantaneously on browser localStorage when deployed statically (GitHub Pages / PWA).
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const mode = await detectRuntimeMode();
        if (cancelled) return;
        runtimeModeRef.current = mode;
        setRuntimeMode((prev) => (prev === mode ? prev : mode));

        let loadedItems = loadLocalFallback() ?? [];
        let loadedCollector = loadLocalCollector();

        if (mode === 'server') {
          const [colRes, collectorRes] = await Promise.all([
            fetch('/api/collection'),
            fetch('/api/collector'),
          ]);
          if (cancelled) return;

          if (colRes.ok) {
            const data = (await colRes.json()) as {
              initialized: boolean;
              items: ArchiveItem[];
            };
            if (data.initialized) {
              const prevJson = JSON.stringify(loadedItems);
              const nextJson = JSON.stringify(data.items);
              loadedItems = data.items;
              if (prevJson !== nextJson) {
                setItems(data.items);
                saveLocalFallback(data.items);
              }
            } else {
              saveLocalFallback(loadedItems);
              await fetch('/api/collection/init', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ items: loadedItems }),
              });
            }
          }

          if (collectorRes.ok) {
            const cData = (await collectorRes.json()) as Partial<CollectorState>;
            const serverDates = Array.isArray(cData.checkInDates)
              ? cData.checkInDates
              : [];
            const serverAlbums = Array.isArray(cData.albums)
              ? cData.albums
              : [];
            const serverShowcase = cData.showcase
              ? normalizeShowcaseConfig(cData.showcase)
              : undefined;
            if (
              serverDates.length > 0 ||
              serverAlbums.length > 0 ||
              serverShowcase
            ) {
              const nextCollector: CollectorState = {
                checkInDates: serverDates,
                albums: serverAlbums,
                ...(serverShowcase ? { showcase: serverShowcase } : {}),
              };
              if (
                JSON.stringify(loadedCollector) !== JSON.stringify(nextCollector)
              ) {
                loadedCollector = nextCollector;
                setCollector(loadedCollector);
                saveLocalCollector(loadedCollector);
              }
            }
          }
        }

        const initialStamps = computeCollectorStamps(
          loadedItems,
          loadedCollector,
          formatLocalDateKey()
        );
        unlockedStampsRef.current = new Set(
          initialStamps.filter((s) => s.unlocked).map((s) => s.id)
        );
        const initialMedals = computeCinemaMedals(loadedItems);
        medalTiersRef.current = new Map(
          initialMedals.map((m) => [m.id, m.tier])
        );
        hydratedRef.current = true;
        setHydrated(true);
      } catch {
        hydratedRef.current = true;
        setHydrated(true);
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  // Lightweight daily midnight timer + tab-focus refresh so check-in status automatically rolls over
  useEffect(() => {
    let timerId: number | undefined;

    const scheduleMidnightRefresh = () => {
      const waitMs = msUntilNextLocalMidnight(new Date());
      timerId = window.setTimeout(() => {
        setTodayKey(formatLocalDateKey());
        scheduleMidnightRefresh();
      }, waitMs);
    };

    scheduleMidnightRefresh();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const currentKey = formatLocalDateKey();
        setTodayKey((prev) => (prev === currentKey ? prev : currentKey));
        setNotificationPermission(getBrowserNotificationPermission());
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // Celebrate newly unlocked / upgraded cinema medals & archival stamps cleanly
  useEffect(() => {
    if (!hydratedRef.current) return;

    const currentMedals = computeCinemaMedals(items);
    const medalEvents = detectNewOrUpgradedMedals(
      medalTiersRef.current,
      currentMedals
    );
    medalTiersRef.current = new Map(
      currentMedals.map((m) => [m.id, m.tier])
    );

    const stamps = computeCollectorStamps(items, collector, formatLocalDateKey());
    const newlyUnlocked = stamps.filter(
      (s) => s.unlocked && !unlockedStampsRef.current.has(s.id)
    );
    for (const s of stamps) {
      if (s.unlocked) unlockedStampsRef.current.add(s.id);
    }

    if (medalEvents.length > 0) {
      const topEvent = medalEvents[0];
      setNotice(
        topEvent.kind === 'upgraded'
          ? `影藏勋章「${topEvent.medal.shortTitle}」晋升至${topEvent.medal.tierLabel}`
          : `已解锁影藏勋章「${topEvent.medal.title}」`
      );
    } else if (newlyUnlocked.length > 0) {
      setNotice(`已点亮馆藏印记「${newlyUnlocked[0].title}」`);
    }
  }, [items, collector]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2800);
    return () => clearTimeout(timer);
  }, [notice]);

  // Prevent background page scroll / horizontal drift on iOS Safari while full-screen sheet or modal is open
  const hasBlockingOverlay = Boolean(
    selectedItemId ||
      cardModalItemId ||
      encounterOpen ||
      posterWallConfig.open ||
      quotesWallOpen ||
      globalMapOpen ||
      showcaseCustomizerOpen ||
      editingAlbum ||
      commandPaletteOpen ||
      darkroomOpen
  );
  useEffect(() => {
    if (!hasBlockingOverlay) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [hasBlockingOverlay]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, viewMode);
    } catch {
      // Ignore storage errors
    }
  }, [viewMode]);

  const handleToggleSpotlightCollapsed = () => {
    setSpotlightCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SPOTLIGHT_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Global Cmd/Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const handleCommandK = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleCommandK);
    return () => window.removeEventListener('keydown', handleCommandK);
  }, []);

  // Global "/" shortcut to jump directly to library search on desktop
  useEffect(() => {
    if (activeTab !== 'library' || hasBlockingOverlay) return;
    const handleSlashFocus = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      quickSearchInputRef.current?.focus();
      quickSearchInputRef.current?.select();
    };
    window.addEventListener('keydown', handleSlashFocus);
    return () => window.removeEventListener('keydown', handleSlashFocus);
  }, [activeTab, hasBlockingOverlay]);

  const dailyReminder = useMemo(
    () =>
      evaluateDailyCheckInReminder(
        collector.checkInDates,
        todayKey,
        reminderPrefs
      ),
    [collector.checkInDates, todayKey, reminderPrefs]
  );

  // Fire optional Browser Notification API reminder once per day on initial entry / rollover
  useEffect(() => {
    if (!hydrated) return;
    if (!dailyReminder.shouldFireBrowserNotification) return;
    if (notificationPermission !== 'granted') return;

    const sent = sendBrowserCheckInNotification(
      todayKey,
      '光影志 · 今日巡馆盖章提醒',
      dailyReminder.encouragement
    );
    if (sent) {
      const updated: CheckInReminderPrefs = {
        ...reminderPrefs,
        lastNotifiedDate: todayKey,
      };
      setReminderPrefs(updated);
      saveCheckInReminderPrefs(updated);
    }
  }, [hydrated, dailyReminder, notificationPermission, todayKey, reminderPrefs]);

  const handleDismissReminderToday = () => {
    const updated: CheckInReminderPrefs = {
      ...reminderPrefs,
      dismissedDate: todayKey,
    };
    setReminderPrefs(updated);
    saveCheckInReminderPrefs(updated);
  };

  const handleToggleBrowserNotify = async () => {
    const perm = getBrowserNotificationPermission();
    setNotificationPermission(perm);

    if (perm === 'unsupported') {
      setNotice('当前浏览器暂不支持系统通知，已使用站内横幅提醒');
      return;
    }

    if (reminderPrefs.browserNotifyEnabled && perm === 'granted') {
      const updated: CheckInReminderPrefs = {
        ...reminderPrefs,
        browserNotifyEnabled: false,
      };
      setReminderPrefs(updated);
      saveCheckInReminderPrefs(updated);
      setNotice('已关闭浏览器每日巡馆通知');
      return;
    }

    if (perm === 'denied') {
      setNotice('浏览器通知权限已被禁用，可在站点设置中重新允许');
      return;
    }

    try {
      const nextPerm =
        perm === 'granted'
          ? 'granted'
          : await window.Notification.requestPermission();
      setNotificationPermission(nextPerm);

      if (nextPerm === 'granted') {
        const updated: CheckInReminderPrefs = {
          ...reminderPrefs,
          browserNotifyEnabled: true,
          lastNotifiedDate: todayKey,
        };
        setReminderPrefs(updated);
        saveCheckInReminderPrefs(updated);
        sendBrowserCheckInNotification(
          todayKey,
          '光影志 · 每日巡馆提醒已开启',
          '每日首次打开藏馆未打卡时，将为你送出轻提醒。'
        );
        setNotice('已开启浏览器每日巡馆通知');
      } else {
        setNotice('未授予通知权限，将继续通过站内轻横幅提醒');
      }
    } catch {
      setNotice('当前环境受限，将继续通过站内轻横幅提醒');
    }
  };

  const stats = useMemo(() => computeArchiveStats(items), [items]);
  const tagRegistry = useMemo(() => collectTagRegistry(items), [items]);
  const regionRegistry = useMemo(() => extractRegionRegistry(items), [items]);
  const activeAlbum = useMemo(
    () => collector.albums.find((a) => a.id === activeAlbumId) ?? null,
    [collector.albums, activeAlbumId]
  );

  const displayItems = useMemo(() => items.map(localizeArchivedFilm), [items]);

  const deferredLibraryQuery = useDeferredValue(libraryQuery);

  const filteredItems = useMemo(() => {
    const baseItems = activeAlbum ? resolveAlbumItems(activeAlbum, displayItems) : displayItems;
    return filterAndSortItems(baseItems, {
      category: activeCategory,
      status: statusFilter,
      tag: activeTag,
      query: deferredLibraryQuery,
      sortBy,
      decade: decadeFilter,
      region: regionFilter,
      ratingBucket: ratingBucketFilter,
      completeness: completenessFilter,
    });
  }, [
    displayItems,
    activeAlbum,
    activeCategory,
    statusFilter,
    activeTag,
    deferredLibraryQuery,
    sortBy,
    decadeFilter,
    regionFilter,
    ratingBucketFilter,
    completenessFilter,
  ]);

  const selectedItem = useMemo(
    () => displayItems.find((i) => i.id === selectedItemId) ?? null,
    [displayItems, selectedItemId]
  );

  const locatedItem = useMemo(
    () =>
      locatedItemId
        ? filteredItems.find((i) => i.id === locatedItemId) ?? null
        : null,
    [filteredItems, locatedItemId]
  );

  const cardModalItem = useMemo(
    () => displayItems.find((i) => i.id === cardModalItemId) ?? null,
    [displayItems, cardModalItemId]
  );

  const encounterItem = useMemo(
    () => displayItems.find((i) => i.id === encounterItemId) ?? null,
    [displayItems, encounterItemId]
  );

  const handleTriggerRandomEncounter = () => {
    const picked = pickRandomEncounterItem(items, encounterItemId ?? undefined);
    if (!picked) {
      setNotice('藏馆暂无条目，先联网收录几件吧');
      return;
    }
    setEncounterInitialMode('all');
    setEncounterItemId(picked.id);
    setEncounterDrawCount((n) => n + 1);
    setEncounterOpen(true);
  };

  const handleOpenWatchlistBlindBox = () => {
    if (items.length === 0) {
      setNotice('藏馆暂无条目，先联网收录几件吧');
      return;
    }
    const picked = pickRandomEncounterItem(items, encounterItemId ?? undefined);
    if (picked && !encounterItemId) {
      setEncounterItemId(picked.id);
    }
    setEncounterInitialMode('watchlist');
    setEncounterOpen(true);
  };

  const persistCollector = async (nextState: CollectorState) => {
    const seq = (collectorMutationSeqRef.current += 1);
    collectorRef.current = nextState;
    setCollector(nextState);
    saveLocalCollector(nextState);
    if (runtimeModeRef.current !== 'server') return;
    try {
      const res = await fetch('/api/collector', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextState),
      });
      if (res.ok) {
        const data = (await res.json()) as CollectorState;
        if (shouldAcceptMutationResponse(seq, collectorMutationSeqRef.current)) {
          collectorRef.current = data;
          setCollector(data);
          saveLocalCollector(data);
        }
      }
    } catch {
      // Saved locally
    }
  };

  const handleCheckInToday = async () => {
    const currentCollector = collectorRef.current;
    const checkInDay = formatLocalDateKey();
    const { dates, added } = recordCheckIn(currentCollector.checkInDates, checkInDay);
    if (!added) {
      const streak = computeCheckInStreak(dates, checkInDay);
      setNotice(`今日已巡馆盖章 · 已连续 ${streak.currentStreak} 天`);
      return;
    }
    const nextState: CollectorState = { ...currentCollector, checkInDates: dates };
    await persistCollector(nextState);
    const streak = computeCheckInStreak(dates, checkInDay);
    setNotice(`今日巡馆已盖章 · 连续 ${streak.currentStreak} 天`);
  };

  const handleCreateAlbum = async (draft: {
    name: string;
    tag?: string;
    targetCount: number;
  }) => {
    const currentCollector = collectorRef.current;
    const newAlbum: CollectorAlbum = {
      id: `alb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: draft.name.trim(),
      tag: draft.tag?.trim() || undefined,
      targetCount: Math.max(1, draft.targetCount),
      createdAt: new Date().toISOString(),
    };
    const nextState: CollectorState = {
      ...currentCollector,
      albums: [newAlbum, ...currentCollector.albums],
    };
    await persistCollector(nextState);
    setNotice(`已创建专题图鉴「${newAlbum.name}」`);
  };

  const handleDeleteAlbum = async (albumId: string) => {
    const currentCollector = collectorRef.current;
    const target = currentCollector.albums.find((a) => a.id === albumId);
    const nextState: CollectorState = {
      ...currentCollector,
      albums: currentCollector.albums.filter((a) => a.id !== albumId),
    };
    if (activeAlbumId === albumId) setActiveAlbumId('');
    await persistCollector(nextState);
    if (target) setNotice(`已移除图鉴「${target.name}」`);
  };

  const handleSaveEditedAlbum = async (updated: CollectorAlbum) => {
    const currentCollector = collectorRef.current;
    const exists = currentCollector.albums.some((a) => a.id === updated.id);
    const nextState: CollectorState = {
      ...currentCollector,
      albums: exists
        ? currentCollector.albums.map((a) => (a.id === updated.id ? updated : a))
        : [updated, ...currentCollector.albums],
    };
    await persistCollector(nextState);
    setNotice(
      exists
        ? `已更新专题图鉴「${updated.name}」`
        : `已创建专题图鉴「${updated.name}」`
    );
  };

  const handleOpenAlbumModal = (album?: CollectorAlbum) => {
    if (album) {
      setEditingAlbum(album);
      return;
    }
    setEditingAlbum({
      id: `alb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: '',
      targetCount: 6,
      itemIds: [],
      createdAt: new Date().toISOString(),
    });
  };

  const scrollToCollectionWall = () => {
    window.requestAnimationFrame(() => {
      collectionWallRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  };

  const handleFilterByCuratedDeck = (deckId: CuratedDeckId) => {
    if (deckId === 'quotes') {
      setQuotesWallOpen(true);
      return;
    }
    setActiveAlbumId('');
    setActiveTag('');
    setLibraryQuery('');
    setLocatedItemId(null);
    if (deckId === 'favorites') {
      setActiveCategory('all');
      setStatusFilter('favorite');
    } else if (deckId === 'characters') {
      setActiveCategory('character');
      setStatusFilter('all');
    } else if (deckId === 'people') {
      setActiveCategory('person');
      setStatusFilter('all');
    } else {
      setActiveCategory('all');
      setStatusFilter('all');
      setSortBy('recent');
    }
    scrollToCollectionWall();
  };

  const handleSaveShowcase = async (nextConfig: ShowcaseConfig) => {
    const currentCollector = collectorRef.current;
    const normalized = normalizeShowcaseConfig(nextConfig);
    const nextState: CollectorState = {
      ...currentCollector,
      showcase: normalized,
    };
    await persistCollector(nextState);
    setNotice('已更新藏馆顶部展示区内容');
  };

  const handleTogglePinShowcase = async (target: ArchiveItem) => {
    const currentCollector = collectorRef.current;
    const current = normalizeShowcaseConfig(currentCollector.showcase);
    const alreadyPinned =
      current.primaryMode === 'pinned' && current.pinnedItemId === target.id;
    const nextShowcase: ShowcaseConfig = alreadyPinned
      ? {
          ...current,
          primaryMode: 'daily',
          pinnedItemId: undefined,
        }
      : {
          ...current,
          primaryMode: 'pinned',
          pinnedItemId: target.id,
          customTitle: undefined,
          customSubtitle: undefined,
          customCoverUrl: undefined,
          customLinkItemId: undefined,
        };
    await persistCollector({
      ...currentCollector,
      showcase: normalizeShowcaseConfig(nextShowcase),
    });
    setNotice(
      alreadyPinned
        ? `已取消「${target.title}」顶栏置顶，恢复每日藏签`
        : `已将「${target.title}」设为藏馆顶部主展位`
    );
  };

  const handleToggleBatchSelect = (id: string) => {
    setBatchSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBatchStatus = async (status: CollectionStatus) => {
    if (batchSelectedIds.length === 0) return;
    const { items: nextItems, updatedCount } = applyBatchStatusUpdate(
      itemsRef.current,
      batchSelectedIds,
      status
    );
    await persistSnapshot(nextItems);
    setNotice(
      updatedCount > 0
        ? `已批量更新 ${updatedCount} 件档案状态`
        : '所选档案已是该状态'
    );
    setBatchSelectedIds([]);
  };

  const handleBatchAddTag = async (tag: string) => {
    if (batchSelectedIds.length === 0 || !tag.trim()) return;
    const { items: nextItems, updatedCount } = applyBatchTagAdd(
      itemsRef.current,
      batchSelectedIds,
      tag
    );
    await persistSnapshot(nextItems);
    setNotice(
      updatedCount > 0
        ? `已为 ${updatedCount} 件档案添加标签「${tag.trim()}」`
        : `所选档案均已包含标签「${tag.trim()}」`
    );
    setBatchSelectedIds([]);
  };

  const handleBatchAddToAlbum = async (albumId: string) => {
    if (batchSelectedIds.length === 0) return;
    const currentCollector = collectorRef.current;
    const targetAlbum = currentCollector.albums.find((a) => a.id === albumId);
    if (!targetAlbum) return;
    const { albums: nextAlbums, addedCount } = applyBatchAddToAlbum(
      currentCollector.albums,
      albumId,
      batchSelectedIds
    );
    await persistCollector({ ...currentCollector, albums: nextAlbums });
    setNotice(
      addedCount > 0
        ? `已将 ${addedCount} 件档案收入图鉴「${targetAlbum.name}」`
        : `所选档案已在图鉴「${targetAlbum.name}」中`
    );
    setBatchSelectedIds([]);
  };

  const persistSnapshot = async (nextItems: ArchiveItem[]) => {
    const seq = (itemsMutationSeqRef.current += 1);
    itemsRef.current = nextItems;
    setItems(nextItems);
    saveLocalFallback(nextItems);
    if (runtimeModeRef.current !== 'server') return;
    try {
      const res = await fetch('/api/collection/replace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: nextItems }),
      });
      if (res.ok) {
        const data = await res.json();
        if (
          Array.isArray(data.items) &&
          shouldAcceptMutationResponse(seq, itemsMutationSeqRef.current)
        ) {
          itemsRef.current = data.items;
          setItems(data.items);
          saveLocalFallback(data.items);
        }
      }
    } catch {
      // Saved locally
    }
  };

  const buildItemsWithNewAndBidirectionalLinks = (
    newItem: ArchiveItem,
    currentItems: ArchiveItem[]
  ): ArchiveItem[] => {
    const linkedSet = new Set(newItem.relatedIds);
    const updatedExisting = currentItems.map((existing) => {
      if (!linkedSet.has(existing.id)) return existing;
      if (existing.relatedIds.includes(newItem.id)) return existing;
      return {
        ...existing,
        relatedIds: [...existing.relatedIds, newItem.id],
        updatedAt: newItem.updatedAt,
      };
    });
    return [newItem, ...updatedExisting];
  };

  const triggerPostCollectRecommendations = (
    newItem: ArchiveItem,
    nextItems: ArchiveItem[]
  ) => {
    const recs = findRecommendedUnlinkedItems(newItem, nextItems, 6);
    if (recs.length > 0) {
      setPendingLinkSuggestion({
        sourceItemId: newItem.id,
        recommendations: recs,
      });
    }
  };

  const handleCollectOnlineResult = async (result: OnlineSearchResult) => {
    const currentItems = itemsRef.current;
    const existing = findExistingItemByTitle(
      currentItems,
      result.category,
      result.title,
      {
        originalTitle: result.originalTitle,
        sourceUrl: result.sourceUrl,
        year: result.year,
      }
    );
    if (existing) {
      setNotice(`「${existing.title}」已在藏馆中`);
      return;
    }

    const now = new Date().toISOString();
    const newItem: ArchiveItem = {
      id: `arc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      accessionNo: nextAccessionNo(currentItems),
      category: result.category,
      title: result.title,
      originalTitle: result.originalTitle,
      subtitle: result.subtitle,
      year: result.year,
      region: result.region,
      coverUrl: formatCoverUrlForMode(result.coverUrl, runtimeModeRef.current),
      summary: result.summary,
      summaryRevision: result.summaryRevision,
      notes: '',
      rating: 0,
      status: result.category === 'film' ? 'watchlist' : 'watched',
      tags: result.tags,
      relatedIds: [],
      relatedWorkTitle: result.relatedWorkTitle,
      portrayedBy: result.portrayedBy,
      sourceName: result.sourceName,
      sourceUrl: result.sourceUrl,
      createdAt: now,
      updatedAt: now,
    };
    const nextItems = buildItemsWithNewAndBidirectionalLinks(newItem, currentItems);
    await persistSnapshot(nextItems);
    const recs = findRecommendedUnlinkedItems(newItem, nextItems, 6);
    if (recs.length > 0) {
      setPendingLinkSuggestion({
        sourceItemId: newItem.id,
        recommendations: recs,
      });
    } else {
      setNotice(`已收录「${newItem.title}」`);
    }
  };

  const handleCreateManualItem = async (draft: ArchiveDraftInput) => {
    const currentItems = itemsRef.current;
    const now = new Date().toISOString();
    const explicitRelatedIds = Array.from(new Set(draft.relatedIds ?? []));
    const newItem: ArchiveItem = {
      id: `arc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      accessionNo: nextAccessionNo(currentItems),
      category: draft.category,
      title: draft.title.trim(),
      originalTitle: draft.originalTitle?.trim() || undefined,
      subtitle: draft.subtitle?.trim() || undefined,
      year: draft.year?.trim() || undefined,
      region: draft.region?.trim() || undefined,
      coverUrl: draft.coverUrl?.trim()
        ? formatCoverUrlForMode(draft.coverUrl.trim(), runtimeModeRef.current)
        : undefined,
      summary: draft.summary?.trim() || '',
      quote: draft.quote?.trim() || undefined,
      notes: draft.notes?.trim() || '',
      rating: draft.rating,
      status: draft.status,
      tags: draft.tags,
      relatedIds: explicitRelatedIds,
      relatedWorkTitle: draft.relatedWorkTitle?.trim() || undefined,
      portrayedBy: draft.portrayedBy?.trim() || undefined,
      sourceName: draft.sourceName || '手动建档',
      createdAt: now,
      updatedAt: now,
    };
    const nextItems = buildItemsWithNewAndBidirectionalLinks(newItem, currentItems);
    await persistSnapshot(nextItems);
    const recs = findRecommendedUnlinkedItems(newItem, nextItems, 6);
    if (recs.length > 0) {
      setPendingLinkSuggestion({
        sourceItemId: newItem.id,
        recommendations: recs,
      });
    } else {
      setNotice(
        explicitRelatedIds.length > 0
          ? `已建档「${newItem.title}」并关联 ${explicitRelatedIds.length} 项`
          : `已建档「${newItem.title}」`
      );
    }
    setActiveTab('library');
  };

  const handleLinkMultiple = async (sourceId: string, targetIds: string[]) => {
    const currentItems = itemsRef.current;
    const uniqueTargets = Array.from(
      new Set(targetIds.filter((tid) => tid && tid !== sourceId))
    );
    if (uniqueTargets.length === 0) return;

    const targetSet = new Set(uniqueTargets);
    const now = new Date().toISOString();
    const nextItems = currentItems.map((it) => {
      if (it.id === sourceId) {
        return {
          ...it,
          relatedIds: Array.from(new Set([...it.relatedIds, ...uniqueTargets])),
          updatedAt: now,
        };
      }
      if (targetSet.has(it.id)) {
        return {
          ...it,
          relatedIds: Array.from(new Set([...it.relatedIds, sourceId])),
          updatedAt: now,
        };
      }
      return it;
    });
    await persistSnapshot(nextItems);
    if (uniqueTargets.length === 1) {
      const target = currentItems.find((i) => i.id === uniqueTargets[0]);
      setNotice(target ? `已建立关联「${target.title}」` : '已建立关联');
    } else {
      setNotice(`已一键建立 ${uniqueTargets.length} 项双向关联`);
    }
  };

  const handleLinkExisting = async (sourceId: string, targetId: string) => {
    await handleLinkMultiple(sourceId, [targetId]);
  };

  const handleLinkPairs = async (pairs: Array<[string, string]>) => {
    const { nextItems, linkedPairCount } = computeBatchLinkItems(
      itemsRef.current,
      pairs
    );
    if (linkedPairCount === 0) return;
    await persistSnapshot(nextItems);
    setNotice(`已写入 ${linkedPairCount} 条影史关联到馆藏`);
  };

  const handleUnlinkItems = async (sourceId: string, targetId: string) => {
    const now = new Date().toISOString();
    const nextItems = itemsRef.current.map((it) => {
      if (it.id === sourceId) {
        return {
          ...it,
          relatedIds: it.relatedIds.filter((rid) => rid !== targetId),
          updatedAt: now,
        };
      }
      if (it.id === targetId) {
        return {
          ...it,
          relatedIds: it.relatedIds.filter((rid) => rid !== sourceId),
          updatedAt: now,
        };
      }
      return it;
    });
    await persistSnapshot(nextItems);
    setNotice('已取消关联');
  };

  const handleCollectAndLink = async (
    sourceItem: ArchiveItem,
    candidate: OnlineSearchResult
  ) => {
    const currentItems = itemsRef.current;
    const existing = findExistingItemByTitle(
      currentItems,
      candidate.category,
      candidate.title,
      {
        originalTitle: candidate.originalTitle,
        sourceUrl: candidate.sourceUrl,
        year: candidate.year,
      }
    );
    if (existing) {
      await handleLinkExisting(sourceItem.id, existing.id);
      return;
    }

    const now = new Date().toISOString();
    const newItem: ArchiveItem = {
      id: `arc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      accessionNo: nextAccessionNo(currentItems),
      category: candidate.category,
      title: candidate.title,
      originalTitle: candidate.originalTitle,
      subtitle: candidate.subtitle,
      year: candidate.year,
      region: candidate.region,
      coverUrl: formatCoverUrlForMode(
        candidate.coverUrl,
        runtimeModeRef.current
      ),
      summary: candidate.summary,
      summaryRevision: candidate.summaryRevision,
      notes: '',
      rating: 0,
      status: candidate.category === 'film' ? 'watchlist' : 'watched',
      tags: candidate.tags,
      relatedIds: [sourceItem.id],
      relatedWorkTitle:
        candidate.relatedWorkTitle ||
        (sourceItem.category === 'film' ? sourceItem.title : undefined),
      portrayedBy:
        candidate.portrayedBy ||
        (sourceItem.category === 'person' ? sourceItem.title : undefined),
      sourceName: candidate.sourceName,
      sourceUrl: candidate.sourceUrl,
      createdAt: now,
      updatedAt: now,
    };

    const nextItems = buildItemsWithNewAndBidirectionalLinks(newItem, currentItems);
    await persistSnapshot(nextItems);
    triggerPostCollectRecommendations(newItem, nextItems);
    setNotice(`已收录并关联「${newItem.title}」`);
  };

  const handleUpdateItem = async (id: string, patch: Partial<ArchiveItem>) => {
    const seq = (itemsMutationSeqRef.current += 1);
    const updatedAt = new Date().toISOString();
    const wirePatch = serializeClearablePatch(patch);
    const optimisticNext = itemsRef.current.map((it) =>
      it.id === id ? applyItemPatch(it, wirePatch, updatedAt) : it
    );
    itemsRef.current = optimisticNext;
    setItems(optimisticNext);
    saveLocalFallback(optimisticNext);

    if (runtimeModeRef.current !== 'server') return;
    try {
      const res = await fetch(`/api/collection/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wirePatch),
      });
      if (res.ok) {
        const data = await res.json();
        if (
          Array.isArray(data.items) &&
          shouldAcceptMutationResponse(seq, itemsMutationSeqRef.current)
        ) {
          itemsRef.current = data.items;
          setItems(data.items);
          saveLocalFallback(data.items);
        }
      }
    } catch {
      // Local state updated
    }
  };

  const handleQuickUpdateStatus = async (
    item: ArchiveItem,
    nextStatus: CollectionStatus
  ) => {
    const changed = item.status !== nextStatus;
    if (changed) {
      await handleUpdateItem(item.id, { status: nextStatus });
    }
    setNotice(
      buildQuickStatusNotice(item.title, nextStatus, item.category, changed)
    );
  };

  const handleIncrementProgress = async (item: ArchiveItem) => {
    if (!item.progress) return;
    const result = incrementWatchProgress(item.progress, 1);
    await handleUpdateItem(item.id, { progress: result.next });
    const label = formatProgressCompact(result.next);
    setNotice(
      result.justCompleted
        ? `已追完「${item.title}」· ${label}`
        : `已更新「${item.title}」进度至 ${label}`
    );
  };

  const commandPaletteActions = useMemo<CommandPaletteAction[]>(
    () => [
      {
        id: 'darkroom',
        label: '开启暗房巡礼',
        subtitle: '全屏 Ken Burns 沉浸放映馆藏海报与金句',
        keywords: ['暗房', '巡礼', '全屏', '放映', 'darkroom', 'slideshow', 'exhibition'],
        group: 'action',
      },
      {
        id: 'view-poster',
        label: '切换至纯海报墙视图',
        subtitle: '无边框高密度海报展示墙',
        keywords: ['海报墙', '纯海报', 'poster', 'wall', 'view'],
        group: 'action',
      },
      {
        id: 'view-grid',
        label: '切换至画廊网格视图',
        subtitle: '经典带评分与进度条的画廊卡片',
        keywords: ['网格', '画廊', 'grid', 'view'],
        group: 'action',
      },
      {
        id: 'view-list',
        label: '切换至名录列表视图',
        subtitle: '紧凑表格化编目视图',
        keywords: ['列表', '名录', 'list', 'view'],
        group: 'action',
      },
      {
        id: 'toggle-spotlight',
        label: spotlightCollapsed ? '展开今日策展导览' : '折叠今日策展导览',
        subtitle: '调整首页首屏高度，直达海报画廊',
        keywords: ['折叠', '展开', '导览', 'spotlight', '首屏'],
        group: 'action',
      },
      {
        id: 'toggle-theme',
        label: theme === 'dark' ? '切换至宣纸浅色模式' : '切换至暗房深色模式',
        subtitle: '在馆藏宣纸与胶片暗房视觉间切换',
        keywords: ['主题', '深色', '浅色', '暗房', 'theme', 'dark', 'light'],
        group: 'action',
      },
      {
        id: 'blindbox',
        label: '今晚看啥 · 盲盒选片',
        subtitle: '从想看与馆藏中随机抽取一部作品',
        keywords: ['盲盒', '随机', '今晚看啥', 'random', 'blindbox'],
        group: 'action',
      },
      {
        id: 'quotes-wall',
        label: '打开光影金句本',
        subtitle: '浏览已摘录的台词与影评金句',
        keywords: ['金句', '台词', 'quote', 'quotes'],
        group: 'action',
      },
      {
        id: 'global-map',
        label: '打开全局关系星图',
        subtitle: '探索影视、影人与角色之间的影史脉络',
        keywords: ['关系', '星图', '图谱', 'graph', 'map'],
        group: 'action',
      },
      {
        id: 'poster-export',
        label: '海报墙拼图导出',
        subtitle: '将当前筛选藏品生成高清分享海报',
        keywords: ['导出', '拼图', '分享', 'export'],
        group: 'action',
      },
      {
        id: 'nav-library',
        label: '前往藏馆画廊',
        keywords: ['藏馆', '首页', '画廊', 'library', 'home'],
        group: 'navigate',
      },
      {
        id: 'nav-timeline',
        label: '前往时光轴与票根册',
        keywords: ['时光', '观影', '票根', 'timeline', 'tickets'],
        group: 'navigate',
      },
      {
        id: 'nav-search',
        label: '前往全网收录搜索',
        keywords: ['搜索', '收录', '联网', 'search'],
        group: 'navigate',
      },
      {
        id: 'nav-create',
        label: '前往手动建档',
        keywords: ['新建', '手动', '建档', 'create', 'add'],
        group: 'navigate',
      },
      {
        id: 'nav-profile',
        label: '前往影迷年度报告与备份',
        keywords: ['档案', '报告', '热力图', '备份', 'profile', 'report'],
        group: 'navigate',
      },
    ],
    [spotlightCollapsed, theme]
  );

  const handleRunCommandAction = (actionId: string) => {
    switch (actionId) {
      case 'darkroom':
        if (displayItems.length === 0) {
          setNotice('馆藏为空，先收录几部作品再开启暗房巡礼');
          return;
        }
        setDarkroomOpen(true);
        return;
      case 'view-poster':
        setActiveTab('library');
        setViewMode('poster');
        setNotice('已切换至纯海报墙视图');
        return;
      case 'view-grid':
        setActiveTab('library');
        setViewMode('grid');
        return;
      case 'view-list':
        setActiveTab('library');
        setViewMode('list');
        return;
      case 'toggle-spotlight':
        setActiveTab('library');
        handleToggleSpotlightCollapsed();
        return;
      case 'toggle-theme':
        handleToggleTheme();
        return;
      case 'blindbox':
        handleOpenWatchlistBlindBox();
        return;
      case 'quotes-wall':
        setQuotesWallOpen(true);
        return;
      case 'global-map':
        setGlobalMapInitialId(null);
        setGlobalMapOpen(true);
        return;
      case 'poster-export':
        setPosterWallConfig({
          open: true,
          itemIds: filteredItems.slice(0, 9).map((i) => i.id),
          title: activeAlbum ? activeAlbum.name : '我的私人光影志',
        });
        return;
      case 'nav-library':
        setActiveTab('library');
        return;
      case 'nav-timeline':
        setActiveTab('timeline');
        return;
      case 'nav-search':
        setActiveTab('search');
        return;
      case 'nav-create':
        setActiveTab('create');
        return;
      case 'nav-profile':
        setActiveTab('profile');
        return;
      default:
        return;
    }
  };

  const handleDeleteItem = async (id: string) => {
    const seq = (itemsMutationSeqRef.current += 1);
    const currentItems = itemsRef.current;
    const target = currentItems.find((i) => i.id === id);
    const optimisticNext = currentItems
      .filter((i) => i.id !== id)
      .map((i) => ({
        ...i,
        relatedIds: i.relatedIds.filter((rid) => rid !== id),
      }));
    itemsRef.current = optimisticNext;
    setItems(optimisticNext);
    saveLocalFallback(optimisticNext);

    // Prune any dangling UI or showcase references to the deleted item
    const currentShowcase = collectorRef.current.showcase;
    const cleanup = pruneDeletedItemReferences(id, {
      batchSelectedIds,
      locatedItemId,
      pinnedItemId: currentShowcase?.pinnedItemId,
      customLinkItemId: currentShowcase?.customLinkItemId,
    });
    if (cleanup.batchSelectedIds.length !== batchSelectedIds.length) {
      setBatchSelectedIds(cleanup.batchSelectedIds);
    }
    if (cleanup.locatedItemId !== locatedItemId) {
      setLocatedItemId(cleanup.locatedItemId);
    }
    if (cleanup.clearPinnedItemId || cleanup.clearCustomLinkItemId) {
      const baseShowcase = normalizeShowcaseConfig(currentShowcase);
      const patchedShowcase: ShowcaseConfig = {
        ...baseShowcase,
        ...(cleanup.clearPinnedItemId
          ? { primaryMode: 'daily' as const, pinnedItemId: undefined }
          : {}),
        ...(cleanup.clearCustomLinkItemId ? { customLinkItemId: undefined } : {}),
      };
      void persistCollector({
        ...collectorRef.current,
        showcase: normalizeShowcaseConfig(patchedShowcase),
      });
    }

    if (runtimeModeRef.current === 'server') {
      try {
        const res = await fetch(`/api/collection/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        if (res.ok) {
          const data = await res.json();
          if (
            Array.isArray(data.items) &&
            shouldAcceptMutationResponse(seq, itemsMutationSeqRef.current)
          ) {
            itemsRef.current = data.items;
            setItems(data.items);
            saveLocalFallback(data.items);
          }
        }
      } catch {
        // Local state updated
      }
    }
    if (target) {
      setNotice(`已移除「${target.title}」`);
    }
  };

  const handleReplaceAll = async (nextItems: ArchiveItem[]) => {
    await persistSnapshot(nextItems);
  };

  const jumpToSearch = (prefillQuery?: string, cat?: ArchiveCategory) => {
    setPendingSearchCategory(
      cat ?? (activeCategory === 'all' ? 'film' : activeCategory)
    );
    if (cat) {
      setPendingSearchCategoryTick((n) => n + 1);
    }
    if (prefillQuery && prefillQuery.trim()) {
      setPendingSearchQuery(prefillQuery.trim());
    }
    setActiveTab('search');
  };

  const jumpToCreate = (
    prefillTitle = '',
    cat?: ArchiveCategory,
    relatedIds: string[] = [],
    relatedWorkTitle = ''
  ) => {
    setPendingCreateTitle(prefillTitle);
    setPendingCreateCategory(
      cat ?? (activeCategory === 'all' ? 'film' : activeCategory)
    );
    setPendingCreateRelatedIds(relatedIds);
    setPendingCreateWorkTitle(relatedWorkTitle);
    setActiveTab('create');
  };

  const handleQuickCreateRelated = (
    sourceItem: ArchiveItem,
    targetCategory: ArchiveCategory
  ) => {
    setSelectedItemId(null);
    jumpToCreate(
      '',
      targetCategory,
      [sourceItem.id],
      sourceItem.category === 'film' ? sourceItem.title : ''
    );
  };

  const handleQuickBarSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (libraryQuery.trim()) {
      jumpToSearch(libraryQuery.trim());
    } else {
      jumpToSearch();
    }
  };

  const handleResetFilters = () => {
    setActiveCategory('all');
    setStatusFilter('all');
    setActiveTag('');
    setActiveAlbumId('');
    setLibraryQuery('');
    setSortBy('recent');
    setDecadeFilter('all');
    setRegionFilter('');
    setRatingBucketFilter('all');
    setCompletenessFilter('all');
    setLocatedItemId(null);
  };

  const applyCrossJumpState = (next: CrossJumpLibraryState) => {
    setSelectedItemId(null);
    if (activeTab !== 'library') {
      skipNextTabScrollTopRef.current = true;
    }
    setBatchMode(false);
    setBatchSelectedIds([]);
    setActiveTab(next.activeTab);
    setActiveCategory(next.activeCategory);
    setStatusFilter(next.statusFilter);
    setActiveAlbumId(next.activeAlbumId);
    setActiveTag(next.activeTag);
    setLibraryQuery(next.libraryQuery);
    setDecadeFilter(next.decadeFilter);
    setRegionFilter(next.regionFilter);
    setRatingBucketFilter(next.ratingBucketFilter);
    setCompletenessFilter(next.completenessFilter);
    setLocatedItemId(next.locatedItemId);
    setLocatedJumpTick((n) => n + 1);
    setNotice(next.notice);
  };

  const handleFilterByTag = (tag: string, focusItemId?: string) => {
    if (focusItemId) {
      const targetItem = displayItems.find((it) => it.id === focusItemId);
      const next = buildCrossJumpLibraryState({
        kind: 'tag',
        tag,
        itemId: focusItemId,
        itemTitle: targetItem?.title || '当前条目',
      });
      applyCrossJumpState(next);
      return;
    }

    setSelectedItemId(null);
    setActiveTab('library');
    setActiveCategory('all');
    setStatusFilter('all');
    setActiveAlbumId('');
    setLibraryQuery('');
    setDecadeFilter('all');
    setRegionFilter('');
    setRatingBucketFilter('all');
    setCompletenessFilter('all');
    setActiveTag(tag);
    setLocatedItemId(null);
  };

  const handleFilterByCategory = (category: ArchiveCategory) => {
    setSelectedItemId(null);
    setActiveTab('library');
    setActiveCategory(category);
    setStatusFilter('all');
    setActiveAlbumId('');
    setActiveTag('');
    setLibraryQuery('');
    setDecadeFilter('all');
    setRegionFilter('');
    setRatingBucketFilter('all');
    setCompletenessFilter('all');
    setLocatedItemId(null);
  };

  const handleJumpToAlbumFromDrawer = (
    albumId: string,
    focusItemId: string
  ) => {
    const targetAlbum = collector.albums.find((a) => a.id === albumId);
    if (!targetAlbum) return;
    const targetItem = displayItems.find((it) => it.id === focusItemId);
    const next = buildCrossJumpLibraryState({
      kind: 'album',
      albumId,
      albumName: targetAlbum.name,
      itemId: focusItemId,
      itemTitle: targetItem?.title || '当前条目',
    });
    applyCrossJumpState(next);
  };

  const handleAddItemToAlbumFromDrawer = async (
    albumId: string,
    itemId: string
  ) => {
    const targetAlbum = collector.albums.find((a) => a.id === albumId);
    if (!targetAlbum) return;
    const { albums: nextAlbums, addedCount } = applyBatchAddToAlbum(
      collector.albums,
      albumId,
      [itemId]
    );
    await persistCollector({ ...collector, albums: nextAlbums });
    setNotice(
      addedCount > 0
        ? `已收入收藏夹「${targetAlbum.name}」`
        : `已在收藏夹「${targetAlbum.name}」中`
    );
  };

  const activeAdvancedFilterCount = useMemo(() => {
    let n = 0;
    if (decadeFilter !== 'all') n += 1;
    if (regionFilter.trim()) n += 1;
    if (ratingBucketFilter !== 'all') n += 1;
    if (completenessFilter !== 'all') n += 1;
    return n;
  }, [decadeFilter, regionFilter, ratingBucketFilter, completenessFilter]);

  const activeMobileDrawerFilterCount = useMemo(() => {
    let n = activeAdvancedFilterCount;
    if (statusFilter !== 'all') n += 1;
    if (activeTag.trim()) n += 1;
    if (sortBy !== 'recent') n += 1;
    return n;
  }, [activeAdvancedFilterCount, statusFilter, activeTag, sortBy]);

  const activeFilterCount = useMemo(
    () =>
      countActiveLibraryFilters({
        category: activeCategory,
        status: statusFilter,
        tag: activeTag,
        albumId: activeAlbumId,
        query: libraryQuery,
        sortBy,
        decade: decadeFilter,
        region: regionFilter,
        ratingBucket: ratingBucketFilter,
        completeness: completenessFilter,
      }),
    [
      activeCategory,
      statusFilter,
      activeTag,
      activeAlbumId,
      libraryQuery,
      sortBy,
      decadeFilter,
      regionFilter,
      ratingBucketFilter,
      completenessFilter,
    ]
  );

  // Ensure strictly at most one daily check-in CTA is shown per screen:
  // When CollectorSpotlightRail (library with items) or Profile passport card is visible,
  // it already hosts the primary check-in action.
  const hasInPageCheckInCta =
    (activeTab === 'library' &&
      (items.length > 0 || collector.showcase?.primaryMode === 'custom')) ||
    activeTab === 'profile';
  const showDailyBanner =
    hydrated && dailyReminder.shouldShowBanner && !hasInPageCheckInCta;
  const showTopCheckInIcon =
    hydrated &&
    dailyReminder.shouldShowTopIcon &&
    !showDailyBanner &&
    !hasInPageCheckInCta;

  const drawerNavList = useMemo(() => {
    if (!selectedItemId) return displayItems;
    return filteredItems.some((it) => it.id === selectedItemId)
      ? filteredItems
      : displayItems;
  }, [filteredItems, displayItems, selectedItemId]);

  const prevDrawerItem = useMemo(
    () =>
      selectedItem
        ? getAdjacentArchiveItem(drawerNavList, selectedItem.id, 'prev')
        : null,
    [drawerNavList, selectedItem]
  );
  const nextDrawerItem = useMemo(
    () =>
      selectedItem
        ? getAdjacentArchiveItem(drawerNavList, selectedItem.id, 'next')
        : null,
    [drawerNavList, selectedItem]
  );
  const drawerPositionLabel = useMemo(() => {
    if (!selectedItem || drawerNavList.length <= 1) return undefined;
    const idx = drawerNavList.findIndex((it) => it.id === selectedItem.id);
    return idx >= 0 ? `${idx + 1} / ${drawerNavList.length}` : undefined;
  }, [drawerNavList, selectedItem]);

  const heroItemId = useMemo(() => {
    const resolved = resolvePrimaryShowcase(
      displayItems,
      normalizeShowcaseConfig(collector.showcase),
      todayKey,
      spotlightShuffleOffset
    );
    return resolved?.item?.id ?? null;
  }, [displayItems, collector.showcase, todayKey, spotlightShuffleOffset]);

  return (
    <div className="album-cream-paper flex min-h-[100dvh] w-full max-w-full flex-col overflow-x-clip text-[#242221] transition-colors duration-200 dark:text-[#F3EFE6]">
      <AppTopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        totalCount={stats.total}
        needsDailyCheckIn={showTopCheckInIcon}
        onQuickCheckIn={() => void handleCheckInToday()}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      <main className="w-full min-w-0 flex-1">
        {showDailyBanner && (
          <DailyCheckInBanner
            reminder={dailyReminder}
            browserNotifyEnabled={reminderPrefs.browserNotifyEnabled}
            notificationPermission={notificationPermission}
            onCheckInToday={handleCheckInToday}
            onToggleBrowserNotify={handleToggleBrowserNotify}
            onDismissToday={handleDismissReminderToday}
          />
        )}

        {activeTab === 'library' && (
          <>
            {/* 1. Hero Showcase -> 2. Curated Card Decks -> 3. Themed Collection Albums */}
            <div className="mx-auto max-w-[1180px] px-4 pt-2.5 min-[420px]:px-5 md:px-8 md:pt-6">
              <CollectorSpotlightRail
                items={displayItems}
                collector={collector}
                todayKey={todayKey}
                activeAlbumId={activeAlbumId}
                collapsed={spotlightCollapsed}
                onToggleCollapsed={handleToggleSpotlightCollapsed}
                shuffleOffset={spotlightShuffleOffset}
                onShuffle={() => setSpotlightShuffleOffset((v) => v + 1)}
                onCheckInToday={handleCheckInToday}
                onOpenDetail={(it) => setSelectedItemId(it.id)}
                onOpenCardModal={(it) => setCardModalItemId(it.id)}
                onTriggerRandomEncounter={handleTriggerRandomEncounter}
                onSelectAlbum={(albumId) => {
                  setActiveAlbumId(albumId);
                  if (albumId) setActiveTag('');
                  setLocatedItemId(null);
                  if (albumId) scrollToCollectionWall();
                }}
                onCreateAlbum={handleCreateAlbum}
                onDeleteAlbum={handleDeleteAlbum}
                onEditAlbum={(alb) => setEditingAlbum(alb)}
                onExportAlbumPoster={(alb, matched) =>
                  setPosterWallConfig({
                    open: true,
                    itemIds: matched.map((m) => m.id),
                    title: alb.name,
                  })
                }
                onJumpToSearch={jumpToSearch}
                onJumpToProfile={() => setActiveTab('profile')}
                onOpenShowcaseCustomizer={(tab = 'primary') => {
                  setShowcaseCustomizerTab(tab);
                  setShowcaseCustomizerOpen(true);
                }}
                onFilterFavorites={() => {
                  setStatusFilter('favorite');
                  setActiveAlbumId('');
                  scrollToCollectionWall();
                }}
                onOpenQuotesWall={() => setQuotesWallOpen(true)}
              />

              {items.length > 0 && (
                <div className="hidden md:block">
                  <CuratedCardDecks
                    items={displayItems}
                    albums={collector.albums}
                    heroItemId={heroItemId}
                    onSelectItem={(it) => setSelectedItemId(it.id)}
                    onOpenCardModal={(it) => setCardModalItemId(it.id)}
                    onFilterByDeck={handleFilterByCuratedDeck}
                    onJumpToSearch={jumpToSearch}
                  />
                </div>
              )}

              {items.length > 0 && (
                <ThemedAlbumsSection
                  albums={collector.albums}
                  items={displayItems}
                  activeAlbumId={activeAlbumId}
                  onSelectAlbumFilter={(albumId) => {
                    setActiveAlbumId(albumId);
                    if (albumId) {
                      setActiveTag('');
                      scrollToCollectionWall();
                    }
                    setLocatedItemId(null);
                  }}
                  onSelectItem={(it) => setSelectedItemId(it.id)}
                  onOpenAlbumModal={handleOpenAlbumModal}
                  onDeleteAlbum={handleDeleteAlbum}
                  onExportAlbumPoster={(alb, matched) =>
                    setPosterWallConfig({
                      open: true,
                      itemIds: matched.map((m) => m.id),
                      title: alb.name,
                    })
                  }
                  onFillMissingCard={(alb, targetQuery) =>
                    jumpToSearch(targetQuery || alb.tag || alb.name, 'film')
                  }
                />
              )}
            </div>

            {/* 4. Archival Card Wall Search + Editorial Category & Filter Bar */}
            <section
              ref={collectionWallRef}
              aria-label="馆藏卡墙"
              className="mx-auto max-w-[1180px] scroll-mt-16 px-4 pt-6 pb-1.5 min-[420px]:px-5 md:px-8 md:pt-10 md:pb-2"
            >
              {items.length > 0 && (
                <>
                  {/* Mobile Clean Card-Wall Header with "看全部" (Curated Decks) entry */}
                  <div className="mb-3 flex items-baseline justify-between gap-2 md:hidden">
                    <div className="flex items-baseline gap-2">
                      <h2 className="font-editorial text-[18px] font-semibold tracking-[0.02em] text-[#242221] dark:text-[#F4EFE6]">
                        馆藏卡墙
                      </h2>
                      <span className="font-mono text-[11px] text-[#6C6763] tabular-nums dark:text-[#A39A8C]">
                        {stats.total} 张
                      </span>
                    </div>
                    <button
                      type="button"
                      data-testid="mobile-view-all-decks-btn"
                      onClick={() => setMobileDecksSheetOpen(true)}
                      aria-label="看全部与精选卡组"
                      className="inline-flex items-center gap-0.5 text-[12px] font-medium text-[#6C6763] transition-colors hover:text-[#242221] cursor-pointer dark:text-[#A89E90] dark:hover:text-[#E4C37A]"
                    >
                      <span>看全部</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Desktop Editorial Header (md+) */}
                  <div className="mb-3.5 hidden flex-wrap items-end justify-between gap-2 md:flex">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#6C6763] uppercase dark:text-[#D9B66B]">
                          COLLECTION WALL
                        </span>
                        <span
                          aria-hidden="true"
                          className="h-px w-6 bg-[#E5E2DD] dark:bg-[#3A332B]"
                        />
                        <span className="font-mono text-[11px] text-[#6C6763] tabular-nums dark:text-[#A39A8C]">
                          共 {stats.total} 张藏卡
                        </span>
                      </div>
                      <h2 className="mt-0.5 font-editorial text-[20px] font-semibold tracking-[-0.015em] text-[#242221] sm:text-[22px] dark:text-[#F4EFE6]">
                        馆藏卡墙
                      </h2>
                    </div>
                  </div>
                </>
              )}

              {/* Integrated Search Bar (Filter Library OR Submit to Online Search) */}
              <form
                onSubmit={handleQuickBarSubmit}
                className="flex min-w-0 items-center gap-2"
              >
                <div className="relative min-w-0 flex-1">
                  <label htmlFor="library-quick-search" className="sr-only">
                    搜片名、影人、角色或筛查馆藏
                  </label>
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C6763] dark:text-[#9A9184]"
                    aria-hidden="true"
                  />
                  <input
                    ref={quickSearchInputRef}
                    id="library-quick-search"
                    type="search"
                    enterKeyHint="search"
                    value={libraryQuery}
                    onChange={(e) => setLibraryQuery(e.target.value)}
                    placeholder={
                      items.length === 0
                        ? '输入片名、影人或角色，回车收录…'
                        : '搜馆藏或回车联网搜…'
                    }
                    className={`h-11 w-full rounded-xl border border-[#E5E2DD] bg-[#FFFDFC] pl-9 text-[13.5px] text-[#242221] placeholder:text-[#6C6763] transition-colors focus:border-[#242221] focus:bg-[#FFFDFC] focus:outline-none md:h-10 md:pl-10 md:pr-12 md:text-[13px] dark:border-[#342F28] dark:bg-[#1B1815] dark:text-[#F3EFE6] dark:placeholder:text-[#857D71] dark:focus:border-[#D4AF6A] [&::-webkit-search-cancel-button]:hidden ${
                      libraryQuery ? 'pr-9' : 'pr-3'
                    }`}
                  />
                  {libraryQuery ? (
                    <button
                      type="button"
                      onClick={() => setLibraryQuery('')}
                      aria-label="清空输入"
                      className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#6C6763] hover:text-[#242221] dark:text-[#A59D90] dark:hover:text-[#F3EFE6] cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : (
                    <kbd
                      aria-hidden="true"
                      className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[#E5E2DD] bg-[#F6F5F2] px-1.5 py-0.5 font-mono text-[10px] text-[#6C6763] md:inline-block dark:border-[#3A342C] dark:bg-[#24201B] dark:text-[#9A9184]"
                    >
                      /
                    </kbd>
                  )}
                </div>

                <button
                  type="submit"
                  className={`h-11 shrink-0 rounded-xl px-4 text-[14px] font-medium whitespace-nowrap cursor-pointer active:scale-[0.97] transition-colors md:h-10 md:px-4 md:text-[13px] ${
                    libraryQuery.trim().length > 0
                      ? 'bg-[#8E2825] text-[#FFFDFC] hover:bg-[#741F1D] dark:bg-[#E4C37A] dark:text-[#161310] dark:hover:bg-[#EED291]'
                      : 'border border-[#E5E2DD] bg-[#FFFDFC] text-[#242221] hover:border-[#CFCBC4] dark:border-[#3A332C] dark:bg-[#211E1A] dark:text-[#ECE6DC] dark:hover:border-[#E4C37A] dark:hover:text-[#FAF7F0]'
                  }`}
                >
                  联网搜
                </button>

                <button
                  type="button"
                  data-testid="open-command-palette-btn"
                  onClick={() => setCommandPaletteOpen(true)}
                  aria-label="打开快捷指令面板"
                  title="全局快捷指令面板 (⌘K / Ctrl+K)"
                  className="inline-flex h-11 shrink-0 items-center gap-1 rounded-xl border border-[#E5E2DD] bg-[#FFFDFC] px-3 text-[13px] font-medium text-[#6C6763] whitespace-nowrap cursor-pointer transition-colors hover:border-[#CFCBC4] hover:text-[#242221] active:scale-[0.97] md:h-10 md:px-3 md:text-[12px] dark:border-[#3A332C] dark:bg-[#211E1A] dark:text-[#C4BCB0] dark:hover:border-[#E4C37A] dark:hover:text-[#FAF7F0]"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#6C6763] md:hidden dark:text-[#E4C37A]" aria-hidden="true" />
                  <span className="md:hidden">快捷</span>
                  <Command className="hidden h-3.5 w-3.5 shrink-0 md:inline-block" aria-hidden="true" />
                  <span className="hidden font-mono text-[11px] md:inline">K</span>
                </button>
              </form>

              {/* Editorial Underline Category Tabs + Quiet Filter/Sort/View Controls (Only when archive has items) */}
              {items.length > 0 && (
                <div className="mt-3 flex flex-col gap-2.5 border-b border-[#E5E2DD] pb-2.5 lg:mt-4 lg:flex-row lg:items-end lg:justify-between lg:gap-3 lg:pb-0 dark:border-[#2E2924]">
                  <div
                    role="group"
                    aria-label="藏品分类"
                    className="flex items-center gap-6 overflow-x-auto no-scrollbar border-b border-[#E5E2DD] lg:border-b-0 dark:border-[#2A2520]"
                  >
                    {LIBRARY_CATS.map((cat) => {
                      const active = activeCategory === cat.id;
                      const count =
                        cat.id === 'all'
                          ? stats.total
                          : cat.id === 'film'
                            ? stats.film
                            : cat.id === 'person'
                              ? stats.person
                              : stats.character;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setActiveCategory(cat.id)}
                          className={`relative pb-2 pt-0.5 text-[14px] font-medium tracking-[0.02em] whitespace-nowrap shrink-0 cursor-pointer transition-colors md:pb-3 md:pt-1 md:text-[13px] ${
                            active
                              ? 'text-[#242221] dark:text-[#FAF7F0]'
                              : 'text-[#6C6763] hover:text-[#242221] dark:text-[#9E9588] dark:hover:text-[#F3EFE6]'
                          }`}
                        >
                          <span>{cat.label}</span>
                          <span
                            className={`ml-1.5 font-mono text-[11px] tabular-nums ${
                              active
                                ? 'text-[#8E2825] dark:text-[#E4C37A]'
                                : 'text-[#6C6763]/80 dark:text-[#7D756A]'
                            }`}
                          >
                            {count}
                          </span>
                          <span
                            aria-hidden="true"
                            className={`absolute inset-x-0 -bottom-[1px] h-[2px] bg-[#8E2825] dark:bg-[#E4C37A] transition-all duration-200 ${
                              active ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-50'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between lg:justify-end lg:pb-2">
                    <div
                      className="hidden sm:flex sm:w-auto sm:items-center sm:gap-2"
                    >
                      <label htmlFor="mobile-status-filter" className="sr-only">
                        按状态筛选
                      </label>
                      <select
                        id="mobile-status-filter"
                        value={statusFilter}
                        onChange={(e) =>
                          setStatusFilter(
                            e.target.value as 'all' | CollectionStatus
                          )
                        }
                        className="h-10 min-w-0 w-full rounded-lg border border-[#E5E2DD] bg-[#FFFDFC] px-2.5 text-[16px] font-medium text-[#242221] focus:border-[#242221] focus:outline-none sm:h-8 sm:w-auto sm:px-2.5 md:text-xs dark:border-[#342F28] dark:bg-[#1B1815] dark:text-[#E8E2D7] dark:focus:border-[#D4AF6A]"
                      >
                        <option value="all">全部状态</option>
                        <option value="favorite">挚爱</option>
                        <option value="watched">已看 / 已收录</option>
                        <option value="watching">在追 / 关注中</option>
                        <option value="watchlist">想看 / 待补档</option>
                      </select>

                      {tagRegistry.length > 0 && (
                        <>
                          <label htmlFor="mobile-tag-filter" className="sr-only">
                            按标签筛选
                          </label>
                          <select
                            id="mobile-tag-filter"
                            value={activeTag}
                            onChange={(e) => setActiveTag(e.target.value)}
                            className={`h-10 min-w-0 w-full rounded-lg border px-2.5 text-[16px] font-medium focus:outline-none sm:h-8 sm:w-auto sm:max-w-[156px] sm:px-2.5 md:text-xs ${
                              activeTag
                                ? 'border-[#8E2825] bg-[#8E2825] text-[#FFFDFC] dark:border-[#E4C37A] dark:bg-[#F3EFE6] dark:text-[#141210]'
                                : 'border-[#E5E2DD] bg-[#FFFDFC] text-[#242221] focus:border-[#242221] dark:border-[#342F28] dark:bg-[#1B1815] dark:text-[#E8E2D7] dark:focus:border-[#D4AF6A]'
                            }`}
                          >
                            <option value="">全部标签</option>
                            {tagRegistry.map((entry) => (
                              <option key={entry.name} value={entry.name}>
                                {entry.name} ({entry.count})
                              </option>
                            ))}
                          </select>
                        </>
                      )}

                      <label htmlFor="mobile-sort-select" className="sr-only">
                        排序方式
                      </label>
                      <select
                        id="mobile-sort-select"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortOption)}
                        className="h-10 min-w-0 w-full rounded-lg border border-[#E5E2DD] bg-[#FFFDFC] px-2.5 text-[16px] font-medium text-[#242221] focus:border-[#242221] focus:outline-none sm:h-8 sm:w-auto sm:px-2.5 md:text-xs dark:border-[#342F28] dark:bg-[#1B1815] dark:text-[#E8E2D7] dark:focus:border-[#D4AF6A]"
                      >
                        <option value="recent">最近收录</option>
                        <option value="rating">评分最高</option>
                        <option value="year">年代最新</option>
                        <option value="title">名称排序</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-between gap-2 sm:justify-end">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="toggle-advanced-filters-btn"
                          aria-expanded={advancedFiltersOpen}
                          onClick={() => setAdvancedFiltersOpen((v) => !v)}
                          className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                            advancedFiltersOpen ||
                            activeAdvancedFilterCount > 0 ||
                            activeMobileDrawerFilterCount > 0
                              ? 'border-[#8E2825] bg-[#8E2825] text-[#FFFDFC] dark:border-[#F3EFE6] dark:bg-[#F3EFE6] dark:text-[#141210]'
                              : 'border-[#E5E2DD] bg-[#FFFDFC] text-[#6C6763] hover:border-[#CFCBC4] hover:text-[#242221] dark:border-[#342F28] dark:bg-[#1B1815] dark:text-[#BDB5A8] dark:hover:border-[#D4AF6A] dark:hover:text-[#F3EFE6]'
                          }`}
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="sm:hidden">筛选与排序</span>
                          <span className="hidden sm:inline">筛选</span>
                          {activeMobileDrawerFilterCount > 0 && (
                            <span className="font-mono text-[11px] tabular-nums sm:hidden">
                              ({activeMobileDrawerFilterCount})
                            </span>
                          )}
                          {activeAdvancedFilterCount > 0 && (
                            <span className="hidden font-mono text-[11px] tabular-nums sm:inline">
                              ({activeAdvancedFilterCount})
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid="toggle-batch-mode-btn"
                          aria-pressed={batchMode}
                          onClick={() => {
                            setBatchMode((prev) => {
                              if (prev) setBatchSelectedIds([]);
                              return !prev;
                            });
                          }}
                          className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                            batchMode
                              ? 'border-[#8E2825] bg-[#8E2825] text-[#FFFDFC]'
                              : 'border-[#E5E2DD] bg-[#FFFDFC] text-[#6C6763] hover:border-[#CFCBC4] hover:text-[#242221] dark:border-[#342F28] dark:bg-[#1B1815] dark:text-[#BDB5A8] dark:hover:border-[#D4AF6A] dark:hover:text-[#F3EFE6]'
                          }`}
                        >
                          <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{batchMode ? '退出批量' : '批量'}</span>
                        </button>

                        {activeFilterCount > 0 && (
                          <button
                            type="button"
                            data-testid="reset-filters-inline-btn"
                            onClick={handleResetFilters}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E2DD] bg-[#FFFDFC] px-2 text-xs font-medium text-[#6C6763] whitespace-nowrap cursor-pointer transition-colors hover:border-[#CFCBC4] hover:text-[#242221] dark:border-[#6B3229] dark:bg-[#351B17] dark:text-[#F28C7B] dark:hover:bg-[#46231D]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>重置</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          data-testid="stat-total"
                          className="font-mono text-[12px] tabular-nums text-[#6C6763] shrink-0 dark:text-[#9A9184]"
                        >
                          {filteredItems.length} 件
                        </span>

                        {/* Grid / Poster / List View Mode Switcher */}
                        <div
                          role="group"
                          aria-label="视图切换"
                          className="inline-flex rounded-lg border border-[#E5E2DD] bg-[#EFEDE9] p-0.5 dark:border-[#322D27] dark:bg-[#211D19]"
                        >
                          <button
                            type="button"
                            data-testid="view-mode-grid"
                            aria-pressed={viewMode === 'grid'}
                            aria-label="画廊网格视图"
                            title="画廊网格"
                            onClick={() => setViewMode('grid')}
                            className={`flex h-7 w-8 items-center justify-center rounded-md cursor-pointer transition-colors ${
                              viewMode === 'grid'
                                ? 'bg-[#FFFDFC] text-[#8E2825] shadow-2xs dark:bg-[#353029] dark:text-[#F5F1E8]'
                                : 'text-[#6C6763] hover:text-[#242221] dark:text-[#9A9184] dark:hover:text-[#F3EFE6]'
                            }`}
                          >
                            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            data-testid="view-mode-poster"
                            aria-pressed={viewMode === 'poster'}
                            aria-label="纯海报墙视图"
                            title="纯海报墙"
                            onClick={() => setViewMode('poster')}
                            className={`flex h-7 w-8 items-center justify-center rounded-md cursor-pointer transition-colors ${
                              viewMode === 'poster'
                                ? 'bg-[#FFFDFC] text-[#8E2825] shadow-2xs dark:bg-[#353029] dark:text-[#F5F1E8]'
                                : 'text-[#6C6763] hover:text-[#242221] dark:text-[#9A9184] dark:hover:text-[#F3EFE6]'
                            }`}
                          >
                            <Image className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            data-testid="view-mode-list"
                            aria-pressed={viewMode === 'list'}
                            aria-label="名录列表视图"
                            title="名录列表"
                            onClick={() => setViewMode('list')}
                            className={`flex h-7 w-8 items-center justify-center rounded-md cursor-pointer transition-colors ${
                              viewMode === 'list'
                                ? 'bg-[#FFFDFC] text-[#8E2825] shadow-2xs dark:bg-[#353029] dark:text-[#F5F1E8]'
                                : 'text-[#6C6763] hover:text-[#242221] dark:text-[#9A9184] dark:hover:text-[#F3EFE6]'
                            }`}
                          >
                            <List className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Collapsible Multi-Dimensional Faceted Filters (Includes Status/Tag/Sort on Mobile) */}
              {items.length > 0 && advancedFiltersOpen && (
                <div
                  data-testid="advanced-filters-panel"
                  className="mt-3 rounded-2xl border border-[#E5E2DD] bg-[#FFFDFC] p-3.5 dark:border-[#322D27] dark:bg-[#1D1A17]"
                >
                  {/* Mobile-Only Status / Tag / Sort Controls Inside Drawer */}
                  <div className="mb-3 grid grid-cols-2 gap-2.5 border-b border-[#E5E2DD] pb-3 sm:hidden dark:border-[#2C2721]">
                    <div>
                      <label
                        htmlFor="drawer-status-filter"
                        className="mb-1 block text-[11px] font-medium text-[#6C6763] dark:text-[#A59D90]"
                      >
                        收藏状态
                      </label>
                      <select
                        id="drawer-status-filter"
                        value={statusFilter}
                        onChange={(e) =>
                          setStatusFilter(
                            e.target.value as 'all' | CollectionStatus
                          )
                        }
                        className="h-10 w-full rounded-xl border border-[#E5E2DD] bg-[#F6F5F2] px-2.5 text-[16px] text-[#242221] focus:border-[#242221] focus:outline-none dark:border-[#3A342D] dark:bg-[#24201C] dark:text-[#F3EFE6] dark:focus:border-[#D4AF6A]"
                      >
                        <option value="all">全部状态</option>
                        <option value="favorite">挚爱</option>
                        <option value="watched">已看 / 已收录</option>
                        <option value="watching">在追 / 关注中</option>
                        <option value="watchlist">想看 / 待补档</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="drawer-sort-select"
                        className="mb-1 block text-[11px] font-medium text-[#6C6763] dark:text-[#A59D90]"
                      >
                        排序方式
                      </label>
                      <select
                        id="drawer-sort-select"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortOption)}
                        className="h-10 w-full rounded-xl border border-[#E5E2DD] bg-[#F6F5F2] px-2.5 text-[16px] text-[#242221] focus:border-[#242221] focus:outline-none dark:border-[#3A342D] dark:bg-[#24201C] dark:text-[#F3EFE6] dark:focus:border-[#D4AF6A]"
                      >
                        <option value="recent">最近收录</option>
                        <option value="rating">评分最高</option>
                        <option value="year">年代最新</option>
                        <option value="title">名称排序</option>
                      </select>
                    </div>

                    {tagRegistry.length > 0 && (
                      <div className="col-span-2">
                        <label
                          htmlFor="drawer-tag-filter"
                          className="mb-1 block text-[11px] font-medium text-[#6C6763] dark:text-[#A59D90]"
                        >
                          标签筛选
                        </label>
                        <select
                          id="drawer-tag-filter"
                          value={activeTag}
                          onChange={(e) => setActiveTag(e.target.value)}
                          className="h-10 w-full rounded-xl border border-[#E5E2DD] bg-[#F6F5F2] px-2.5 text-[16px] text-[#242221] focus:border-[#242221] focus:outline-none dark:border-[#3A342D] dark:bg-[#24201C] dark:text-[#F3EFE6] dark:focus:border-[#D4AF6A]"
                        >
                          <option value="">全部标签</option>
                          {tagRegistry.map((entry) => (
                            <option key={entry.name} value={entry.name}>
                              {entry.name} ({entry.count})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div>
                      <label
                        htmlFor="filter-decade"
                        className="mb-1 block text-[11px] font-medium text-[#6C6763] dark:text-[#A59D90]"
                      >
                        上映年代
                      </label>
                      <select
                        id="filter-decade"
                        data-testid="filter-decade-select"
                        value={decadeFilter}
                        onChange={(e) =>
                          setDecadeFilter(e.target.value as DecadeFilterOption)
                        }
                        className="h-10 w-full rounded-xl border border-[#E5E2DD] bg-[#F6F5F2] px-2.5 text-[16px] text-[#242221] focus:border-[#242221] focus:outline-none md:text-xs dark:border-[#3A342D] dark:bg-[#24201C] dark:text-[#F3EFE6] dark:focus:border-[#D4AF6A]"
                      >
                        {DECADE_FILTER_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="filter-region"
                        className="mb-1 block text-[11px] font-medium text-[#6C6763] dark:text-[#A59D90]"
                      >
                        国家 / 地区
                      </label>
                      <select
                        id="filter-region"
                        data-testid="filter-region-select"
                        value={regionFilter}
                        onChange={(e) => setRegionFilter(e.target.value)}
                        className="h-10 w-full rounded-xl border border-[#E5E2DD] bg-[#F6F5F2] px-2.5 text-[16px] text-[#242221] focus:border-[#242221] focus:outline-none md:text-xs dark:border-[#3A342D] dark:bg-[#24201C] dark:text-[#F3EFE6] dark:focus:border-[#D4AF6A]"
                      >
                        <option value="">全部地区</option>
                        {regionRegistry.map((reg) => (
                          <option key={reg.name} value={reg.name}>
                            {reg.name} ({reg.count})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="filter-rating-bucket"
                        className="mb-1 block text-[11px] font-medium text-[#6C6763] dark:text-[#A59D90]"
                      >
                        评分档位
                      </label>
                      <select
                        id="filter-rating-bucket"
                        data-testid="filter-rating-select"
                        value={ratingBucketFilter}
                        onChange={(e) =>
                          setRatingBucketFilter(
                            e.target.value as RatingBucketFilterOption
                          )
                        }
                        className="h-10 w-full rounded-xl border border-[#E5E2DD] bg-[#F6F5F2] px-2.5 text-[16px] text-[#242221] focus:border-[#242221] focus:outline-none md:text-xs dark:border-[#3A342D] dark:bg-[#24201C] dark:text-[#F3EFE6] dark:focus:border-[#D4AF6A]"
                      >
                        <option value="all">全部评分</option>
                        <option value="5">五星神作</option>
                        <option value="4plus">四星及以上</option>
                        <option value="3minus">三星及以下</option>
                        <option value="unrated">尚未评分</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="filter-completeness"
                        className="mb-1 block text-[11px] font-medium text-[#6C6763] dark:text-[#A59D90]"
                      >
                        成色进度
                      </label>
                      <select
                        id="filter-completeness"
                        data-testid="filter-completeness-select"
                        value={completenessFilter}
                        onChange={(e) =>
                          setCompletenessFilter(
                            e.target.value as CompletenessFilterOption
                          )
                        }
                        className="h-10 w-full rounded-xl border border-[#E5E2DD] bg-[#F6F5F2] px-2.5 text-[16px] text-[#242221] focus:border-[#242221] focus:outline-none md:text-xs dark:border-[#3A342D] dark:bg-[#24201C] dark:text-[#F3EFE6] dark:focus:border-[#D4AF6A]"
                      >
                        <option value="all">全部成色</option>
                        <option value="masterpiece">典藏级 (5/5)</option>
                        <option value="needs-polish">待打磨 (&lt;5/5)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {items.length > 0 && (activeAlbum || activeTag) && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {activeAlbum && (
                    <div
                      data-testid="active-album-banner"
                      className="flex flex-1 min-w-[240px] flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E2DD] bg-[#FFFDFC] px-3.5 py-2 dark:border-[#C9A45C]/65 dark:bg-[#221E18]"
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[13px] text-[#242221] md:text-xs dark:text-[#F3EFE6]">
                        <BookOpen
                          className="h-4 w-4 shrink-0 text-[#6C6763] dark:text-[#E4C37A]"
                          aria-hidden="true"
                        />
                        <span className="text-[#6C6763] shrink-0 dark:text-[#A59D90]">图鉴筛选</span>
                        <span className="truncate font-medium">
                          「{activeAlbum.name}」
                        </span>
                        {locatedItem && (
                          <span
                            data-testid="banner-located-indicator"
                            className="inline-flex items-center rounded-lg bg-[#8E2825]/10 px-2 py-0.5 text-[11px] font-medium text-[#8E2825] dark:bg-[#3A2B18] dark:text-[#F2D68A]"
                          >
                            已选中「{locatedItem.title}」
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {locatedItem && (
                          <button
                            type="button"
                            onClick={() => setSelectedItemId(locatedItem.id)}
                            className="inline-flex min-h-[36px] shrink-0 items-center rounded-lg px-2.5 text-[13px] font-medium text-[#8E2825] hover:bg-[#8E2825]/8 cursor-pointer md:text-xs dark:text-[#E4C37A] dark:hover:bg-[#31291D]"
                          >
                            查看详情
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveAlbumId('');
                            setLocatedItemId(null);
                          }}
                          aria-label="清除图鉴筛选"
                          className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-[#6C6763] hover:bg-[#F6F5F2] hover:text-[#242221] cursor-pointer md:text-xs dark:text-[#B8AFA2] dark:hover:bg-[#312B24] dark:hover:text-[#F3EFE6]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>清除</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {activeTag && (
                    <div
                      data-testid="active-tag-banner"
                      className="flex flex-1 min-w-[240px] flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E2DD] bg-[#FFFDFC] px-3.5 py-2 dark:border-[#3A342D] dark:bg-[#1D1A17]"
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[13px] text-[#242221] md:text-xs dark:text-[#F3EFE6]">
                        <Tag
                          className="h-4 w-4 shrink-0 text-[#6C6763] dark:text-[#EB7865]"
                          aria-hidden="true"
                        />
                        <span className="text-[#6C6763] shrink-0 dark:text-[#A59D90]">标签筛选</span>
                        <span className="truncate font-medium">
                          「{activeTag}」
                        </span>
                        {locatedItem && (
                          <span
                            data-testid="banner-located-indicator"
                            className="inline-flex items-center rounded-lg bg-[#8E2825]/10 px-2 py-0.5 text-[11px] font-medium text-[#8E2825] dark:bg-[#3A2B18] dark:text-[#F2D68A]"
                          >
                            已选中「{locatedItem.title}」
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {locatedItem && (
                          <button
                            type="button"
                            onClick={() => setSelectedItemId(locatedItem.id)}
                            className="inline-flex min-h-[36px] shrink-0 items-center rounded-lg px-2.5 text-[13px] font-medium text-[#8E2825] hover:bg-[#8E2825]/8 cursor-pointer md:text-xs dark:text-[#E4C37A] dark:hover:bg-[#31291D]"
                          >
                            查看详情
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTag('');
                            setLocatedItemId(null);
                          }}
                          aria-label="清除标签筛选"
                          className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-[#6C6763] hover:bg-[#F6F5F2] hover:text-[#242221] cursor-pointer md:text-xs dark:text-[#B8AFA2] dark:hover:bg-[#312B24] dark:hover:text-[#F3EFE6]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>清除</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            <ArchiveGrid
              items={filteredItems}
              allItems={displayItems}
              albums={collector.albums}
              loading={!hydrated}
              searchQuery={libraryQuery}
              activeTag={activeTag}
              activeAlbumName={activeAlbum?.name || ''}
              viewMode={viewMode}
              batchMode={batchMode}
              selectedIds={batchSelectedIds}
              locatedItemId={locatedItemId}
              locatedJumpTick={locatedJumpTick}
              onToggleBatchSelect={handleToggleBatchSelect}
              onSelectItem={(item) => {
                if (locatedItemId && item.id !== locatedItemId) {
                  setLocatedItemId(null);
                }
                setSelectedItemId(item.id);
              }}
              onQuickUpdateStatus={handleQuickUpdateStatus}
              onIncrementProgress={handleIncrementProgress}
              onOpenCardModal={(item) => setCardModalItemId(item.id)}
              onJumpToSearch={jumpToSearch}
              onJumpToCreate={() => jumpToCreate()}
              onResetFilters={handleResetFilters}
            />

            {/* 5. Museum Curations Module (藏馆玩法 — Compact Expandable Row on Mobile, Full Salon on Desktop) */}
            {items.length > 0 && (
              <section
                aria-label="藏馆玩法"
                data-testid="gallery-studio-bar"
                className="mx-auto max-w-[1180px] px-4 pb-[calc(6.25rem+env(safe-area-inset-bottom))] pt-3 min-[420px]:px-5 md:px-8 md:pb-14 md:pt-2"
              >
                {/* Mobile Single-Row Collapsible Entry (< md) */}
                <div className="overflow-hidden rounded-xl border border-[#E5E2DD] bg-[#FFFDFC] dark:border-[#2E2821] dark:bg-[#1A1713] md:hidden">
                  <button
                    type="button"
                    data-testid="mobile-salon-toggle"
                    aria-expanded={mobileSalonOpen}
                    onClick={() => setMobileSalonOpen((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-[#F6F5F2] cursor-pointer dark:hover:bg-[#231F1A]"
                  >
                    <div className="flex min-w-0 items-baseline gap-2">
                      <span className="shrink-0 font-editorial text-[14px] font-semibold tracking-[0.02em] text-[#242221] dark:text-[#F4EFE6]">
                        藏馆玩法
                      </span>
                      <span className="truncate text-[11px] text-[#6C6763] dark:text-[#988F82]">
                        今晚看啥 · 金句本 · 星图 · 暗房 · 海报墙
                      </span>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-0.5 text-[11.5px] font-medium ${
                        mobileSalonOpen
                          ? 'text-[#8E2825] dark:text-[#E4C37A]'
                          : 'text-[#6C6763] dark:text-[#E4C37A]'
                      }`}
                    >
                      <span>{mobileSalonOpen ? '收起' : '展开'}</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform duration-200 ${
                          mobileSalonOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>

                  {mobileSalonOpen && (
                    <div
                      data-testid="mobile-salon-panel"
                      className="divide-y divide-[#E5E2DD] border-t border-[#E5E2DD] bg-[#FFFDFC] dark:divide-[#2A241E] dark:border-[#2C261F] dark:bg-[#171410]"
                    >
                      <button
                        type="button"
                        onClick={handleOpenWatchlistBlindBox}
                        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors hover:bg-[#F6F5F2] cursor-pointer dark:hover:bg-[#221E19]"
                      >
                        <span className="flex items-center gap-2.5">
                          <Dices className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#EB7865]" aria-hidden="true" />
                          <span className="text-[13px] font-medium text-[#242221] dark:text-[#F3EFE6]">
                            今晚看啥
                          </span>
                          <span className="text-[11px] text-[#6C6763] dark:text-[#968D80]">
                            盲盒抽卡选片
                          </span>
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 text-[#6C6763]/70" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setQuotesWallOpen(true)}
                        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors hover:bg-[#F6F5F2] cursor-pointer dark:hover:bg-[#221E19]"
                      >
                        <span className="flex items-center gap-2.5">
                          <Quote className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#E4C37A]" aria-hidden="true" />
                          <span className="text-[13px] font-medium text-[#242221] dark:text-[#F3EFE6]">
                            金句本
                          </span>
                          <span className="text-[11px] text-[#6C6763] dark:text-[#968D80]">
                            台词摘录卡册
                          </span>
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 text-[#6C6763]/70" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setGlobalMapInitialId(null);
                          setGlobalMapOpen(true);
                        }}
                        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors hover:bg-[#F6F5F2] cursor-pointer dark:hover:bg-[#221E19]"
                      >
                        <span className="flex items-center gap-2.5">
                          <Compass className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#7AB59E]" aria-hidden="true" />
                          <span className="text-[13px] font-medium text-[#242221] dark:text-[#F3EFE6]">
                            关系星图
                          </span>
                          <span className="text-[11px] text-[#6C6763] dark:text-[#968D80]">
                            影史人物脉络
                          </span>
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 text-[#6C6763]/70" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDarkroomOpen(true)}
                        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors hover:bg-[#F6F5F2] cursor-pointer dark:hover:bg-[#221E19]"
                      >
                        <span className="flex items-center gap-2.5">
                          <MonitorPlay className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#E4C37A]" aria-hidden="true" />
                          <span className="text-[13px] font-medium text-[#242221] dark:text-[#F3EFE6]">
                            暗房巡礼
                          </span>
                          <span className="text-[11px] text-[#6C6763] dark:text-[#968D80]">
                            沉浸全屏展映
                          </span>
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 text-[#6C6763]/70" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setPosterWallConfig({
                            open: true,
                            itemIds: filteredItems.slice(0, 9).map((i) => i.id),
                            title: activeAlbum ? activeAlbum.name : '我的私人光影志',
                          })
                        }
                        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors hover:bg-[#F6F5F2] cursor-pointer dark:hover:bg-[#221E19]"
                      >
                        <span className="flex items-center gap-2.5">
                          <Grid3x3 className="h-3.5 w-3.5 text-[#6C6763] dark:text-[#DDD6C9]" aria-hidden="true" />
                          <span className="text-[13px] font-medium text-[#242221] dark:text-[#F3EFE6]">
                            海报墙
                          </span>
                          <span className="text-[11px] text-[#6C6763] dark:text-[#968D80]">
                            高清拼图导出
                          </span>
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 text-[#6C6763]/70" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Desktop Exhibition Salon (md+) */}
                <div className="hidden rounded-2xl border border-[#E5E2DD] bg-[#FFFDFC] p-5 shadow-[0_2px_10px_-6px_rgba(0,0,0,0.05)] dark:border-[#322C24] dark:bg-gradient-to-b dark:from-[#1D1A16] dark:to-[#171411] md:block">
                  <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#E5E2DD] pb-3 dark:border-[#2C261F]">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#6C6763] uppercase dark:text-[#D9B66B]">
                          CURATORIAL SALON
                        </span>
                        <span
                          aria-hidden="true"
                          className="h-px w-5 bg-[#E5E2DD] dark:bg-[#3A332B]"
                        />
                        <span className="text-[11px] text-[#6C6763] dark:text-[#A39A8C]">
                          私藏展陈与漫游玩法
                        </span>
                      </div>
                      <h2 className="mt-0.5 font-editorial text-[19px] font-semibold text-[#242221] dark:text-[#F4EFE6]">
                        藏馆玩法
                      </h2>
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-3 gap-2.5 lg:grid-cols-5">
                    <button
                      type="button"
                      data-testid="studio-watchlist-blindbox-btn"
                      onClick={handleOpenWatchlistBlindBox}
                      className="group flex min-h-[68px] flex-col items-start justify-between rounded-xl border border-[#E5E2DD] bg-[#F6F5F2]/65 p-3 text-left transition-all hover:-translate-y-0.5 hover:border-[#CFCBC4] hover:bg-[#FFFDFC] cursor-pointer dark:border-[#302A23] dark:bg-[#221E19] dark:hover:border-[#E4C37A]/55"
                    >
                      <div className="flex w-full items-center justify-between">
                        <Dices className="h-4 w-4 text-[#6C6763] dark:text-[#EB7865]" aria-hidden="true" />
                        <span className="font-mono text-[9px] tracking-[0.1em] text-[#6C6763] uppercase dark:text-[#7D756A]">
                          DRAW
                        </span>
                      </div>
                      <div className="mt-2">
                        <p className="text-[13px] font-semibold text-[#242221] dark:text-[#F3EFE6]">
                          今晚看啥
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6C6763] dark:text-[#9E9588]">
                          盲盒抽卡选片
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="studio-quotes-wall-btn"
                      onClick={() => setQuotesWallOpen(true)}
                      className="group flex min-h-[68px] flex-col items-start justify-between rounded-xl border border-[#E5E2DD] bg-[#F6F5F2]/65 p-3 text-left transition-all hover:-translate-y-0.5 hover:border-[#CFCBC4] hover:bg-[#FFFDFC] cursor-pointer dark:border-[#302A23] dark:bg-[#221E19] dark:hover:border-[#E4C37A]/55"
                    >
                      <div className="flex w-full items-center justify-between">
                        <Quote className="h-4 w-4 text-[#6C6763] dark:text-[#E4C37A]" aria-hidden="true" />
                        <span className="font-mono text-[9px] tracking-[0.1em] text-[#6C6763] uppercase dark:text-[#7D756A]">
                          QUOTES
                        </span>
                      </div>
                      <div className="mt-2">
                        <p className="text-[13px] font-semibold text-[#242221] dark:text-[#F3EFE6]">
                          金句本
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6C6763] dark:text-[#9E9588]">
                          台词摘录卡册
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="studio-global-map-btn"
                      onClick={() => {
                        setGlobalMapInitialId(null);
                        setGlobalMapOpen(true);
                      }}
                      className="group flex min-h-[68px] flex-col items-start justify-between rounded-xl border border-[#E5E2DD] bg-[#F6F5F2]/65 p-3 text-left transition-all hover:-translate-y-0.5 hover:border-[#CFCBC4] hover:bg-[#FFFDFC] cursor-pointer dark:border-[#302A23] dark:bg-[#221E19] dark:hover:border-[#7AB59E]/55"
                    >
                      <div className="flex w-full items-center justify-between">
                        <Compass className="h-4 w-4 text-[#6C6763] dark:text-[#7AB59E]" aria-hidden="true" />
                        <span className="font-mono text-[9px] tracking-[0.1em] text-[#6C6763] uppercase dark:text-[#7D756A]">
                          ATLAS
                        </span>
                      </div>
                      <div className="mt-2">
                        <p className="text-[13px] font-semibold text-[#242221] dark:text-[#F3EFE6]">
                          关系星图
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6C6763] dark:text-[#9E9588]">
                          影史人物脉络
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="studio-darkroom-btn"
                      onClick={() => setDarkroomOpen(true)}
                      className="group flex min-h-[68px] flex-col items-start justify-between rounded-xl border border-[#E5E2DD] bg-[#F6F5F2]/65 p-3 text-left transition-all hover:-translate-y-0.5 hover:border-[#CFCBC4] hover:bg-[#FFFDFC] cursor-pointer dark:border-[#302A23] dark:bg-[#221E19] dark:hover:border-[#E4C37A]/55"
                    >
                      <div className="flex w-full items-center justify-between">
                        <MonitorPlay className="h-4 w-4 text-[#6C6763] dark:text-[#E4C37A]" aria-hidden="true" />
                        <span className="font-mono text-[9px] tracking-[0.1em] text-[#6C6763] uppercase dark:text-[#7D756A]">
                          CINEMA
                        </span>
                      </div>
                      <div className="mt-2">
                        <p className="text-[13px] font-semibold text-[#242221] dark:text-[#F3EFE6]">
                          暗房巡礼
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6C6763] dark:text-[#9E9588]">
                          沉浸全屏展映
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="studio-poster-wall-btn"
                      onClick={() =>
                        setPosterWallConfig({
                          open: true,
                          itemIds: filteredItems.slice(0, 9).map((i) => i.id),
                          title: activeAlbum ? activeAlbum.name : '我的私人光影志',
                        })
                      }
                      className="group flex min-h-[68px] flex-col items-start justify-between rounded-xl border border-[#E5E2DD] bg-[#F6F5F2]/65 p-3 text-left transition-all hover:-translate-y-0.5 hover:border-[#CFCBC4] hover:bg-[#FFFDFC] cursor-pointer dark:border-[#302A23] dark:bg-[#221E19] dark:hover:border-[#E4C37A]/55"
                    >
                      <div className="flex w-full items-center justify-between">
                        <Grid3x3 className="h-4 w-4 text-[#6C6763] dark:text-[#DDD6C9]" aria-hidden="true" />
                        <span className="font-mono text-[9px] tracking-[0.1em] text-[#6C6763] uppercase dark:text-[#7D756A]">
                          POSTER
                        </span>
                      </div>
                      <div className="mt-2">
                        <p className="text-[13px] font-semibold text-[#242221] dark:text-[#F3EFE6]">
                          海报墙
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6C6763] dark:text-[#9E9588]">
                          高清拼图导出
                        </p>
                      </div>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {batchMode && (
              <BatchActionBar
                selectedCount={batchSelectedIds.length}
                totalVisibleCount={filteredItems.length}
                albums={collector.albums}
                tagSuggestions={tagRegistry.slice(0, 8).map((t) => t.name)}
                onSelectAll={() =>
                  setBatchSelectedIds(filteredItems.map((it) => it.id))
                }
                onClearSelection={() => setBatchSelectedIds([])}
                onExitBatchMode={() => {
                  setBatchMode(false);
                  setBatchSelectedIds([]);
                }}
                onBatchStatus={handleBatchStatus}
                onBatchAddTag={handleBatchAddTag}
                onBatchAddToAlbum={handleBatchAddToAlbum}
                onOpenPosterWallWithSelection={() => {
                  if (batchSelectedIds.length === 0) return;
                  setPosterWallConfig({
                    open: true,
                    itemIds: batchSelectedIds.slice(0, 9),
                    title: '精选光影海报墙',
                  });
                }}
              />
            )}
          </>
        )}

        {activeTab === 'timeline' && (
          <TimelineMemoriesView
            items={displayItems}
            albums={collector.albums}
            onSelectItem={(it) => setSelectedItemId(it.id)}
            onJumpToSearch={() => jumpToSearch()}
            onJumpToCreate={() => jumpToCreate()}
          />
        )}

        {activeTab === 'search' && (
          <SearchTabView
            existingItems={displayItems}
            initialQuery={pendingSearchQuery}
            initialCategory={pendingSearchCategory}
            initialCategoryTick={pendingSearchCategoryTick}
            onConsumeInitialQuery={() => setPendingSearchQuery('')}
            onCollectResult={handleCollectOnlineResult}
            onJumpToManual={(title, cat) => jumpToCreate(title, cat)}
          />
        )}

        {activeTab === 'create' && (
          <ManualCreateView
            existingItems={displayItems}
            initialTitle={pendingCreateTitle}
            initialCategory={pendingCreateCategory}
            initialRelatedIds={pendingCreateRelatedIds}
            initialRelatedWorkTitle={pendingCreateWorkTitle}
            onConsumePrefill={() => {
              setPendingCreateTitle('');
              setPendingCreateRelatedIds([]);
              setPendingCreateWorkTitle('');
            }}
            onCreateItem={handleCreateManualItem}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileBackupView
            items={displayItems}
            stats={stats}
            collector={collector}
            runtimeMode={runtimeMode}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onCheckInToday={handleCheckInToday}
            onReplaceAll={handleReplaceAll}
            onFilterByTag={handleFilterByTag}
            onFilterByCategory={handleFilterByCategory}
            onSelectItem={(itemId) => setSelectedItemId(itemId)}
            onFilterByCreatorName={(name) => {
              setActiveTab('library');
              setActiveCategory('all');
              setActiveAlbumId('');
              setActiveTag('');
              setLibraryQuery(name);
            }}
            onJumpToSearch={() => jumpToSearch()}
          />
        )}
      </main>

      <OfflineIndicator />

      {/* Action Notice Toast (Shifts to top while PostCollectLinkSheet is open so it never covers sheet buttons) */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`toast-pop-in fixed left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2.5 rounded-xl border border-white/10 bg-[#1A1816] px-4 py-2.5 text-[13px] font-medium text-[#FAF7F0] shadow-xl md:text-xs dark:border-[#D4AF6A]/35 dark:bg-[#24201B] ${
            pendingLinkSuggestion
              ? 'top-[calc(64px+env(safe-area-inset-top))] md:top-[76px]'
              : 'bottom-[calc(76px+env(safe-area-inset-bottom))] md:bottom-6'
          }`}
        >
          <span className="truncate">{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="关闭提示"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#A59D90] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Post-Collection Smart Relation Recommendation Sheet */}
      <PostCollectLinkSheet
        sourceItem={
          pendingLinkSuggestion
            ? displayItems.find((i) => i.id === pendingLinkSuggestion.sourceItemId) ??
              null
            : null
        }
        recommendations={pendingLinkSuggestion?.recommendations ?? []}
        allItems={displayItems}
        onLinkOne={handleLinkExisting}
        onLinkAll={handleLinkMultiple}
        onOpenDetail={(it) => setSelectedItemId(it.id)}
        onClose={() => setPendingLinkSuggestion(null)}
      />

      <MobileNavBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        totalCount={stats.total}
      />

      <DetailDrawer
        item={selectedItem}
        allItems={displayItems}
        albums={collector.albums}
        positionLabel={drawerPositionLabel}
        onPrevItem={prevDrawerItem ? () => setSelectedItemId(prevDrawerItem.id) : undefined}
        onNextItem={nextDrawerItem ? () => setSelectedItemId(nextDrawerItem.id) : undefined}
        onClose={() => setSelectedItemId(null)}
        onSelectRelated={(rel) => setSelectedItemId(rel.id)}
        onFilterByTag={handleFilterByTag}
        onJumpToAlbum={handleJumpToAlbumFromDrawer}
        onAddToAlbum={handleAddItemToAlbumFromDrawer}
        onOpenCardModal={(it) => {
          setSelectedItemId(null);
          setCardModalItemId(it.id);
        }}
        isPinnedToShowcase={Boolean(
          selectedItem &&
            collector.showcase?.primaryMode === 'pinned' &&
            collector.showcase?.pinnedItemId === selectedItem.id
        )}
        onTogglePinShowcase={(it) => void handleTogglePinShowcase(it)}
        onOpenGlobalMap={() => {
          setGlobalMapInitialId(selectedItem?.id ?? null);
          setSelectedItemId(null);
          setGlobalMapOpen(true);
        }}
        onJumpToMedalHall={() => {
          setSelectedItemId(null);
          setActiveTab('profile');
        }}
        onUpdateItem={handleUpdateItem}
        onDeleteItem={handleDeleteItem}
        onCollectAndLink={handleCollectAndLink}
        onLinkExisting={handleLinkExisting}
        onUnlinkItems={handleUnlinkItems}
        onQuickCreateRelated={handleQuickCreateRelated}
      />

      <CollectibleCardModal
        item={cardModalItem}
        allItems={displayItems}
        onClose={() => setCardModalItemId(null)}
        onSelectItem={(it) => setCardModalItemId(it.id)}
        onOpenDetailEdit={(it) => {
          setCardModalItemId(null);
          setSelectedItemId(it.id);
        }}
        onNotice={(msg) => setNotice(msg)}
      />

      <RandomEncounterModal
        open={encounterOpen}
        initialMode={encounterInitialMode}
        item={encounterItem}
        allItems={displayItems}
        drawCount={encounterDrawCount}
        onClose={() => {
          setEncounterOpen(false);
          setEncounterItemId(null);
          setEncounterDrawCount(0);
        }}
        onDrawAnother={handleTriggerRandomEncounter}
        onOpenFullDetail={(it) => {
          setEncounterOpen(false);
          setEncounterItemId(null);
          setEncounterDrawCount(0);
          setSelectedItemId(it.id);
        }}
        onMarkWatching={async (it) => {
          await handleUpdateItem(it.id, { status: 'watching' });
          setNotice(`已将「${it.title}」标记为在追 / 今晚开看`);
        }}
        onJumpToSearch={() => {
          setEncounterOpen(false);
          jumpToSearch();
        }}
      />

      <PosterWallExportModal
        open={posterWallConfig.open}
        allItems={displayItems}
        initialSelectedIds={posterWallConfig.itemIds}
        initialTitle={posterWallConfig.title}
        onClose={() => setPosterWallConfig({ open: false })}
        onNotice={(msg) => setNotice(msg)}
      />

      <QuotesWallModal
        open={quotesWallOpen}
        allItems={displayItems}
        onClose={() => setQuotesWallOpen(false)}
        onSelectItem={(it) => {
          setQuotesWallOpen(false);
          setSelectedItemId(it.id);
        }}
        onNotice={(msg) => setNotice(msg)}
      />

      <GlobalRelationMapModal
        open={globalMapOpen}
        allItems={displayItems}
        initialFocusedId={globalMapInitialId}
        onClose={() => {
          setGlobalMapOpen(false);
          setGlobalMapInitialId(null);
        }}
        onSelectItem={(it) => {
          setGlobalMapOpen(false);
          setGlobalMapInitialId(null);
          setSelectedItemId(it.id);
        }}
        onLinkExisting={handleLinkExisting}
        onLinkPairs={handleLinkPairs}
      />

      <AlbumCuratorModal
        album={editingAlbum}
        allItems={displayItems}
        onClose={() => setEditingAlbum(null)}
        onSaveAlbum={handleSaveEditedAlbum}
        onExportAlbumPoster={(alb, matched) => {
          setEditingAlbum(null);
          setPosterWallConfig({
            open: true,
            itemIds: matched.map((m) => m.id),
            title: alb.name,
          });
        }}
      />

      <ShowcaseCustomizerModal
        open={showcaseCustomizerOpen}
        initialTab={showcaseCustomizerTab}
        config={collector.showcase ?? DEFAULT_SHOWCASE_CONFIG}
        allItems={displayItems}
        onClose={() => setShowcaseCustomizerOpen(false)}
        onSave={handleSaveShowcase}
      />

      <CommandPaletteModal
        open={commandPaletteOpen}
        items={displayItems}
        albums={collector.albums}
        actions={commandPaletteActions}
        spotlightCollapsed={spotlightCollapsed}
        theme={theme}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectItem={(it) => {
          setCommandPaletteOpen(false);
          setSelectedItemId(it.id);
        }}
        onSelectAlbum={(alb) => {
          setCommandPaletteOpen(false);
          setActiveTab('library');
          setActiveAlbumId(alb.id);
          setActiveTag('');
          setLocatedItemId(null);
        }}
        onRunAction={(actionId) => {
          setCommandPaletteOpen(false);
          handleRunCommandAction(actionId);
        }}
        onOnlineSearch={(q) => {
          setCommandPaletteOpen(false);
          jumpToSearch(q);
        }}
      />

      <DarkroomExhibitionModal
        open={darkroomOpen}
        items={displayItems}
        onClose={() => setDarkroomOpen(false)}
        onInspectItem={(it) => {
          setDarkroomOpen(false);
          setSelectedItemId(it.id);
        }}
      />

      {/* Mobile "看全部" Bottom Sheet hosting CuratedCardDecks */}
      {mobileDecksSheetOpen && items.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="精选卡组与全部藏卡"
          data-testid="mobile-curated-decks-sheet"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px] md:hidden"
          onClick={() => setMobileDecksSheetOpen(false)}
        >
          <div
            className="max-h-[84vh] w-full overflow-y-auto rounded-t-2xl border-t border-[#E5E2DD] bg-[#F6F5F2] px-4 pb-[calc(1.75rem+env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-10px_30px_rgba(0,0,0,0.14)] dark:border-[#322C24] dark:bg-[#161310]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-[#D5D1CA] dark:bg-[#3A342C]" />
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-editorial text-[17px] font-semibold tracking-[0.02em] text-[#242221] dark:text-[#F4EFE6]">
                  精选卡组
                </h2>
                <p className="text-[11px] text-[#6C6763] dark:text-[#9B9285]">
                  按挚爱、最新收录、角色与影人翻阅卡组
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileDecksSheetOpen(false)}
                aria-label="关闭精选卡组"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E2DD] bg-[#FFFDFC] text-[#6C6763] transition-colors hover:text-[#242221] cursor-pointer dark:border-[#342E27] dark:bg-[#201C18] dark:text-[#B5ACA0]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <CuratedCardDecks
              hideHeader
              items={displayItems}
              albums={collector.albums}
              heroItemId={heroItemId}
              onSelectItem={(it) => {
                setMobileDecksSheetOpen(false);
                setSelectedItemId(it.id);
              }}
              onOpenCardModal={(it) => {
                setMobileDecksSheetOpen(false);
                setCardModalItemId(it.id);
              }}
              onFilterByDeck={(deckId) => {
                setMobileDecksSheetOpen(false);
                handleFilterByCuratedDeck(deckId);
              }}
              onJumpToSearch={(cat) => {
                setMobileDecksSheetOpen(false);
                jumpToSearch('', cat);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
