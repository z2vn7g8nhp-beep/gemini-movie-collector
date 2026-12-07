import { useEffect } from 'react';
import { Award, CheckCircle2, Lock, Sparkles, Tag, X } from 'lucide-react';
import {
  MEDAL_CATEGORY_LABELS,
  type CinemaMedal,
} from '../utils/medals';
import { CinemaMedalSvg } from './CinemaMedalSvg';
import {
  RoyalCrownEmblem,
  RoyalFiligreeCorners,
  RoyalStarDivider,
} from './RoyalCourtOrnaments';

interface MedalInspectModalProps {
  medal: CinemaMedal | null;
  onClose: () => void;
  onFilterByTag?: (tag: string) => void;
}

export function MedalInspectModal({
  medal,
  onClose,
  onFilterByTag,
}: MedalInspectModalProps) {
  useEffect(() => {
    if (!medal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [medal, onClose]);

  if (!medal) return null;

  const progressRatio =
    medal.target > 0
      ? Math.min(100, Math.round((medal.current / medal.target) * 100))
      : 100;
  const remaining =
    medal.nextTarget !== null ? Math.max(0, medal.nextTarget - medal.current) : 0;

  const tierRibbonClass = !medal.unlocked
    ? 'border-[#DFCCE8] bg-[#F7EFFA] text-[#7D638A] dark:border-[#493A68] dark:bg-[#2A2140] dark:text-[#C5B4D8]'
    : medal.tier === 'crimson'
      ? 'border-[#EEB2CB] bg-gradient-to-r from-[#FFF0F6] to-[#FCE4F0] text-[#B4386E] dark:border-[#F0A4C8]/45 dark:from-[#4A203B] dark:to-[#3A1C38] dark:text-[#FAD2E6]'
      : medal.tier === 'gold'
        ? 'border-[#EAD098] bg-gradient-to-r from-[#FFF9EB] to-[#FCF0D4] text-[#9A6A1E] dark:border-[#ECCB82]/45 dark:from-[#42321C] dark:to-[#35261A] dark:text-[#FCE1A0]'
        : medal.tier === 'silver'
          ? 'border-[#CDD8F4] bg-gradient-to-r from-[#F4F7FF] to-[#EAF0FE] text-[#4A5894] dark:border-[#A8BCEE]/40 dark:from-[#262D4D] dark:to-[#1E233E] dark:text-[#DCE6FF]'
          : 'border-[#EAC8C0] bg-gradient-to-r from-[#FFF6F2] to-[#FCECE8] text-[#9C5752] dark:border-[#E6B8A8]/40 dark:from-[#3E262E] dark:to-[#301E28] dark:text-[#F6D6C8]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`勋章鉴赏：${medal.title}`}
      data-testid="medal-inspect-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1D112C]/60 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="royal-court-card relative w-full max-w-[416px] overflow-hidden">
        <RoyalFiligreeCorners variant="gold" size="md" insetClassName="inset-[6px]" />

        <button
          type="button"
          onClick={onClose}
          aria-label="关闭勋章鉴赏"
          className="absolute right-3.5 top-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-[#F2D59A]/40 bg-[#2C1B44]/65 text-[#FDF4E2] transition-colors hover:bg-[#3E275E] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Royal Palace Velvet Amethyst Display Cushion */}
        <div className="royal-velvet-stage relative flex flex-col items-center justify-center overflow-hidden rounded-none rounded-t-[19px] border-0 border-b border-[#EBC680]/40 px-6 pb-6 pt-8">
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className="royal-twinkle-a pointer-events-none absolute left-7 top-9 text-[#FAD98C]"
          >
            <path d="M8 0.5 L9.5 6.5 L15.5 8 L9.5 9.5 L8 15.5 L6.5 9.5 L0.5 8 L6.5 6.5 Z" fill="currentColor" />
          </svg>
          <svg
            width="11"
            height="11"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className="royal-twinkle-b pointer-events-none absolute right-10 bottom-10 text-[#F7B6DA]"
          >
            <path d="M8 0.5 L9.5 6.5 L15.5 8 L9.5 9.5 L8 15.5 L6.5 9.5 L0.5 8 L6.5 6.5 Z" fill="currentColor" />
          </svg>

          {medal.unlocked && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-40 w-40 rounded-full opacity-55 blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(250, 214, 134, 0.55) 0%, rgba(236, 146, 202, 0.35) 55%, transparent 75%)',
              }}
            />
          )}

          <div className="relative z-10">
            <CinemaMedalSvg
              category={medal.category}
              motif={medal.motif}
              tier={medal.tier}
              monogram={medal.monogram}
              size={136}
              showEngraving
            />
          </div>

          <div className="relative z-10 mt-2.5 flex items-center gap-2">
            <RoyalCrownEmblem size={14} className="text-[#F5D68E]" />
            <span className="font-mono text-[10px] tracking-[0.2em] text-[#F5DCAA] uppercase">
              {MEDAL_CATEGORY_LABELS[medal.category]}勋章 · {medal.tierLabel}
            </span>
          </div>
        </div>

        {/* Porcelain Dossier Plaque */}
        <div className="relative z-10 p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-editorial text-[20px] font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                {medal.title}
              </h3>
              <p className="mt-0.5 text-xs text-[#7D5E86] dark:text-[#C5B2D6]">
                {medal.subtitle}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tierRibbonClass}`}
            >
              {medal.unlocked ? `${medal.tierLabel}勋章` : '待授勋'}
            </span>
          </div>

          <RoyalStarDivider className="my-3.5" tone="gold" />

          {/* Requirement & Progress */}
          <div className="rounded-xl border border-[#ECD6EA] bg-gradient-to-br from-[#FFFBFD] to-[#FAF2FC] p-3.5 dark:border-[#443562] dark:bg-[#261E3A]">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-medium text-[#3B2640] dark:text-[#FAF4FC]">
                {medal.unlocked ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#C65288] dark:text-[#F6B2D6]" aria-hidden="true" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-[#9B7EA8] dark:text-[#A995BC]" aria-hidden="true" />
                )}
                <span>{medal.description}</span>
              </span>
              <span className="shrink-0 font-mono font-semibold tabular-nums text-[#3B2640] dark:text-[#F5D78E]">
                {medal.nextTarget !== null
                  ? `${medal.current} / ${medal.target}`
                  : `${medal.current} · 满阶`}
              </span>
            </div>

            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#EFE0F0] dark:bg-[#382C54]">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  medal.unlocked
                    ? 'bg-gradient-to-r from-[#E478A8] via-[#C96CE2] to-[#E6B862]'
                    : 'bg-gradient-to-r from-[#D49AC0] to-[#B098DC]'
                }`}
                style={{ width: `${progressRatio}%` }}
              />
            </div>

            {/* Tier Ladder Steps */}
            {medal.tiers.length > 0 && (
              <div className="mt-3 grid grid-cols-4 gap-1.5">
                {medal.tiers.map((step) => {
                  const reached = medal.current >= step.threshold;
                  return (
                    <div
                      key={step.tier}
                      className={`rounded-lg border px-1.5 py-1 text-center text-[10px] ${
                        reached
                          ? 'border-[#E6C598] bg-[#FFFDF7] font-semibold text-[#9A6820] dark:border-[#ECC87E]/50 dark:bg-[#342646] dark:text-[#F8DC98]'
                          : 'border-[#EFE0EE] bg-[#FFFBFD]/70 text-[#9B80A4] dark:border-[#3D3158] dark:bg-[#221A34] dark:text-[#9683AA]'
                      }`}
                    >
                      <div>{step.label}</div>
                      <div className="font-mono tabular-nums">{step.threshold}</div>
                    </div>
                  );
                })}
              </div>
            )}

            {remaining > 0 && (
              <p className="mt-2.5 text-[11px] text-[#7D5E86] dark:text-[#BDA8CF]">
                距离下一阶宫廷授勋还差{' '}
                <span className="font-mono font-semibold text-[#B4467C] dark:text-[#F7B6D9]">
                  {remaining}
                </span>{' '}
                项积累，达成后将自动铸入勋章殿。
              </p>
            )}
          </div>

          {medal.tagName && onFilterByTag && (
            <button
              type="button"
              onClick={() => {
                onFilterByTag(medal.tagName!);
                onClose();
              }}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#ECD4B2]/80 bg-gradient-to-r from-[#FFFDF7] to-[#FFF6FA] px-3 py-2 text-xs font-medium text-[#7A4468] transition-colors hover:border-[#DDA86B] cursor-pointer dark:border-[#554170] dark:from-[#2C2042] dark:to-[#241A38] dark:text-[#F4D8EE]"
            >
              <Tag className="h-3.5 w-3.5 text-[#CFA052] dark:text-[#F5D78E]" aria-hidden="true" />
              <span>查看 #{medal.tagName} 专题藏卡</span>
              <Sparkles className="h-3 w-3 text-[#D46296] dark:text-[#F6B4D8]" aria-hidden="true" />
            </button>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-[#F0DCEE] pt-3 dark:border-[#3E3159]">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-[0.12em] text-[#9E7FA6] uppercase dark:text-[#B5A0C8]">
              <Award className="h-3 w-3 text-[#CFA052] dark:text-[#F2CE82]" aria-hidden="true" />
              ROYAL CINEARCHIVE ORDER
            </span>
            <button
              type="button"
              onClick={onClose}
              className="hero-dream-cta rounded-xl px-4 py-1.5 text-xs font-medium cursor-pointer"
            >
              收入殿堂
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
