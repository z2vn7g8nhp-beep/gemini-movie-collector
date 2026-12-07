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
import { RoyalCrownEmblem, RoyalSparkleCluster } from './RoyalCourtOrnaments';

interface CinephileReportSectionProps {
  items: ArchiveItem[];
  checkInDates: string[];
  onSelectItem?: (itemId: string) => void;
  onFilterByCreatorName?: (name: string) => void;
}

const HEATMAP_LEVEL_CLASSES: Record<HeatmapCell['level'], string> = {
  0: 'bg-[#F3E8F4] dark:bg-[#29203E]',
  1: 'bg-[#F5CBE0] dark:bg-[#57345E]',
  2: 'bg-[#E599C4] dark:bg-[#82457E]',
  3: 'bg-[#C964A4] dark:bg-[#B2549C]',
  4: 'bg-[#9C44B2] dark:bg-[#F2CE82]',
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
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.2em] text-[#9A749C] uppercase dark:text-[#DFB6DC]">
            <RoyalCrownEmblem size={12} className="text-[#CFA052] dark:text-[#F4D284]" />
            <span>ROYAL CINEPHILE CHRONICLE</span>
          </span>
          <h3 className="mt-0.5 flex items-center gap-1.5 font-editorial text-xl font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
            <span>影迷档案与年度卷宗</span>
            <RoyalSparkleCluster tone="gold" className="h-3.5 w-4" />
          </h3>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-[#8E6F94] dark:text-[#BBA7CE]">
          {heatmap.rangeLabel}
        </span>
      </div>

      {/* 1. Activity Heatmap Card */}
      <div className="royal-court-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#C25686] dark:text-[#F6B4D6]" />
            <h4 className="font-editorial text-base font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
              {weeksSpan === 13 ? '近三个月观影星轨' : '近半年观影与收录星轨'}
            </h4>
          </div>
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="热力图时间跨度"
              className="inline-flex rounded-lg border border-[#EEDCED] bg-[#F8EFF8] p-0.5 text-[11px] dark:border-[#3D3158] dark:bg-[#221A34]"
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
                    ? 'bg-white text-[#9D3E70] shadow-2xs dark:bg-[#352852] dark:text-[#FCE1A0]'
                    : 'text-[#84678A] dark:text-[#B4A0C6]'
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
                    ? 'bg-white text-[#9D3E70] shadow-2xs dark:bg-[#352852] dark:text-[#FCE1A0]'
                    : 'text-[#84678A] dark:text-[#B4A0C6]'
                }`}
              >
                近半年
              </button>
            </div>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-[#84678A] dark:text-[#BBA7CE]">
          <span>
            活跃 <strong className="text-[#3B2640] dark:text-[#FAF4FC]">{heatmap.totalActiveDays}</strong> 天
          </span>
          <span aria-hidden="true">·</span>
          <span>
            累计 <strong className="text-[#3B2640] dark:text-[#FAF4FC]">{heatmap.totalEvents}</strong> 次印记
          </span>
        </div>

        <div
          ref={heatmapScrollRef}
          className="mt-3.5 overflow-x-auto pb-1"
        >
          <div
            className={`${
              weeksSpan === 26 ? 'min-w-[520px]' : 'w-full'
            } space-y-1.5`}
          >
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
                    className="overflow-visible text-[10px] leading-none text-[#95769B] whitespace-nowrap dark:text-[#A894BC]"
                  >
                    {label || ''}
                  </div>
                );
              })}
            </div>

            <div className="flex items-stretch gap-2">
              <div className="flex w-4 shrink-0 flex-col justify-between py-1 text-[10px] leading-none text-[#9B7EA4]">
                <span>日</span>
                <span>三</span>
                <span>六</span>
              </div>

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
                              ? 'ring-2 ring-[#C25686] ring-offset-1 ring-offset-[#FFFBFD] dark:ring-[#F5D68E] dark:ring-offset-[#1E1730]'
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

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE0EE] pt-2.5 text-[11px] text-[#84678A] dark:border-[#3D3158] dark:text-[#BBA7CE]">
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
        <div className="royal-court-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#C25686] dark:text-[#F6B4D6]" />
              <h4 className="font-editorial text-base font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                上映年代光谱
              </h4>
            </div>
            {decades.peakLabel && (
              <span className="font-mono text-[11px] text-[#9B6B22] dark:text-[#F6D88C]">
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
                  <span className="font-mono text-[10px] font-medium tabular-nums text-[#84678A] dark:text-[#BBA7CE]">
                    {bar.count > 0 ? bar.count : '—'}
                  </span>
                  <div className="flex h-24 w-full items-end rounded-md bg-[#F6ECF7] p-1 dark:bg-[#271E3D]">
                    <div
                      className={`w-full rounded-[4px] transition-all duration-300 ${
                        bar.count > 0
                          ? bar.label === decades.peakLabel
                            ? 'bg-gradient-to-t from-[#C44D85] to-[#F0A0C8] dark:from-[#C988D8] dark:to-[#F6D88C]'
                            : 'bg-gradient-to-t from-[#9673CE] to-[#C8A8F0] dark:from-[#6A52A4] dark:to-[#B89CE8]'
                          : 'bg-transparent'
                      }`}
                      style={{
                        height: bar.count > 0 ? `${Math.max(12, bar.percent)}%` : '0%',
                      }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-[#7A5E82] dark:text-[#C4B0D6]">
                    {bar.label}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-6 py-6 text-center text-xs text-[#95769B] dark:text-[#A894BC]">
              收录带有年份的电影或角色后，将自动绘制上映年代分布。
            </p>
          )}
        </div>

        <div className="royal-court-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-[#8E6FD8] dark:text-[#D5C0FC]" />
              <h4 className="font-editorial text-base font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                国家 / 地区版图
              </h4>
            </div>
            <span className="font-mono text-[11px] tabular-nums text-[#8E6F94] dark:text-[#BBA7CE]">
              覆盖 {regions.totalRegions} 处
            </span>
          </div>

          {regions.entries.length > 0 ? (
            <div className="mt-4 space-y-2.5">
              {regions.entries.map((reg, idx) => (
                <div key={reg.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                      <span className="w-4 font-mono text-[10px] text-[#9A7A9E] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {reg.name}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#84678A] dark:text-[#BBA7CE]">
                      {reg.count} 部 · {reg.sharePercent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F3E6F4] dark:bg-[#2A2040]">
                    <div
                      className={`h-full rounded-full ${
                        idx === 0
                          ? 'bg-gradient-to-r from-[#D45E94] to-[#E5B862]'
                          : 'bg-gradient-to-r from-[#A486DC] to-[#D4A4C8]'
                      }`}
                      style={{ width: `${Math.max(8, reg.barPercent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-6 py-6 text-center text-xs text-[#95769B] dark:text-[#A894BC]">
              作品档案中填写国家或地区后，将自动汇总你的世界电影版图。
            </p>
          )}
        </div>
      </div>

      {/* 3. Favorite Directors / Creators Top 5 */}
      <div className="royal-court-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-[#D4A456] dark:text-[#F5D68E]" />
            <h4 className="font-editorial text-base font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
              本命导演 / 影人 Top 5
            </h4>
          </div>
          <span className="text-[11px] text-[#8E6F94] dark:text-[#BBA7CE]">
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
                className="flex items-center gap-3 rounded-xl border border-[#EFE0EE] bg-gradient-to-b from-[#FFFFFF] to-[#FCF6FC] p-2.5 text-left transition-colors hover:border-[#DDA86B] cursor-pointer dark:border-[#41335E] dark:from-[#2B2042] dark:to-[#221A36] dark:hover:border-[#F2CE82]/60 sm:flex-col sm:items-start sm:gap-2"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#E6C49A] dark:border-[#6A5488]">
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
                      <div className="truncate font-editorial text-sm font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                        {creator.name}
                      </div>
                      <div className="text-[11px] text-[#8E6F94] dark:text-[#BBA7CE]">
                        {creator.roleHint} · {creator.workCount} 部关联
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#CFA052] tabular-nums dark:text-[#F6D88C]">
                    #{idx + 1}
                  </span>
                </div>

                <div className="hidden w-full min-w-0 sm:block">
                  <div className="truncate font-editorial text-sm font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                    {creator.name}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[11px] text-[#8E6F94] dark:text-[#BBA7CE]">
                    <span className="truncate">
                      {creator.roleHint} · {creator.workCount}部
                    </span>
                    {creator.averageRating > 0 && (
                      <span className="inline-flex items-center gap-0.5 font-mono text-[#3B2640] dark:text-[#F8DC96]">
                        <Star className="h-2.5 w-2.5 fill-[#D8A652] text-[#D8A652]" />
                        {creator.averageRating}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-4 py-4 text-center text-xs text-[#95769B] dark:text-[#A894BC]">
            收录影人档案或为电影填写导演/主演后，这里会自动评选你的本命影人榜。
          </p>
        )}
      </div>
    </section>
  );
}
