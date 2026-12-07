import { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { Cell, Pie, PieChart, Tooltip } from 'recharts';
import type { ArchiveCategory, ArchiveItem } from '../types/archive';
import {
  buildCategoryDistribution,
  type CategorySliceDatum,
} from '../utils/collectionStats';
import { RoyalSparkleCluster } from './RoyalCourtOrnaments';

interface CollectionStatsCapsuleProps {
  items: ArchiveItem[];
  activeCategory?: 'all' | ArchiveCategory;
  onSelectCategory?: (category: ArchiveCategory) => void;
  onJumpToSearch?: () => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: CategorySliceDatum }>;
}

function ArchivalPieTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0]?.payload;
  if (!datum) return null;

  return (
    <div className="rounded-xl border border-[#EBC680]/60 bg-[#271940]/95 px-2.5 py-1.5 text-[12px] text-[#FFFDFB] shadow-md">
      <div className="flex items-center gap-1.5 whitespace-nowrap">
        <span
          aria-hidden="true"
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: datum.color }}
        />
        <span className="font-medium">{datum.label}</span>
        <span className="font-mono tabular-nums text-[#F8DC96]">
          {datum.count} 件 ({datum.percent}%)
        </span>
      </div>
    </div>
  );
}

const EMPTY_RING_DATA = [
  {
    key: 'empty',
    label: '待收录',
    count: 1,
    percent: 0,
    color: 'var(--pie-empty-fill, #ECD9EA)',
  },
];

const CATEGORY_DISPLAY_NAMES: Record<ArchiveCategory, string> = {
  film: '影视作品',
  person: '影人档案',
  character: '角色图鉴',
};

