import { localizeFilm } from '../utils/filmIndex';
import { SummarySource } from './SummarySource';
import { useEffect, useRef, useState } from 'react';
import { Check, Clock, Loader2, Plus, Search, Sparkles, X } from 'lucide-react';
import type {
  ArchiveCategory,
  ArchiveItem,
  OnlineSearchResult,
} from '../types/archive';
import { searchOnline } from '../services/archiveApi';
import { CATEGORY_LABELS, isAlreadyCollected } from '../utils/archive';
import {
  clearRecentSearches,
  CURATED_SEARCH_SUGGESTIONS,
  getVisibleRecentSearches,
  loadRecentSearches,
  pushRecentSearchQuery,
  removeRecentSearchQuery,
  saveRecentSearches,
} from '../utils/uiHelpers';
import { ArchivalImage } from './ArchivalImage';
import {
  RoyalFiligreeCorners,
  RoyalSparkleCluster,
} from './RoyalCourtOrnaments';

interface SearchTabViewProps {
  existingItems: ArchiveItem[];
  initialQuery?: string;
  initialCategory?: ArchiveCategory;
  initialCategoryTick?: number;
  onConsumeInitialQuery?: () => void;
  onCollectResult: (result: OnlineSearchResult) => Promise<void>;
  onJumpToManual: (prefillTitle: string, category: ArchiveCategory) => void;
}

const SEARCH_SESSION_KEY = 'cinearchive.searchSession.v4';

interface CachedSearchSession {
  category: ArchiveCategory;
  query: string;
  results: OnlineSearchResult[];
  activeSources: string[];
  hasSearched: boolean;
}

function loadSearchSession(): CachedSearchSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SEARCH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedSearchSession>;
    if (!parsed || typeof parsed.query !== 'string') return null;
    return {
      category:
        parsed.category === 'person' || parsed.category === 'character'
          ? parsed.category
          : 'film',
      query: parsed.query,
      results: Array.isArray(parsed.results)
        ? parsed.results.filter(row => row && typeof row.externalId === 'string' && typeof row.title === 'string') : [],
      activeSources: Array.isArray(parsed.activeSources)
        ? parsed.activeSources
        : [],
      hasSearched: Boolean(parsed.hasSearched),
    };
  } catch {
    return null;
  }
}

function saveSearchSession(session: CachedSearchSession): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SEARCH_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore sessionStorage errors
  }
}

