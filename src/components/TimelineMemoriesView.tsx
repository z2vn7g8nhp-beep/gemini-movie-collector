import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  BookOpen,
  CalendarDays,
  Clock,
  Film,
  Flame,
  History,
  Repeat,
  Sparkles,
  Star,
  Ticket,
} from 'lucide-react';
import type {
  ArchiveCategory,
  ArchiveItem,
  CollectorAlbum,
  WatchMedium,
} from '../types/archive';
import { CATEGORY_LABELS, getRelatedItems } from '../utils/archive';
import { computeCollectionJourneyInsights } from '../utils/cardSystem';
import { computeItemCompleteness } from '../utils/collector';
import { WATCH_MEDIUM_LABELS } from '../utils/curation';
import {
  buildEraTimeline,
  buildTimelineGroups,
  buildWatchedTimeline,
  extractTimelineDateParts,
  type TimelineOrder,
  type TimelineViewMode,
} from '../utils/timeline';
import {
  collectTicketStubs,
  type ArchivalTicketStub,
  type TicketFilterMode,
} from '../utils/ticketStub';
import { formatHalfStarRating } from '../utils/richArchive';
import { ArchivalImage } from './ArchivalImage';
import { PosterCalendarView } from './PosterCalendarView';
import {
  RoyalCrownEmblem,
  RoyalFiligreeCorners,
  RoyalSparkleCluster,
} from './RoyalCourtOrnaments';
import { TicketStubCard } from './TicketStubCard';
import { TicketStubModal } from './TicketStubModal';

interface TimelineMemoriesViewProps {
  items: ArchiveItem[];
  albums?: CollectorAlbum[];
  onSelectItem: (item: ArchiveItem) => void;
  onJumpToSearch: () => void;
  onJumpToCreate: () => void;
}

const CAT_FILTERS: Array<{ id: 'all' | ArchiveCategory; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'film', label: '影视' },
  { id: 'person', label: '影人' },
  { id: 'character', label: '角色' },
];

const VIEW_MODES: Array<{ id: TimelineViewMode; label: string }> = [
  { id: 'collected', label: '按收录' },
  { id: 'watched', label: '按观影' },
  { id: 'calendar', label: '海报月历' },
  { id: 'tickets', label: '票根册' },
  { id: 'era', label: '按年代' },
];

