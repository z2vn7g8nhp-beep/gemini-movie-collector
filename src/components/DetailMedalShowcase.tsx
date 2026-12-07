import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Sparkles } from 'lucide-react';
import type { ArchiveItem } from '../types/archive';
import { computeItemDisplayMedals, type CinemaMedal } from '../utils/medals';
import { CinemaMedalSvg } from './CinemaMedalSvg';
import { MedalInspectModal } from './MedalInspectModal';
import { RoyalCrownEmblem, RoyalFiligreeCorners } from './RoyalCourtOrnaments';

interface DetailMedalShowcaseProps {
  item: ArchiveItem;
  allItems: ArchiveItem[];
  collapsible?: boolean;
  onFilterByTag?: (tag: string) => void;
  onJumpToMedalHall?: () => void;
}

export function DetailMedalShowcase({
  item,
  allItems,
  collapsible = false,
  onFilterByTag,
  onJumpToMedalHall,
}: DetailMedalShowcaseProps) {
  const [inspectMedal, setInspectMedal] = useState<CinemaMedal | null>(null);
  const [expanded, setExpanded] = useState(!collapsible);

  const showcase = useMemo(
    () => computeItemDisplayMedals(item, allItems),
    [item, allItems]
  );

  const { earnedMedals, nextMedal } = showcase;
  if (earnedMedals.length === 0 && !nextMedal) return null;

  return (
    <section
      aria-label="关联收藏勋章"
      data-testid="detail-medal-showcase"
      className="royal-court-card relative overflow-hidden p-3.5"
    >
      <RoyalFiligreeCorners variant="gold" size="sm" insetClassName="inset-[4px]" />

      {/* Header Row (Collapsible on Mobile Overview) */}
      {collapsible ? (
        <button
          type="button"
          data-testid="detail-medal-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="relative z-10 flex w-full items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="flex min-w-0 items-center gap-2">
            <RoyalCrownEmblem size={14} className="text-[#CFA052] dark:text-[#F4D284]" />
            <span className="text-[12.5px] font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
              宫廷授勋
            </span>
            <span className="rounded-full border border-[#EAD4E8] bg-[#FFF8FC] px-2 py-0.5 font-mono text-[10.5px] font-medium tabular-nums text-[#8F5985] dark:border-[#493A68] dark:bg-[#261E3A] dark:text-[#E5C6E2]">
              已授 {earnedMedals.length} 枚
            </span>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#9A6C9E] dark:text-[#D5BEE4]">
            <span>{expanded ? '收起' : '展开'}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                expanded ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </span>
        </button>
      ) : (
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RoyalCrownEmblem size={14} className="text-[#CFA052] dark:text-[#F4D284]" />
            <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#9A749C] uppercase dark:text-[#DFB6DC]">
              ROYAL ORDERS
            </span>
            <span className="text-xs font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
              宫廷勋章荣耀
            </span>
          </div>
          {onJumpToMedalHall ? (
            <button
              type="button"
              onClick={onJumpToMedalHall}
              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#B04B7D] hover:opacity-80 cursor-pointer dark:text-[#F6B4D6]"
            >
              <span>勋章殿</span>
              <ChevronRight className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : (
            <span className="rounded-full border border-[#EAD4E8] bg-[#FFF8FC] px-2 py-0.5 font-mono text-[10.5px] font-medium tabular-nums text-[#8F5985] dark:border-[#493A68] dark:bg-[#261E3A] dark:text-[#E5C6E2]">
              已授 {earnedMedals.length} 枚
            </span>
          )}
        </div>
      )}

      {expanded && (
        <div className="relative z-10 mt-3 space-y-2.5">
          {earnedMedals.length > 0 && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {earnedMedals.map((medal) => (
                <button
                  key={medal.id}
                  type="button"
                  onClick={() => setInspectMedal(medal)}
                  data-testid={`detail-medal-chip-${medal.id}`}
                  className="group flex items-center gap-2.5 rounded-xl border border-[#EBCFB8] bg-gradient-to-br from-[#FFFFFF] via-[#FFF8FC] to-[#FAF2FF] p-2.5 text-left transition-all hover:border-[#DDA86B] hover:shadow-[0_6px_16px_-10px_rgba(196,102,158,0.34)] cursor-pointer active:scale-[0.98] dark:border-[#59447A] dark:from-[#302348] dark:to-[#241A39] dark:hover:border-[#ECC87E]/65"
                >
                  <CinemaMedalSvg
                    category={medal.category}
                    motif={medal.motif}
                    tier={medal.tier}
                    monogram={medal.monogram}
                    size={46}
                    className="transition-transform duration-200 group-hover:scale-[1.06]"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                        {medal.title}
                      </span>
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 text-[#B494BC] transition-transform group-hover:translate-x-0.5 group-hover:text-[#C25686] dark:text-[#9882B2] dark:group-hover:text-[#F4B4D6]"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-1 text-[10.5px]">
                      <span className="truncate font-medium text-[#B04C7E] dark:text-[#F5D68E]">
                        {medal.tierLabel}勋章
                      </span>
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#7C5E84] dark:text-[#CDBBDD]">
                        {medal.nextTarget !== null
                          ? `${medal.current}/${medal.target}`
                          : '满阶'}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {nextMedal && (
            <button
              type="button"
              onClick={() => setInspectMedal(nextMedal.medal)}
              className="flex w-full items-center gap-2.5 rounded-xl border border-dashed border-[#E4C9E4] bg-[#FCF6FC]/90 px-3 py-2 text-left text-[11.5px] text-[#7D5E86] transition-colors hover:border-[#D49AC8] cursor-pointer dark:border-[#493A68] dark:bg-[#231B36]/80 dark:text-[#C5B2D6]"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#CFA052] dark:text-[#F5D68E]" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{nextMedal.hint}</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <MedalInspectModal
        medal={inspectMedal}
        onClose={() => setInspectMedal(null)}
        onFilterByTag={onFilterByTag}
      />
    </section>
  );
}
