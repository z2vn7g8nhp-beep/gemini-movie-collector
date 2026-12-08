import { SummarySource } from './SummarySource';
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Columns2,
  ExternalLink,
  ImagePlus,
  Layers,
  Link2,
  Loader2,
  Maximize2,
  PanelRight,
  PencilLine,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  ArchiveCategory,
  ArchiveItem,
  CharacterProfile,
  CollectionStatus,
  CollectorAlbum,
  OnlineSearchResult,
} from '../types/archive';
import {
  type OnlineRelationsResponse,
  fetchCharacterDossier,
  fetchOnlineRelations,
  fetchSeriesSeasons,
  getRuntimeModeSync,
  searchOnline,
} from '../services/archiveApi';
import {
  readCachedSeasonMetadata,
  type OfficialSeriesSeasonsResult,
} from '../utils/seasonMetadata';
import {
  CATEGORY_LABELS,
  findExistingItemByTitle,
  getStatusLabel,
} from '../utils/archive';
import { resolveCollectibleCardMeta } from '../utils/cardSystem';
import { extractImdbIdFromUrl, hasCjkCharacters } from '../utils/imdbParsers';
import { formatCoverUrlForMode } from '../utils/runtimeEnv';
import {
  mergeCharacterProfile,
  splitCharacterTitle,
} from '../utils/characterProfile';
import { computeItemCompleteness } from '../utils/collector';
import {
  findRecommendedUnlinkedItems,
  isExplicitlyLinked,
} from '../utils/smartLink';
import {
  readCachedRelations,
  writeCachedRelations,
} from '../utils/relationsCache';
import { ArchivalImage } from './ArchivalImage';
import { CharacterDossierSection } from './CharacterDossierSection';
import { CoverPickerModal } from './CoverPickerModal';
import { DetailCrossJumpBar } from './DetailCrossJumpBar';
import { DetailMedalShowcase } from './DetailMedalShowcase';
import { DetailRelationGraph } from './DetailRelationGraph';
import { DetailTagManager } from './DetailTagManager';
import { MobileTopProgressSlider } from './MobileTopProgressSlider';
import { PersonNetworkGraph } from './PersonNetworkGraph';
import { WatchLogSection } from './WatchLogSection';
import { WatchProgressSection } from './WatchProgressSection';
import { DetailRichDossierSection } from './DetailRichDossierSection';
import { formatProgressCompact } from '../utils/watchProgress';
import {
  buildAmbientWashStyle,
  computeFallbackAmbientPalette,
  extractAmbientPaletteFromImage,
  type AmbientPalette,
} from '../utils/ambientColor';
import {
  formatHalfStarRating,
  getBondPresetsForPair,
  getRelationBondLabel,
  getStarVisualState,
  normalizeHalfStarRating,
} from '../utils/richArchive';
import { playArchivalSound } from '../utils/soundEffects';
import {
  type DrawerPhase,
  type DrawerPresenceState,
  type DrawerSwitchDirection,
  completeDrawerExit,
  getContentSwitchClass,
  getDrawerExitDurationMs,
  getDrawerMotionClasses,
  getSecondaryHydrateDelayMs,
  resolveNextDrawerPresence,
} from '../utils/drawerMotion';
import {
  type DossierSectionId,
  buildAccessionMetadataRows,
  buildDossierSectionTabs,
  computeActiveDossierSection,
  computeReadingProgress,
  getDossierSectionOrder,
  resolveDossierTabInteractionMode,
} from '../utils/dossierLayout';
import {
  detectDownwardDismiss,
  detectHorizontalSwipe,
  type TouchPoint,
} from '../utils/touchGestures';

const DRAWER_WIDE_STORAGE_KEY = 'cinearchive.drawerWide.v1';