export function SearchTabView({
  existingItems,
  initialQuery = '',
  initialCategory = 'film',
  initialCategoryTick = 0,
  onConsumeInitialQuery,
  onCollectResult,
  onJumpToManual,
}: SearchTabViewProps) {
  const cachedSession = useRef(loadSearchSession()).current;
  const inputRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<ArchiveCategory>(() =>
    initialQuery.trim()
      ? initialCategory
      : cachedSession?.category ?? initialCategory
  );
  const [query, setQuery] = useState(() =>
    initialQuery.trim() ? initialQuery.trim() : cachedSession?.query ?? ''
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<OnlineSearchResult[]>(
    () => (initialQuery.trim() ? [] : cachedSession?.results.map(localizeFilm) ?? [])
  );
  const [activeSources, setActiveSources] = useState<string[]>(
    () => (initialQuery.trim() ? [] : cachedSession?.activeSources ?? [])
  );
  const [hasSearched, setHasSearched] = useState(
    () => (initialQuery.trim() ? false : cachedSession?.hasSearched ?? false)
  );
  const [collectingId, setCollectingId] = useState<string | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    loadRecentSearches()
  );

  const searchVersion = useRef(0);
  const activeAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
      activeAbortRef.current = null;
    };
  }, []);

  const clearSearch = (nextCategory: ArchiveCategory = category) => {
    searchVersion.current++;
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    setLoading(false);
    setResults([]);
    setActiveSources([]);
    setHasSearched(false);
    setError('');
    saveSearchSession({
      category: nextCategory,
      query: '',
      results: [],
      activeSources: [],
      hasSearched: false,
    });
  };

  const runSearch = async (
    q: string,
    cat: ArchiveCategory = category
  ) => {
    const trimmed = q.trim();
    if (!trimmed) {
      setError('请输入片名、导演/演员姓名或角色名');
      inputRef.current?.focus();
      return;
    }

    const version = ++searchVersion.current;
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setLoading(true);
    setError('');
    setHasSearched(true);
    setRecentSearches((prev) => {
      const next = pushRecentSearchQuery(prev, trimmed);
      saveRecentSearches(next);
      return next;
    });
    try {
      const data = await searchOnline(trimmed, cat, 'imdb', controller.signal);
      if (version !== searchVersion.current || controller.signal.aborted) return;
      if (data.error) {
        setError(data.error);
        setResults([]);
        return;
      }
      setResults(data.results);
      setActiveSources(data.activeSources);
      saveSearchSession({
        category: cat,
        query: trimmed,
        results: data.results,
        activeSources: data.activeSources,
        hasSearched: true,
      });
    } catch {
      if (version !== searchVersion.current || controller.signal.aborted) return;
      setError('网络连接中断，请检查网络后重试。');
      setResults([]);
    } finally {
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
      }
      if (version === searchVersion.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery && initialQuery.trim()) {
      setCategory(initialCategory);
      setQuery(initialQuery.trim());
      void runSearch(initialQuery.trim(), initialCategory);
      onConsumeInitialQuery?.();
    } else if (initialCategoryTick > 0) {
      clearSearch(initialCategory);
      setCategory(initialCategory);
      setQuery('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery, initialCategory, initialCategoryTick]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query, category);
  };

  const handleCollect = async (item: OnlineSearchResult) => {
    setCollectingId(item.externalId);
    try {
      await onCollectResult(item);
    } finally {
      setCollectingId(null);
    }
  };

  const handleQuickPick = (pickedQuery: string) => {
    setQuery(pickedQuery);
    void runSearch(pickedQuery, category);
  };

  const handleRemoveRecent = (target: string) => {
    setRecentSearches((prev) => {
      const next = removeRecentSearchQuery(prev, target);
      saveRecentSearches(next);
      return next;
    });
  };

  const handleClearRecent = () => {
    setRecentSearches([]);
    clearRecentSearches();
  };

  const suggestions = CURATED_SEARCH_SUGGESTIONS[category];
  const visibleRecentSearches = getVisibleRecentSearches(recentSearches);

  return (
    <section className="mx-auto max-w-[1100px] px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] min-[420px]:px-5 md:px-8 md:pt-7 md:pb-16">
      {/* Search Card */}
      <div className="royal-court-card relative overflow-hidden rounded-2xl p-4 min-[420px]:p-5 md:p-6">
        <RoyalFiligreeCorners size={24} variant="gold" />
        <div className="relative z-10">
          {/* Big touch-friendly Category Segmented Control */}
          <div
            role="group"
            aria-label="选择搜索类型"
            className="grid grid-cols-3 gap-1 rounded-xl border border-[#EFE0EE] bg-[#F7EDF7]/85 p-1 dark:border-[#43355F] dark:bg-[#1E1730]"
          >
            {(['film', 'person', 'character'] as ArchiveCategory[]).map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    if (!active) { clearSearch(cat); setCategory(cat); }
                  }}
                  className={`min-h-[44px] rounded-lg text-[15px] font-medium whitespace-nowrap cursor-pointer transition-colors md:min-h-[40px] md:text-sm ${
                    active
                      ? 'bg-[#FFFBFD] text-[#BD4E82] shadow-xs dark:bg-[#342650] dark:text-[#F6D88C]'
                      : 'text-[#7D5F84] hover:text-[#3B2640] dark:text-[#BBA7CE] dark:hover:text-[#FAF4FC]'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              );
            })}
          </div>

          {/* Search Form */}
          <form
            onSubmit={handleSubmit}
            className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <div className="relative min-w-0 flex-1">
              <label htmlFor="mobile-online-search-input" className="sr-only">
                直连联网搜索影视、影人或角色
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9B799E] dark:text-[#B59FC8]"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                id="mobile-online-search-input"
                type="search"
                enterKeyHint="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (error) setError('');
                }}
                placeholder={
                  category === 'film'
                    ? '搜索中英文片名、剧集，或粘贴 IMDb（tt...）/ 豆瓣链接…'
                    : category === 'person'
                      ? '搜索导演、演员，或粘贴 IMDb（nm...）/ 豆瓣影人链接…'
                      : '搜索影视角色名（如：甄嬛、苏丽珍、小丑）…'
                }
                className="h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] pl-10 pr-10 text-[16px] text-[#3B2640] placeholder:text-[#9A7A9D] focus:border-[#C25686] focus:bg-white focus:outline-none md:text-[15px] [&::-webkit-search-cancel-button]:hidden dark:border-[#493A68] dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#9884AC] dark:focus:border-[#ECC87E] dark:focus:bg-[#1E1730]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    clearSearch();
                    inputRef.current?.focus();
                  }}
                  aria-label="清空搜索内容"
                  className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#8D6E92] hover:text-[#3B2640] cursor-pointer dark:text-[#BBA7CE] dark:hover:text-[#FAF4FC]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="hero-dream-cta inline-flex h-12 w-full sm:w-auto sm:min-w-[120px] items-center justify-center gap-1.5 rounded-xl px-5 text-[15px] font-medium whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60 md:text-sm"
            >
              {loading && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              直连搜索
            </button>
          </form>

          {/* Persistent Search History (Recent 3 Keywords, Always Accessible Below Search Box) */}
          {visibleRecentSearches.length > 0 && (
            <div
              aria-label="搜索历史记录"
              data-testid="search-history-list"
              className="mt-3 flex flex-wrap items-center gap-2"
            >
              <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-[#7D5F84] dark:text-[#BBA7CE]">
                <Clock className="h-3.5 w-3.5 text-[#CFA052] dark:text-[#F5D68E]" aria-hidden="true" />
                <span>历史记录</span>
              </span>
              {visibleRecentSearches.map((item) => {
                const isCurrent =
                  hasSearched && query.trim().toLowerCase() === item.toLowerCase();
                return (
                  <span
                    key={`recent-${item}`}
                    data-testid="search-history-item"
                    className={`inline-flex min-h-[34px] max-w-full items-center rounded-lg border pl-2.5 pr-1 text-[13px] transition-colors md:text-xs ${
                      isCurrent
                        ? 'border-[#DDA86B] bg-[#FFF8F1] text-[#3B2640] dark:border-[#ECC87E]/75 dark:bg-[#31234A] dark:text-[#FAF4FC]'
                        : 'border-[#ECD6EA] bg-[#FFFBFD] text-[#664A6E] hover:border-[#DDA86B] hover:bg-white dark:border-[#43355F] dark:bg-[#241B38] dark:text-[#DFCCF0] dark:hover:border-[#ECC87E]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleQuickPick(item)}
                      aria-label={`再次检索「${item}」`}
                      className="max-w-[180px] truncate pr-1 text-left font-medium hover:text-[#BD4E82] cursor-pointer dark:hover:text-[#F6D88C]"
                    >
                      {item}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveRecent(item)}
                      aria-label={`移除历史记录「${item}」`}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#9B799E] transition-colors hover:bg-[#F7EBF6] hover:text-[#3B2640] cursor-pointer dark:text-[#A894BC] dark:hover:bg-[#352652] dark:hover:text-[#FAF4FC]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                );
              })}
              <button
                type="button"
                data-testid="clear-search-history-btn"
                onClick={handleClearRecent}
                className="ml-auto inline-flex min-h-[32px] items-center rounded-lg px-2 text-[12px] text-[#8E6F94] whitespace-nowrap cursor-pointer transition-colors hover:bg-[#FAF1FA] hover:text-[#3B2640] dark:text-[#BBA7CE] dark:hover:bg-[#2E2246] dark:hover:text-[#FAF4FC]"
              >
                清空
              </button>
            </div>
          )}

          <p className="mt-3 text-[13px] leading-relaxed text-[#7D5F84] md:text-[12px] dark:text-[#BBA7CE]">
            支持中英文片名和 IMDb / 豆瓣链接。常见影片可用内置中文片名索引查询，评分、海报与简介按联网结果显示。
          </p>

          {/* Curated Quick-Picks */}
          {!loading && !hasSearched && (
            <div className="mt-4 border-t border-[#EFE0EE] pt-4 dark:border-[#3D3158]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#7D5F84] dark:text-[#BBA7CE]">
                  <RoyalSparkleCluster size={13} className="shrink-0" />
                  <span>推荐检索</span>
                </span>
                {suggestions.map((suggestion) => (
                  <button
                    key={`${category}-${suggestion}`}
                    type="button"
                    onClick={() => handleQuickPick(suggestion)}
                    className="inline-flex min-h-[34px] items-center rounded-lg border border-[#ECD6EA] bg-[#FFFBFD] px-2.5 text-[13px] text-[#4C3254] transition-colors hover:border-[#DDA86B] hover:bg-white hover:text-[#BD4E82] cursor-pointer md:text-xs dark:border-[#43355F] dark:bg-[#241B38] dark:text-[#E8D8F6] dark:hover:border-[#ECC87E] dark:hover:text-[#F6D88C]"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#EAB8CE] bg-[#FFF2F7] px-4 py-3 text-[13px] text-[#B3396D] md:text-xs dark:border-[#7B3D62] dark:bg-[#3A1E34] dark:text-[#F7AFCB]"
        >
          <span className="min-w-0 flex-1 break-words">{error}</span>
          {query.trim() && (
            <button
              type="button"
              onClick={() => void runSearch(query, category)}
              className="min-h-[38px] px-2 font-medium underline underline-offset-2 whitespace-nowrap cursor-pointer"
            >
              重试
            </button>
          )}
        </div>
      )}

      {/* Loading Skeletons */}
      {loading && (
        <div
          className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2"
          aria-label="正在联网检索"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="royal-court-card flex animate-pulse gap-3.5 rounded-2xl p-4"
            >
              <div className="h-[104px] w-[78px] shrink-0 rounded-xl bg-[#F4E6F4] dark:bg-[#2E2246]" />
              <div className="flex-1 space-y-2.5 py-1">
                <div className="h-4 w-2/5 rounded bg-[#F4E6F4] dark:bg-[#2E2246]" />
                <div className="h-3 w-3/5 rounded bg-[#F8EFF8] dark:bg-[#251C3A]" />
                <div className="h-3 w-full rounded bg-[#F8EFF8] dark:bg-[#251C3A]" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Results List */}
      {!loading && hasSearched && results.length > 0 && (
        <div data-testid="online-search-results" className="mt-5">
          <div className="mb-3 flex items-center justify-between px-1 text-[13px] text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]">
            <span className="inline-flex items-center gap-1.5 tabular-nums font-medium text-[#3B2640] dark:text-[#FAF4FC]">
              <Sparkles className="h-3.5 w-3.5 text-[#CFA052] dark:text-[#F6D88C]" aria-hidden="true" />
              检索到 {results.length} 条结果
            </span>
            {activeSources.length > 0 && (
              <span className="truncate max-w-[60%] text-right">
                {activeSources.join(' · ')}
              </span>
            )}
          </div>

          <ul className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {results.map((item) => {
              const collected = isAlreadyCollected(
                existingItems,
                item.category,
                item.title,
                {
                  originalTitle: item.originalTitle,
                  sourceUrl: item.sourceUrl,
                  year: item.year,
                }
              );
              const isCollecting = collectingId === item.externalId;

              return (
                <li
                  key={item.externalId}
                  className="royal-court-card flex flex-col justify-between rounded-2xl p-3.5 transition-colors hover:border-[#DDA86B] min-[420px]:p-4 dark:hover:border-[#ECC87E]/65"
                >
                  <div className="flex gap-3.5">
                    <ArchivalImage
                      src={item.coverUrl}
                      alt={item.title}
                      title={item.title}
                      category={item.category}
                      compact
                      className="h-[112px] w-[84px] shrink-0 rounded-xl border border-[#ECD6EA] md:h-[104px] md:w-[78px] dark:border-[#493A68]"
                    />

                    <div className="flex min-w-0 flex-1 flex-col">
                      <h3 className="font-editorial text-[17px] font-medium leading-snug text-[#3B2640] md:text-base dark:text-[#FAF4FC]">
                        {item.title}
                      </h3>
                      {item.originalTitle && (
                        <p className="mt-0.5 truncate text-[13px] text-[#8E6F94] md:text-xs dark:text-[#BBA7CE]">
                          {item.originalTitle}
                        </p>
                      )}
                      <p className="mt-1 truncate text-[13px] text-[#7D5F84] md:text-xs dark:text-[#CDBBDD]">
                        {[
                          CATEGORY_LABELS[item.category],
                          item.year,
                          item.subtitle,
                          item.sourceName,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-[#5E4566] md:text-xs dark:text-[#DFCCF0]">
                        {item.summary}
                      </p>
                      <SummarySource revision={item.summaryRevision} />
                    </div>
                  </div>

                  {/* Full-width thumb-friendly collect action */}
                  <div className="mt-3 flex items-center justify-end border-t border-[#EFE0EE] pt-3 dark:border-[#3D3158]">
                    {collected ? (
                      <span className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-[#D4E6DC] bg-[#F3FAF6] px-4 text-[14px] font-medium text-[#2A6B46] md:min-h-[40px] md:text-xs dark:border-[#2F5A45] dark:bg-[#192D26] dark:text-[#7CD3A2]">
                        <Check className="h-4 w-4" aria-hidden="true" />
                        已在藏馆
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isCollecting}
                        onClick={() => void handleCollect(item)}
                        aria-label={`收录「${item.title}」到藏馆`}
                        className="hero-dream-cta inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl px-5 text-[15px] font-medium cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60 md:min-h-[44px] md:text-sm"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        {isCollecting ? '收录中…' : '收录到藏馆'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Empty Search Result */}
      {!loading && hasSearched && results.length === 0 && !error && (
        <div className="royal-court-card mt-5 rounded-2xl px-5 py-9 text-center">
          <p className="font-editorial text-[20px] text-[#3B2640] md:text-lg dark:text-[#FAF4FC]">
            未检索到「{query}」
          </p>
          <p className="mt-2 text-[14px] leading-relaxed text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]">
            可尝试切换上方的影视/影人/角色分类或换个关键词，也可以直接手动建档。
          </p>
          <button
            type="button"
            onClick={() => onJumpToManual(query.trim(), category)}
            className="hero-dream-cta mt-4 inline-flex min-h-[46px] items-center justify-center rounded-xl px-5 text-[15px] font-medium cursor-pointer active:scale-[0.98] md:min-h-[44px] md:text-sm"
          >
            手动建档「{query.trim()}」
          </button>
        </div>
      )}
    </section>
  );
}
