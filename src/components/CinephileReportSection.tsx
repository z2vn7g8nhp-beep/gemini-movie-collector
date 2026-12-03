import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Crown,
  Globe2,
  Star,
} from 'lucide-react';
import type { ArchiveItem } from '../types/archive';
import {
  buildActivityHeatmap,
  buildDecadeDistribution,
  buildFavoriteCreators,
  buildRegionLeaderboard,
  type HeatmapCell,
} from '../utils/cinemaReport';
import { ArchivalImage } from './ArchivalImage';

interface CinephileReportSectionProps {
  items: ArchiveItem[];
  checkInDates: string[];
  onSelectItem?: (itemId: string) => void;
  onFilterByCreatorName?: (name: string) => void;
}

const HEATMAP_LEVEL_CLASSES: Record<HeatmapCell['level'], string> = {
  0: 'bg-[#ECE6DB] dark:bg-[#25211D]',
  1: 'bg-[#E5C5A0] dark:bg-[#5E4728]',
  2: 'bg-[#D69668] dark:bg-[#8E6733]',
  3: 'bg-[#C45E45] dark:bg-[#B44C38]',
  4: 'bg-[#9E2E20] dark:bg-[#D4AF6A]',
};

export function CinephileReportSection({
  items,
  checkInDates,
  onSelectItem,
  onFilterByCreatorName,
}: CinephileReportSectionProps) {
  const [weeksSpan, setWeeksSpan] = useState<13 | 26>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 13 : 26
  );
  const heatmapScrollRef = useRef<HTMLDivElement | null>(null);

  const heatmap = useMemo(
    () => buildActivityHeatmap(items, checkInDates, undefined, weeksSpan),
    [items, checkInDates, weeksSpan]
  );
  const decades = useMemo(() => buildDecadeDistribution(items), [items]);
  const regions = useMemo(() => buildRegionLeaderboard(items, 6), [items]);
  const creators = useMemo(() => buildFavoriteCreators(items, 5), [items]);

  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);

  useEffect(() => {
    const el = heatmapScrollRef.current;
    if (!el) return;
    el.scrollLeft = el.scrollWidth;
  }, [weeksSpan, heatmap.totalEvents]);

  return (
    <section
      data-testid="cinephile-report-section"
      className="space-y-4"
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="font-mono text-[10px] tracking-[0.2em] text-[#8C857B] uppercase dark:text-[#9A9184]">
            ANNUAL CINEPHILE REPORT
          </span>
          <h3 className="mt-0.5 font-editorial text-xl font-medium text-[#1A1816] dark:text-[#F3EFE6]">
            影迷档案与年度报告
          </h3>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-[#8C857B] dark:text-[#9A9184]">
          {heatmap.rangeLabel}
        </span>
      </div>

      {/* 1. Activity Heatmap Card */}
      <div className="gallery-card rounded-[16px] border border-[#E6E0D5] bg-[#FFFDF9] p-4 sm:p-5 dark:border-[#342E27] dark:bg-[#1B1815]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#B43B2B] dark:text-[#E27B6A]" />
            <h4 className="font-editorial text-base font-medium text-[#1A1816] dark:text-[#F3EFE6]">
              {weeksSpan === 13 ? '近三个月观影足迹' : '近半年观影与收录足迹'}
            </h4>
          </div>
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="热力图时间跨度"
              className="inline-flex rounded-lg border border-[#E4DDD1] bg-[#F5F1E9] p-0.5 text-[11px] dark:border-[#342E27] dark:bg-[#231F1B]"
            >
              <button
                type="button"
                data-testid="heatmap-span-13"
                aria-pressed={weeksSpan === 13}
                onClick={() => {
                  setWeeksSpan(13);
                  setHoveredCell(null);
                }}
                className={`rounded-md px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                  weeksSpan === 13
                    ? 'bg-white text-[#1A1816] shadow-2xs dark:bg-[#353029] dark:text-[#F3EFE6]'
                    : 'text-[#7C756B] dark:text-[#9A9184]'
                }`}
              >
                近3月
              </button>
              <button
                type="button"
                data-testid="heatmap-span-26"
                aria-pressed={weeksSpan === 26}
                onClick={() => {
                  setWeeksSpan(26);
                  setHoveredCell(null);
                }}
                className={`rounded-md px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                  weeksSpan === 26
                    ? 'bg-white text-[#1A1816] shadow-2xs dark:bg-[#353029] dark:text-[#F3EFE6]'
                    : 'text-[#7C756B] dark:text-[#9A9184]'
                }`}
              >
                近半年
              </button>
            </div>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-[#7C756B] dark:text-[#A9A094]">
          <span>
            活跃 <strong className="text-[#1A1816] dark:text-[#F3EFE6]">{heatmap.totalActiveDays}</strong> 天
          </span>
          <span aria-hidden="true">·</span>
          <span>
            累计 <strong className="text-[#1A1816] dark:text-[#F3EFE6]">{heatmap.totalEvents}</strong> 次印记
          </span>
        </div>

        {/* Responsive Fluid Heatmap Grid (13-Week Full-Fit on Mobile, 26-Week Fluid/Scrollable) */}
        <div
          ref={heatmapScrollRef}
          className="mt-3.5 overflow-x-auto pb-1"
        >
          <div
            className={`${
              weeksSpan === 26 ? 'min-w-[520px]' : 'w-full'
            } space-y-1.5`}
          >
            {/* Month Labels */}
            <div
              className="grid gap-1.5 pl-6"
              style={{
                gridTemplateColumns: `repeat(${weeksSpan}, minmax(0, 1fr))`,
              }}
            >
              {heatmap.weeks.map((week, idx) => {
                const label = week[0]?.monthLabel;
                return (
                  <div
                    key={idx}
                    className="overflow-visible text-[10px] leading-none text-[#8C857B] whitespace-nowrap dark:text-[#9A9184]"
                  >
                    {label || ''}
                  </div>
                );
              })}
            </div>

            <div className="flex items-stretch gap-2">
              {/* Weekday Axis */}
              <div className="flex w-4 shrink-0 flex-col justify-between py-1 text-[10px] leading-none text-[#9A9287]">
                <span>日</span>
                <span>三</span>
                <span>六</span>
              </div>

              {/* Week Columns */}
              <div
                className="grid flex-1 gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${weeksSpan}, minmax(0, 1fr))`,
                }}
              >
                {heatmap.weeks.map((week, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                    {week.map((cell) => {
                      const isSelected = hoveredCell?.dateKey === cell.dateKey;
                      return (
                        <button
                          key={cell.dateKey}
                          type="button"
                          onClick={() => setHoveredCell(cell)}
                          onMouseEnter={() => setHoveredCell(cell)}
                          onFocus={() => setHoveredCell(cell)}
                          aria-label={`${cell.dateKey} 共 ${cell.count} 次观影与收录记录`}
                          className={`aspect-square w-full max-w-[22px] rounded-[4px] transition-transform hover:scale-115 focus:scale-115 cursor-pointer ${
                            HEATMAP_LEVEL_CLASSES[cell.level]
                          } ${
                            isSelected
                              ? 'ring-2 ring-[#1A1816] ring-offset-1 ring-offset-[#FFFDF9] dark:ring-[#F3EFE6] dark:ring-offset-[#1B1815]'
                              : ''
                          }`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Detail Status & Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE0] pt-2.5 text-[11px] text-[#7C756B] dark:border-[#2C2721] dark:text-[#A9A094]">
          <span className="font-mono tabular-nums">
            {hoveredCell ? (
              <>
                {hoveredCell.dateKey}：
                {hoveredCell.count === 0
                  ? '暂无观影印记'
                  : [
                      hoveredCell.watchCount > 0
                        ? `观影 ${hoveredCell.watchCount} 次`
                        : null,
                      hoveredCell.collectCount > 0
                        ? `收录 ${hoveredCell.collectCount} 件`
                        : null,
                      hoveredCell.checkedIn ? '馆藏打卡' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
              </>
            ) : heatmap.peakDate ? (
              `单日峰值：${heatmap.peakDate}（${heatmap.peakCount} 次印记）`
            ) : (
              <>
                <span className="sm:hidden">轻点任意方格查看当日明细</span>
                <span className="hidden sm:inline">悬停任意方格查看当日观影与收录明细</span>
              </>
            )}
          </span>
          <div className="flex items-center gap-1 text-[10px]">
            <span>少</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className={`h-2.5 w-2.5 rounded-[2px] ${HEATMAP_LEVEL_CLASSES[lvl]}`}
              />
            ))}
            <span>多</span>
          </div>
        </div>
      </div>

      {/* 2. Decade Distribution + Country/Region Leaderboard */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Decade Distribution Bar Chart */}
        <div className="gallery-card rounded-[16px] border border-[#E6E0D5] bg-[#FFFDF9] p-4 sm:p-5 dark:border-[#342E27] dark:bg-[#1B1815]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#B43B2B] dark:text-[#E27B6A]" />
              <h4 className="font-editorial text-base font-medium text-[#1A1816] dark:text-[#F3EFE6]">
                上映年代光谱
              </h4>
            </div>
            {decades.peakLabel && (
              <span className="font-mono text-[11px] text-[#8C857B] dark:text-[#9A9184]">
                偏好 {decades.peakLabel}
              </span>
            )}
          </div>

          {decades.totalDated > 0 ? (
            <div className="mt-5 grid grid-cols-6 items-end gap-2.5 pt-2">
              {decades.bars.map((bar) => (
                <div
                  key={bar.key}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span className="font-mono text-[10px] font-medium tabular-nums text-[#7C756B] dark:text-[#A9A094]">
                    {bar.count > 0 ? bar.count : '—'}
                  </span>
                  <div className="flex h-24 w-full items-end rounded-md bg-[#F2EDE4] p-1 dark:bg-[#24201B]">
                    <div
                      className={`w-full rounded-[4px] transition-all duration-300 ${
                        bar.count > 0
                          ? bar.label === decades.peakLabel
                            ? 'bg-[#B43B2B] dark:bg-[#D4AF6A]'
                            : 'bg-[#1A1816]/75 dark:bg-[#C9A45C]/55'
                          : 'bg-transparent'
                      }`}
                      style={{
                        height: bar.count > 0 ? `${Math.max(12, bar.percent)}%` : '0%',
                      }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-[#625C54] dark:text-[#C4BCB0]">
                    {bar.label}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-6 py-6 text-center text-xs text-[#8C857B] dark:text-[#9A9184]">
              收录带有年份的电影或角色后，将自动绘制上映年代分布。
            </p>
          )}
        </div>

        {/* Country / Region Leaderboard */}
        <div className="gallery-card rounded-[16px] border border-[#E6E0D5] bg-[#FFFDF9] p-4 sm:p-5 dark:border-[#342E27] dark:bg-[#1B1815]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-[#B43B2B] dark:text-[#E27B6A]" />
              <h4 className="font-editorial text-base font-medium text-[#1A1816] dark:text-[#F3EFE6]">
                国家 / 地区版图
              </h4>
            </div>
            <span className="font-mono text-[11px] tabular-nums text-[#8C857B] dark:text-[#9A9184]">
              覆盖 {regions.totalRegions} 处
            </span>
          </div>

          {regions.entries.length > 0 ? (
            <div className="mt-4 space-y-2.5">
              {regions.entries.map((reg, idx) => (
                <div key={reg.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-[#1A1816] dark:text-[#F3EFE6]">
                      <span className="w-4 font-mono text-[10px] text-[#8C857B] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {reg.name}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#7C756B] dark:text-[#A9A094]">
                      {reg.count} 部 · {reg.sharePercent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFEAE0] dark:bg-[#26221D]">
                    <div
                      className={`h-full rounded-full ${
                        idx === 0
                          ? 'bg-[#B43B2B] dark:bg-[#D4AF6A]'
                          : 'bg-[#8C7B65] dark:bg-[#8E7B5B]'
                      }`}
                      style={{ width: `${Math.max(8, reg.barPercent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-6 py-6 text-center text-xs text-[#8C857B] dark:text-[#9A9184]">
              作品档案中填写国家或地区后，将自动汇总你的世界电影版图。
            </p>
          )}
        </div>
      </div>

      {/* 3. Favorite Directors / Creators Top 5 */}
      <div className="gallery-card rounded-[16px] border border-[#E6E0D5] bg-[#FFFDF9] p-4 sm:p-5 dark:border-[#342E27] dark:bg-[#1B1815]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-[#C9A45C]" />
            <h4 className="font-editorial text-base font-medium text-[#1A1816] dark:text-[#F3EFE6]">
              本命导演 / 影人 Top 5
            </h4>
          </div>
          <span className="text-[11px] text-[#8C857B] dark:text-[#9A9184]">
            综合关联作品数与评分演算
          </span>
        </div>

        {creators.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {creators.map((creator, idx) => (
              <button
                key={creator.name}
                type="button"
                onClick={() => {
                  if (creator.linkedPersonId && onSelectItem) {
                    onSelectItem(creator.linkedPersonId);
                  } else if (onFilterByCreatorName) {
                    onFilterByCreatorName(creator.name);
                  }
                }}
                className="flex items-center gap-3 rounded-xl border border-[#EAE3D6] bg-[#FBF9F4] p-2.5 text-left transition-colors hover:border-[#C9A45C] dark:border-[#302A23] dark:bg-[#221E1A] dark:hover:border-[#D4AF6A]/60 sm:flex-col sm:items-start sm:gap-2"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#DFD6C5] dark:border-[#3A332A]">
                      <ArchivalImage
                        src={creator.coverUrl}
                        alt={creator.name}
                        title={creator.name}
                        category="person"
                        compact
                        className="h-full w-full"
                      />
                    </div>
                    <div className="min-w-0 sm:hidden">
                      <div className="truncate font-editorial text-sm font-medium text-[#1A1816] dark:text-[#F3EFE6]">
                        {creator.name}
                      </div>
                      <div className="text-[11px] text-[#8C857B] dark:text-[#9A9184]">
                        {creator.roleHint} · {creator.workCount} 部关联
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#C9A45C] tabular-nums">
                    #{idx + 1}
                  </span>
                </div>

                <div className="hidden w-full min-w-0 sm:block">
                  <div className="truncate font-editorial text-sm font-medium text-[#1A1816] dark:text-[#F3EFE6]">
                    {creator.name}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[11px] text-[#8C857B] dark:text-[#9A9184]">
                    <span className="truncate">
                      {creator.roleHint} · {creator.workCount}部
                    </span>
                    {creator.averageRating > 0 && (
                      <span className="inline-flex items-center gap-0.5 font-mono text-[#1A1816] dark:text-[#E8DFCE]">
                        <Star className="h-2.5 w-2.5 fill-[#C9A45C] text-[#C9A45C]" />
                        {creator.averageRating}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-4 py-4 text-center text-xs text-[#8C857B] dark:text-[#9A9184]">
            收录影人档案或为电影填写导演/主演后，这里会自动评选你的本命影人榜。
          </p>
        )}
      </div>
    </section>
  );
}