function loadDrawerWideMode(): boolean {
  try {
    return window.localStorage.getItem(DRAWER_WIDE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function retainKnownLists(next: OnlineRelationsResponse, previous: OnlineRelationsResponse | null) {
  if (!previous) return next;
  const missingPeople = !next.people.length && previous.people.length > 0;
  const missingRoles = !next.characters.length && previous.characters.length > 0;
  if (!missingPeople && !missingRoles) return next;
  return {
    ...next,
    people: missingPeople ? previous.people : next.people,
    characters: missingRoles ? previous.characters : next.characters,
    sources: [...new Set([...next.sources, ...previous.sources])],
    castArticleRevision: next.castArticleRevision || previous.castArticleRevision,
  };
}

interface DetailDrawerProps {
  item: ArchiveItem | null;
  allItems: ArchiveItem[];
  albums?: CollectorAlbum[];
  positionLabel?: string;
  onPrevItem?: () => void;
  onNextItem?: () => void;
  onClose: () => void;
  onSelectRelated: (item: ArchiveItem) => void;
  onFilterByTag: (tag: string, focusItemId?: string) => void;
  onJumpToAlbum?: (albumId: string, focusItemId: string) => void;
  onAddToAlbum?: (albumId: string, itemId: string) => Promise<void>;
  onOpenCardModal?: (item: ArchiveItem) => void;
  isPinnedToShowcase?: boolean;
  onTogglePinShowcase?: (item: ArchiveItem) => void;
  onJumpToMedalHall?: () => void;
  onOpenGlobalMap?: () => void;
  onUpdateItem: (id: string, patch: Partial<ArchiveItem>) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onCollectAndLink: (
    sourceItem: ArchiveItem,
    candidate: OnlineSearchResult
  ) => Promise<void>;
  onLinkExisting: (sourceId: string, targetId: string) => Promise<void>;
  onUnlinkItems: (sourceId: string, targetId: string) => Promise<void>;
  onSetRelationLabel?: (
    sourceId: string,
    targetId: string,
    label: string
  ) => Promise<void>;
  onQuickCreateRelated: (
    sourceItem: ArchiveItem,
    targetCategory: ArchiveCategory
  ) => void;
}

const EMPTY_RELATIONS: OnlineRelationsResponse = {
  films: [],
  people: [],
  characters: [],
  sources: [],
};

const STATUS_CHOICES: CollectionStatus[] = [
  'favorite',
  'watched',
  'watching',
  'watchlist',
];

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

interface DetailDrawerShellProps extends Omit<DetailDrawerProps, 'item'> {
  item: ArchiveItem;
  phase: DrawerPhase;
  prefersReducedMotion: boolean;
}

export function DetailDrawer(props: DetailDrawerProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const incomingId = props.item?.id ?? null;

  const [presence, setPresence] = useState<DrawerPresenceState>(() =>
    props.item
      ? { phase: 'open', renderedItemId: props.item.id }
      : { phase: 'closed', renderedItemId: null }
  );
  const [prevIncomingId, setPrevIncomingId] = useState<string | null>(incomingId);
  const [cachedItem, setCachedItem] = useState<ArchiveItem | null>(props.item);

  if (props.item && props.item !== cachedItem) {
    setCachedItem(props.item);
  }

  if (incomingId !== prevIncomingId) {
    setPrevIncomingId(incomingId);
    const nextPresence = resolveNextDrawerPresence(
      presence,
      incomingId,
      prefersReducedMotion
    );
    if (
      nextPresence.phase !== presence.phase ||
      nextPresence.renderedItemId !== presence.renderedItemId
    ) {
      setPresence(nextPresence);
    }
  }

  useEffect(() => {
    if (presence.phase !== 'closing') return;
    const exitMs = getDrawerExitDurationMs(prefersReducedMotion);
    if (exitMs <= 0) {
      setPresence((prev) => completeDrawerExit(prev));
      return;
    }
    const timer = window.setTimeout(() => {
      setPresence((prev) => completeDrawerExit(prev));
    }, exitMs);
    return () => window.clearTimeout(timer);
  }, [presence.phase, prefersReducedMotion]);

  const activeItem =
    props.item ??
    (presence.phase === 'closing' &&
    cachedItem &&
    cachedItem.id === presence.renderedItemId
      ? cachedItem
      : null);

  if (presence.phase === 'closed' || !activeItem) {
    return null;
  }

  return (
    <DetailDrawerShell
      {...props}
      item={activeItem}
      phase={presence.phase}
      prefersReducedMotion={prefersReducedMotion}
    />
  );
}

function DetailDrawerShell({
  item: savedItem,
  phase,
  prefersReducedMotion,
  allItems,
  albums = [],
  positionLabel,
  onPrevItem,
  onNextItem,
  onClose,
  onSelectRelated: onSelectRelatedProp,
  onFilterByTag,
  onJumpToAlbum,
  onAddToAlbum,
  onOpenCardModal,
  isPinnedToShowcase = false,
  onTogglePinShowcase,
  onJumpToMedalHall,
  onOpenGlobalMap,
  onUpdateItem,
  onDeleteItem,
  onCollectAndLink,
  onLinkExisting,
  onUnlinkItems,
  onSetRelationLabel,
  onQuickCreateRelated,
}: DetailDrawerShellProps) {
  const [switchDirection, setSwitchDirection] =
    useState<DrawerSwitchDirection>('neutral');
  const [hasSwitchedItem, setHasSwitchedItem] = useState(false);
  const [bodyHydrated, setBodyHydrated] = useState(() => prefersReducedMotion);
  const [wideMode, setWideMode] = useState<boolean>(() => loadDrawerWideMode());
  const [isLgViewport, setIsLgViewport] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 1024px)').matches
      : false
  );
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 767px)').matches
      : false
  );
  const [mobileOnlineRelationsOpen, setMobileOnlineRelationsOpen] = useState(false);
  const [mobileManualLinkOpen, setMobileManualLinkOpen] = useState(false);
  const pendingSectionJumpRef = useRef<DossierSectionId | null>(null);
  const dismissSwipeStartRef = useRef<TouchPoint | null>(null);
  const heroSwipeStartRef = useRef<TouchPoint | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mqLg = window.matchMedia('(min-width: 1024px)');
    const mqMobile = window.matchMedia('(max-width: 767px)');
    const onChangeLg = (e: MediaQueryListEvent) => setIsLgViewport(e.matches);
    const onChangeMobile = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    setIsLgViewport(mqLg.matches);
    setIsMobileViewport(mqMobile.matches);
    mqLg.addEventListener('change', onChangeLg);
    mqMobile.addEventListener('change', onChangeMobile);
    return () => {
      mqLg.removeEventListener('change', onChangeLg);
      mqMobile.removeEventListener('change', onChangeMobile);
    };
  }, []);

  const tabInteractionMode = resolveDossierTabInteractionMode(isMobileViewport);

  const handleToggleWideMode = () => {
    setWideMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(DRAWER_WIDE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const useWideLayout = wideMode && isLgViewport;

  const motionClasses = useMemo(
    () => getDrawerMotionClasses(phase, prefersReducedMotion),
    [phase, prefersReducedMotion]
  );

  const contentSwitchClass = useMemo(
    () =>
      getContentSwitchClass(
        switchDirection,
        prefersReducedMotion,
        !hasSwitchedItem
      ),
    [switchDirection, prefersReducedMotion, hasSwitchedItem]
  );

  // Hydrate heavy below-the-fold sections & background relation lookups right after
  // the 220ms entry glide completes so Frame 0 stays locked at 60/120fps.
  useEffect(() => {
    if (bodyHydrated) return;
    const delayMs = getSecondaryHydrateDelayMs(prefersReducedMotion, false);
    if (delayMs <= 0) {
      setBodyHydrated(true);
      return;
    }
    const timer = window.setTimeout(() => {
      startTransition(() => {
        setBodyHydrated(true);
      });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [bodyHydrated, prefersReducedMotion]);

  const handlePrevItem = useCallback(() => {
    if (!onPrevItem) return;
    setSwitchDirection('prev');
    setHasSwitchedItem(true);
    onPrevItem();
  }, [onPrevItem]);

  const handleNextItem = useCallback(() => {
    if (!onNextItem) return;
    setSwitchDirection('next');
    setHasSwitchedItem(true);
    onNextItem();
  }, [onNextItem]);

  const onSelectRelated = useCallback(
    (target: ArchiveItem) => {
      setSwitchDirection('neutral');
      setHasSwitchedItem(true);
      onSelectRelatedProp(target);
    },
    [onSelectRelatedProp]
  );

  const [resolvedFilm, setResolvedFilm] = useState<OnlineSearchResult | null>(null);
  const imdbId = savedItem.category === 'film' && savedItem.sourceName?.includes('IMDb')
    ? extractImdbIdFromUrl(savedItem.sourceUrl) : null;
  const needsProfile = Boolean(imdbId && !hasCjkCharacters(savedItem.summary || ''));
  useEffect(() => {
    setResolvedFilm(null);
    if (!bodyHydrated || phase !== 'open' || !imdbId || !needsProfile) return;
    let active = true;
    searchOnline(imdbId, 'film').then(({ results }) => {
      const match = results.find(row => row.externalId === 'imdb-' + imdbId && row.summaryRevision);
      if (active && match) setResolvedFilm(match);
    }).catch(() => {});
    return () => { active = false; };
  }, [savedItem.id, imdbId, needsProfile, bodyHydrated, phase]);

  // Official per-season episode counts (cached synchronously for instant display, fetched in background)
  const seasonLookupParams = useMemo(
    () => ({
      title: savedItem.title,
      originalTitle: savedItem.originalTitle,
      year: savedItem.year,
      subtitle: savedItem.subtitle,
      tags: savedItem.tags,
      sourceUrl: savedItem.sourceUrl,
      imdbId: extractImdbIdFromUrl(savedItem.sourceUrl) ?? undefined,
    }),
    [
      savedItem.title,
      savedItem.originalTitle,
      savedItem.year,
      savedItem.subtitle,
      savedItem.tags,
      savedItem.sourceUrl,
    ]
  );

  const [seasonMeta, setSeasonMeta] = useState<OfficialSeriesSeasonsResult | null>(
    () =>
      savedItem.category === 'film'
        ? readCachedSeasonMetadata(seasonLookupParams)
        : null
  );
  const [seasonsLoading, setSeasonsLoading] = useState(false);

  useEffect(() => {
    if (savedItem.category !== 'film') {
      setSeasonMeta(null);
      setSeasonsLoading(false);
      return;
    }

    const cached = readCachedSeasonMetadata(seasonLookupParams);
    if (cached) {
      setSeasonMeta(cached);
      setSeasonsLoading(false);
      return;
    }

    setSeasonMeta(null);
    const controller = new AbortController();
    setSeasonsLoading(true);
    fetchSeriesSeasons(seasonLookupParams, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setSeasonMeta(res);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) {
          setSeasonsLoading(false);
        }
      });

    return () => controller.abort();
  }, [savedItem.id, savedItem.category, seasonLookupParams]);

  const item = useMemo(() => {
    if (!imdbId || !needsProfile || resolvedFilm?.externalId !== 'imdb-' + imdbId) return savedItem;
    const rename = !hasCjkCharacters(savedItem.title) && hasCjkCharacters(resolvedFilm.title)
      && (!resolvedFilm.originalTitle || resolvedFilm.originalTitle.toLowerCase() === savedItem.title.toLowerCase());
    return { ...savedItem, title: rename ? resolvedFilm.title : savedItem.title,
      originalTitle: savedItem.originalTitle || (rename ? savedItem.title : undefined),
      summary: resolvedFilm.summary, summaryRevision: resolvedFilm.summaryRevision };
  }, [savedItem, imdbId, needsProfile, resolvedFilm]);
  const [syncedItemId, setSyncedItemId] = useState(item.id);
  const [rating, setRating] = useState(item.rating);
  const [ambientPalette, setAmbientPalette] = useState<AmbientPalette>(() =>
    computeFallbackAmbientPalette(item.title, item.category)
  );
  const [editingBondTargetId, setEditingBondTargetId] = useState<string | null>(null);
  const [bondDraft, setBondDraft] = useState('');

  useEffect(() => {
    let cancelled = false;
    setAmbientPalette(computeFallbackAmbientPalette(item.title, item.category));
    void extractAmbientPaletteFromImage(item.coverUrl, item.title, item.category).then(
      (palette) => {
        if (!cancelled) setAmbientPalette(palette);
      }
    );
    setEditingBondTargetId(null);
    return () => {
      cancelled = true;
    };
  }, [item.id, item.coverUrl, item.title, item.category]);
  const [status, setStatus] = useState<CollectionStatus>(item.status);
  const [quote, setQuote] = useState(item.quote || '');
  const [notes, setNotes] = useState(item.notes || '');
  const [relatedWorkTitle, setRelatedWorkTitle] = useState(item.relatedWorkTitle || '');
  const [portrayedBy, setPortrayedBy] = useState(item.portrayedBy || '');
  const [coverUrlInput, setCoverUrlInput] = useState(item.coverUrl || '');
  const [selectedLinkId, setSelectedLinkId] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [posterLightboxOpen, setPosterLightboxOpen] = useState(false);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const [activeSection, setActiveSection] = useState<DossierSectionId>('overview');
  const activeSectionRef = useRef<DossierSectionId>('overview');
  activeSectionRef.current = activeSection;

  // Structured Character Dossier fields (only used when item.category === 'character')
  const [charAlias, setCharAlias] = useState(item.characterProfile?.alias || '');
  const [charIdentity, setCharIdentity] = useState(item.characterProfile?.identity || '');
  const [charAffiliation, setCharAffiliation] = useState(item.characterProfile?.affiliation || '');
  const [charOrigin, setCharOrigin] = useState(item.characterProfile?.origin || '');
  const [charAbilities, setCharAbilities] = useState(item.characterProfile?.abilities || '');
  const [charFirstAppearance, setCharFirstAppearance] = useState(item.characterProfile?.firstAppearance || '');
  const [charCreator, setCharCreator] = useState(item.characterProfile?.creator || '');
  const [charHighlights, setCharHighlights] = useState(item.characterProfile?.highlights || '');
  const [charBio, setCharBio] = useState(item.characterProfile?.bio || item.summary || '');
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierError, setDossierError] = useState('');
  const [dossierReloadTick, setDossierReloadTick] = useState(0);
  const [editTab, setEditTab] = useState<'notes' | 'dossier'>('notes');
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const relationsSectionRef = useRef<HTMLDivElement | null>(null);
  const editFormRef = useRef<HTMLFormElement | null>(null);
  const graphSectionRef = useRef<HTMLDivElement | null>(null);

  // Live online relation discovery state (for films & people only)
  const [onlineRelations, setOnlineRelations] =
    useState<OnlineRelationsResponse>(EMPTY_RELATIONS);
  const [relationsLoading, setRelationsLoading] = useState(false);
  const [relationsError, setRelationsError] = useState('');
  const [relationsTab, setRelationsTab] = useState<'primary' | 'secondary'>(
    'primary'
  );
  const [relationsReloadTick, setRelationsReloadTick] = useState(0);
  const [linkingKey, setLinkingKey] = useState<string | null>(null);
  const [relationsFilter, setRelationsFilter] = useState('');
  const [relationsExpanded, setRelationsExpanded] = useState(false);

  const syncCharacterFormFromProfile = (
    p?: CharacterProfile,
    fallbackSummary = ''
  ) => {
    setCharAlias(p?.alias || '');
    setCharIdentity(p?.identity || '');
    setCharAffiliation(p?.affiliation || '');
    setCharOrigin(p?.origin || '');
    setCharAbilities(p?.abilities || '');
    setCharFirstAppearance(p?.firstAppearance || '');
    setCharCreator(p?.creator || '');
    setCharHighlights(p?.highlights || '');
    setCharBio(p?.bio || fallbackSummary || '');
  };

  const prevSyncedItemIdRef = useRef<string>(item.id);

  useEffect(() => {
    if (!item) return;
    if (prevSyncedItemIdRef.current === item.id) return;
    prevSyncedItemIdRef.current = item.id;
    setSyncedItemId(item.id);
    setRating(item.rating);
    setStatus(item.status);
    setQuote(item.quote || '');
    setNotes(item.notes || '');
    setRelatedWorkTitle(item.relatedWorkTitle || '');
    setPortrayedBy(item.portrayedBy || '');
    setCoverUrlInput(item.coverUrl || '');
    syncCharacterFormFromProfile(item.characterProfile, item.summary);
    setSelectedLinkId('');
    setSavedFeedback('');
    setConfirmDelete(false);
    setRelationsTab('primary');
    setRelationsError('');
    setLinkingKey(null);
    setRelationsFilter('');
    setRelationsExpanded(false);
    setMobileOnlineRelationsOpen(false);
    setMobileManualLinkOpen(false);
    setDossierError('');
    setDossierReloadTick(0);
    setEditTab('notes');
    setPosterLightboxOpen(false);
    setHoverRating(null);
    setSummaryExpanded(false);
    activeSectionRef.current = 'overview';
    setActiveSection('overview');
    bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    if (progressBarRef.current) {
      progressBarRef.current.style.width = '0%';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  // Keep hero quick controls synced if item rating/status updates externally
  useEffect(() => {
    setRating(item.rating);
    setStatus(item.status);
  }, [item.rating, item.status]);

  // Auto-clear brief save/quick-action feedback toast
  useEffect(() => {
    if (!savedFeedback) return;
    const timer = window.setTimeout(() => setSavedFeedback(''), 2400);
    return () => window.clearTimeout(timer);
  }, [savedFeedback]);

  // Auto-enrich Character Dossier from Wikipedia / Wikidata / exact Bangumi ID
  useEffect(() => {
    if (!bodyHydrated || phase !== 'open') return;
    if (!item || item.category !== 'character') {
      setDossierLoading(false);
      return;
    }

    const isManualRefresh = dossierReloadTick > 0;
    if (!isManualRefresh && item.characterProfile?.enrichedAt) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    const currentItem = item;

    async function enrichCharacter() {
      setDossierLoading(true);
      setDossierError('');
      try {
        const data = await fetchCharacterDossier(
          {
            title: currentItem.title,
            originalTitle: currentItem.originalTitle,
            relatedWorkTitle: currentItem.relatedWorkTitle,
            sourceUrl: currentItem.sourceUrl,
          },
          controller.signal
        );
        if (cancelled) return;

        const fetched = data.profile || {};
        const hasFetchedValues = Object.entries(fetched).some(
          ([k, v]) => k !== 'dossierSource' && typeof v === 'string' && v.trim().length > 0
        );

        const merged = mergeCharacterProfile(currentItem.characterProfile, {
          ...fetched,
          enrichedAt: new Date().toISOString(),
        });

        if (hasFetchedValues) {
          setCharAlias((prev) => prev || merged.alias || '');
          setCharIdentity((prev) => prev || merged.identity || '');
          setCharAffiliation((prev) => prev || merged.affiliation || '');
          setCharOrigin((prev) => prev || merged.origin || '');
          setCharAbilities((prev) => prev || merged.abilities || '');
          setCharFirstAppearance((prev) => prev || merged.firstAppearance || '');
          setCharCreator((prev) => prev || merged.creator || '');
          setCharBio((prev) => {
            if (prev && prev !== currentItem.summary) return prev;
            return merged.bio || prev;
          });
        } else if (isManualRefresh) {
          setDossierError('公开资料库暂未收录该角色详情，可在下方手动完善设定');
        }

        await onUpdateItem(currentItem.id, { characterProfile: merged });
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === 'AbortError')) {
          return;
        }
        if (isManualRefresh) {
          setDossierError('角色资料检索暂时超时，请稍后重试');
        }
      } finally {
        if (!cancelled) {
          setDossierLoading(false);
        }
      }
    }

    void enrichCharacter();
    return () => {
      cancelled = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, dossierReloadTick, bodyHydrated, phase]);

  // Auto-discover online cast / characters / filmography for Films & People (skipped for Characters!)
  // Uses persistent localStorage cache so re-opening the app or detail drawer displays immediately without reloading.
  useEffect(() => {
    if (!bodyHydrated || phase !== 'open') return;
    if (!item || item.category === 'character') {
      setOnlineRelations(EMPTY_RELATIONS);
      setRelationsLoading(false);
      return;
    }

    const reqParams = {
      category: (item.category === 'film' ? 'film' : 'person') as 'film' | 'person',
      title: item.title,
      originalTitle: item.originalTitle,
      sourceUrl: item.sourceUrl,
      year: item.year,
      tags: item.tags,
      subtitle: item.subtitle,
    };

    const isManualRefresh = relationsReloadTick > 0;
    const cached = !isManualRefresh ? readCachedRelations(reqParams) : null;
    if (cached) {
      setOnlineRelations(cached);
      setRelationsLoading(false);
      setRelationsError('');
      const primaryCount =
        item.category === 'film' ? cached.people.length : cached.films.length;
      const secondaryCount = cached.characters.length;
      if (primaryCount === 0 && secondaryCount > 0) {
        setRelationsTab('secondary');
      } else {
        setRelationsTab('primary');
      }
      return;
    }

    const previous = item.category === 'film' ? readCachedRelations(reqParams, true) : null;
    if (!isManualRefresh) setRelationsTab('primary');
    const controller = new AbortController();
    let cancelled = false;

    async function fetchRelations() {
      setRelationsLoading(true);
      setRelationsError('');
      if (!isManualRefresh) {
        setOnlineRelations(previous || EMPTY_RELATIONS);
      }

      try {
        const next = await fetchOnlineRelations(reqParams, controller.signal, preview => {
          if (!cancelled) setOnlineRelations(retainKnownLists(preview, previous));
        });
        if (cancelled) return;
        const displayed = retainKnownLists(next, previous);
        setOnlineRelations(displayed);
        writeCachedRelations(reqParams, displayed, displayed !== next);

        const primaryCount =
          item!.category === 'film' ? displayed.people.length : displayed.films.length;
        const secondaryCount = displayed.characters.length;
        if (primaryCount === 0 && secondaryCount > 0) {
          setRelationsTab('secondary');
        }
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === 'AbortError')) {
          return;
        }
        setRelationsError('联网检索演职员与角色暂时超时，请点击重试');
      } finally {
        if (!cancelled) {
          setRelationsLoading(false);
        }
      }
    }

    void fetchRelations();
    return () => {
      cancelled = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, relationsReloadTick, bodyHydrated, phase]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (coverPickerOpen) return;
      if (posterLightboxOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setPosterLightboxOpen(false);
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        if (editFormRef.current) {
          e.preventDefault();
          editFormRef.current.requestSubmit();
        }
        return;
      }
      if (e.key === 'Escape') {
        onClose();
        return;
      }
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
      if (e.key === 'ArrowLeft' && onPrevItem) {
        e.preventDefault();
        handlePrevItem();
      } else if (e.key === 'ArrowRight' && onNextItem) {
        e.preventDefault();
        handleNextItem();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [
    coverPickerOpen,
    posterLightboxOpen,
    onClose,
    onPrevItem,
    onNextItem,
    handlePrevItem,
    handleNextItem,
  ]);

  const relatedItems = useMemo(
    () =>
      allItems.filter(
        (other) => other.id !== item.id && isExplicitlyLinked(item, other)
      ),
    [allItems, item]
  );
  const relatedIdSet = useMemo(
    () => new Set(relatedItems.map((r) => r.id)),
    [relatedItems]
  );
  const smartRecommendations = useMemo(
    () => (bodyHydrated ? findRecommendedUnlinkedItems(item, allItems, 5) : []),
    [bodyHydrated, item, allItems]
  );
  const linkableCandidates = useMemo(
    () =>
      bodyHydrated
        ? allItems.filter(
            (other) => other.id !== item.id && !relatedIdSet.has(other.id)
          )
        : [],
    [bodyHydrated, allItems, item.id, relatedIdSet]
  );

  // Configure two contextual online relation tabs depending on item category
  const primaryTabLabel =
    item.category === 'film'
      ? '演职员（影人）'
      : item.category === 'person'
        ? '参演 / 执导影视'
        : '出处影视';
  const secondaryTabLabel =
    item.category === 'character' ? '饰演 / 配音' : '登场角色';

  const primaryList =
    item.category === 'film' ? onlineRelations.people : onlineRelations.films;
  const secondaryList =
    item.category === 'character'
      ? onlineRelations.people
      : onlineRelations.characters;

  const visibleOnlineList =
    relationsTab === 'primary' ? primaryList : secondaryList;
  const filmCoverage = (count: number) => count ? `已收录 ${count}` : relationsLoading ? '查询中' : '待补充';
  const totalOnlineCount = primaryList.length + secondaryList.length;

  const filterNorm = relationsFilter.trim().toLowerCase();
  const filteredOnlineList = useMemo(
    () =>
      filterNorm
        ? visibleOnlineList.filter((cand) =>
            [cand.title, cand.originalTitle, cand.subtitle, cand.portrayedBy]
              .filter(Boolean)
              .join(' ')
              .toLowerCase()
              .includes(filterNorm)
          )
        : visibleOnlineList,
    [visibleOnlineList, filterNorm]
  );
  const displayedOnlineList =
    relationsExpanded || filterNorm
      ? filteredOnlineList
      : filteredOnlineList.slice(0, 12);

  const imdbTitleId = item.category === 'film' ? extractImdbIdFromUrl(item.sourceUrl) : null;
  const isCharacter = item.category === 'character';
  const completeness = useMemo(() => computeItemCompleteness(item), [item]);
  const charTitleParts = isCharacter
    ? splitCharacterTitle(item.title)
    : { primaryName: item.title, secondaryAlias: undefined };

  const linkedWorkItem = isCharacter
    ? relatedItems.find((r) => r.category === 'film')
    : undefined;
  const linkedActorItem = isCharacter
    ? relatedItems.find((r) => r.category === 'person')
    : undefined;

  const quickCreateTargets: ArchiveCategory[] =
    item.category === 'film' ? ['person', 'character'] : ['film', 'character'];

  const scrollToSectionNow = useCallback((id: DossierSectionId) => {
    if (id === 'overview') {
      bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (id === 'relations') {
      relationsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (id === 'notes') {
      editFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      graphSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  useEffect(() => {
    if (!bodyHydrated || !pendingSectionJumpRef.current) return;
    const target = pendingSectionJumpRef.current;
    pendingSectionJumpRef.current = null;
    requestAnimationFrame(() => {
      scrollToSectionNow(target);
    });
  }, [bodyHydrated, scrollToSectionNow]);

  const switchMobileTabNow = useCallback((id: DossierSectionId) => {
    activeSectionRef.current = id;
    setActiveSection(id);
    if (!bodyHydrated) {
      setBodyHydrated(true);
    }
    bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    if (progressBarRef.current) {
      progressBarRef.current.style.width = '0%';
    }
  }, [bodyHydrated]);

  const handleJumpToTop = () => {
    if (tabInteractionMode === 'tabpanel') {
      switchMobileTabNow('overview');
      return;
    }
    setActiveSection('overview');
    scrollToSectionNow('overview');
  };

  const handleJumpToRelations = () => {
    if (tabInteractionMode === 'tabpanel') {
      switchMobileTabNow('relations');
      return;
    }
    setActiveSection('relations');
    if (!bodyHydrated) {
      pendingSectionJumpRef.current = 'relations';
      setBodyHydrated(true);
      return;
    }
    scrollToSectionNow('relations');
  };

  const handleJumpToEditNotes = () => {
    setEditTab('notes');
    if (tabInteractionMode === 'tabpanel') {
      switchMobileTabNow('notes');
      return;
    }
    setActiveSection('notes');
    if (!bodyHydrated) {
      pendingSectionJumpRef.current = 'notes';
      setBodyHydrated(true);
      return;
    }
    requestAnimationFrame(() => {
      scrollToSectionNow('notes');
    });
  };

  const handleJumpToEditSpecs = () => {
    setEditTab('dossier');
    if (tabInteractionMode === 'tabpanel') {
      switchMobileTabNow('notes');
      return;
    }
    setActiveSection('notes');
    if (!bodyHydrated) {
      pendingSectionJumpRef.current = 'notes';
      setBodyHydrated(true);
      return;
    }
    requestAnimationFrame(() => {
      scrollToSectionNow('notes');
    });
  };

  const handleJumpToGraph = () => {
    if (tabInteractionMode === 'tabpanel') {
      switchMobileTabNow('graph');
      return;
    }
    setActiveSection('graph');
    if (!bodyHydrated) {
      pendingSectionJumpRef.current = 'graph';
      setBodyHydrated(true);
      return;
    }
    scrollToSectionNow('graph');
  };

  const handleJumpToSection = (id: DossierSectionId) => {
    if (id === 'overview') handleJumpToTop();
    else if (id === 'relations') handleJumpToRelations();
    else if (id === 'notes') handleJumpToEditNotes();
    else handleJumpToGraph();
  };

  const handleBodyScroll = useCallback(() => {
    const scrollEl = bodyScrollRef.current;
    if (scrollEl && scrollEl.scrollTop > 12 && !bodyHydrated) {
      setBodyHydrated(true);
    }
    if (tabInteractionMode === 'tabpanel') {
      return;
    }
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = bodyScrollRef.current;
      if (!el) return;
      const progress = computeReadingProgress(
        el.scrollTop,
        el.scrollHeight,
        el.clientHeight
      );
      if (progressBarRef.current) {
        progressBarRef.current.style.width = `${progress}%`;
      }

      const containerTop = el.getBoundingClientRect().top;
      const getOffset = (node: HTMLElement | null) =>
        node ? node.getBoundingClientRect().top - containerTop + el.scrollTop : undefined;

      const nextActive = computeActiveDossierSection(
        el.scrollTop,
        {
          overview: 0,
          relations: getOffset(relationsSectionRef.current),
          notes: getOffset(editFormRef.current),
          graph: getOffset(graphSectionRef.current),
        },
        Math.max(0, el.scrollHeight - el.clientHeight),
        96,
        getDossierSectionOrder(item.category)
      );
      if (nextActive !== activeSectionRef.current) {
        activeSectionRef.current = nextActive;
        setActiveSection(nextActive);
      }
    });
  }, [bodyHydrated, item.category, tabInteractionMode]);

  const handleQuickRating = (starVal: number) => {
    const normalized = normalizeHalfStarRating(starVal);
    const nextRating = rating === normalized ? 0 : normalized;
    setRating(nextRating);
    setSavedFeedback(
      nextRating > 0 ? `已评 ${formatHalfStarRating(nextRating)} 星` : '已清除评分'
    );
    if (nextRating > 0) playArchivalSound('chime');
    void onUpdateItem(item.id, { rating: nextRating });
  };

  const handleQuickStatus = (nextStatus: CollectionStatus) => {
    if (nextStatus === status) return;
    setStatus(nextStatus);
    setSavedFeedback(`状态已更新为「${getStatusLabel(nextStatus, item.category)}」`);
    if (nextStatus === 'favorite') playArchivalSound('chime');
    void onUpdateItem(item.id, { status: nextStatus });
  };

  const accessionMetadataRows = useMemo(
    () => buildAccessionMetadataRows(item, item.watchLogs?.length ?? 0),
    [item]
  );

  const isDirty = (() => {
    if (syncedItemId !== item.id) return false;
    if (rating !== item.rating) return true;
    if (status !== item.status) return true;
    if (quote.trim() !== (item.quote || '').trim()) return true;
    if (notes.trim() !== (item.notes || '').trim()) return true;
    if (relatedWorkTitle.trim() !== (item.relatedWorkTitle || '').trim()) return true;
    if (portrayedBy.trim() !== (item.portrayedBy || '').trim()) return true;
    if (coverUrlInput.trim() !== (item.coverUrl || '').trim()) return true;
    if (isCharacter) {
      const p = item.characterProfile;
      if (charAlias.trim() !== (p?.alias || '').trim()) return true;
      if (charIdentity.trim() !== (p?.identity || '').trim()) return true;
      if (charAffiliation.trim() !== (p?.affiliation || '').trim()) return true;
      if (charOrigin.trim() !== (p?.origin || '').trim()) return true;
      if (charAbilities.trim() !== (p?.abilities || '').trim()) return true;
      if (charFirstAppearance.trim() !== (p?.firstAppearance || '').trim()) return true;
      if (charCreator.trim() !== (p?.creator || '').trim()) return true;
      if (charHighlights.trim() !== (p?.highlights || '').trim()) return true;
      if (charBio.trim() !== (p?.bio || item.summary || '').trim()) return true;
    }
    return false;
  })();

  const handleResetDraft = () => {
    setRating(item.rating);
    setStatus(item.status);
    setQuote(item.quote || '');
    setNotes(item.notes || '');
    setRelatedWorkTitle(item.relatedWorkTitle || '');
    setPortrayedBy(item.portrayedBy || '');
    setCoverUrlInput(item.coverUrl || '');
    syncCharacterFormFromProfile(item.characterProfile, item.summary);
    setSavedFeedback('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedFeedback('');
    try {
      const patch: Partial<ArchiveItem> = {
        rating,
        status,
        quote: quote.trim() || undefined,
        notes: notes.trim(),
        relatedWorkTitle: relatedWorkTitle.trim() || undefined,
        portrayedBy: portrayedBy.trim() || undefined,
        coverUrl: coverUrlInput.trim()
          ? formatCoverUrlForMode(coverUrlInput.trim(), getRuntimeModeSync())
          : undefined,
      };

      if (isCharacter) {
        patch.characterProfile = {
          ...(item.characterProfile || {}),
          alias: charAlias.trim() || undefined,
          identity: charIdentity.trim() || undefined,
          affiliation: charAffiliation.trim() || undefined,
          origin: charOrigin.trim() || undefined,
          abilities: charAbilities.trim() || undefined,
          firstAppearance: charFirstAppearance.trim() || undefined,
          creator: charCreator.trim() || undefined,
          highlights: charHighlights.trim() || undefined,
          bio: charBio.trim() || undefined,
          enrichedAt:
            item.characterProfile?.enrichedAt || new Date().toISOString(),
        };
      }

      await onUpdateItem(item.id, patch);
      setSavedFeedback('已保存档案修订');
    } finally {
      setSaving(false);
    }
  };

  const handleAddLink = async () => {
    if (!selectedLinkId) return;
    await onLinkExisting(item.id, selectedLinkId);
    setSelectedLinkId('');
  };

  const handleRemoveLink = async (removeId: string) => {
    await onUnlinkItems(item.id, removeId);
  };

  const handleCollectCandidate = async (candidate: OnlineSearchResult) => {
    setLinkingKey(candidate.externalId);
    try {
      await onCollectAndLink(item, candidate);
    } finally {
      setLinkingKey(null);
    }
  };

  const handleLinkCandidate = async (existingId: string, key: string) => {
    setLinkingKey(key);
    try {
      await onLinkExisting(item.id, existingId);
    } finally {
      setLinkingKey(null);
    }
  };

  const handleConfirmDelete = async () => {
    await onDeleteItem(item.id);
    onClose();
  };

  const handleChangeProgress = async (next: ArchiveItem['progress']) => {
    await onUpdateItem(item.id, { progress: next });
    if (!next) {
      setSavedFeedback('已清除追剧标记');
    } else {
      setSavedFeedback(`已标记 ${formatProgressCompact(next)}`);
    }
  };

  const cardMeta = useMemo(() => resolveCollectibleCardMeta(item), [item]);
  const cardArchetypeClass =
    cardMeta.archetype === 'favorite'
      ? 'collectible-archetype-favorite'
      : cardMeta.archetype === 'character'
        ? 'collectible-archetype-character'
        : cardMeta.archetype === 'person'
          ? 'collectible-archetype-person'
          : '';

  const posterPlateBlock = (
    <div
      className={
        useWideLayout
          ? 'mx-auto w-full max-w-[208px]'
          : 'w-[122px] shrink-0 self-start min-[420px]:w-[136px] sm:w-[152px]'
      }
    >
      <div
        className={`collectible-card-frame ${cardArchetypeClass} p-1.5 sm:p-2`}
      >
        <div className="mb-1 flex items-center justify-between gap-1 px-0.5 font-mono text-[9px] font-semibold tracking-[0.06em] tabular-nums">
          <span className="truncate text-[#7A7165] dark:text-[#A9A092]">
            {item.accessionNo}
          </span>
          <span
            className={
              cardMeta.archetype === 'favorite'
                ? 'text-[#966918] dark:text-[#ECCB81]'
                : cardMeta.archetype === 'character'
                  ? 'text-[#2D6159] dark:text-[#84BEB3]'
                  : 'text-[#8C8377] dark:text-[#A39A8C]'
            }
          >
            {cardMeta.rarityCode}
          </span>
        </div>
        <button
          type="button"
          data-testid="poster-lightbox-trigger"
          onClick={() => {
            if (item.coverUrl) {
              setPosterLightboxOpen(true);
            } else {
              setCoverPickerOpen(true);
            }
          }}
          aria-label={
            item.coverUrl
              ? `放大赏析「${item.title}」海报`
              : `为「${item.title}」选择封面`
          }
          className="gallery-cover-frame group relative block w-full overflow-hidden rounded-[9px] border border-[#DDD5C6] shadow-[0_10px_24px_-14px_rgba(24,18,12,0.38)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B43B2B] dark:border-[#3A342C] dark:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.75)]"
        >
          <ArchivalImage
            src={item.coverUrl}
            alt={`${item.title}封面`}
            title={item.title}
            category={item.category}
            className="aspect-[3/4] w-full rounded-[8px]"
            imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
          {item.coverUrl && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center rounded-lg border border-[#F6D88C]/35 bg-[#25173B]/75 text-[#FFF8FC] opacity-85 backdrop-blur-xs transition-opacity duration-150 md:opacity-0 md:group-hover:opacity-100"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </span>
          )}
        </button>
      </div>
      <button
        type="button"
        data-testid="change-cover-btn"
        onClick={() => setCoverPickerOpen(true)}
        className="mt-2 inline-flex min-h-[34px] w-full items-center justify-center gap-1 rounded-lg px-2 text-[12px] font-medium text-[#7D5F84] transition-colors hover:bg-[#FAF2FA] hover:text-[#BD4E82] whitespace-nowrap cursor-pointer md:text-[11px] dark:text-[#BBA7CE] dark:hover:bg-[#2A2040] dark:hover:text-[#F6D88C]"
      >
        <ImagePlus className="h-3.5 w-3.5 shrink-0 text-[#BD4E82] dark:text-[#F6B4D6]" aria-hidden="true" />
        <span>更换封面</span>
      </button>
    </div>
  );

  const identityHeaderBlock = (
    <>
      {/* Unboxed Completeness Kicker */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
        <span
          className={`font-medium tracking-[0.04em] ${
            completeness.tier === 'masterpiece'
              ? 'text-[#9B6B22] dark:text-[#F6D88C]'
              : 'text-[#7D5F84] dark:text-[#BBA7CE]'
          }`}
        >
          ✦ {completeness.tierLabel}级
        </span>
        <span className="font-mono tabular-nums text-[#8E6F94] dark:text-[#A894BC]">
          {completeness.score}/{completeness.maxScore}
        </span>
        <span
          aria-hidden="true"
          className="inline-grid w-14 grid-cols-5 gap-0.5"
        >
          {[0, 1, 2, 3, 4].map((idx) => (
            <span
              key={idx}
              className={`h-[2.5px] rounded-full ${
                idx < completeness.score
                  ? completeness.tier === 'masterpiece'
                    ? 'bg-gradient-to-r from-[#DDA86B] to-[#E5B85B] dark:from-[#F6D88C] dark:to-[#E5BE6C]'
                    : 'bg-gradient-to-r from-[#D45E94] to-[#B058B8] dark:from-[#F0A0C8] dark:to-[#C69CF2]'
                  : 'bg-[#F0DFEE] dark:bg-[#3A2E54]'
              }`}
            />
          ))}
        </span>
        {completeness.tier !== 'masterpiece' && completeness.missingLabels[0] && (
          <button
            type="button"
            onClick={handleJumpToEditNotes}
            className="text-[#9B6B22] underline decoration-[#E2C28E] underline-offset-4 transition-colors hover:text-[#BD4E82] cursor-pointer dark:text-[#F6D88C] dark:decoration-[#765D36] dark:hover:text-[#F6B4D6]"
          >
            补齐「{completeness.missingLabels[0]}」
          </button>
        )}
      </div>

      {/* Title & Subtitle */}
      <h2
        id="detail-drawer-title"
        className={`mt-2 font-editorial font-medium leading-[1.2] tracking-[0.01em] text-[#3B2640] dark:text-[#FAF4FC] ${
          useWideLayout
            ? 'text-[34px]'
            : 'text-[24px] min-[420px]:text-[26px] sm:text-[28px]'
        }`}
      >
        {charTitleParts.primaryName}
      </h2>
      {isCharacter && charTitleParts.secondaryAlias && (
        <p className="mt-0.5 text-[14px] font-medium text-[#7D5F84] dark:text-[#BBA7CE]">
          {charTitleParts.secondaryAlias}
        </p>
      )}
      {item.originalTitle && (
        <p className="mt-1 break-words text-[13px] tracking-[0.01em] text-[#8E6F94] md:text-xs dark:text-[#A894BC]">
          {item.originalTitle}
        </p>
      )}

      {isCharacter ? (
        <div className="mt-2 space-y-1 text-[13px] text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]">
          {(item.relatedWorkTitle || linkedWorkItem) && (
            <p className="truncate">
              <span className="text-[#8E6F94] dark:text-[#A894BC]">出处：</span>
              {linkedWorkItem ? (
                <button
                  type="button"
                  onClick={() => onSelectRelated(linkedWorkItem)}
                  className="font-medium text-[#3B2640] underline decoration-[#DFB7D9] underline-offset-4 hover:text-[#BD4E82] cursor-pointer dark:text-[#FAF4FC] dark:decoration-[#66508A] dark:hover:text-[#F6B4D6]"
                >
                  《{linkedWorkItem.title}》
                </button>
              ) : (
                <span className="font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                  《{item.relatedWorkTitle}》
                </span>
              )}
            </p>
          )}
          {(item.portrayedBy || linkedActorItem) && (
            <p className="truncate">
              <span className="text-[#8E6F94] dark:text-[#A894BC]">饰演：</span>
              {linkedActorItem ? (
                <button
                  type="button"
                  onClick={() => onSelectRelated(linkedActorItem)}
                  className="font-medium text-[#3B2640] underline decoration-[#DFB7D9] underline-offset-4 hover:text-[#BD4E82] cursor-pointer dark:text-[#FAF4FC] dark:decoration-[#66508A] dark:hover:text-[#F6B4D6]"
                >
                  {linkedActorItem.title}
                </button>
              ) : (
                <span className="font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                  {item.portrayedBy}
                </span>
              )}
            </p>
          )}
        </div>
      ) : (
        item.subtitle && (
          <p className="mt-1.5 text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]">
            {item.subtitle}
          </p>
        )
      )}
    </>
  );

  const quickControlsBlock = (
    <>
      {/* Instant 1-Click Half-Star (0.5 Step) 5-Star Rating */}
      <div
        data-testid="hero-quick-rating"
        className={`${useWideLayout ? 'mt-0' : 'mt-3.5'} flex items-center gap-0.5 sm:gap-1`}
        onMouseLeave={() => setHoverRating(null)}
      >
        {[1, 2, 3, 4, 5].map((starVal) => {
          const displayVal = hoverRating ?? item.rating;
          const visual = getStarVisualState(displayVal, starVal);
          const halfVal = starVal - 0.5;
          return (
            <div
              key={starVal}
              className="relative flex h-8 w-8 items-center justify-center rounded-lg transition-transform duration-150 hover:scale-110"
            >
              {/* Visual star (full / half / empty) */}
              <div className="pointer-events-none relative h-[19px] w-[19px] sm:h-[18px] sm:w-[18px]">
                <Star
                  className={`h-full w-full transition-colors ${
                    visual === 'full'
                      ? 'fill-[#E0A745] text-[#D49838] dark:fill-[#F6D88C] dark:text-[#F6D88C]'
                      : 'text-[#E3CAE3] dark:text-[#4D3D6E]'
                  }`}
                />
                {visual === 'half' && (
                  <span className="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
                    <Star className="h-[19px] w-[19px] fill-[#E0A745] text-[#D49838] sm:h-[18px] sm:w-[18px] dark:fill-[#F6D88C] dark:text-[#F6D88C]" />
                  </span>
                )}
              </div>
              {/* Left-half hit zone (.5) */}
              <button
                type="button"
                data-testid={`hero-star-${halfVal}`}
                onMouseEnter={() => setHoverRating(halfVal)}
                onClick={() => void handleQuickRating(halfVal)}
                aria-label={
                  item.rating === halfVal
                    ? `取消 ${halfVal} 星评分`
                    : `评为 ${halfVal} 星`
                }
                aria-pressed={item.rating >= halfVal}
                className="absolute inset-y-0 left-0 w-1/2 cursor-pointer"
              />
              {/* Right-half hit zone (.0) */}
              <button
                type="button"
                data-testid={`hero-star-${starVal}`}
                onMouseEnter={() => setHoverRating(starVal)}
                onClick={() => void handleQuickRating(starVal)}
                aria-label={
                  item.rating === starVal
                    ? `取消 ${starVal} 星评分`
                    : `评为 ${starVal} 星`
                }
                aria-pressed={item.rating >= starVal}
                className="absolute inset-y-0 right-0 w-1/2 cursor-pointer"
              />
            </div>
          );
        })}
        <span className="ml-1.5 shrink-0 whitespace-nowrap font-mono text-[12px] tabular-nums text-[#7D5F84] dark:text-[#BBA7CE]">
          {item.rating > 0 ? (
            <>
              <span>{formatHalfStarRating(item.rating)}</span>
              <span className="hidden sm:inline"> / 5</span>
            </>
          ) : (
            '点击半星评分'
          )}
        </span>
      </div>

      {/* Instant 1-Click 4-State Status Switcher */}
      <div
        data-testid="hero-quick-status"
        role="group"
        aria-label="快捷切换收藏状态"
        className="mt-2.5 grid grid-cols-4 gap-1 rounded-xl border border-[#ECD6EA] bg-[#FAF2FA]/90 p-1 dark:border-[#493A68] dark:bg-[#1E1730]/90"
      >
        {STATUS_CHOICES.map((st) => {
          const active = item.status === st;
          const isFav = st === 'favorite';
          return (
            <button
              key={st}
              type="button"
              data-testid={`hero-status-${st}`}
              aria-pressed={active}
              onClick={() => void handleQuickStatus(st)}
              className={`min-h-[38px] rounded-lg px-1.5 text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-60 sm:min-h-[34px] ${
                active
                  ? isFav
                    ? 'bg-gradient-to-r from-[#D45E94] to-[#B058B8] text-[#FFFBFD] shadow-xs ring-1 ring-[#F6D88C]/50 dark:from-[#E5BE6C] dark:to-[#DDA86B] dark:text-[#231438]'
                    : 'bg-[#3B2640] text-[#FFFBFD] shadow-xs dark:bg-[#F6D88C] dark:text-[#231438]'
                  : 'text-[#7D5F84] hover:bg-[#FFFBFD] hover:text-[#BD4E82] dark:text-[#BBA7CE] dark:hover:bg-[#2A2040] dark:hover:text-[#FAF4FC]'
              }`}
            >
              {getStatusLabel(st, item.category)}
            </button>
          );
        })}
      </div>
    </>
  );

  const accessionLedgerBlock = (
    <div className="dossier-verso-header-plate mt-4 p-3.5 sm:p-4">
      <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[#EFE0EE] pb-2 dark:border-[#3D3158]">
        <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#9B6B22] uppercase dark:text-[#F6D88C]">
          ✦ CARD VERSO · 卡背档案铭文
        </span>
        <span
          className={`collectible-stamp ${
            cardMeta.archetype === 'favorite'
              ? 'collectible-stamp-favorite'
              : cardMeta.archetype === 'character'
                ? 'collectible-stamp-rewatch'
                : 'collectible-stamp-masterpiece'
          }`}
        >
          {cardMeta.rarityCode} · {cardMeta.archetypeLabel}
        </span>
      </div>
      <dl
        data-testid="dossier-accession-ledger"
        className={`grid grid-cols-2 gap-x-4 gap-y-3 ${
          useWideLayout ? '' : 'sm:grid-cols-3'
        }`}
      >
        {accessionMetadataRows.map((row) => (
          <div key={row.key} className="min-w-0">
            <dt className="text-[11px] tracking-[0.06em] text-[#8E6F94] dark:text-[#A894BC]">
              {row.label}
            </dt>
            <dd
              className={`mt-0.5 truncate text-[13px] font-medium text-[#3B2640] md:text-xs dark:text-[#FAF4FC] ${
                row.mono ? 'font-mono tabular-nums' : ''
              }`}
            >
              {row.href ? (
                <a
                  href={row.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex max-w-full items-center gap-1 text-[#3B2640] underline decoration-[#DFB7D9] underline-offset-4 transition-colors hover:text-[#BD4E82] dark:text-[#FAF4FC] dark:decoration-[#66508A] dark:hover:text-[#F6D88C]"
                >
                  <span className="truncate">{row.value}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              ) : (
                row.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );

  const crossJumpBlock = (
    <DetailCrossJumpBar
      item={item}
      allItems={allItems}
      albums={albums}
      onJumpToAlbum={(albumId, focusItemId) =>
        onJumpToAlbum?.(albumId, focusItemId)
      }
      onJumpToTag={(tag, focusItemId) => onFilterByTag(tag, focusItemId)}
      onAddToAlbum={onAddToAlbum}
    />
  );

  const watchProgressBlock =
    item.category === 'film' ? (
      <WatchProgressSection
        progress={item.progress}
        officialSeasons={seasonMeta?.seasons}
        seasonsSource={seasonMeta?.source}
        onChangeProgress={handleChangeProgress}
      />
    ) : null;

  const completenessStripBlock = (
    <div
      data-testid={isMobileViewport ? 'mobile-overview-completeness' : undefined}
      className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]"
    >
      <span
        className={`font-medium tracking-[0.04em] ${
          completeness.tier === 'masterpiece'
            ? 'text-[#9B6B22] dark:text-[#F6D88C]'
            : 'text-[#7D5F84] dark:text-[#BBA7CE]'
        }`}
      >
        档案完整度 · {completeness.tierLabel}级
      </span>
      <span className="font-mono tabular-nums text-[#8E6F94] dark:text-[#A894BC]">
        {completeness.score}/{completeness.maxScore}
      </span>
      <span aria-hidden="true" className="inline-grid w-14 grid-cols-5 gap-0.5">
        {[0, 1, 2, 3, 4].map((idx) => (
          <span
            key={idx}
            className={`h-[2.5px] rounded-full ${
              idx < completeness.score
                ? completeness.tier === 'masterpiece'
                  ? 'bg-gradient-to-r from-[#DDA86B] to-[#E5B85B] dark:from-[#F6D88C] dark:to-[#E5BE6C]'
                  : 'bg-gradient-to-r from-[#D45E94] to-[#B058B8] dark:from-[#F0A0C8] dark:to-[#C69CF2]'
                : 'bg-[#F0DFEE] dark:bg-[#3A2E54]'
            }`}
          />
        ))}
      </span>
      {completeness.tier !== 'masterpiece' && completeness.missingLabels[0] && (
        <button
          type="button"
          onClick={handleJumpToEditNotes}
          className="text-[#9B6B22] underline decoration-[#E2C28E] underline-offset-4 transition-colors hover:text-[#BD4E82] cursor-pointer dark:text-[#F6D88C] dark:decoration-[#765D36] dark:hover:text-[#F6B4D6]"
        >
          补齐「{completeness.missingLabels[0]}」
        </button>
      )}
    </div>
  );

  const editorialStoryBlocks = (
    <>
      {/* Editorial Pull Quote (Card Verso Letterpress Slip) */}
      {item.quote && (
        <blockquote className="collectible-archetype-quote mt-5 rounded-2xl border px-5 py-4 text-center shadow-2xs">
          <span className="block font-mono text-[10px] font-semibold tracking-[0.18em] text-[#9B6B22] uppercase dark:text-[#F6D88C]">
            ✦ EXCERPT · 经典台词摘录
          </span>
          <p className="mt-2 font-editorial text-[16.5px] italic leading-[1.75] text-[#3B2640] md:text-[17px] dark:text-[#FAF4FC]">
            “{item.quote}”
          </p>
        </blockquote>
      )}

      {/* Curator's Personal Notes Reading Block (Elevated Archival Slip) */}
      {!isCharacter && item.notes?.trim() && (
        <section
          aria-label="私人短评与策展手记"
          data-testid="dossier-curator-notes"
          className="royal-court-card mt-5 rounded-2xl px-4.5 py-4"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#EFE0EE] pb-2 dark:border-[#3D3158]">
            <h3 className="font-mono text-[10.5px] font-semibold tracking-[0.14em] text-[#9B6B22] uppercase dark:text-[#F6D88C]">
              ✦ CURATOR NOTES · 馆主短评与手记
            </h3>
            <button
              type="button"
              onClick={handleJumpToEditNotes}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7D5F84] transition-colors hover:text-[#BD4E82] cursor-pointer dark:text-[#BBA7CE] dark:hover:text-[#F6D88C]"
            >
              <PencilLine className="h-3 w-3" aria-hidden="true" />
              <span>续写</span>
            </button>
          </div>
          <p className="mt-2.5 whitespace-pre-line text-[14.5px] leading-[1.82] text-[#3B2640] md:text-[14px] dark:text-[#EFE4FA]">
            {item.notes}
          </p>
        </section>
      )}

      {/* Character: Dedicated Structured Dossier Card | Film/Person: Prose Summary */}
      {isCharacter ? (
        <CharacterDossierSection
          item={item}
          loading={dossierLoading}
          error={dossierError}
          onRefresh={() => setDossierReloadTick((t) => t + 1)}
          onJumpToEditSpecs={handleJumpToEditSpecs}
        />
      ) : (
        item.summary && (
          <section aria-label="档案梗概" className="mt-5">
            <h3 className="text-[11px] font-medium tracking-[0.12em] text-[#9B6B22] dark:text-[#F6D88C]">
              ✦ {item.category === 'person' ? '人物简介' : '作品梗概'}
            </h3>
            <p
              className={`mt-2 text-[14.5px] leading-[1.82] text-[#45314B] dark:text-[#E5D8F2] ${
                !summaryExpanded && item.summary.length > 220
                  ? 'line-clamp-4'
                  : ''
              }`}
            >
              {item.summary}
              <SummarySource revision={item.summaryRevision} />
            </p>
            {item.summary.length > 220 && (
              <button
                type="button"
                onClick={() => setSummaryExpanded((v) => !v)}
                className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-[#7D5F84] transition-colors hover:text-[#BD4E82] cursor-pointer dark:text-[#BBA7CE] dark:hover:text-[#F6D88C]"
              >
                <span>{summaryExpanded ? '收起简介' : '展开全文'}</span>
                {summaryExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}
          </section>
        )
      )}

      {/* Watch & Rewatch Log Module for Films */}
      {item.category === 'film' && (
        <WatchLogSection item={item} onUpdateItem={onUpdateItem} />
      )}

      {/* Rich Dossier: 5-Axis Radar, Impression Soundtrack & Still Frames Gallery */}
      <DetailRichDossierSection item={item} onUpdateItem={onUpdateItem} />
    </>
  );

  const linkedItemsListBlock =
    relatedItems.length > 0 ? (
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {relatedItems.map((rel) => {
          const canUnlink =
            item.relatedIds.includes(rel.id) ||
            rel.relatedIds.includes(item.id);
          const bondLabel = getRelationBondLabel(item, rel);
          const isEditingBond = editingBondTargetId === rel.id;
          const bondPresets = getBondPresetsForPair(item.category, rel.category);

          return (
            <div
              key={rel.id}
              data-testid={`linked-item-${rel.id}`}
              className="group/rel flex flex-col rounded-xl border border-[#ECD6EA] bg-[#FFFBFD] p-2.5 transition-colors hover:border-[#DDA86B] dark:border-[#493A68] dark:bg-[#221A34] dark:hover:border-[#F6D88C]/60"
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectRelated(rel)}
                  aria-label={`跳转查看关联${CATEGORY_LABELS[rel.category]}「${rel.title}」`}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                >
                  <ArchivalImage
                    src={rel.coverUrl}
                    alt={rel.title}
                    title={rel.title}
                    category={rel.category}
                    compact
                    className="h-12 w-9 shrink-0 rounded-lg"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#8E6F94] dark:text-[#A894BC]">
                      {CATEGORY_LABELS[rel.category]}
                      {rel.year ? ` · ${rel.year}` : ''}
                      {bondLabel && (
                        <span
                          data-testid={`bond-label-${rel.id}`}
                          className="ml-1.5 font-medium text-[#BD4E82] dark:text-[#F6D88C]"
                        >
                          · 羁绊：{bondLabel}
                        </span>
                      )}
                    </p>
                    <p className="truncate font-editorial text-[14px] font-medium text-[#3B2640] transition-colors group-hover/rel:text-[#BD4E82] dark:text-[#FAF4FC] dark:group-hover/rel:text-[#F6D88C]">
                      {rel.title}
                    </p>
                    {rel.subtitle && (
                      <p className="truncate text-[11px] text-[#7D5F84] dark:text-[#BBA7CE]">
                        {rel.subtitle}
                      </p>
                    )}
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-0.5">
                  {onSetRelationLabel && (
                    <button
                      type="button"
                      data-testid={`edit-bond-btn-${rel.id}`}
                      onClick={() => {
                        if (isEditingBond) {
                          setEditingBondTargetId(null);
                        } else {
                          setEditingBondTargetId(rel.id);
                          setBondDraft(bondLabel ?? '');
                        }
                      }}
                      aria-label={`为「${rel.title}」设置关系称谓`}
                      title={bondLabel ? `修改关系：${bondLabel}` : '标记关系称谓'}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                        bondLabel || isEditingBond
                          ? 'text-[#BD4E82] bg-[#FAF2FA] dark:bg-[#2C2144] dark:text-[#F6D88C]'
                          : 'text-[#9A859F] hover:bg-[#FAF2FA] hover:text-[#BD4E82] dark:text-[#9683AD] dark:hover:bg-[#2C2144] dark:hover:text-[#F6D88C]'
                      }`}
                    >
                      <PencilLine className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {canUnlink && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveLink(rel.id)}
                      aria-label={`取消与「${rel.title}」的关联`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9A9287] transition-colors hover:bg-[#F3EFE8] hover:text-[#B43B2B] cursor-pointer dark:text-[#8E8578] dark:hover:bg-[#2C2721] dark:hover:text-[#F28C7B]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Bond Label Editor */}
              {isEditingBond && onSetRelationLabel && (
                <div className="mt-2.5 space-y-2 border-t border-[#EFE0EE] pt-2.5 dark:border-[#3D3158]">
                  <div className="flex flex-wrap gap-1">
                    {bondPresets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          void onSetRelationLabel(item.id, rel.id, preset);
                          setEditingBondTargetId(null);
                        }}
                        className={`rounded-md border px-2 py-0.5 text-[11px] cursor-pointer transition-colors ${
                          bondLabel === preset
                            ? 'border-[#C25686] bg-[#C25686] text-white dark:border-[#F6D88C] dark:bg-[#F6D88C] dark:text-[#231438]'
                            : 'border-[#E8D2E8] bg-[#FAF4FA] text-[#6B4E71] hover:border-[#DDA86B] dark:border-[#493A68] dark:bg-[#1B142C] dark:text-[#D9C7E8]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={bondDraft}
                      maxLength={18}
                      onChange={(e) => setBondDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void onSetRelationLabel(item.id, rel.id, bondDraft);
                          setEditingBondTargetId(null);
                        }
                      }}
                      placeholder="自定义关系称谓（如 宿敌、缪斯）"
                      data-testid={`bond-input-${rel.id}`}
                      className="h-8 min-w-0 flex-1 rounded-lg border border-[#E8D2E8] bg-[#FAF4FA] px-2.5 text-xs text-[#3B2640] focus:border-[#C25686] focus:outline-none dark:border-[#493A68] dark:bg-[#1B142C] dark:text-[#FAF4FC]"
                    />
                    <button
                      type="button"
                      data-testid={`save-bond-btn-${rel.id}`}
                      onClick={() => {
                        void onSetRelationLabel(item.id, rel.id, bondDraft);
                        setEditingBondTargetId(null);
                      }}
                      className="inline-flex h-8 shrink-0 items-center rounded-lg bg-[#BD4E82] px-2.5 text-[11px] font-medium text-white cursor-pointer dark:bg-[#F6D88C] dark:text-[#231438]"
                    >
                      保存
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    ) : (
      <p className="mt-2.5 text-[13px] leading-relaxed text-[#7A7268] md:text-xs dark:text-[#A59D90]">
        {item.category === 'film'
          ? '尚未关联影人或角色。可展开下方联网名单一键收录关联，或手动建档。'
          : item.category === 'person'
            ? '尚未关联影视或其他藏品，可展开下方联网名单一键收录关联。'
            : '尚未关联馆内影视或影人。收录出处作品或演员后，可在此直接跳转。'}
      </p>
    );

  const smartAndManualLinkBlock = (
    <>
      {/* Smart Unlinked Library Recommendations Based on Work / Actor Names */}
      {smartRecommendations.length > 0 && (
        <div
          data-testid="detail-smart-link-suggestions"
          className="mt-3.5 rounded-xl border border-[#E5D5BE] bg-[#FFFDF8] p-3.5 dark:border-[#5A4930] dark:bg-[#241E16]"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[13px] font-medium text-[#8E6523] md:text-xs dark:text-[#E4C37A]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>发现 {smartRecommendations.length} 项相关未关联藏品</span>
            </p>
            <span className="shrink-0 text-[12px] text-[#8C857B] md:text-[11px] dark:text-[#A59D90]">
              一键建立链接
            </span>
          </div>

          <ul className="mt-2.5 space-y-2">
            {smartRecommendations.map(({ item: recItem, reason }) => (
              <li
                key={`rec-${recItem.id}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#ECE4D6] bg-white p-2.5 dark:border-[#3B3328] dark:bg-[#1A1714]"
              >
                <button
                  type="button"
                  onClick={() => onSelectRelated(recItem)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                >
                  <ArchivalImage
                    src={recItem.coverUrl}
                    alt={recItem.title}
                    title={recItem.title}
                    category={recItem.category}
                    compact
                    className="h-12 w-9 shrink-0 rounded-lg"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-editorial text-[14px] font-medium text-[#1A1816] md:text-xs dark:text-[#F3EFE6]">
                      {recItem.title}
                    </p>
                    <p className="mt-0.5 truncate text-[12px] text-[#6E665C] md:text-[11px] dark:text-[#A59D90]">
                      <span className="text-[#A67C37] dark:text-[#E4C37A]">
                        {CATEGORY_LABELS[recItem.category]}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{reason}</span>
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid={`detail-smart-link-btn-${recItem.id}`}
                  onClick={() => void onLinkExisting(item.id, recItem.id)}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-[#B43B2B] px-3 text-[13px] font-medium text-white whitespace-nowrap cursor-pointer transition-colors hover:bg-[#932D20] active:scale-[0.97] md:min-h-[36px] md:text-xs"
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>一键关联</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Manual Link From Existing Collection */}
      {linkableCandidates.length > 0 && (
        <div className="mt-3 flex items-center gap-2">
          <label htmlFor="add-related-select" className="sr-only">
            选择要关联的藏品
          </label>
          <div className="relative min-w-0 flex-1">
            <Link2
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C857B] md:h-3.5 md:w-3.5 dark:text-[#9A9184]"
              aria-hidden="true"
            />
            <select
              id="add-related-select"
              value={selectedLinkId}
              onChange={(e) => setSelectedLinkId(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#DCD6CB] bg-white pl-9 pr-3 text-[15px] text-[#1A1816] focus:border-[#1A1816] focus:outline-none md:pl-8 md:text-xs dark:border-[#3A342D] dark:bg-[#1D1A17] dark:text-[#F3EFE6] dark:focus:border-[#D4AF6A]"
            >
              <option value="">关联馆内其他条目…</option>
              {linkableCandidates.map((cand) => (
                <option key={cand.id} value={cand.id}>
                  [{CATEGORY_LABELS[cand.category]}] {cand.title}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={!selectedLinkId}
            onClick={() => void handleAddLink()}
            className="inline-flex h-11 shrink-0 items-center gap-1 rounded-xl border border-[#DCD6CB] bg-white px-4 text-[14px] font-medium text-[#1A1816] whitespace-nowrap cursor-pointer disabled:opacity-40 md:px-3.5 md:text-xs dark:border-[#3A342D] dark:bg-[#1D1A17] dark:text-[#F3EFE6] dark:hover:border-[#D4AF6A]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            关联
          </button>
        </div>
      )}
    </>
  );

  const quickCreateButtonsBlock = (
    <div className="mt-3 flex flex-wrap gap-2 border-t border-[#EFECE5] pt-3 dark:border-[#2E2924]">
      {quickCreateTargets.map((targetCat) => (
        <button
          key={targetCat}
          type="button"
          onClick={() => onQuickCreateRelated(item, targetCat)}
          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DCD6CB] bg-[#FAF9F6] px-3 text-[13px] font-medium text-[#1A1816] whitespace-nowrap cursor-pointer active:scale-[0.98] md:min-h-[40px] md:text-xs dark:border-[#3A342D] dark:bg-[#24201C] dark:text-[#F3EFE6] dark:hover:border-[#D4AF6A]"
        >
          <UserPlus
            className="h-3.5 w-3.5 text-[#7A7268] dark:text-[#A59D90]"
            aria-hidden="true"
          />
          手动建档{CATEGORY_LABELS[targetCat]}并关联
        </button>
      ))}
    </div>
  );

  const onlineRelationsInnerBlock = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {imdbTitleId?.startsWith('tt') && (
            <a
              href={`https://www.imdb.com/title/${imdbTitleId}/fullcredits/`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-[#625C54] underline dark:text-[#B8AFA2]"
            >
              IMDb 完整演职员表{' '}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
          {onlineRelations.castArticleRevision && (
            <p className="mt-1 text-xs text-[#625C54] dark:text-[#B8AFA2]">
              角色署名参考
              <a
                className="ml-1 underline"
                href={`https://en.wikipedia.org/w/index.php?oldid=${onlineRelations.castArticleRevision}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                维基百科原文
              </a>
            </p>
          )}
          {onlineRelations.sources.length > 0 && (
            <p className="mt-0.5 text-[12px] text-[#7A7268] md:text-[11px] dark:text-[#A59D90]">
              资料来源：{onlineRelations.sources.join(' · ')}
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={relationsLoading}
          onClick={() => setRelationsReloadTick((t) => t + 1)}
          aria-label="重新检索联网关联"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#625C54] hover:bg-[#F3EFE8] hover:text-[#1A1816] cursor-pointer disabled:opacity-40 dark:text-[#A59D90] dark:hover:bg-[#2C2721] dark:hover:text-[#F3EFE6]"
        >
          <RefreshCw
            className={`h-4 w-4 ${relationsLoading ? 'animate-spin' : ''}`}
          />
        </button>
      </div>

      {/* Segmented Tab Toggle */}
      <div
        role="tablist"
        aria-label="关联类型切换"
        className="mt-2.5 grid grid-cols-2 gap-1 rounded-xl bg-[#EFECE5] p-1 dark:bg-[#24201C]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={relationsTab === 'primary'}
          onClick={() => {
            setRelationsTab('primary');
            setRelationsFilter('');
            setRelationsExpanded(false);
          }}
          className={`min-h-[40px] rounded-lg px-2 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors md:text-xs ${
            relationsTab === 'primary'
              ? 'bg-white text-[#1A1816] shadow-xs dark:bg-[#353029] dark:text-[#F5F1E8]'
              : 'text-[#625C54] dark:text-[#A89F92]'
          }`}
        >
          {primaryTabLabel}
          <span className="ml-1 font-mono text-[12px] tabular-nums opacity-75 md:text-[11px]">
            {item.category === 'film'
              ? filmCoverage(primaryList.length)
              : primaryList.length}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={relationsTab === 'secondary'}
          onClick={() => {
            setRelationsTab('secondary');
            setRelationsFilter('');
            setRelationsExpanded(false);
          }}
          className={`min-h-[40px] rounded-lg px-2 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors md:text-xs ${
            relationsTab === 'secondary'
              ? 'bg-white text-[#1A1816] shadow-xs dark:bg-[#353029] dark:text-[#F5F1E8]'
              : 'text-[#625C54] dark:text-[#A89F92]'
          }`}
        >
          {secondaryTabLabel}
          <span className="ml-1 font-mono text-[12px] tabular-nums opacity-75 md:text-[11px]">
            {item.category === 'film'
              ? filmCoverage(secondaryList.length)
              : secondaryList.length}
          </span>
        </button>
      </div>

      {/* Quick Inline Filter for Large Casts (>8 entries) */}
      {visibleOnlineList.length > 8 && (
        <div className="relative mt-2.5">
          <label htmlFor="online-relations-filter" className="sr-only">
            在联网名单中快速筛查
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C857B] md:h-3.5 md:w-3.5 dark:text-[#9A9184]"
            aria-hidden="true"
          />
          <input
            id="online-relations-filter"
            type="search"
            value={relationsFilter}
            onChange={(e) => setRelationsFilter(e.target.value)}
            placeholder={`在全部 ${visibleOnlineList.length} 位名单中快速查找…`}
            className="h-11 w-full rounded-xl border border-[#DCD6CB] bg-[#FAF9F6] pl-9 pr-9 text-[15px] text-[#1A1816] placeholder:text-[#8C857B] focus:border-[#1A1816] focus:bg-white focus:outline-none md:h-10 md:pl-8 md:pr-8 md:text-xs dark:border-[#3A342D] dark:bg-[#181512] dark:text-[#F3EFE6] dark:placeholder:text-[#8E8578] dark:focus:border-[#D4AF6A] dark:focus:bg-[#1D1A17]"
          />
          {relationsFilter && (
            <button
              type="button"
              onClick={() => setRelationsFilter('')}
              aria-label="清空筛查"
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#625C54] cursor-pointer dark:text-[#A59D90]"
            >
              <X className="h-4 w-4 md:h-3.5 md:w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Content Area */}
      <div className="mt-3">
        {relationsLoading && visibleOnlineList.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#7A7268] dark:text-[#A59D90]">
            <Loader2 className="h-4 w-4 animate-spin text-[#B43B2B] dark:text-[#EB7865]" />
            <span>正在查找演职员与角色…</span>
          </div>
        ) : relationsError && !visibleOnlineList.length ? (
          <div className="py-4 text-center">
            <p className="text-xs text-[#B43B2B] dark:text-[#F28C7B]">
              {relationsError}
            </p>
            <button
              type="button"
              onClick={() => setRelationsReloadTick((t) => t + 1)}
              className="mt-2.5 min-h-[40px] rounded-xl border border-[#DCD6CB] bg-[#FAF9F6] px-4 text-xs font-medium text-[#1A1816] cursor-pointer dark:border-[#3A342D] dark:bg-[#24201C] dark:text-[#F3EFE6]"
            >
              重试检索
            </button>
          </div>
        ) : displayedOnlineList.length > 0 ? (
          <>
            <ul className="space-y-2">
              {displayedOnlineList.map((cand) => {
                const existing = findExistingItemByTitle(
                  allItems,
                  cand.category,
                  cand.title,
                  {
                    originalTitle: cand.originalTitle,
                    sourceUrl: cand.sourceUrl,
                    year: cand.year,
                  }
                );
                const isLinked = existing ? relatedIdSet.has(existing.id) : false;
                const isBusy = linkingKey === cand.externalId;
                const matchedAliasLabel =
                  existing && existing.title !== cand.title
                    ? `馆内：${existing.title}`
                    : undefined;

                return (
                  <li
                    key={cand.externalId}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-[#ECE7DD] bg-[#FAF9F6] p-2 dark:border-[#322D27] dark:bg-[#24201C]"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <ArchivalImage
                        src={existing?.coverUrl || cand.coverUrl}
                        alt={existing?.title || cand.title}
                        title={existing?.title || cand.title}
                        category={cand.category}
                        compact
                        className="h-14 w-11 shrink-0 rounded-lg"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-editorial text-[15px] font-medium text-[#1A1816] md:text-sm dark:text-[#F3EFE6]">
                          {cand.title}
                        </p>
                        {(cand.subtitle || matchedAliasLabel) && (
                          <p className="mt-0.5 line-clamp-1 text-[12px] text-[#625C54] md:text-[11px] dark:text-[#A59D90]">
                            {[cand.subtitle, matchedAliasLabel]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>

                    {isLinked && existing ? (
                      <button
                        type="button"
                        onClick={() => onSelectRelated(existing)}
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-[#D8D1C4] bg-white px-3 text-[13px] font-medium text-[#4B453E] whitespace-nowrap cursor-pointer md:text-xs dark:border-[#3A342D] dark:bg-[#1D1A17] dark:text-[#C4BCB0]"
                      >
                        <Check
                          className="h-3.5 w-3.5 text-[#2A6B46] dark:text-[#6CC492]"
                          aria-hidden="true"
                        />
                        已关联
                      </button>
                    ) : existing ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleLinkCandidate(existing.id, cand.externalId)
                        }
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-[#1A1816] bg-white px-3 text-[13px] font-medium text-[#1A1816] whitespace-nowrap cursor-pointer disabled:opacity-50 md:text-xs dark:border-[#D4AF6A] dark:bg-[#1D1A17] dark:text-[#F3EFE6]"
                      >
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        立即关联
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleCollectCandidate(cand)}
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-[#B43B2B] px-3 text-[13px] font-medium text-white whitespace-nowrap cursor-pointer active:scale-[0.97] transition-transform hover:bg-[#932D20] disabled:opacity-50 md:text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        {isBusy ? '收录中' : '收录关联'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>

            {!filterNorm && filteredOnlineList.length > 12 && (
              <button
                type="button"
                onClick={() => setRelationsExpanded((v) => !v)}
                className="mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl border border-[#DCD6CB] bg-[#FAF9F6] text-[13px] font-medium text-[#3D3832] cursor-pointer active:scale-[0.99] md:min-h-[42px] md:text-xs dark:border-[#3A342D] dark:bg-[#24201C] dark:text-[#E5DED2]"
              >
                {relationsExpanded ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    收起名单
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    展开全部 {filteredOnlineList.length} 位（还有{' '}
                    {filteredOnlineList.length - 12} 位）
                  </>
                )}
              </button>
            )}
          </>
        ) : (
          <p className="py-4 text-center text-[13px] leading-relaxed text-[#7A7268] md:text-xs dark:text-[#A59D90]">
            {filterNorm
              ? `名单中未匹配到「${relationsFilter}」`
              : totalOnlineCount > 0
                ? '当前标签下暂无联网记录，可切换另一个标签查看。'
                : '未从公共资料库检索到该条目的演职员或角色名单，可直接手动建档并自动关联。'}
          </p>
        )}
      </div>
    </>
  );

  const editFormBlock = (
    <form
      ref={editFormRef}
      id="detail-edit-form"
      onSubmit={handleSave}
      className={`${
        isMobileViewport
          ? 'mt-5 space-y-4 border-t border-[#E4DFD5] pt-5 dark:border-[#2E2924]'
          : 'mt-7 space-y-4 border-t border-[#E4DFD5] pt-6 dark:border-[#2E2924]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[13px] font-medium tracking-[0.06em] text-[#7A7268] md:text-xs md:tracking-[0.08em] dark:text-[#A59D90]">
          {isCharacter ? '完善角色档案与评注' : '个人评注与编辑'}
        </h3>
      </div>

      {isCharacter && (
        <div
          role="tablist"
          aria-label="角色编辑分区"
          className="grid grid-cols-2 gap-1 rounded-xl bg-[#EFECE5] p-1 dark:bg-[#24201C]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={editTab === 'notes'}
            onClick={() => setEditTab('notes')}
            className={`min-h-[42px] rounded-lg px-2 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors md:min-h-[40px] md:text-xs ${
              editTab === 'notes'
                ? 'bg-white text-[#1A1816] shadow-xs dark:bg-[#353029] dark:text-[#F5F1E8]'
                : 'text-[#625C54] dark:text-[#A89F92]'
            }`}
          >
            收藏与评注
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={editTab === 'dossier'}
            onClick={() => setEditTab('dossier')}
            className={`min-h-[42px] rounded-lg px-2 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors md:min-h-[40px] md:text-xs ${
              editTab === 'dossier'
                ? 'bg-white text-[#1A1816] shadow-xs dark:bg-[#353029] dark:text-[#F5F1E8]'
                : 'text-[#625C54] dark:text-[#A89F92]'
            }`}
          >
            角色设定档案
          </button>
        </div>
      )}

      {(!isCharacter || editTab === 'notes') && (
        <>
          {/* Status Grid */}
          <div>
            <span className="block text-[13px] font-medium text-[#4B453E] md:text-xs dark:text-[#C4BCB0]">
              收藏状态
            </span>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {STATUS_CHOICES.map((st) => {
                const active = status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatus(st)}
                    className={`min-h-[44px] rounded-xl text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors md:min-h-[42px] md:text-xs ${
                      active
                        ? 'bg-[#1A1816] text-white dark:bg-[#F3EFE6] dark:text-[#141210]'
                        : 'border border-[#DCD6CB] bg-white text-[#4B453E] dark:border-[#3A342D] dark:bg-[#1D1A17] dark:text-[#C4BCB0]'
                    }`}
                  >
                    {getStatusLabel(st, item.category)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 44px Touch Half-Star Rating */}
          <div>
            <span className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]">
              个人评分（支持半星）
            </span>
            <div className="mt-1.5 flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((starVal) => {
                const visual = getStarVisualState(rating, starVal);
                const halfVal = starVal - 0.5;
                return (
                  <div
                    key={starVal}
                    className="relative flex h-11 w-11 items-center justify-center rounded-xl hover:bg-[#FAF2FA] dark:hover:bg-[#2A2040]"
                  >
                    <div className="pointer-events-none relative h-6 w-6">
                      <Star
                        className={`h-6 w-6 ${
                          visual === 'full'
                            ? 'fill-[#E0A745] text-[#D49838] dark:fill-[#F6D88C] dark:text-[#F6D88C]'
                            : 'text-[#E3CAE3] dark:text-[#4D3D6E]'
                        }`}
                      />
                      {visual === 'half' && (
                        <span className="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
                          <Star className="h-6 w-6 fill-[#E0A745] text-[#D49838] dark:fill-[#F6D88C] dark:text-[#F6D88C]" />
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setRating(rating === halfVal ? 0 : halfVal)}
                      aria-label={`评为 ${halfVal} 星`}
                      className="absolute inset-y-0 left-0 w-1/2 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => setRating(rating === starVal ? 0 : starVal)}
                      aria-label={`评为 ${starVal} 星`}
                      className="absolute inset-y-0 right-0 w-1/2 cursor-pointer"
                    />
                  </div>
                );
              })}
              <span className="ml-2 font-mono text-[13px] tabular-nums text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]">
                {rating > 0 ? `${formatHalfStarRating(rating)} / 5` : '未评'}
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="detail-quote"
              className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
            >
              经典台词 / 语录
            </label>
            <input
              id="detail-quote"
              type="text"
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              placeholder="摘录最打动你的一句话…"
              className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] focus:border-[#C25686] focus:outline-none md:h-11 md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA8] dark:focus:border-[#F6D88C]"
            />
          </div>

          {isCharacter && (
            <div>
              <label
                htmlFor="detail-char-highlights"
                className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
              >
                名场面 / 高光时刻
              </label>
              <textarea
                id="detail-char-highlights"
                rows={2}
                value={charHighlights}
                onChange={(e) => setCharHighlights(e.target.value)}
                placeholder="记下最难忘的出场镜头、反转或高光片段…"
                className="mt-1.5 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 py-2.5 text-[16px] leading-relaxed text-[#3B2640] focus:border-[#C25686] focus:outline-none md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA8] dark:focus:border-[#F6D88C]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="detail-notes"
              className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
            >
              {isCharacter ? '喜欢理由 / 收藏手记' : '观影手记 / 收藏理由'}
            </label>
            <textarea
              id="detail-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="写下你的感受或备忘…"
              className="mt-1.5 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 py-2.5 text-[16px] leading-relaxed text-[#3B2640] focus:border-[#C25686] focus:outline-none md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA8] dark:focus:border-[#F6D88C]"
            />
          </div>

          {!isCharacter && (
            <div>
              <label
                htmlFor="detail-work"
                className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
              >
                {item.category === 'person' ? '代表作品' : '导演 / 主创'}
              </label>
              <input
                id="detail-work"
                type="text"
                value={relatedWorkTitle}
                onChange={(e) => setRelatedWorkTitle(e.target.value)}
                className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] focus:border-[#C25686] focus:outline-none md:h-11 md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:focus:border-[#F6D88C]"
              />
            </div>
          )}

          {!isCharacter && (
            <div>
              <label
                htmlFor="detail-cover"
                className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
              >
                自定义封面链接（自动服务端直连代理）
              </label>
              <input
                id="detail-cover"
                type="text"
                value={coverUrlInput}
                onChange={(e) => setCoverUrlInput(e.target.value)}
                placeholder="https://..."
                className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 font-mono text-[16px] text-[#3B2640] focus:border-[#C25686] focus:outline-none md:h-11 md:text-xs dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA8] dark:focus:border-[#F6D88C]"
              />
            </div>
          )}
        </>
      )}

      {isCharacter && editTab === 'dossier' && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="detail-char-alias"
                className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
              >
                别名 / 称号
              </label>
              <input
                id="detail-char-alias"
                type="text"
                value={charAlias}
                onChange={(e) => setCharAlias(e.target.value)}
                placeholder="如 毁灭博士 / 雷神"
                className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] focus:border-[#C25686] focus:outline-none md:h-11 md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA8] dark:focus:border-[#F6D88C]"
              />
            </div>
            <div>
              <label
                htmlFor="detail-char-identity"
                className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
              >
                身份定位
              </label>
              <input
                id="detail-char-identity"
                type="text"
                value={charIdentity}
                onChange={(e) => setCharIdentity(e.target.value)}
                placeholder="如 拉托维尼亚君主 · 科学家"
                className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] focus:border-[#C25686] focus:outline-none md:h-11 md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA8] dark:focus:border-[#F6D88C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="detail-char-affiliation"
                className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
              >
                所属阵营 / 组织
              </label>
              <input
                id="detail-char-affiliation"
                type="text"
                value={charAffiliation}
                onChange={(e) => setCharAffiliation(e.target.value)}
                placeholder="如 复仇者联盟 / 拉托维尼亚"
                className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] focus:border-[#C25686] focus:outline-none md:h-11 md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA8] dark:focus:border-[#F6D88C]"
              />
            </div>
            <div>
              <label
                htmlFor="detail-char-origin"
                className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
              >
                出身 / 籍贯
              </label>
              <input
                id="detail-char-origin"
                type="text"
                value={charOrigin}
                onChange={(e) => setCharOrigin(e.target.value)}
                placeholder="如 阿斯加德 / 布鲁克林"
                className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] focus:border-[#C25686] focus:outline-none md:h-11 md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA8] dark:focus:border-[#F6D88C]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="detail-char-abilities"
              className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
            >
              能力 / 武器 / 性格特质
            </label>
            <input
              id="detail-char-abilities"
              type="text"
              value={charAbilities}
              onChange={(e) => setCharAbilities(e.target.value)}
              placeholder="如 天才智力 · 魔法 · 动力装甲"
              className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] focus:border-[#C25686] focus:outline-none md:h-11 md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA8] dark:focus:border-[#F6D88C]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="detail-char-first"
                className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
              >
                首次登场
              </label>
              <input
                id="detail-char-first"
                type="text"
                value={charFirstAppearance}
                onChange={(e) => setCharFirstAppearance(e.target.value)}
                placeholder="如 《神奇四侠》#5（1962）"
                className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] focus:border-[#C25686] focus:outline-none md:h-11 md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA8] dark:focus:border-[#F6D88C]"
              />
            </div>
            <div>
              <label
                htmlFor="detail-char-creator"
                className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
              >
                原案创作者
              </label>
              <input
                id="detail-char-creator"
                type="text"
                value={charCreator}
                onChange={(e) => setCharCreator(e.target.value)}
                placeholder="如 斯坦·李 · 杰克·科比"
                className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] focus:border-[#C25686] focus:outline-none md:h-11 md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA8] dark:focus:border-[#F6D88C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="detail-work"
                className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
              >
                出处作品
              </label>
              <input
                id="detail-work"
                type="text"
                value={relatedWorkTitle}
                onChange={(e) => setRelatedWorkTitle(e.target.value)}
                className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] focus:border-[#C25686] focus:outline-none md:h-11 md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:focus:border-[#F6D88C]"
              />
            </div>
            <div>
              <label
                htmlFor="detail-actor"
                className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
              >
                饰演演员 / 配音
              </label>
              <input
                id="detail-actor"
                type="text"
                value={portrayedBy}
                onChange={(e) => setPortrayedBy(e.target.value)}
                className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[16px] text-[#3B2640] focus:border-[#C25686] focus:outline-none md:h-11 md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:focus:border-[#F6D88C]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="detail-char-bio"
              className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
            >
              人物小传（角色背景与生平）
            </label>
            <textarea
              id="detail-char-bio"
              rows={4}
              value={charBio}
              onChange={(e) => setCharBio(e.target.value)}
              placeholder="填写角色背景故事、性格演变或人物脉络…"
              className="mt-1.5 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 py-2.5 text-[16px] leading-relaxed text-[#3B2640] focus:border-[#C25686] focus:outline-none md:text-sm dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA8] dark:focus:border-[#F6D88C]"
            />
          </div>

          <div>
            <label
              htmlFor="detail-cover"
              className="block text-[13px] font-medium text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]"
            >
              自定义角色剧照链接（自动服务端直连代理）
            </label>
            <input
              id="detail-cover"
              type="text"
              value={coverUrlInput}
              onChange={(e) => setCoverUrlInput(e.target.value)}
              placeholder="https://..."
              className="mt-1.5 h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 font-mono text-[16px] text-[#3B2640] focus:border-[#C25686] focus:outline-none md:h-11 md:text-xs dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA8] dark:focus:border-[#F6D88C]"
            />
          </div>
        </div>
      )}

      {savedFeedback && (
        <p
          role="status"
          className="rounded-xl border border-[#C8DFD0] bg-[#F2F7F4] px-3.5 py-2.5 text-[13px] font-medium text-[#2A6B46] md:text-xs dark:border-[#2B523B] dark:bg-[#172B20] dark:text-[#6CC492]"
        >
          {savedFeedback}
        </p>
      )}
    </form>
  );

  const deleteActionBlock = (
    <div className="mt-5 flex items-center justify-between border-t border-[#EFE0EE] pt-3 dark:border-[#3D3158]">
      {!confirmDelete ? (
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-[13px] font-medium text-[#8E6F94] hover:text-[#BD4E82] cursor-pointer md:min-h-[42px] md:text-xs dark:text-[#A894BC] dark:hover:text-[#F6B4D6]"
        >
          <Trash2 className="h-4 w-4 md:h-3.5 md:w-3.5" aria-hidden="true" />
          移除此藏品
        </button>
      ) : (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleConfirmDelete()}
            className="min-h-[42px] rounded-xl bg-[#BD4E82] px-4 text-[13px] font-medium text-[#FFFBFD] cursor-pointer md:min-h-[40px] md:text-xs"
          >
            确认移除
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(false)}
            className="min-h-[42px] rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[13px] text-[#7D5F84] cursor-pointer md:min-h-[40px] md:text-xs dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#BBA7CE]"
          >
            取消
          </button>
        </div>
      )}
    </div>
  );

  const mobileSubtitleText = useMemo(() => {
    const parts: string[] = [];
    if (item.subtitle) parts.push(item.subtitle);
    if (item.year && !item.subtitle?.includes(item.year)) {
      parts.push(item.year);
    }
    return parts.join(' · ');
  }, [item.subtitle, item.year]);

  const sectionTabs = buildDossierSectionTabs({
    relatedCount: relatedItems.length,
    tagCount: item.tags.length,
    hasUnsavedChanges: isDirty,
    category: item.category,
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-drawer-title"
      data-testid="detail-drawer-backdrop"
      data-state={phase}
      className={`fixed inset-0 z-50 flex items-end justify-center overflow-hidden bg-[#161310]/48 md:items-stretch md:justify-end dark:bg-black/68 ${motionClasses.backdrop} ${
        phase === 'closing' ? 'pointer-events-none' : ''
      }`}
      onClick={(e) => {
        if (phase !== 'closing' && e.target === e.currentTarget) onClose();
      }}
    >
      {/* Mobile Bottom Sheet -> Side Drawer on Desktop; pure GPU-composited short-travel glide */}
      <div
        data-testid="detail-drawer-panel"
        data-state={phase}
        data-wide-mode={useWideLayout ? 'true' : 'false'}
        data-tab-mode={tabInteractionMode}
        className={`archive-sidebar-panel relative flex h-[94dvh] max-h-[94dvh] w-full max-w-full flex-col overflow-hidden rounded-t-3xl bg-[#FCF7FB] shadow-[0_-14px_34px_-12px_rgba(112,62,126,0.22)] [contain:layout_style] will-change-transform transition-[max-width] duration-200 md:h-full md:max-h-full md:max-w-[600px] md:rounded-none md:border-l md:border-[#ECD9EA] md:shadow-[-18px_0_38px_-14px_rgba(112,62,126,0.2)] dark:bg-[#171224] dark:md:border-[#3A2E54] ${
          wideMode ? 'lg:max-w-[1140px] xl:max-w-[1200px]' : ''
        } ${motionClasses.panel}`}
      >
        {/* Mobile Swipe-Down-to-Dismiss Handle + Sticky Header */}
        <div
          onTouchStart={(e) => {
            const t = e.touches[0];
            if (t) dismissSwipeStartRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const start = dismissSwipeStartRef.current;
            dismissSwipeStartRef.current = null;
            const t = e.changedTouches[0];
            if (
              start &&
              t &&
              detectDownwardDismiss(start, { x: t.clientX, y: t.clientY })
            ) {
              onClose();
            }
          }}
          className="shrink-0"
        >
          <div
            className="flex shrink-0 justify-center pt-2 pb-0.5 md:hidden"
            aria-hidden="true"
          >
            <div className="h-1 w-9 rounded-full bg-[#E1C9E2] dark:bg-[#493B66]" />
          </div>

          {/* Sticky Sheet Header: Compact Icon Row on Mobile, Full Toolbar on Desktop */}
          {isMobileViewport ? (
            <div
              data-testid="mobile-compact-header"
              className="flex shrink-0 items-center justify-between gap-2 border-b border-[#EFE0EE]/90 bg-[#FCF7FB]/95 px-3.5 py-1.5 dark:border-[#34294D] dark:bg-[#171224]/95"
            >
              <div className="flex min-w-0 items-center gap-1.5 text-[12px] text-[#8E6F94] dark:text-[#B49FC8]">
                <span className="truncate font-medium text-[#4A3052] dark:text-[#E9DCF6]">
                  {CATEGORY_LABELS[item.category]}藏卡
                </span>
                {positionLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums">
                      {positionLabel}
                    </span>
                  </>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-0.5">
                {(onPrevItem || onNextItem) && (
                  <>
                    <button
                      type="button"
                      data-testid="drawer-prev-item-btn"
                      disabled={!onPrevItem}
                      onClick={handlePrevItem}
                      aria-label="上一张藏卡"
                      title="上一张"
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[#7D5F84] transition-colors hover:bg-[#FAF2FA] active:bg-[#F3E2F4] disabled:opacity-30 cursor-pointer dark:text-[#BBA7CE] dark:hover:bg-[#2A2040]"
                    >
                      <ChevronLeft className="h-[18px] w-[18px]" />
                    </button>
                    <button
                      type="button"
                      data-testid="drawer-next-item-btn"
                      disabled={!onNextItem}
                      onClick={handleNextItem}
                      aria-label="下一张藏卡"
                      title="下一张"
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[#7D5F84] transition-colors hover:bg-[#FAF2FA] active:bg-[#F3E2F4] disabled:opacity-30 cursor-pointer dark:text-[#BBA7CE] dark:hover:bg-[#2A2040]"
                    >
                      <ChevronRight className="h-[18px] w-[18px]" />
                    </button>
                    <span
                      aria-hidden="true"
                      className="mx-0.5 h-4 w-px bg-[#ECD6EA] dark:bg-[#3D3158]"
                    />
                  </>
                )}

                {onTogglePinShowcase && (
                  <button
                    type="button"
                    data-testid="drawer-pin-showcase-btn"
                    aria-pressed={isPinnedToShowcase}
                    onClick={() => onTogglePinShowcase(item)}
                    aria-label={
                      isPinnedToShowcase
                        ? `取消「${item.title}」的顶栏展位置顶`
                        : `将「${item.title}」设为顶栏主展位`
                    }
                    title={isPinnedToShowcase ? '已置顶展位' : '置顶展位'}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                      isPinnedToShowcase
                        ? 'bg-gradient-to-r from-[#D45E94] to-[#B058B8] text-[#FFFBFD] ring-1 ring-[#F6D88C]/60 dark:from-[#E5BE6C] dark:to-[#DDA86B] dark:text-[#231438]'
                        : 'text-[#7D5F84] hover:bg-[#FAF2FA] hover:text-[#BD4E82] dark:text-[#BBA7CE] dark:hover:bg-[#2A2040] dark:hover:text-[#F6D88C]'
                    }`}
                  >
                    <Pin
                      className={`h-4 w-4 ${isPinnedToShowcase ? 'fill-current' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                )}

                {onOpenCardModal && (
                  <button
                    type="button"
                    data-testid="drawer-card-modal-btn"
                    onClick={() => onOpenCardModal(item)}
                    aria-label="以实体藏卡模式赏析"
                    title="实体藏卡"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-[#9B6B22] transition-colors hover:bg-[#FAF2FA] hover:text-[#BD4E82] cursor-pointer dark:text-[#F6D88C] dark:hover:bg-[#2A2040]"
                  >
                    <Layers className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭档案详情"
                  title="关闭"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[#7D5F84] transition-colors hover:bg-[#FAF2FA] hover:text-[#3B2640] cursor-pointer dark:text-[#BBA7CE] dark:hover:bg-[#2A2040] dark:hover:text-[#FAF4FC]"
                >
                  <X className="h-[18px] w-[18px]" />
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`flex shrink-0 items-center justify-between gap-2 bg-[#FCF7FB]/95 px-4 py-1.5 min-[420px]:px-5 md:border-b md:border-[#EFE0EE] md:py-2.5 dark:bg-[#171224]/95 dark:md:border-[#34294D] ${
                item.category === 'film' || Boolean(item.progress)
                  ? 'border-b border-[#EFE0EE]/70 dark:border-[#2E2444]'
                  : 'border-b border-[#EFE0EE] dark:border-[#34294D]'
              }`}
            >
              <div className="min-w-0 flex-1 overflow-hidden">
                <div
                  key={item.id}
                  className={`flex min-w-0 items-center gap-1.5 font-mono text-[12px] tabular-nums text-[#8E6F94] sm:gap-2 dark:text-[#BBA7CE] ${
                    hasSwitchedItem && !prefersReducedMotion
                      ? 'detail-content-switch-neutral'
                      : ''
                  }`}
                >
                  <span className="shrink-0 font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                    {item.accessionNo}
                  </span>
                  <span aria-hidden="true" className="hidden min-[420px]:inline">
                    /
                  </span>
                  <span className="hidden truncate min-[420px]:inline">
                    {cardMeta.archetypeLabel} · 背面档案
                  </span>
                  {positionLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0 text-[#9B6B22] dark:text-[#F6D88C]">
                        {positionLabel}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {(onPrevItem || onNextItem) && (
                  <div className="mr-0.5 flex items-center rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] p-0.5 dark:border-[#493A68] dark:bg-[#221A34]">
                    <button
                      type="button"
                      data-testid="drawer-prev-item-btn"
                      disabled={!onPrevItem}
                      onClick={handlePrevItem}
                      aria-label="上一件藏品"
                      title="上一件藏品 (←)"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7D5F84] transition-colors hover:bg-[#FAF2FA] hover:text-[#BD4E82] disabled:opacity-35 cursor-pointer dark:text-[#BBA7CE] dark:hover:bg-[#2E2346] dark:hover:text-[#F6D88C]"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      data-testid="drawer-next-item-btn"
                      disabled={!onNextItem}
                      onClick={handleNextItem}
                      aria-label="下一件藏品"
                      title="下一件藏品 (→)"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7D5F84] transition-colors hover:bg-[#FAF2FA] hover:text-[#BD4E82] disabled:opacity-35 cursor-pointer dark:text-[#BBA7CE] dark:hover:bg-[#2E2346] dark:hover:text-[#F6D88C]"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  data-testid="drawer-wide-toggle-btn"
                  aria-pressed={wideMode}
                  onClick={handleToggleWideMode}
                  aria-label={wideMode ? '切换回侧栏模式' : '切换至宽屏展厅模式'}
                  title={wideMode ? '切换回侧栏模式' : '展开为宽屏杂志展厅'}
                  className={`hidden h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors lg:inline-flex ${
                    wideMode
                      ? 'border-[#C25686] bg-gradient-to-r from-[#D45E94] to-[#B058B8] text-[#FFFBFD] dark:border-[#F6D88C] dark:bg-[#2D2146] dark:text-[#F6D88C]'
                      : 'border-[#E8D2E8] bg-[#FFFBFD] text-[#7D5F84] hover:border-[#DDA86B] hover:text-[#BD4E82] dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#BBA7CE] dark:hover:border-[#F6D88C] dark:hover:text-[#FAF4FC]'
                  }`}
                >
                  {wideMode ? (
                    <>
                      <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>侧栏模式</span>
                    </>
                  ) : (
                    <>
                      <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>宽屏展厅</span>
                    </>
                  )}
                </button>
                {onTogglePinShowcase && (
                  <button
                    type="button"
                    data-testid="drawer-pin-showcase-btn"
                    aria-pressed={isPinnedToShowcase}
                    onClick={() => onTogglePinShowcase(item)}
                    aria-label={
                      isPinnedToShowcase
                        ? `取消「${item.title}」的顶栏展位置顶`
                        : `将「${item.title}」设为顶栏主展位`
                    }
                    className={`inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors md:text-xs ${
                      isPinnedToShowcase
                        ? 'border-[#C25686] bg-gradient-to-r from-[#D45E94] to-[#B058B8] text-[#FFFBFD] dark:border-[#F6D88C] dark:bg-[#2D2146] dark:text-[#F6D88C]'
                        : 'border-[#E8D2E8] bg-[#FFFBFD] text-[#3B2640] hover:border-[#DDA86B] hover:text-[#BD4E82] dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:hover:border-[#F6D88C]'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">
                      {isPinnedToShowcase ? '已置顶' : '置顶展位'}
                    </span>
                    <span className="sm:hidden">
                      {isPinnedToShowcase ? '已置顶' : '置顶'}
                    </span>
                  </button>
                )}
                {onOpenCardModal && (
                  <button
                    type="button"
                    onClick={() => onOpenCardModal(item)}
                    aria-label="以实体藏卡模式赏析"
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-2.5 text-[13px] font-medium text-[#3B2640] whitespace-nowrap cursor-pointer transition-colors hover:border-[#DDA86B] hover:text-[#BD4E82] sm:px-3 md:text-xs dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#FAF4FC] dark:hover:border-[#F6D88C]"
                  >
                    <Layers
                      className="h-3.5 w-3.5 text-[#C78F3E] dark:text-[#F6D88C]"
                      aria-hidden="true"
                    />
                    <span>藏卡</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭档案详情"
                  title="关闭 (Esc)"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[#7D5F84] transition-colors hover:bg-[#FAF2FA] hover:text-[#3B2640] cursor-pointer sm:h-10 sm:w-10 dark:text-[#BBA7CE] dark:hover:bg-[#2A2040] dark:hover:text-[#FAF4FC]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Section Tabs: True 4-Tab Panel Switcher on Mobile | Scroll-Spy Anchor Strip on Desktop */}
        {isMobileViewport ? (
          <div
            role="tablist"
            aria-label="藏卡详情分区"
            data-testid="dossier-section-nav"
            className="grid shrink-0 grid-cols-4 border-b border-[#EFE0EE] bg-[#FCF7FB]/95 px-2 dark:border-[#34294D] dark:bg-[#171224]/95"
          >
            {sectionTabs.map((tab) => {
              const isActive = activeSection === tab.id;
              const isUnsavedNotes = tab.id === 'notes' && isDirty;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`mobile-tab-${tab.id}`}
                  aria-selected={isActive}
                  aria-controls={`mobile-tabpanel-${tab.id}`}
                  data-testid={`dossier-nav-${tab.id}`}
                  onClick={() => handleJumpToSection(tab.id)}
                  className={`relative flex min-h-[40px] items-center justify-center gap-0.5 px-1 text-[12.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#42264B] dark:text-[#FAF2FE]'
                      : isUnsavedNotes
                        ? 'text-[#C25686] dark:text-[#F4A6CE]'
                        : 'text-[#8C6D92] active:text-[#42264B] dark:text-[#A995C0] dark:active:text-[#FAF2FE]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {isUnsavedNotes && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D9699D] dark:bg-[#F4A6CE]"
                    />
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 bottom-0 h-[2.5px] rounded-full bg-gradient-to-r from-[#E478AB] via-[#C36AB9] to-[#9478E4]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <nav
            aria-label="档案快捷定位"
            data-testid="dossier-section-nav"
            className="no-scrollbar relative flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[#EFE0EE] bg-[#FCF7FB]/95 px-4 min-[420px]:px-5 md:bg-[#FAF2FA]/90 dark:border-[#34294D] dark:bg-[#171224]/95 dark:md:bg-[#1C152B]"
          >
            {sectionTabs.map((tab) => {
              const isActive = activeSection === tab.id;
              const isUnsavedNotes = tab.id === 'notes' && isDirty;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`dossier-nav-${tab.id}`}
                  aria-current={isActive ? 'location' : undefined}
                  onClick={() => handleJumpToSection(tab.id)}
                  className={`relative min-h-[34px] shrink-0 px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer md:min-h-[38px] ${
                    isActive
                      ? 'text-[#3B2640] dark:text-[#FAF4FC]'
                      : isUnsavedNotes
                        ? 'text-[#BD4E82] dark:text-[#F6B4D6]'
                        : 'text-[#8E6F94] hover:text-[#3B2640] dark:text-[#BBA7CE] dark:hover:text-[#FAF4FC]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && tab.count > 0 && (
                    <span className="ml-1 font-mono text-[11px] tabular-nums text-[#9B6B22] dark:text-[#F6D88C]">
                      {tab.count}
                    </span>
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-full bg-gradient-to-r from-[#E478AB] via-[#D9A756] to-[#9478E4]"
                    />
                  )}
                </button>
              );
            })}
            {/* Razor-Thin Reading Progress Hairline */}
            <div
              ref={progressBarRef}
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 h-[1.5px] bg-gradient-to-r from-[#D45E94] to-[#DDA86B] transition-[width] duration-100 ease-out dark:from-[#F0A0C8] dark:to-[#F6D88C]"
              style={{ width: '0%' }}
            />
          </nav>
        )}

        {/* Scrollable Sheet Body with Dynamic Poster Ambient Color Wash */}
        <div
          ref={bodyScrollRef}
          onScroll={handleBodyScroll}
          data-ambient-color={ambientPalette.primary}
          style={{
            backgroundImage: buildAmbientWashStyle(
              ambientPalette,
              typeof document !== 'undefined' &&
                document.documentElement.classList.contains('dark')
                ? 'dark'
                : 'light'
            ),
            backgroundRepeat: 'no-repeat',
          }}
          className={`flex-1 overflow-y-auto overflow-x-hidden overscroll-contain pb-12 transition-[background-image] duration-500 ${
            isMobileViewport
              ? 'px-4 py-4'
              : 'px-4 py-5 min-[420px]:px-5 sm:px-6'
          }`}
        >
          <div
            key={item.id}
            data-testid="detail-drawer-content"
            data-item-id={item.id}
            data-transition-dir={switchDirection}
            className={`${contentSwitchClass} ${useWideLayout ? 'relative' : ''}`}
          >
            {isMobileViewport ? (
              <>
                {activeSection !== 'overview' && (
                  <h2 id="detail-drawer-title" className="sr-only">
                    {charTitleParts.primaryName}
                  </h2>
                )}

                {/* MOBILE TAB 1: 档案概览 (Card-First Viewing Experience, Zero Inputs) */}
                {activeSection === 'overview' && (
                  <div
                    role="tabpanel"
                    id="mobile-tabpanel-overview"
                    aria-labelledby="mobile-tab-overview"
                    data-testid="mobile-tabpanel-overview"
                  >
                    {/* Centered Hero Collectible Card Stage (Swipe Left/Right to Browse) */}
                    <div
                      onTouchStart={(e) => {
                        const t = e.touches[0];
                        if (t) heroSwipeStartRef.current = { x: t.clientX, y: t.clientY };
                      }}
                      onTouchEnd={(e) => {
                        const start = heroSwipeStartRef.current;
                        heroSwipeStartRef.current = null;
                        const t = e.changedTouches[0];
                        if (!start || !t) return;
                        const dir = detectHorizontalSwipe(start, {
                          x: t.clientX,
                          y: t.clientY,
                        });
                        if (dir === 'left' && onNextItem) handleNextItem();
                        else if (dir === 'right' && onPrevItem) handlePrevItem();
                      }}
                      className="relative -mx-4 -mt-4 overflow-hidden px-4 pt-5 pb-4"
                    >
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 overflow-hidden [contain:strict]"
                      >
                        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(232,148,196,0.22),transparent_65%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(246,216,140,0.2),transparent_65%)]" />
                        {item.coverUrl && (
                          <img
                            src={item.coverUrl}
                            alt=""
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="h-full w-full scale-110 object-cover opacity-[0.18] blur-2xl saturate-125 dark:opacity-[0.26]"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-b from-[#FCF7FB]/22 via-[#FCF7FB]/74 to-[#FCF7FB] dark:from-[#171224]/26 dark:via-[#171224]/76 dark:to-[#171224]" />
                      </div>

                      {/* Centered Protagonist Collectible Card */}
                      <div
                        data-testid="mobile-hero-card"
                        className="relative mx-auto w-[162px] min-[390px]:w-[172px]"
                      >
                        <div
                          className={`collectible-card-frame ${cardArchetypeClass} p-2 shadow-[0_18px_38px_-16px_rgba(128,74,154,0.36)] dark:shadow-[0_22px_44px_-16px_rgba(8,4,22,0.82)]`}
                        >
                          <button
                            type="button"
                            data-testid="poster-lightbox-trigger"
                            onClick={() => {
                              if (item.coverUrl) {
                                setPosterLightboxOpen(true);
                              } else {
                                setCoverPickerOpen(true);
                              }
                            }}
                            aria-label={
                              item.coverUrl
                                ? `放大赏析「${item.title}」藏卡封面`
                                : `为「${item.title}」选择封面`
                            }
                            className="gallery-cover-frame group relative block w-full overflow-hidden rounded-[9px] border border-[#E8D2E8] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BD4E82] dark:border-[#493A68]"
                          >
                            <ArchivalImage
                              src={item.coverUrl}
                              alt={`${item.title}封面`}
                              title={item.title}
                              category={item.category}
                              className="aspect-[3/4] w-full rounded-[8px]"
                              imgClassName="transition-transform duration-300 ease-out group-active:scale-[1.02]"
                            />

                            {/* Card Corner 1: Accession Number (Top-Left) */}
                            <span
                              data-testid="mobile-card-corner-accession"
                              className="pointer-events-none absolute top-2 left-2 rounded-md border border-[#F6D88C]/30 bg-[#25173B]/78 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.06em] tabular-nums text-[#FFF8FC] backdrop-blur-xs"
                            >
                              {item.accessionNo}
                            </span>

                            {/* Card Corner 2: Rarity Code (Top-Right) */}
                            <span
                              data-testid="mobile-card-corner-rarity"
                              className={`pointer-events-none absolute top-2 right-2 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.08em] backdrop-blur-xs ${
                                cardMeta.archetype === 'favorite'
                                  ? 'border-[#F6D88C]/60 bg-[#25173B]/84 text-[#F6D88C]'
                                  : cardMeta.archetype === 'character'
                                    ? 'border-[#D4B4F8]/55 bg-[#25173B]/84 text-[#E6CEFF]'
                                    : 'border-[#F6B4D6]/45 bg-[#25173B]/80 text-[#FFE2F1]'
                              }`}
                            >
                              {cardMeta.rarityCode}
                            </span>

                            {item.coverUrl && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute right-2 bottom-2 flex h-6 w-6 items-center justify-center rounded-md border border-[#F6D88C]/30 bg-[#25173B]/72 text-[#FFF8FC] backdrop-blur-xs"
                              >
                                <Maximize2 className="h-3 w-3" />
                              </span>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Full-Width Centered Chinese & English Names Below Card */}
                      <div className="relative mt-4 px-1 text-center">
                        <h2
                          id="detail-drawer-title"
                          className="font-editorial text-[26px] font-medium leading-[1.2] tracking-[0.02em] text-[#3B2640] dark:text-[#FAF4FC]"
                        >
                          {charTitleParts.primaryName}
                        </h2>
                        {isCharacter && charTitleParts.secondaryAlias && (
                          <p className="mt-0.5 text-[13.5px] font-medium text-[#7D5F84] dark:text-[#BBA7CE]">
                            {charTitleParts.secondaryAlias}
                          </p>
                        )}
                        {item.originalTitle && (
                          <p className="mt-1 text-[13px] tracking-[0.015em] text-[#8E6F94] dark:text-[#A894BC]">
                            {item.originalTitle}
                          </p>
                        )}
                        {isCharacter ? (
                          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-[12.5px] text-[#7D5F84] dark:text-[#BBA7CE]">
                            {(item.relatedWorkTitle || linkedWorkItem) && (
                              <span>
                                出处：
                                {linkedWorkItem ? (
                                  <button
                                    type="button"
                                    onClick={() => onSelectRelated(linkedWorkItem)}
                                    className="font-medium text-[#3B2640] underline decoration-[#DFB7D9] underline-offset-4 dark:text-[#FAF4FC] dark:decoration-[#66508A]"
                                  >
                                    《{linkedWorkItem.title}》
                                  </button>
                                ) : (
                                  <span className="font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                                    《{item.relatedWorkTitle}》
                                  </span>
                                )}
                              </span>
                            )}
                            {(item.portrayedBy || linkedActorItem) && (
                              <span>
                                饰演：
                                {linkedActorItem ? (
                                  <button
                                    type="button"
                                    onClick={() => onSelectRelated(linkedActorItem)}
                                    className="font-medium text-[#3B2640] underline decoration-[#DFB7D9] underline-offset-4 dark:text-[#FAF4FC] dark:decoration-[#66508A]"
                                  >
                                    {linkedActorItem.title}
                                  </button>
                                ) : (
                                  <span className="font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                                    {item.portrayedBy}
                                  </span>
                                )}
                              </span>
                            )}
                          </div>
                        ) : (
                          mobileSubtitleText && (
                            <p className="mt-1.5 text-[12.5px] text-[#7D5F84] dark:text-[#BBA7CE]">
                              {mobileSubtitleText}
                            </p>
                          )
                        )}

                        {/* Single Compact Rating & Collection Status Row (Shown ONCE) */}
                        <div
                          data-testid="mobile-compact-rating-status"
                          className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[12.5px] text-[#7D5F84] dark:text-[#BBA7CE]"
                        >
                          <span
                            className="inline-flex items-center gap-0.5"
                            aria-label={
                              item.rating > 0 ? `个人评分 ${item.rating} 星` : '尚未评分'
                            }
                          >
                            {[1, 2, 3, 4, 5].map((starVal) => {
                              const visual = getStarVisualState(item.rating, starVal);
                              return (
                                <span
                                  key={starVal}
                                  className="relative inline-block h-3.5 w-3.5"
                                >
                                  <Star
                                    className={`h-3.5 w-3.5 ${
                                      visual === 'full'
                                        ? 'fill-[#E0A745] text-[#D49838] dark:fill-[#F6D88C] dark:text-[#F6D88C]'
                                        : 'text-[#E3CAE3] dark:text-[#4D3D6E]'
                                    }`}
                                    aria-hidden="true"
                                  />
                                  {visual === 'half' && (
                                    <span className="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
                                      <Star
                                        className="h-3.5 w-3.5 fill-[#E0A745] text-[#D49838] dark:fill-[#F6D88C] dark:text-[#F6D88C]"
                                        aria-hidden="true"
                                      />
                                    </span>
                                  )}
                                </span>
                              );
                            })}
                            <span className="ml-1 font-mono text-[12px] font-medium tabular-nums text-[#3B2640] dark:text-[#FAF4FC]">
                              {formatHalfStarRating(item.rating)}
                            </span>
                          </span>

                          <span
                            aria-hidden="true"
                            className="text-[#DFB7D9] dark:text-[#5B487E]"
                          >
                            ·
                          </span>

                          <span
                            className={`font-medium ${
                              item.status === 'favorite'
                                ? 'text-[#BD4E82] dark:text-[#F6D88C]'
                                : 'text-[#3B2640] dark:text-[#FAF4FC]'
                            }`}
                          >
                            {getStatusLabel(item.status, item.category)}
                          </span>

                          {item.progress && (
                            <>
                              <span
                                aria-hidden="true"
                                className="text-[#DFB7D9] dark:text-[#5B487E]"
                              >
                                ·
                              </span>
                              <span className="font-mono text-[11.5px] tabular-nums text-[#8E6F94] dark:text-[#A894BC]">
                                {formatProgressCompact(item.progress)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Collapsed Single-Line Medal Strip ("已授 N 枚", Expand on Tap) */}
                    <DetailMedalShowcase
                      collapsible
                      item={item}
                      allItems={allItems}
                      onFilterByTag={(tag) => onFilterByTag(tag, item.id)}
                      onJumpToMedalHall={onJumpToMedalHall}
                    />

                    {/* Below-the-Fold Story, Quote, Notes, Bio / Character Dossier */}
                    {editorialStoryBlocks}

                    {/* End-of-Dossier Archival Completeness & Source Ledger */}
                    <div
                      data-testid="mobile-overview-footer-ledger"
                      className="mt-6 border-t border-[#EFE0EE] pt-4 dark:border-[#3D3158]"
                    >
                      {completenessStripBlock}
                      {accessionLedgerBlock}
                    </div>
                  </div>
                )}

                {/* MOBILE TAB 2: 动态图谱 / 关联图谱 (Only Shown in Graph Tab, Focused by Default) */}
                {activeSection === 'graph' && (
                  <div
                    role="tabpanel"
                    id="mobile-tabpanel-graph"
                    aria-labelledby="mobile-tab-graph"
                    data-testid="mobile-tabpanel-graph"
                  >
                    {item.category === 'person' ? (
                      <PersonNetworkGraph
                        compactMobile
                        person={item}
                        allItems={allItems}
                        onlineRelations={onlineRelations}
                        relationsLoading={relationsLoading}
                        onSelectItem={onSelectRelated}
                        onCollectAndLink={onCollectAndLink}
                        onOpenGlobalMap={onOpenGlobalMap}
                      />
                    ) : (
                      <DetailRelationGraph
                        compactMobile
                        item={item}
                        allItems={allItems}
                        onSelectItem={onSelectRelated}
                        onOpenGlobalMap={onOpenGlobalMap}
                      />
                    )}
                  </div>
                )}

                {/* MOBILE TAB 3: 标签与脉络 (Linked Collection First; Online Works & Manual Create Collapsed) */}
                {activeSection === 'relations' && (
                  <div
                    role="tabpanel"
                    id="mobile-tabpanel-relations"
                    aria-labelledby="mobile-tab-relations"
                    data-testid="mobile-tabpanel-relations"
                    className="space-y-4"
                  >
                    {/* 1. Already Linked Collected Items First */}
                    <section
                      aria-label="已关联馆藏"
                      data-testid="linked-relations-section"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-[12px] font-medium tracking-[0.08em] text-[#7D5F84] dark:text-[#BBA7CE]">
                          已关联馆藏
                          <span className="ml-1.5 font-mono text-[11px] tabular-nums text-[#9B6B22] dark:text-[#F6D88C]">
                            {relatedItems.length}
                          </span>
                        </h3>
                      </div>
                      {linkedItemsListBlock}
                    </section>

                    {/* 2. Read-Only Album & Tag Navigation (No Edit Inputs Here) */}
                    <div>
                      <DetailCrossJumpBar
                        item={item}
                        allItems={allItems}
                        albums={albums}
                        hideAddToAlbum
                        onJumpToAlbum={(albumId, focusItemId) =>
                          onJumpToAlbum?.(albumId, focusItemId)
                        }
                        onJumpToTag={(tag, focusItemId) =>
                          onFilterByTag(tag, focusItemId)
                        }
                      />
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={handleJumpToEditNotes}
                          className="inline-flex min-h-[32px] items-center gap-1 text-[12px] font-medium text-[#7D5F84] transition-colors hover:text-[#BD4E82] cursor-pointer dark:text-[#BBA7CE] dark:hover:text-[#F6D88C]"
                        >
                          <PencilLine className="h-3 w-3" aria-hidden="true" />
                          <span>去「手记与编辑」管理标签</span>
                        </button>
                      </div>
                    </div>

                    {/* 3. Collapsed Disclosure: Online Works / Cast & Characters */}
                    {!isCharacter && (
                      <section
                        aria-label="联网演职员与角色发现"
                        data-testid="online-relations-section"
                        className="royal-court-card overflow-hidden rounded-2xl"
                      >
                        <button
                          type="button"
                          data-testid="mobile-online-relations-toggle"
                          aria-expanded={mobileOnlineRelationsOpen}
                          onClick={() =>
                            setMobileOnlineRelationsOpen((prev) => !prev)
                          }
                          className="flex min-h-[50px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-[#FAF2FA] cursor-pointer dark:hover:bg-[#2A2040]"
                        >
                          <div className="min-w-0">
                            <span className="block text-[13.5px] font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                              {item.category === 'film'
                                ? '联网演职员与登场角色'
                                : '联网参演作品与角色'}
                            </span>
                            <span className="mt-0.5 block text-[11.5px] text-[#8E6F94] dark:text-[#A894BC]">
                              {relationsLoading && totalOnlineCount === 0
                                ? '正在检索公开资料库…'
                                : totalOnlineCount > 0
                                  ? `共发现 ${totalOnlineCount} 条 · 点开浏览与收录`
                                  : '点击展开联网检索名单'}
                            </span>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-[#8E6F94] dark:text-[#BBA7CE]">
                            <span>{mobileOnlineRelationsOpen ? '收起' : '展开'}</span>
                            <ChevronDown
                              className={`h-4 w-4 transition-transform duration-200 ${
                                mobileOnlineRelationsOpen ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </span>
                        </button>

                        {mobileOnlineRelationsOpen && (
                          <div className="border-t border-[#EFE0EE] px-3.5 py-3 dark:border-[#3D3158]">
                            {onlineRelationsInnerBlock}
                          </div>
                        )}
                      </section>
                    )}

                    {/* 4. Collapsed Disclosure: Manual Link & Quick Create */}
                    <section
                      aria-label="手动关联与建档"
                      className="royal-court-card overflow-hidden rounded-2xl"
                    >
                      <button
                        type="button"
                        data-testid="mobile-manual-link-toggle"
                        aria-expanded={mobileManualLinkOpen}
                        onClick={() => setMobileManualLinkOpen((prev) => !prev)}
                        className="flex min-h-[50px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-[#FAF2FA] cursor-pointer dark:hover:bg-[#2A2040]"
                      >
                        <div className="min-w-0">
                          <span className="block text-[13.5px] font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                            手动关联与建档
                          </span>
                          <span className="mt-0.5 block text-[11.5px] text-[#8E6F94] dark:text-[#A894BC]">
                            {smartRecommendations.length > 0
                              ? `有 ${smartRecommendations.length} 项馆内推荐关联 · 也可手动建档`
                              : '关联已有藏品或手动新建相关档案'}
                          </span>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-[#8E6F94] dark:text-[#BBA7CE]">
                          <span>{mobileManualLinkOpen ? '收起' : '展开'}</span>
                          <ChevronDown
                            className={`h-4 w-4 transition-transform duration-200 ${
                              mobileManualLinkOpen ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </span>
                      </button>

                      {mobileManualLinkOpen && (
                        <div className="border-t border-[#EFE0EE] px-3.5 pb-3.5 pt-1 dark:border-[#3D3158]">
                          {smartAndManualLinkBlock}
                          {!isCharacter && quickCreateButtonsBlock}
                        </div>
                      )}
                    </section>
                  </div>
                )}

                {/* MOBILE TAB 4: 手记与编辑 (All Editing Concentrated Here) */}
                {activeSection === 'notes' && (
                  <div
                    role="tabpanel"
                    id="mobile-tabpanel-notes"
                    aria-labelledby="mobile-tab-notes"
                    data-testid="mobile-tabpanel-notes"
                  >
                    {/* Cover Manager Row */}
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#ECD9EA] bg-gradient-to-r from-[#FFFFFF] via-[#FFF9FD] to-[#F9F4FF] p-3 shadow-[0_6px_18px_-12px_rgba(164,92,158,0.18)] dark:border-[#3E3259] dark:from-[#261E3B] dark:to-[#1E1730]">
                      <div className="flex min-w-0 items-center gap-3">
                        <ArchivalImage
                          src={item.coverUrl}
                          alt={`${item.title}封面缩略图`}
                          title={item.title}
                          category={item.category}
                          compact
                          className="h-14 w-10 shrink-0 rounded-lg ring-1 ring-[#EAD3E8]/70 dark:ring-[#4A3B6A]"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-editorial text-[14.5px] font-medium text-[#3D2645] dark:text-[#F8ECFC]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-[#927398] dark:text-[#B29DC8]">
                            {item.accessionNo} · {cardMeta.rarityCode}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid="change-cover-btn"
                        onClick={() => setCoverPickerOpen(true)}
                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E8D2E8] bg-white/95 px-3 text-[12.5px] font-medium text-[#54375E] whitespace-nowrap shadow-xs transition-all hover:border-[#D68AB6] hover:bg-[#FFF5FA] hover:text-[#B44A7C] cursor-pointer active:scale-95 dark:border-[#463864] dark:bg-[#2B2243] dark:text-[#EFE2FA]"
                      >
                        <ImagePlus
                          className="h-3.5 w-3.5 text-[#C25686] dark:text-[#F4A6CE]"
                          aria-hidden="true"
                        />
                        <span>更换封面</span>
                      </button>
                    </div>

                    {/* Film Progress Tracker Inside Edit Tab */}
                    {(item.category === 'film' || Boolean(item.progress)) && (
                      <div className="mt-3.5 overflow-hidden rounded-2xl border border-[#ECD9EA] shadow-[0_8px_22px_-14px_rgba(164,92,158,0.22)] dark:border-[#3E3259]">
                        <MobileTopProgressSlider
                          itemId={item.id}
                          itemTitle={item.title}
                          progress={item.progress}
                          officialSeasons={seasonMeta?.seasons}
                          seasonsLoading={seasonsLoading}
                          seasonsSource={seasonMeta?.source}
                          onChangeProgress={handleChangeProgress}
                        />
                      </div>
                    )}

                    {/* Album Assignment & Tag Management */}
                    {crossJumpBlock}
                    <DetailTagManager
                      item={item}
                      allItems={allItems}
                      onUpdateTags={(nextTags) =>
                        onUpdateItem(item.id, { tags: nextTags })
                      }
                      onFilterByTag={onFilterByTag}
                      onSelectRelated={onSelectRelated}
                    />

                    {/* Full Long Edit Form (Status, Rating, Quote, Notes, Fields, Cover Link) */}
                    {editFormBlock}

                    {/* External Reference Link */}
                    {item.sourceUrl && (
                      <div className="mt-5 flex items-center justify-between gap-2 rounded-xl border border-[#ECD6EA] bg-[#FFFBFD] px-3.5 py-2.5 text-[12.5px] dark:border-[#493A68] dark:bg-[#221A34]">
                        <span className="truncate text-[#8E6F94] dark:text-[#A894BC]">
                          资料链接 · {item.sourceName || '外部来源'}
                        </span>
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 font-medium text-[#3B2640] underline decoration-[#DFB7D9] underline-offset-4 hover:text-[#BD4E82] dark:text-[#FAF4FC] dark:decoration-[#66508A] dark:hover:text-[#F6D88C]"
                        >
                          <span>打开来源</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </div>
                    )}

                    {/* Delete Item Action */}
                    {deleteActionBlock}
                  </div>
                )}
              </>
            ) : (
              <>
                {useWideLayout && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-5 -right-6 -left-6 h-[240px] overflow-hidden [contain:strict]"
                  >
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(232,148,196,0.18),transparent_62%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(246,216,140,0.16),transparent_60%)]" />
                    {bodyHydrated && phase === 'open' && item.coverUrl && (
                      <img
                        src={item.coverUrl}
                        alt=""
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="h-full w-full scale-105 object-cover opacity-[0.1] blur-lg saturate-110 transition-opacity duration-300 dark:opacity-[0.16]"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-b from-[#FCF7FB]/35 via-[#FCF7FB]/80 to-[#FCF7FB] dark:from-[#171224]/40 dark:via-[#171224]/80 dark:to-[#171224]" />
                  </div>
                )}

                <div
                  className={
                    useWideLayout
                      ? 'relative grid grid-cols-12 items-start gap-8 pt-1'
                      : ''
                  }
                >
                  {useWideLayout && (
                    <aside
                      data-testid="drawer-wide-left-col"
                      className="col-span-4 sticky top-4 space-y-4"
                    >
                      {posterPlateBlock}
                      <div>{quickControlsBlock}</div>
                      {watchProgressBlock}
                      {accessionLedgerBlock}
                      {crossJumpBlock}
                    </aside>
                  )}

                  <div
                    data-testid={useWideLayout ? 'drawer-wide-right-col' : undefined}
                    className={useWideLayout ? 'col-span-8 min-w-0' : ''}
                  >
                    {useWideLayout ? (
                      <div className="pb-2">{identityHeaderBlock}</div>
                    ) : (
                      <>
                        <div className="relative -mx-4 -mt-5 overflow-hidden px-4 pt-5 pb-5 min-[420px]:-mx-5 min-[420px]:px-5 sm:-mx-6 sm:px-6">
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 overflow-hidden [contain:strict]"
                          >
                            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(232,148,196,0.22),transparent_64%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(246,216,140,0.18),transparent_62%)]" />
                            {bodyHydrated && phase === 'open' && item.coverUrl && (
                              <img
                                src={item.coverUrl}
                                alt=""
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-full w-full scale-110 object-cover opacity-[0.2] blur-xl saturate-125 transition-opacity duration-300 dark:opacity-[0.26]"
                              />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-b from-[#FCF7FB]/28 via-[#FCF7FB]/76 to-[#FCF7FB] dark:from-[#171224]/30 dark:via-[#171224]/76 dark:to-[#171224]" />
                          </div>

                          <div className="relative flex gap-3.5 sm:gap-5">
                            {posterPlateBlock}
                            <div className="min-w-0 flex-1 pt-0.5">
                              {identityHeaderBlock}
                              {quickControlsBlock}
                            </div>
                          </div>
                        </div>

                        {watchProgressBlock && (
                          <div className="mb-4 hidden md:block">
                            {watchProgressBlock}
                          </div>
                        )}
                        {accessionLedgerBlock}
                        {crossJumpBlock}
                      </>
                    )}

                    {editorialStoryBlocks}

                    {/* Cinema Medal Showcase */}
                    <DetailMedalShowcase
                      item={item}
                      allItems={allItems}
                      onFilterByTag={(tag) => onFilterByTag(tag, item.id)}
                      onJumpToMedalHall={onJumpToMedalHall}
                    />

                    {/* Below-the-fold heavy modules mount seamlessly once the entry glide settles */}
                    {bodyHydrated ? (
                      <>
                        {/* Dynamic D3 Force-Directed Relation Network for Person Archives */}
                        {item.category === 'person' && (
                          <div ref={graphSectionRef} className="scroll-mt-3">
                            <PersonNetworkGraph
                              person={item}
                              allItems={allItems}
                              onlineRelations={onlineRelations}
                              relationsLoading={relationsLoading}
                              onSelectItem={onSelectRelated}
                              onCollectAndLink={onCollectAndLink}
                              onOpenGlobalMap={onOpenGlobalMap}
                            />
                          </div>
                        )}

                        {/* Dedicated Tag Management */}
                        <div ref={relationsSectionRef} className="scroll-mt-3">
                          <DetailTagManager
                            item={item}
                            allItems={allItems}
                            onUpdateTags={(nextTags) =>
                              onUpdateItem(item.id, { tags: nextTags })
                            }
                            onFilterByTag={onFilterByTag}
                            onSelectRelated={onSelectRelated}
                          />
                        </div>

                        {/* Cross-Entity Links: Existing Collected Relations */}
                        <section
                          className="mt-7 border-t border-[#EFE0EE] pt-5 dark:border-[#3D3158]"
                          aria-label="已关联馆藏"
                          data-testid="linked-relations-section"
                        >
                          <div className="flex items-center justify-between">
                            <h3 className="text-[12px] font-medium tracking-[0.08em] text-[#7D5F84] dark:text-[#BBA7CE]">
                              已关联馆藏
                              <span className="ml-1.5 font-mono text-[11px] tabular-nums text-[#9B6B22] dark:text-[#F6D88C]">
                                {relatedItems.length}
                              </span>
                            </h3>
                          </div>
                          {linkedItemsListBlock}
                          {smartAndManualLinkBlock}
                        </section>

                        {/* Live Online Discovery: Films & People ONLY */}
                        {!isCharacter && (
                          <section
                            className="mt-7 border-t border-[#EFE0EE] pt-5 dark:border-[#3D3158]"
                            aria-label="联网演职员与角色发现"
                            data-testid="online-relations-section"
                          >
                            <h3 className="mb-1 text-[12px] font-medium tracking-[0.08em] text-[#7D5F84] dark:text-[#BBA7CE]">
                              {item.category === 'film'
                                ? '联网演职员与登场角色'
                                : '联网参演作品与角色'}
                            </h3>
                            {onlineRelationsInnerBlock}
                            {quickCreateButtonsBlock}
                          </section>
                        )}

                        {editFormBlock}

                        {/* Bottom Deep Relation SVG Network Graph Preview (Films & Characters) */}
                        {item.category !== 'person' && (
                          <div ref={graphSectionRef} className="scroll-mt-3">
                            <DetailRelationGraph
                              item={item}
                              allItems={allItems}
                              onSelectItem={onSelectRelated}
                              onOpenGlobalMap={onOpenGlobalMap}
                            />
                          </div>
                        )}

                        {deleteActionBlock}
                      </>
                    ) : (
                      <div className="mt-6 h-48" aria-hidden="true" />
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Transient Floating Toast Feedback (for Instant Hero Controls & Save) */}
        {savedFeedback && !isDirty && (
          <div
            data-testid="drawer-saved-toast"
            role="status"
            aria-live="polite"
            className="toast-pop-in pointer-events-none absolute right-5 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-20 inline-flex items-center gap-1.5 rounded-xl border border-[#F6D88C]/40 bg-[#25173B]/95 px-3.5 py-2 text-xs font-medium text-[#FFF8FC] shadow-lg dark:border-[#F6D88C]/35 dark:bg-[#2A1B45]"
          >
            <Check className="h-3.5 w-3.5 text-[#F6D88C]" aria-hidden="true" />
            <span>{savedFeedback}</span>
          </div>
        )}

        {/* Contextual Dirty-Only Sticky Save Bar (Frees 68px Reading Canvas When Clean) */}
        {(isDirty || saving) && (
          <div
            data-testid="drawer-dirty-save-bar"
            className="detail-drawer-bar-in border-t border-[#EFE0EE] bg-[#FCF7FB]/95 px-4 py-3 pb-[calc(0.85rem+env(safe-area-inset-bottom))] min-[420px]:px-5 dark:border-[#34294D] dark:bg-[#171224]/95"
          >
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleResetDraft}
                disabled={saving}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 text-[14px] font-medium text-[#7D5F84] whitespace-nowrap cursor-pointer transition-colors hover:border-[#DDA86B] hover:text-[#BD4E82] disabled:opacity-50 md:text-xs dark:border-[#493A68] dark:bg-[#221A34] dark:text-[#BBA7CE] dark:hover:border-[#F6D88C] dark:hover:text-[#FAF4FC]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>还原</span>
              </button>
              <button
                type="submit"
                form="detail-edit-form"
                disabled={saving}
                className="hero-dream-cta h-11 flex-1 rounded-xl text-[15px] font-medium shadow-xs active:scale-[0.98] cursor-pointer disabled:opacity-60 md:text-sm"
              >
                {saving ? '保存中…' : '保存档案修订'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* High-Resolution Poster Lightbox */}
      {posterLightboxOpen && item.coverUrl && (
        <div
          data-testid="poster-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${item.title}高清海报赏析`}
          onClick={() => setPosterLightboxOpen(false)}
          className="encounter-backdrop-in fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#0C0A09]/92 p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="detail-lightbox-in flex max-h-full max-w-full flex-col items-center"
          >
            <img
              src={item.coverUrl}
              alt={`${item.title}高清海报`}
              referrerPolicy="no-referrer"
              className="max-h-[76dvh] w-auto max-w-[90vw] rounded-xl border border-white/15 object-contain shadow-2xl"
            />
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-center">
              <p className="font-editorial text-[15px] text-[#F5F1E8]">
                <span className="mr-2 font-mono text-xs text-[#A59D90]">
                  {item.accessionNo}
                </span>
                <span>{item.title}</span>
                {item.year && (
                  <span className="ml-2 font-mono text-xs text-[#A59D90]">
                    {item.year}
                  </span>
                )}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPosterLightboxOpen(false);
                    setCoverPickerOpen(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-medium text-[#F5F1E8] transition-colors hover:bg-white/20 cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>更换封面</span>
                </button>
                <button
                  type="button"
                  data-testid="poster-lightbox-close"
                  onClick={() => setPosterLightboxOpen(false)}
                  aria-label="关闭海报大图"
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-medium text-[#F5F1E8] transition-colors hover:bg-white/20 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>关闭</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {coverPickerOpen && (
        <CoverPickerModal
          open={coverPickerOpen}
          item={item}
          onClose={() => setCoverPickerOpen(false)}
          onApplyCover={async (nextCoverUrl) => {
            await onUpdateItem(item.id, { coverUrl: nextCoverUrl });
            setCoverUrlInput(nextCoverUrl || '');
            setSavedFeedback('封面已更新');
          }}
        />
      )}
    </div>
  );
}