export function CollectionStatsCapsule({
  items,
  activeCategory = 'all',
  onSelectCategory,
  onJumpToSearch,
}: CollectionStatsCapsuleProps) {
  const distribution = useMemo(() => buildCategoryDistribution(items), [items]);
  const hasItems = distribution.total > 0;
  const pieData = hasItems ? distribution.activeSegments : EMPTY_RING_DATA;

  if (!hasItems) {
    return (
      <div
        aria-label="藏馆数据构成"
        data-testid="collection-stats-capsule"
        className="royal-court-card p-4 min-[420px]:p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-1.5 font-editorial text-[18px] font-semibold text-[#3B2640] md:text-base dark:text-[#FAF4FC]">
              <span>藏馆数据构成</span>
              <RoyalSparkleCluster tone="gold" className="h-3.5 w-4" />
            </h2>
            <p className="mt-0.5 text-[13px] text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]">
              {distribution.achievementHint}
            </p>
          </div>
          {onJumpToSearch && (
            <button
              type="button"
              onClick={onJumpToSearch}
              className="hero-dream-cta inline-flex min-h-[38px] shrink-0 items-center rounded-xl px-3.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer md:text-xs"
            >
              去收录
            </button>
          )}
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-[#EFE0EE] pt-3.5 text-center dark:border-[#3D3158]">
          {distribution.segments.map((seg) => (
            <div key={seg.key}>
              <p
                data-testid={`stats-category-count-${seg.key}`}
                className="font-mono text-[20px] font-semibold tabular-nums text-[#3B2640] md:text-lg dark:text-[#FAF4FC]"
              >
                0
              </p>
              <p className="mt-0.5 text-[12px] text-[#7D5F84] md:text-[11px] dark:text-[#BBA7CE]">
                {CATEGORY_DISPLAY_NAMES[seg.key]}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      aria-label="藏馆数据构成"
      data-testid="collection-stats-capsule"
      className="royal-court-card p-4 min-[420px]:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 font-editorial text-[18px] font-semibold text-[#3B2640] md:text-base dark:text-[#FAF4FC]">
            <span>藏馆数据构成</span>
            <RoyalSparkleCluster tone="gold" className="h-3.5 w-4" />
          </h2>
          <p className="mt-0.5 text-[13px] text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]">
            {distribution.achievementHint}
          </p>
        </div>
        <span className="shrink-0 whitespace-nowrap font-mono text-[13px] font-semibold tabular-nums text-[#9B6B22] md:text-xs dark:text-[#F6D88C]">
          共 {distribution.total} 件
        </span>
      </div>

      <div className="mt-3.5 flex flex-col items-center gap-4 border-t border-[#EFE0EE] pt-3.5 min-[420px]:flex-row min-[420px]:items-center dark:border-[#3D3158]">
        {/* Recharts Royal Donut */}
        <div
          role="img"
          aria-label={`馆藏分类占比饼图：${distribution.segments.map((s) => `${s.label}${s.count}件占${s.percent}%`).join('，')}`}
          data-testid="collection-stats-pie-chart"
          className="relative flex h-[122px] w-[122px] shrink-0 items-center justify-center"
        >
          <PieChart width={122} height={122}>
            <Pie
              data={pieData}
              dataKey="count"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={35}
              outerRadius={54}
              paddingAngle={pieData.length > 1 ? 3 : 0}
              cornerRadius={4}
              stroke="var(--pie-slice-stroke, #FFFBFD)"
              strokeWidth={1.5}
              isAnimationActive={false}
              onClick={(_, index) => {
                const target = pieData[index];
                if (
                  onSelectCategory &&
                  target &&
                  (target.key === 'film' ||
                    target.key === 'person' ||
                    target.key === 'character')
                ) {
                  onSelectCategory(target.key);
                }
              }}
            >
              {pieData.map((entry) => {
                const isDimmed =
                  activeCategory !== 'all' && activeCategory !== entry.key;
                return (
                  <Cell
                    key={entry.key}
                    fill={entry.color}
                    fillOpacity={isDimmed ? 0.35 : 1}
                    className={
                      onSelectCategory
                        ? 'cursor-pointer transition-opacity duration-200 outline-none'
                        : 'outline-none'
                    }
                  />
                );
              })}
            </Pie>
            <Tooltip content={<ArchivalPieTooltip />} />
          </PieChart>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span
              data-testid="collection-stats-total"
              className="font-mono text-[20px] font-semibold leading-none tabular-nums text-[#3B2640] dark:text-[#FAF4FC]"
            >
              {distribution.total}
            </span>
            <span className="mt-1 text-[10px] tracking-[0.06em] text-[#8E6F94] dark:text-[#BBA7CE]">
              件馆藏
            </span>
          </div>
        </div>

        {/* Interactive Category Breakdown Rows */}
        <div className="w-full min-w-0 flex-1 space-y-2">
          {distribution.segments.map((seg) => {
            const isClickable = Boolean(onSelectCategory);
            const displayLabel = CATEGORY_DISPLAY_NAMES[seg.key];
            return (
              <button
                key={seg.key}
                type="button"
                disabled={!isClickable}
                data-testid={`stats-category-btn-${seg.key}`}
                aria-label={`查看${displayLabel}（${seg.count} 件，占 ${seg.percent}%）`}
                onClick={() => onSelectCategory?.(seg.key)}
                className="group block w-full rounded-xl border border-[#EFE0EE] bg-[#FCF7FC]/90 px-3 py-2 text-left transition-colors hover:border-[#DFA8CA] hover:bg-[#FFF9FC] disabled:cursor-default dark:border-[#3D3158] dark:bg-[#241C38] dark:hover:border-[#6A5294] cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-[#3B2640] md:text-xs dark:text-[#F4E8FA]">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="truncate">{displayLabel}</span>
                  </span>

                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[12px] tabular-nums">
                    <span
                      data-testid={`stats-category-count-${seg.key}`}
                      className="font-semibold text-[#3B2640] dark:text-[#FAF4FC]"
                    >
                      {seg.count}
                    </span>
                    <span
                      data-testid={`stats-category-percent-${seg.key}`}
                      className="text-[11px] text-[#8E6F94] dark:text-[#BBA7CE]"
                    >
                      ({seg.percent}%)
                    </span>
                    {isClickable && (
                      <ChevronRight
                        className="h-3.5 w-3.5 text-[#B494BC] transition-transform group-hover:translate-x-0.5 group-hover:text-[#C25686] dark:group-hover:text-[#F5D68E]"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </div>

                <div
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F1E2F1] dark:bg-[#372B50]"
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${seg.percent}%`,
                      backgroundColor: seg.color,
                      minWidth: seg.count > 0 ? '6px' : '0px',
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