export function TimelineMemoriesView({
  items,
  albums = [],
  onSelectItem,
  onJumpToSearch,
  onJumpToCreate,
}: TimelineMemoriesViewProps) {
  const [viewMode, setViewMode] = useState<TimelineViewMode>('collected');
  const [order, setOrder] = useState<TimelineOrder>('desc');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    'all' | ArchiveCategory
  >('all');
  const [ticketFilter, setTicketFilter] = useState<TicketFilterMode>('all');
  const [inspectingStub, setInspectingStub] =
    useState<ArchivalTicketStub | null>(null);

  const journeyInsights = useMemo(
    () => computeCollectionJourneyInsights(items, albums),
    [items, albums]
  );

  const timeline = useMemo(
    () =>
      buildTimelineGroups(items, {
        order,
        monthKey: selectedMonth,
        category: selectedCategory,
      }),
    [items, order, selectedMonth, selectedCategory]
  );

  const watchedTimeline = useMemo(
    () =>
      buildWatchedTimeline(items, {
        order,
        category: selectedCategory,
      }),
    [items, order, selectedCategory]
  );

  const eraTimeline = useMemo(
    () =>
      buildEraTimeline(items, {
        order,
        category: selectedCategory,
      }),
    [items, order, selectedCategory]
  );

  const ticketBook = useMemo(
    () =>
      collectTicketStubs(items, {
        order,
        filter: ticketFilter,
      }),
    [items, order, ticketFilter]
  );

  const activeMonthMeta = useMemo(
    () =>
      selectedMonth
        ? timeline.allMonths.find((m) => m.monthKey === selectedMonth) ?? null
        : null,
    [timeline.allMonths, selectedMonth]
  );

  if (items.length === 0) {
    return (
      <section
        data-testid="timeline-memories-view"
        className="mx-auto max-w-[1040px] px-4 pt-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] min-[420px]:px-5 md:px-8 md:pt-8 md:pb-16"
      >
        <div className="royal-court-card relative overflow-hidden rounded-2xl px-6 py-12 text-center">
          <RoyalFiligreeCorners size={24} variant="gold" />
          <div className="relative z-10">
            <p className="inline-flex items-center gap-1.5 font-mono text-[13px] tracking-[0.14em] text-[#9B6B22] md:text-xs dark:text-[#F6D88C]">
              <RoyalSparkleCluster size={13} />
              <span>时间轴回忆</span>
            </p>
            <h2 className="mt-2 font-editorial text-[22px] font-medium text-[#3B2640] md:text-xl dark:text-[#FAF4FC]">
              尚未开启你的光影编年
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-[#7D5F84] md:text-sm dark:text-[#BBA7CE]">
              每收录一部影视、一位影人或一个角色，都会在这里按收录、观影与年代留下一枚光影记忆刻度。
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={onJumpToSearch}
                className="hero-dream-cta min-h-[48px] rounded-xl px-5 text-[15px] font-medium whitespace-nowrap cursor-pointer active:scale-[0.98] md:min-h-[46px] md:text-sm"
              >
                联网搜索收录
              </button>
              <button
                type="button"
                onClick={onJumpToCreate}
                className="min-h-[48px] rounded-xl border border-[#ECD6EA] bg-[#FFFBFD] px-5 text-[15px] font-medium text-[#3B2640] whitespace-nowrap cursor-pointer active:scale-[0.98] hover:border-[#DDA86B] md:min-h-[46px] md:text-sm dark:border-[#493A68] dark:bg-[#241B38] dark:text-[#FAF4FC] dark:hover:border-[#ECC87E]"
              >
                手动建档
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const headerTitle =
    viewMode === 'collected'
      ? activeMonthMeta
        ? `${activeMonthMeta.label}回顾`
        : `共珍藏 ${timeline.summary.totalItems} 段光影记忆`
      : viewMode === 'watched'
        ? `共记录 ${watchedTimeline.totalEvents} 次银幕相逢`
        : viewMode === 'calendar'
          ? '光影海报月历'
          : viewMode === 'tickets'
            ? `共收存 ${ticketBook.totalCount} 张纪念电影票根`
            : eraTimeline.earliestYear && eraTimeline.latestYear
              ? `${eraTimeline.earliestYear} — ${eraTimeline.latestYear} 影史纵览`
              : '按上映年代回溯光影';

  const headerSubtitle =
    viewMode === 'collected'
      ? activeMonthMeta
        ? `本月收录 ${activeMonthMeta.totalCount} 件 · 影视 ${activeMonthMeta.filmCount} · 影人 ${activeMonthMeta.personCount} · 角色 ${activeMonthMeta.characterCount}`
        : timeline.summary.firstCollectedDate
          ? `始于 ${timeline.summary.firstCollectedDate} · 跨越 ${timeline.summary.totalMonths} 个月份`
          : '按收录顺序重温每一次心动'
      : viewMode === 'watched'
        ? `手动打卡 ${watchedTimeline.explicitLogCount} 次 · 重温二刷 ${watchedTimeline.rewatchCount} 次`
        : viewMode === 'calendar'
          ? '以月历格网镶嵌每日观影与收录海报 · 支持一键导出高清纪念长图'
          : viewMode === 'tickets'
            ? `影院 / IMAX ${ticketBook.cinemaCount} 张 · 重温留念 ${ticketBook.rewatchCount} 张 · 点击任意票根高清导出`
            : `共跨越 ${eraTimeline.decades.length} 个年代 · ${eraTimeline.totalDatedItems} 件含年份档案`;

  return (
    <section
      aria-label="时间轴回忆"
      data-testid="timeline-memories-view"
      className="mx-auto max-w-[1040px] space-y-5 px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] min-[420px]:px-5 md:px-8 md:pt-7 md:pb-16"
    >
      {/* 1. Archival Chronicle Header Card */}
      <div className="royal-velvet-stage relative overflow-hidden rounded-2xl p-5 text-[#FDF7FF]">
        <RoyalFiligreeCorners size={26} variant="gold" />
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 font-mono text-[12px] tracking-[0.12em] text-[#F6D88C] md:text-[11px]">
              <RoyalCrownEmblem size={14} className="shrink-0 text-[#F6D88C]" />
              <span>
                光影编年 ·{' '}
                {viewMode === 'collected'
                  ? '收录时间轴'
                  : viewMode === 'watched'
                    ? '观影与重温轴'
                    : viewMode === 'calendar'
                      ? '海报月历画报'
                      : viewMode === 'tickets'
                        ? '复古票根收集本'
                        : '作品年代史'}
              </span>
            </p>
            <h2 className="mt-1 font-editorial text-[23px] font-medium leading-tight text-[#FFF9FF] min-[420px]:text-[25px] md:text-2xl">
              {headerTitle}
            </h2>
            <p className="mt-1.5 text-[13px] text-[#DEC8EA] tabular-nums md:text-xs">
              {headerSubtitle}
            </p>
          </div>

          {viewMode !== 'calendar' && (
            <button
              type="button"
              data-testid="timeline-order-toggle"
              onClick={() => setOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
              aria-label={
                order === 'desc' ? '切换为正序排列' : '切换为倒序排列'
              }
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-[#F5D68E]/30 bg-white/10 px-3 text-[13px] font-medium text-[#FFF9FF] whitespace-nowrap cursor-pointer active:scale-[0.97] hover:bg-white/15 md:min-h-[40px] md:text-xs"
            >
              <ArrowDownUp className="h-3.5 w-3.5 text-[#F6D88C]" aria-hidden="true" />
              <span>
                {viewMode === 'era'
                  ? order === 'desc'
                    ? '当代优先'
                    : '经典优先'
                  : order === 'desc'
                    ? '最新在前'
                    : '最初起步'}
              </span>
            </button>
          )}
        </div>

        {/* 5-Perspective Segmented Switcher inside Royal Velvet Header */}
        <div
          role="tablist"
          aria-label="时间轴视角切换"
          data-testid="timeline-mode-switcher"
          className="relative z-10 mt-4 grid grid-cols-5 gap-1 rounded-xl border border-[#F5D68E]/20 bg-[#1B102E]/55 p-1"
        >
          {VIEW_MODES.map((m) => {
            const active = viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                data-testid={`timeline-mode-${m.id}`}
                aria-selected={active}
                onClick={() => setViewMode(m.id)}
                className={`min-h-[42px] rounded-lg px-1 text-[12.5px] font-medium whitespace-nowrap cursor-pointer transition-colors sm:px-2 sm:text-[13.5px] md:min-h-[38px] md:text-xs ${
                  active
                    ? 'bg-gradient-to-b from-[#FFFDF9] to-[#FCEFF8] text-[#3B2640] shadow-xs'
                    : 'text-[#DEC8EA] hover:text-white'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {/* 3-Metric Journey Figures */}
        {viewMode === 'collected' && (
          <div className="relative z-10 mt-4 grid grid-cols-3 gap-2 border-t border-[#F5D68E]/20 pt-3.5 text-center">
            <div>
              <p className="font-mono text-[20px] font-medium tabular-nums text-[#FFF9FF] md:text-lg">
                {timeline.summary.totalItems}
              </p>
              <p className="mt-0.5 text-[12px] text-[#CEB6DC] md:text-[11px]">累计收录</p>
            </div>
            <div>
              <p className="font-mono text-[20px] font-medium tabular-nums text-[#F6D88C] md:text-lg">
                {timeline.summary.totalMonths}
              </p>
              <p className="mt-0.5 text-[12px] text-[#CEB6DC] md:text-[11px]">记录月份</p>
            </div>
            <div>
              <p className="font-mono text-[20px] font-medium tabular-nums text-[#FFF9FF] md:text-lg">
                {timeline.summary.journeySpanDays} 天
              </p>
              <p className="mt-0.5 text-[12px] text-[#CEB6DC] md:text-[11px]">收集历程</p>
            </div>
          </div>
        )}

        {viewMode === 'watched' && (
          <div className="relative z-10 mt-4 grid grid-cols-3 gap-2 border-t border-[#F5D68E]/20 pt-3.5 text-center">
            <div>
              <p className="font-mono text-[20px] font-medium tabular-nums text-[#FFF9FF] md:text-lg">
                {watchedTimeline.totalEvents}
              </p>
              <p className="mt-0.5 text-[12px] text-[#CEB6DC] md:text-[11px]">观影总计</p>
            </div>
            <div>
              <p className="font-mono text-[20px] font-medium tabular-nums text-[#F6D88C] md:text-lg">
                {watchedTimeline.explicitLogCount}
              </p>
              <p className="mt-0.5 text-[12px] text-[#CEB6DC] md:text-[11px]">打卡日记</p>
            </div>
            <div>
              <p className="font-mono text-[20px] font-medium tabular-nums text-[#FFF9FF] md:text-lg">
                {watchedTimeline.rewatchCount}
              </p>
              <p className="mt-0.5 text-[12px] text-[#CEB6DC] md:text-[11px]">重温次数</p>
            </div>
          </div>
        )}

        {viewMode === 'tickets' && (
          <div className="relative z-10 mt-4 grid grid-cols-3 gap-2 border-t border-[#F5D68E]/20 pt-3.5 text-center">
            <div>
              <p className="font-mono text-[20px] font-medium tabular-nums text-[#FFF9FF] md:text-lg">
                {ticketBook.totalCount}
              </p>
              <p className="mt-0.5 text-[12px] text-[#CEB6DC] md:text-[11px]">总藏票根</p>
            </div>
            <div>
              <p className="font-mono text-[20px] font-medium tabular-nums text-[#F6D88C] md:text-lg">
                {ticketBook.cinemaCount}
              </p>
              <p className="mt-0.5 text-[12px] text-[#CEB6DC] md:text-[11px]">影院场次</p>
            </div>
            <div>
              <p className="font-mono text-[20px] font-medium tabular-nums text-[#FFF9FF] md:text-lg">
                {ticketBook.rewatchCount}
              </p>
              <p className="mt-0.5 text-[12px] text-[#CEB6DC] md:text-[11px]">重温留念</p>
            </div>
          </div>
        )}

        {viewMode === 'era' && (
          <div className="relative z-10 mt-4 grid grid-cols-3 gap-2 border-t border-[#F5D68E]/20 pt-3.5 text-center">
            <div>
              <p className="font-mono text-[20px] font-medium tabular-nums text-[#FFF9FF] md:text-lg">
                {eraTimeline.decades.length}
              </p>
              <p className="mt-0.5 text-[12px] text-[#CEB6DC] md:text-[11px]">覆盖年代</p>
            </div>
            <div>
              <p className="font-mono text-[20px] font-medium tabular-nums text-[#F6D88C] md:text-lg">
                {eraTimeline.earliestYear ?? '—'}
              </p>
              <p className="mt-0.5 text-[12px] text-[#CEB6DC] md:text-[11px]">最早年份</p>
            </div>
            <div>
              <p className="font-mono text-[20px] font-medium tabular-nums text-[#FFF9FF] md:text-lg">
                {eraTimeline.latestYear ?? '—'}
              </p>
              <p className="mt-0.5 text-[12px] text-[#CEB6DC] md:text-[11px]">最新年份</p>
            </div>
          </div>
        )}
      </div>

      {/* 1.5 Collection Journey Digest (本月新增 / 近期沉迷 / 专题册补齐 / 二刷与阶段节奏) */}
      <div
        data-testid="timeline-journey-digest"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {/* Monthly Acquisitions */}
        <div className="royal-court-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#9B6B22] uppercase dark:text-[#F6D88C]">
              本月新增收录
            </span>
            <Sparkles className="h-3.5 w-3.5 text-[#C25686] dark:text-[#F6D88C]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-[22px] font-semibold text-[#3B2640] tabular-nums dark:text-[#FAF4FC]">
            +{journeyInsights.thisMonthCount}
            <span className="ml-1 font-sans text-xs font-normal text-[#8E6F94] dark:text-[#BBA7CE]">
              张藏卡
            </span>
          </p>
          <p className="mt-1 truncate text-[11.5px] text-[#7D5F84] dark:text-[#BBA7CE]">
            {journeyInsights.thisMonthCount > 0
              ? `影视 ${journeyInsights.thisMonthFilms} · 影人 ${journeyInsights.thisMonthPeople} · 角色 ${journeyInsights.thisMonthCharacters}`
              : `${journeyInsights.thisMonthLabel}暂未入册新卡`}
          </p>
        </div>

        {/* Recent Obsession */}
        <div className="royal-court-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#9B6B22] uppercase dark:text-[#F6D88C]">
              近期沉迷对象
            </span>
            <Flame className="h-3.5 w-3.5 text-[#C25686] dark:text-[#F6B4D6]" aria-hidden="true" />
          </div>
          <p className="mt-2 truncate font-editorial text-[19px] font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
            {journeyInsights.recentObsession?.label ?? '探索中'}
          </p>
          <p className="mt-1 truncate text-[11.5px] text-[#7D5F84] dark:text-[#BBA7CE]">
            {journeyInsights.recentObsession?.detail ?? '持续收录将凝结出你的偏爱脉络'}
          </p>
        </div>

        {/* Album Completion Journey */}
        <div className="royal-court-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#9B6B22] uppercase dark:text-[#F6D88C]">
              专题册补齐过程
            </span>
            <BookOpen className="h-3.5 w-3.5 text-[#8E70DA] dark:text-[#C8B2FA]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-[22px] font-semibold text-[#3B2640] tabular-nums dark:text-[#FAF4FC]">
            {journeyInsights.albumCompletedCount}
            <span className="text-sm font-normal text-[#9A7A9D]">
              /{journeyInsights.albumTotalCount}
            </span>
            <span className="ml-1 font-sans text-xs font-normal text-[#8E6F94] dark:text-[#BBA7CE]">
              已集齐
            </span>
          </p>
          <p className="mt-1 truncate text-[11.5px] text-[#7D5F84] dark:text-[#BBA7CE]">
            {journeyInsights.closestAlbum
              ? `「${journeyInsights.closestAlbum.name}」还差 ${journeyInsights.closestAlbum.remainingCount} 张`
              : journeyInsights.albumTotalCount > 0
                ? '全部专题册已加盖集齐印章'
                : '在首页创建专题收藏册追踪补卡'}
          </p>
        </div>

        {/* Rewatch & Stage Rhythm */}
        <div className="royal-court-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#9B6B22] uppercase dark:text-[#F6D88C]">
              二刷与收藏节奏
            </span>
            <Repeat className="h-3.5 w-3.5 text-[#8E70DA] dark:text-[#C8B2FA]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-[22px] font-semibold text-[#3B2640] tabular-nums dark:text-[#FAF4FC]">
            {journeyInsights.totalRewatches}
            <span className="ml-1 font-sans text-xs font-normal text-[#8E6F94] dark:text-[#BBA7CE]">
              次重温
            </span>
          </p>
          {journeyInsights.mostRewatchedItem ? (
            <p className="mt-1 truncate text-[11.5px] text-[#7D5F84] dark:text-[#BBA7CE]">
              重温最多：《{journeyInsights.mostRewatchedItem.title}》({journeyInsights.mostRewatchedItem.count}刷)
            </p>
          ) : journeyInsights.rhythmPoints.length > 0 ? (
            <div className="mt-2 flex items-end gap-1" aria-label="近阶段月度收录节奏">
              {journeyInsights.rhythmPoints.map((pt) => (
                <div
                  key={pt.monthKey}
                  title={`${pt.shortLabel}：收录 ${pt.count} 张`}
                  className="flex flex-1 flex-col items-center gap-0.5"
                >
                  <span
                    className="w-full rounded-[2px] bg-gradient-to-t from-[#D45E94] to-[#E5BE78] dark:from-[#E58EB9] dark:to-[#F6D88C]"
                    style={{ height: `${Math.max(4, Math.round(pt.ratio * 0.18))}px` }}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-[11.5px] text-[#7D5F84] dark:text-[#BBA7CE]">
              记录二刷观影，留存银幕重逢
            </p>
          )}
        </div>
      </div>

      {/* 2. Monthly Review Selector (for Collected Mode) & Category Filter */}
      <div className="space-y-3">
        {viewMode === 'collected' && (
          <div
            role="tablist"
            aria-label="按月份回顾"
            data-testid="timeline-month-selector"
            className="h-scroll-rail no-scrollbar flex items-center gap-2 pb-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedMonth === ''}
              onClick={() => setSelectedMonth('')}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors md:min-h-[42px] md:text-xs ${
                selectedMonth === ''
                  ? 'hero-dream-cta border-transparent'
                  : 'border-[#ECD6EA] bg-[#FFFBFD] text-[#664A6E] hover:border-[#DDA86B] dark:border-[#493A68] dark:bg-[#241B38] dark:text-[#DFCCF0] dark:hover:border-[#ECC87E]'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              <span>全部月份</span>
              <span className="font-mono text-[12px] tabular-nums opacity-85 md:text-[11px]">
                {timeline.summary.totalItems}
              </span>
            </button>

            {timeline.allMonths.map((month) => {
              const active = selectedMonth === month.monthKey;
              return (
                <button
                  key={month.monthKey}
                  type="button"
                  role="tab"
                  data-testid={`timeline-month-btn-${month.monthKey}`}
                  aria-selected={active}
                  onClick={() => setSelectedMonth(active ? '' : month.monthKey)}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors md:min-h-[42px] md:text-xs ${
                    active
                      ? 'hero-dream-cta border-transparent'
                      : 'border-[#ECD6EA] bg-[#FFFBFD] text-[#3B2640] hover:border-[#DDA86B] dark:border-[#493A68] dark:bg-[#241B38] dark:text-[#FAF4FC] dark:hover:border-[#ECC87E]'
                  }`}
                >
                  <span>{month.label}</span>
                  <span className="font-mono text-[12px] tabular-nums opacity-85 md:text-[11px]">
                    {month.totalCount}件
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Category Segmented Toggle OR Ticket Filter */}
        {viewMode === 'tickets' ? (
          <div
            role="group"
            aria-label="筛选纪念票根"
            className="grid grid-cols-3 gap-1 rounded-xl border border-[#EFE0EE] bg-[#F7EDF7]/85 p-1 sm:max-w-sm dark:border-[#43355F] dark:bg-[#1E1730]"
          >
            {(
              [
                { id: 'all', label: `全部票根 (${ticketBook.totalCount})` },
                { id: 'cinema', label: `影院场次 (${ticketBook.cinemaCount})` },
                { id: 'rewatch', label: `重温二刷 (${ticketBook.rewatchCount})` },
              ] as const
            ).map((opt) => {
              const active = ticketFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTicketFilter(opt.id)}
                  className={`min-h-[42px] rounded-lg px-2 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors md:min-h-[38px] md:text-xs ${
                    active
                      ? 'bg-[#FFFBFD] text-[#BD4E82] shadow-xs dark:bg-[#342650] dark:text-[#F6D88C]'
                      : 'text-[#7D5F84] hover:text-[#3B2640] dark:text-[#BBA7CE] dark:hover:text-[#FAF4FC]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        ) : viewMode !== 'calendar' ? (
          <div
            role="group"
            aria-label="按类型筛选时间轴"
            className="grid grid-cols-4 gap-1 rounded-xl border border-[#EFE0EE] bg-[#F7EDF7]/85 p-1 sm:max-w-sm dark:border-[#43355F] dark:bg-[#1E1730]"
          >
            {CAT_FILTERS.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[42px] rounded-lg px-2 text-[14px] font-medium whitespace-nowrap cursor-pointer transition-colors md:min-h-[38px] md:text-xs ${
                    active
                      ? 'bg-[#FFFBFD] text-[#BD4E82] shadow-xs dark:bg-[#342650] dark:text-[#F6D88C]'
                      : 'text-[#7D5F84] hover:text-[#3B2640] dark:text-[#BBA7CE] dark:hover:text-[#FAF4FC]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* 3E. POSTER CALENDAR MODE */}
      {viewMode === 'calendar' && (
        <PosterCalendarView items={items} onSelectItem={onSelectItem} />
      )}

      {/* 3A. COLLECTED MODE */}
      {viewMode === 'collected' &&
        (timeline.visibleMonths.length === 0 ? (
          <div className="royal-court-card rounded-2xl px-6 py-10 text-center">
            <p className="text-sm font-medium text-[#3B2640] dark:text-[#FAF4FC]">
              当前月份与分类下暂无收录记录
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedMonth('');
                setSelectedCategory('all');
              }}
              className="mt-4 min-h-[42px] rounded-xl border border-[#ECD6EA] bg-[#FFFBFD] px-4 text-xs font-medium text-[#3B2640] cursor-pointer hover:border-[#DDA86B] dark:border-[#493A68] dark:bg-[#241B38] dark:text-[#FAF4FC] dark:hover:border-[#ECC87E]"
            >
              查看全部时间轴回忆
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {timeline.visibleMonths.map((month) => (
              <section
                key={month.monthKey}
                data-testid={`timeline-month-group-${month.monthKey}`}
                aria-label={`${month.label}收录回忆`}
                className="space-y-3.5"
              >
                {/* Monthly Review Chapter Card */}
                <div className="royal-court-card rounded-2xl p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-editorial text-[19px] font-medium text-[#3B2640] md:text-lg dark:text-[#FAF4FC]">
                        {month.label}
                      </h3>
                      <p className="mt-0.5 text-[13px] text-[#7D5F84] tabular-nums md:text-xs dark:text-[#BBA7CE]">
                        {[
                          month.filmCount > 0 ? `影视 ${month.filmCount}` : '',
                          month.personCount > 0 ? `影人 ${month.personCount}` : '',
                          month.characterCount > 0
                            ? `角色 ${month.characterCount}`
                            : '',
                          month.topTags.length > 0
                            ? `关键词：${month.topTags.join(' · ')}`
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap font-mono text-[13px] font-medium tabular-nums text-[#BD4E82] md:text-xs dark:text-[#F6D88C]">
                      共 {month.totalCount} 件
                    </span>
                  </div>

                  {month.items.length >= 2 && (
                    <div className="h-scroll-rail no-scrollbar mt-3 flex gap-2 border-t border-[#EFE0EE] pt-3 dark:border-[#3D3158]">
                      {month.items.slice(0, 8).map((mini) => (
                        <button
                          key={`strip-${mini.id}`}
                          type="button"
                          onClick={() => onSelectItem(mini)}
                          aria-label={`快速查看「${mini.title}」`}
                          className="h-14 w-11 shrink-0 overflow-hidden rounded-lg border border-[#ECD6EA] bg-[#FAF2FA] cursor-pointer active:scale-[0.96] transition-transform hover:border-[#DDA86B] dark:border-[#493A68] dark:bg-[#1E1730]"
                        >
                          <ArchivalImage
                            src={mini.coverUrl}
                            alt={mini.title}
                            title={mini.title}
                            category={mini.category}
                            compact
                            className="h-full w-full"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Vertical Timeline Rail & Day Groups */}
                <div className="relative pl-5">
                  <div
                    aria-hidden="true"
                    className="absolute left-[7px] top-2 bottom-2 w-px bg-gradient-to-b from-[#E5B869] via-[#E4A0C5] to-[#B8A0E8] dark:from-[#F6D88C]/65 dark:via-[#D982B3]/50 dark:to-[#9F82E2]/45"
                  />

                  <div className="space-y-4">
                    {month.days.map((day) => (
                      <div key={day.dateKey} className="space-y-2.5">
                        <div className="relative flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="absolute -left-5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#FDF5FC] bg-gradient-to-br from-[#E682B2] to-[#9E7AE0] shadow-[0_0_0_2px_rgba(229,184,105,0.28)] dark:border-[#151026]"
                          />
                          <span className="font-mono text-[13px] font-medium tabular-nums text-[#3B2640] md:text-xs dark:text-[#FAF4FC]">
                            {day.dayLabel}
                          </span>
                          <span className="text-[13px] text-[#8E6F94] md:text-xs dark:text-[#BBA7CE]">
                            {day.weekdayLabel}
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          {day.items.map((item) => {
                            const parts = extractTimelineDateParts(item.createdAt);
                            const completeness = computeItemCompleteness(item);
                            const isMasterpiece =
                              completeness.tier === 'masterpiece';
                            const relatedCount = getRelatedItems(
                              item,
                              items
                            ).length;
                            const excerpt =
                              item.quote ||
                              item.notes ||
                              item.characterProfile?.bio ||
                              item.summary;

                            return (
                              <button
                                key={item.id}
                                type="button"
                                data-testid={`timeline-entry-${item.id}`}
                                onClick={() => onSelectItem(item)}
                                aria-label={`查看时间轴条目「${item.title}」详情`}
                                className={`royal-court-card flex w-full items-start gap-3.5 rounded-2xl p-3.5 text-left cursor-pointer active:scale-[0.99] transition-all hover:border-[#DDA86B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C25686] md:gap-4 md:p-4 dark:hover:border-[#ECC87E]/65 ${
                                  isMasterpiece
                                    ? 'ring-1 ring-[#DDA86B]/65 dark:ring-[#F6D88C]/50'
                                    : ''
                                }`}
                              >
                                <div className="gallery-cover-frame w-[66px] shrink-0 bg-[#FAF2FA] min-[420px]:w-[70px] md:w-[60px] dark:bg-[#1E1730]">
                                  <ArchivalImage
                                    src={item.coverUrl}
                                    alt={item.title}
                                    title={item.title}
                                    category={item.category}
                                    compact
                                    className="aspect-[3/4] w-full rounded-[14px]"
                                  />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2 text-[12px] text-[#8E6F94] md:text-[11px] dark:text-[#BBA7CE]">
                                    <span className="flex min-w-0 items-center gap-1 font-mono tabular-nums truncate">
                                      <Clock
                                        className="h-3 w-3 shrink-0 text-[#CFA052] dark:text-[#F6D88C]"
                                        aria-hidden="true"
                                      />
                                      <span>{parts.timeLabel}</span>
                                      <span aria-hidden="true">·</span>
                                      <span>{item.accessionNo}</span>
                                      <span aria-hidden="true">·</span>
                                      <span>{CATEGORY_LABELS[item.category]}</span>
                                    </span>
                                    <span
                                      className={`shrink-0 whitespace-nowrap font-mono text-[11px] tabular-nums md:text-[10px] ${
                                        isMasterpiece
                                          ? 'font-medium text-[#9B6B22] dark:text-[#F6D88C]'
                                          : 'text-[#8E6F94] dark:text-[#BBA7CE]'
                                      }`}
                                    >
                                      {completeness.tierLabel}{' '}
                                      {completeness.score}/5
                                    </span>
                                  </div>

                                  <h4 className="mt-1 truncate font-editorial text-[17px] font-medium leading-snug text-[#3B2640] md:text-base dark:text-[#FAF4FC]">
                                    {item.title}
                                  </h4>

                                  {excerpt && (
                                    <p
                                      className={`mt-1 line-clamp-2 text-[14px] leading-relaxed md:text-xs ${
                                        item.quote
                                          ? 'font-editorial italic text-[#52395B] dark:text-[#EBDCF6]'
                                          : 'text-[#7D5F84] dark:text-[#CDBBDD]'
                                      }`}
                                    >
                                      {item.quote ? `“${item.quote}”` : excerpt}
                                    </p>
                                  )}

                                  <div className="mt-2 flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[12px] text-[#8E6F94] tabular-nums md:text-[11px] dark:text-[#BBA7CE]">
                                    {item.rating > 0 && (
                                      <span className="inline-flex items-center gap-0.5 font-mono text-[#BD4E82] dark:text-[#F6D88C]">
                                        <Star
                                          className="h-3.5 w-3.5 fill-[#E0A745] text-[#D49838] md:h-3 md:w-3 dark:fill-[#F6D88C] dark:text-[#F6D88C]"
                                          aria-hidden="true"
                                        />
                                        {formatHalfStarRating(item.rating)}
                                      </span>
                                    )}
                                    {relatedCount > 0 && (
                                      <span>关联 {relatedCount} 项</span>
                                    )}
                                    {item.tags.length > 0 && (
                                      <span className="truncate">
                                        {item.tags.slice(0, 3).join(' · ')}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            ))}
          </div>
        ))}

      {/* 3B. WATCHED & REWATCH MODE */}
      {viewMode === 'watched' &&
        (watchedTimeline.months.length === 0 ? (
          <div className="royal-court-card rounded-2xl px-6 py-10 text-center">
            <Film className="mx-auto h-7 w-7 text-[#CFA052] dark:text-[#F6D88C]" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-[#3B2640] dark:text-[#FAF4FC]">
              暂无观影与重温记录
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#7D5F84] dark:text-[#BBA7CE]">
              打开任意影视档案详情，在「观影与重温记录」里记录日期、媒介与短感即可在此生成专属观影编年。
            </p>
          </div>
        ) : (
          <div data-testid="timeline-watched-list" className="space-y-6">
            {watchedTimeline.months.map((month) => (
              <section
                key={month.monthKey}
                aria-label={`${month.label}观影记录`}
                className="space-y-3"
              >
                <div className="flex items-baseline justify-between border-b border-[#EFE0EE] pb-2 dark:border-[#3D3158]">
                  <h3 className="font-editorial text-[19px] font-medium text-[#3B2640] md:text-lg dark:text-[#FAF4FC]">
                    {month.label}
                  </h3>
                  <span className="font-mono text-[13px] tabular-nums text-[#BD4E82] md:text-xs dark:text-[#F6D88C]">
                    {month.events.length} 次观影
                  </span>
                </div>

                <div className="relative pl-5">
                  <div
                    aria-hidden="true"
                    className="absolute left-[7px] top-2 bottom-2 w-px bg-gradient-to-b from-[#E5B869] via-[#E4A0C5] to-[#B8A0E8] dark:from-[#F6D88C]/65 dark:via-[#D982B3]/50 dark:to-[#9F82E2]/45"
                  />

                  <div className="space-y-3">
                    {month.events.map((ev) => {
                      const mediumLabel =
                        ev.medium && ev.medium in WATCH_MEDIUM_LABELS
                          ? WATCH_MEDIUM_LABELS[ev.medium as WatchMedium]
                          : ev.medium || '';
                      const watchBadge =
                        ev.watchNumber === 1
                          ? '首刷'
                          : `第 ${ev.watchNumber} 刷`;

                      return (
                        <div key={ev.eventId} className="relative">
                          <span
                            aria-hidden="true"
                            className={`absolute -left-5 top-4 flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#FDF5FC] dark:border-[#151026] ${
                              ev.watchNumber > 1 ? 'bg-[#E5B869]' : 'bg-[#D45E94]'
                            }`}
                          />

                          <button
                            type="button"
                            data-testid={`watched-event-${ev.eventId}`}
                            onClick={() => onSelectItem(ev.item)}
                            className="royal-court-card flex w-full items-start gap-3.5 rounded-2xl p-3.5 text-left cursor-pointer active:scale-[0.99] transition-all hover:border-[#DDA86B] dark:hover:border-[#ECC87E]/65"
                          >
                            <div className="gallery-cover-frame w-[60px] shrink-0 bg-[#FAF2FA] dark:bg-[#1E1730]">
                              <ArchivalImage
                                src={ev.item.coverUrl}
                                alt={ev.item.title}
                                title={ev.item.title}
                                category={ev.item.category}
                                compact
                                className="aspect-[3/4] w-full rounded-[12px]"
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#8E6F94] md:text-[11px] dark:text-[#BBA7CE]">
                                <span className="font-mono tabular-nums text-[#3B2640] dark:text-[#FAF4FC]">
                                  {ev.dayLabel} {ev.weekdayLabel}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 font-mono text-[11px] font-medium ${
                                    ev.watchNumber > 1
                                      ? 'text-[#9B6B22] dark:text-[#F6D88C]'
                                      : 'text-[#BD4E82] dark:text-[#F6B4D6]'
                                  }`}
                                >
                                  {ev.watchNumber > 1 && (
                                    <Repeat className="h-3 w-3" aria-hidden="true" />
                                  )}
                                  <span>{watchBadge}</span>
                                  {mediumLabel && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{mediumLabel}</span>
                                    </>
                                  )}
                                  {!ev.isExplicitLog && (
                                    <span className="text-[#9A7A9D] dark:text-[#9E8AB2]">· 按收录日</span>
                                  )}
                                </span>
                              </div>

                              <h4 className="mt-1 truncate font-editorial text-[17px] font-medium text-[#3B2640] md:text-base dark:text-[#FAF4FC]">
                                {ev.item.title}
                              </h4>

                              {ev.note ? (
                                <p className="mt-1 line-clamp-2 text-[14px] leading-relaxed text-[#52395B] md:text-xs dark:text-[#E5D4F3]">
                                  {ev.note}
                                </p>
                              ) : ev.item.quote ? (
                                <p className="mt-1 line-clamp-2 font-editorial text-[14px] italic leading-relaxed text-[#7D5F84] md:text-xs dark:text-[#CDBBDD]">
                                  “{ev.item.quote}”
                                </p>
                              ) : null}

                              <div className="mt-1.5 flex items-center gap-2 text-[12px] text-[#8E6F94] tabular-nums md:text-[11px] dark:text-[#BBA7CE]">
                                {ev.item.rating > 0 && (
                                  <span className="inline-flex items-center gap-0.5 font-mono text-[#BD4E82] dark:text-[#F6D88C]">
                                    <Star
                                      className="h-3 w-3 fill-[#E0A745] text-[#D49838] dark:fill-[#F6D88C] dark:text-[#F6D88C]"
                                      aria-hidden="true"
                                    />
                                    {formatHalfStarRating(ev.item.rating)}
                                  </span>
                                )}
                                {ev.item.year && <span>{ev.item.year}</span>}
                                {ev.item.region && (
                                  <span className="truncate">{ev.item.region}</span>
                                )}
                              </div>
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            ))}
          </div>
        ))}

      {/* 3C. ERA / DECADE HISTORY MODE */}
      {viewMode === 'era' &&
        (eraTimeline.decades.length === 0 && eraTimeline.undatedItems.length === 0 ? (
          <div className="royal-court-card rounded-2xl px-6 py-10 text-center">
            <History className="mx-auto h-7 w-7 text-[#CFA052] dark:text-[#F6D88C]" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-[#3B2640] dark:text-[#FAF4FC]">
              当前分类下暂无可按年代排列的档案
            </p>
          </div>
        ) : (
          <div data-testid="timeline-era-list" className="space-y-6">
            {eraTimeline.decades.map((decade) => (
              <section
                key={decade.decadeKey}
                data-testid={`timeline-era-${decade.decadeKey}`}
                aria-label={`${decade.label}作品`}
                className="space-y-3"
              >
                <div className="flex items-baseline justify-between border-b border-[#EFE0EE] pb-2 dark:border-[#3D3158]">
                  <div className="flex items-baseline gap-2">
                    <h3 className="font-editorial text-[20px] font-medium text-[#3B2640] md:text-lg dark:text-[#FAF4FC]">
                      {decade.label}
                    </h3>
                    <span className="font-mono text-[12px] text-[#8E6F94] tabular-nums dark:text-[#BBA7CE]">
                      {decade.startYear}–{decade.startYear + 9}
                    </span>
                  </div>
                  <span className="font-mono text-[13px] tabular-nums text-[#BD4E82] md:text-xs dark:text-[#F6D88C]">
                    {decade.items.length} 件
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {decade.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="royal-court-card flex w-full items-center gap-3 rounded-2xl p-3 text-left cursor-pointer active:scale-[0.99] transition-all hover:border-[#DDA86B] dark:hover:border-[#ECC87E]/65"
                    >
                      <div className="gallery-cover-frame w-[54px] shrink-0 bg-[#FAF2FA] dark:bg-[#1E1730]">
                        <ArchivalImage
                          src={item.coverUrl}
                          alt={item.title}
                          title={item.title}
                          category={item.category}
                          compact
                          className="aspect-[3/4] w-full rounded-[10px]"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 font-mono text-[12px] text-[#8E6F94] tabular-nums md:text-[11px] dark:text-[#BBA7CE]">
                          <span className="font-semibold text-[#BD4E82] dark:text-[#F6D88C]">
                            {item.year}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{CATEGORY_LABELS[item.category]}</span>
                          {item.region && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{item.region}</span>
                            </>
                          )}
                        </div>
                        <h4 className="mt-0.5 truncate font-editorial text-[16px] font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                          {item.title}
                        </h4>
                        <div className="mt-1 flex items-center gap-2 text-[12px] text-[#8E6F94] tabular-nums md:text-[11px] dark:text-[#BBA7CE]">
                          {item.rating > 0 && (
                            <span className="inline-flex items-center gap-0.5 font-mono text-[#BD4E82] dark:text-[#F6D88C]">
                              <Star
                                className="h-3 w-3 fill-[#E0A745] text-[#D49838] dark:fill-[#F6D88C] dark:text-[#F6D88C]"
                                aria-hidden="true"
                              />
                              {formatHalfStarRating(item.rating)}
                            </span>
                          )}
                          {item.tags.length > 0 && (
                            <span className="truncate">
                              {item.tags.slice(0, 2).join(' · ')}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            ))}

            {eraTimeline.undatedItems.length > 0 && (
              <section aria-label="未标年份档案" className="space-y-3">
                <div className="flex items-baseline justify-between border-b border-[#EFE0EE] pb-2 dark:border-[#3D3158]">
                  <h3 className="font-editorial text-[18px] font-medium text-[#7D5F84] dark:text-[#CDBBDD]">
                    未标年份档案
                  </h3>
                  <span className="font-mono text-[12px] tabular-nums text-[#8E6F94] dark:text-[#BBA7CE]">
                    {eraTimeline.undatedItems.length} 件
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {eraTimeline.undatedItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="royal-court-card flex w-full items-center gap-3 rounded-2xl p-3 text-left cursor-pointer transition-all hover:border-[#DDA86B] dark:hover:border-[#ECC87E]/65"
                    >
                      <div className="gallery-cover-frame w-[50px] shrink-0 bg-[#FAF2FA] dark:bg-[#1E1730]">
                        <ArchivalImage
                          src={item.coverUrl}
                          alt={item.title}
                          title={item.title}
                          category={item.category}
                          compact
                          className="aspect-[3/4] w-full rounded-[10px]"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-[11px] text-[#8E6F94] dark:text-[#BBA7CE]">
                          {CATEGORY_LABELS[item.category]} · {item.accessionNo}
                        </p>
                        <h4 className="mt-0.5 truncate font-editorial text-[16px] font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                          {item.title}
                        </h4>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        ))}

      {/* 3D. VINTAGE TICKET STUB BINDER MODE */}
      {viewMode === 'tickets' &&
        (ticketBook.stubs.length === 0 ? (
          <div
            data-testid="timeline-tickets-empty"
            className="royal-court-card rounded-2xl px-6 py-12 text-center"
          >
            <Ticket className="mx-auto h-8 w-8 text-[#CFA052] dark:text-[#F6D88C]" aria-hidden="true" />
            <p className="mt-2.5 font-editorial text-base font-medium text-[#3B2640] dark:text-[#FAF4FC]">
              当前筛选下暂无纪念票根
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#7D5F84] dark:text-[#BBA7CE]">
              在任意影视档案中记录观影日期、影院厅号与座位号，或将影片标为「已看/挚爱」，即可收集专属复古检票票根。
            </p>
          </div>
        ) : (
          <div
            data-testid="timeline-tickets-grid"
            className="grid grid-cols-1 gap-4 lg:grid-cols-2"
          >
            {ticketBook.stubs.map((stub) => (
              <TicketStubCard
                key={stub.ticketId}
                stub={stub}
                onClick={() => setInspectingStub(stub)}
              />
            ))}
          </div>
        ))}

      <TicketStubModal
        stub={inspectingStub}
        onClose={() => setInspectingStub(null)}
        onOpenArchive={(itemId) => {
          const match = items.find((i) => i.id === itemId);
          if (match) onSelectItem(match);
        }}
      />
    </section>
  );
}

