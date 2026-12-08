import { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  Check,
  Copy,
  Download,
  Link2,
  Moon,
  Palette,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ArchiveCategory,
  ArchiveItem,
  ArchiveStats,
  CollectorState,
} from '../types/archive';
import { mergeImportedItems, parseImportPayload } from '../utils/archive';
import {
  buildCollectorRank,
  computeCheckInStreak,
  computeCollectorStamps,
  formatLocalDateKey,
  getRecentCalendarDays,
} from '../utils/collector';
import {
  computeCinemaMedals,
  MEDAL_TIER_RANK,
  type CinemaMedal,
  type MedalCategory,
} from '../utils/medals';
import type { RuntimeMode } from '../utils/runtimeEnv';
import {
  THEME_SKINS,
  type ThemeMode,
  type ThemeSkin,
} from '../utils/theme';
import {
  CLOUDFLARE_WORKER_SNIPPET,
  getConfiguredDoubanRelayUrl,
  saveDoubanRelayUrl,
} from '../utils/doubanRelay';
import { ArchivalSealStamp } from './ArchivalSealStamp';
import { CinemaMedalSvg } from './CinemaMedalSvg';
import { CinephileReportSection } from './CinephileReportSection';
import { CollectionStatsCapsule } from './CollectionStatsCapsule';
import { MedalInspectModal } from './MedalInspectModal';
import { PWAInstallButton } from './PWAInstallButton';
import {
  RoyalCrownEmblem,
  RoyalFiligreeCorners,
  RoyalSparkleCluster,
} from './RoyalCourtOrnaments';

interface ProfileBackupViewProps {
  items: ArchiveItem[];
  stats: ArchiveStats;
  collector: CollectorState;
  runtimeMode?: RuntimeMode;
  theme?: ThemeMode;
  skin?: ThemeSkin;
  onToggleTheme?: () => void;
  onSelectSkin?: (skin: ThemeSkin) => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onCheckInToday: () => Promise<void>;
  onReplaceAll: (items: ArchiveItem[]) => Promise<void>;
  onFilterByTag?: (tag: string) => void;
  onFilterByCategory?: (category: ArchiveCategory) => void;
  onSelectItem?: (itemId: string) => void;
  onFilterByCreatorName?: (name: string) => void;
  onJumpToSearch?: () => void;
}

export function ProfileBackupView({
  items,
  stats,
  collector,
  runtimeMode = 'static',
  theme = 'light',
  skin = 'dawn',
  onToggleTheme,
  onSelectSkin,
  soundEnabled = false,
  onToggleSound,
  onCheckInToday,
  onReplaceAll,
  onFilterByTag,
  onFilterByCategory,
  onSelectItem,
  onFilterByCreatorName,
  onJumpToSearch,
}: ProfileBackupViewProps) {
  const [jsonInput, setJsonInput] = useState('');
  const [importing, setImporting] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [medalFilter, setMedalFilter] = useState<'all' | MedalCategory>('all');
  const [inspectingMedal, setInspectingMedal] = useState<CinemaMedal | null>(
    null
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [relayInput, setRelayInput] = useState(() =>
    getConfiguredDoubanRelayUrl()
  );
  const [relayExpanded, setRelayExpanded] = useState(
    () => runtimeMode === 'static'
  );
  const [workerCopied, setWorkerCopied] = useState(false);
  const [relayStatus, setRelayStatus] = useState<string>('');

  const todayKey = useMemo(() => formatLocalDateKey(), []);
  const rank = useMemo(
    () => buildCollectorRank(items, collector),
    [items, collector]
  );
  const streak = useMemo(
    () => computeCheckInStreak(collector.checkInDates, todayKey),
    [collector.checkInDates, todayKey]
  );
  const calendarDays = useMemo(
    () => getRecentCalendarDays(collector.checkInDates, todayKey, 14),
    [collector.checkInDates, todayKey]
  );
  const stamps = useMemo(
    () => computeCollectorStamps(items, collector, todayKey),
    [items, collector, todayKey]
  );
  const unlockedCount = stamps.filter((s) => s.unlocked).length;

  const medals = useMemo(() => computeCinemaMedals(items), [items]);
  const unlockedMedals = useMemo(
    () =>
      medals
        .filter((m) => m.unlocked)
        .sort((a, b) => MEDAL_TIER_RANK[b.tier] - MEDAL_TIER_RANK[a.tier]),
    [medals]
  );
  const visibleMedals = useMemo(() => {
    const list =
      medalFilter === 'all'
        ? medals
        : medals.filter((m) => m.category === medalFilter);
    return [...list].sort((a, b) => {
      if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
      return MEDAL_TIER_RANK[b.tier] - MEDAL_TIER_RANK[a.tier];
    });
  }, [medals, medalFilter]);

  const handleDownloadJson = () => {
    const payload = {
      app: '光影志 CinéArchive',
      version: 1,
      exportedAt: new Date().toISOString(),
      items,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cinearchive-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({
      type: 'success',
      message: `已导出全部 ${items.length} 件藏品到本地 JSON 文件。`,
    });
  };

  const runImport = async (rawText: string) => {
    if (!rawText.trim()) {
      setFeedback({ type: 'error', message: '请先选择 JSON 文件或粘贴备份内容。' });
      return;
    }
    const parsed = parseImportPayload(rawText);
    if (parsed.error) {
      setFeedback({ type: 'error', message: parsed.error });
      return;
    }
    setImporting(true);
    try {
      const { merged, addedCount, skippedCount } = mergeImportedItems(
        items,
        parsed.items
      );
      await onReplaceAll(merged);
      setJsonInput('');
      setFeedback({
        type: 'success',
        message: `导入成功：新增 ${addedCount} 件，跳过 ${skippedCount} 件重复条目。`,
      });
    } finally {
      setImporting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      void runImport(text);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <section className="mx-auto max-w-[1180px] space-y-5 px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] min-[420px]:px-5 md:px-8 md:pt-7 md:pb-16">
      {/* Top 12-Column Exhibition Layout: Left Royal Passport & Rhythm (5 cols) | Right Royal Medals & Cameo Seals (7 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-5">
          {/* 1. European Royal Palace Curator Crest Card */}
          <div
            data-testid="curator-rank-card"
            className="royal-velvet-stage relative overflow-hidden p-5 text-[#FDF7FE]"
          >
            <RoyalFiligreeCorners variant="velvet" size="md" insetClassName="inset-[6px]" />

            {/* Subtle twinkling starlight glints inside velvet card */}
            <svg
              width="11"
              height="11"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="royal-twinkle-a pointer-events-none absolute right-[132px] top-11 text-[#F8DA92]/80"
            >
              <path d="M8 0.5 L9.5 6.5 L15.5 8 L9.5 9.5 L8 15.5 L6.5 9.5 L0.5 8 L6.5 6.5 Z" fill="currentColor" />
            </svg>

            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold tracking-[0.16em] text-[#F4D68C] uppercase tabular-nums">
                  <RoyalCrownEmblem size={14} className="text-[#F6DA92]" />
                  <span>ROYAL CURATOR · LV.{rank.level}</span>
                </p>
                <h2 className="mt-1.5 flex items-center gap-2 font-editorial text-[24px] font-semibold text-[#FFFDFB] min-[420px]:text-[25px] md:text-[26px]">
                  <span className="truncate">{rank.title}</span>
                </h2>
                <p className="mt-1 text-[11.5px] text-[#DEC9EC]">
                  光影志私人宫廷藏馆 · 馆主纹章铭牌
                </p>
              </div>

              <button
                type="button"
                onClick={() => void onCheckInToday()}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer transition-all md:text-xs ${
                  streak.checkedInToday
                    ? 'border border-[#F2CE82]/60 bg-[#F2CE82]/15 text-[#FCE5A6]'
                    : 'hero-dream-cta active:scale-[0.97]'
                }`}
              >
                {streak.checkedInToday ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>今日已巡馆</span>
                  </>
                ) : (
                  <>
                    <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>巡馆盖章</span>
                  </>
                )}
              </button>
            </div>

            {/* Rank Progress */}
            <div className="relative z-10 mt-4">
              <div className="flex items-center justify-between text-[12.5px] text-[#E6D5F4] tabular-nums md:text-xs">
                <span>典藏荣耀值 {rank.points}</span>
                <span>
                  {rank.nextLevelPoints
                    ? `距下一头衔还差 ${Math.max(0, rank.nextLevelPoints - rank.points)}`
                    : '已达至高宫廷馆主头衔'}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F49AC4] via-[#F5D68E] to-[#C8A8FF] transition-all"
                  style={{ width: `${rank.progressPercent}%` }}
                />
              </div>
            </div>

            {/* 4 Key Collector Figures */}
            <div className="relative z-10 mt-4 grid grid-cols-4 gap-2 border-t border-[#F4D68C]/20 pt-3.5 text-center">
              <div>
                <p
                  data-testid="profile-stat-total"
                  className="font-mono text-[20px] font-semibold tabular-nums text-[#FFFDFB] md:text-lg"
                >
                  {stats.total}
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#D7C2E8] md:text-[11px]">在册藏卡</p>
              </div>
              <div>
                <p className="font-mono text-[20px] font-semibold tabular-nums text-[#F8DC96] md:text-lg">
                  {rank.masterpieceCount}
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#D7C2E8] md:text-[11px]">典藏成色</p>
              </div>
              <div>
                <p className="font-mono text-[20px] font-semibold tabular-nums text-[#FFFDFB] md:text-lg">
                  {collector.albums.length}
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#D7C2E8] md:text-[11px]">专题卡册</p>
              </div>
              <div>
                <p className="font-mono text-[20px] font-semibold tabular-nums text-[#F8B6DA] md:text-lg">
                  {unlockedMedals.length}/{medals.length}
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#D7C2E8] md:text-[11px]">宫廷勋章</p>
              </div>
            </div>
          </div>

          {/* 2. 14-Day Royal Check-In Calendar */}
          <div className="royal-court-card p-4 min-[420px]:p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-1.5 font-editorial text-[18px] font-semibold text-[#3B2640] md:text-base dark:text-[#FAF4FC]">
                  <span>近 14 日巡馆星历</span>
                  <RoyalSparkleCluster tone="rose" className="h-3.5 w-4" />
                </h2>
                <p className="mt-0.5 text-[13px] text-[#7D5F84] tabular-nums md:text-xs dark:text-[#BBA7CE]">
                  连续 {streak.currentStreak} 天 · 最长 {streak.longestStreak} 天 · 累计 {streak.totalDays} 天
                </p>
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-7 gap-2">
              {calendarDays.map((cell) => (
                <div
                  key={cell.dateKey}
                  aria-label={`${cell.dateKey} ${cell.checked ? '已巡馆' : '未巡馆'}`}
                  className={`flex aspect-square flex-col items-center justify-center rounded-xl border font-mono text-[13px] tabular-nums md:text-xs ${
                    cell.checked
                      ? 'border-[#F2CE88]/80 bg-gradient-to-br from-[#D66096] via-[#B75FB2] to-[#916DD8] font-semibold text-white shadow-[0_4px_12px_-4px_rgba(182,86,154,0.48)]'
                      : cell.isToday
                        ? 'border-[#D4A456] bg-gradient-to-b from-[#FFFDF7] to-[#FFF4FA] font-semibold text-[#9A4070] dark:border-[#F2CE82] dark:bg-[#2F234A] dark:text-[#FCE1A0]'
                        : 'border-[#EEDCED] bg-[#FCF7FC] text-[#9E82A6] dark:border-[#3D3158] dark:bg-[#231B36] dark:text-[#9884B0]'
                  }`}
                >
                  <span>{cell.dayNum}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Real-Time Collection Distribution Donut & Category Breakdown */}
          <CollectionStatsCapsule
            items={items}
            onSelectCategory={onFilterByCategory}
            onJumpToSearch={onJumpToSearch}
          />

          {/* 3.5 Archival Binding Skins & Subtle Foley Audio Card */}
          {(onSelectSkin || onToggleTheme || onToggleSound) && (
            <div
              data-testid="profile-theme-card"
              className="royal-court-card space-y-4 p-4 min-[420px]:p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="flex items-center gap-1.5 font-editorial text-[18px] font-semibold text-[#3B2640] md:text-base dark:text-[#FAF4FC]">
                    <Palette
                      className="h-4 w-4 text-[#C25686] dark:text-[#F6D88C]"
                      aria-hidden="true"
                    />
                    <span>卡册装帧皮肤</span>
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]">
                    四套实体装帧纸色与光影氛围，自动记忆你的选择
                  </p>
                </div>
                {onToggleTheme && (
                  <button
                    type="button"
                    data-testid="profile-theme-toggle-btn"
                    onClick={onToggleTheme}
                    aria-pressed={theme === 'dark'}
                    aria-label={theme === 'dark' ? '切换至浅色模式' : '切换至深色模式'}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E7C9DE] bg-gradient-to-b from-[#FFFFFF] to-[#FDF1F8] px-3 text-xs font-medium text-[#6C3A62] whitespace-nowrap cursor-pointer transition-colors hover:border-[#D498C4] active:scale-[0.97] dark:border-[#534073] dark:from-[#2E2349] dark:to-[#231A38] dark:text-[#F6D6EC] dark:hover:border-[#ECC87E]"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Sun className="h-3.5 w-3.5 text-[#F5D68E]" aria-hidden="true" />
                        <span>切浅色</span>
                      </>
                    ) : (
                      <>
                        <Moon className="h-3.5 w-3.5 text-[#C25686]" aria-hidden="true" />
                        <span>切深色</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {onSelectSkin && (
                <div
                  role="radiogroup"
                  aria-label="选择卡册装帧皮肤"
                  className="grid grid-cols-2 gap-2.5"
                >
                  {THEME_SKINS.map((meta) => {
                    const active = skin === meta.id;
                    return (
                      <button
                        key={meta.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`skin-option-${meta.id}`}
                        onClick={() => onSelectSkin(meta.id)}
                        className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left cursor-pointer transition-all active:scale-[0.98] ${
                          active
                            ? 'border-[#C25686] bg-[#FFF2F8]/90 ring-1 ring-[#C25686]/35 dark:border-[#F6D88C] dark:bg-[#31244C]/90 dark:ring-[#F6D88C]/35'
                            : 'border-[#EFE0EE] bg-[#FFFBFD]/85 hover:border-[#DDA86B] dark:border-[#3E3159] dark:bg-[#211934]/85 dark:hover:border-[#ECC87E]/65'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-black/10 shadow-xs"
                          style={{ backgroundColor: meta.swatches[0] }}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full"
                            style={{ backgroundColor: meta.swatches[2] }}
                          />
                          <span
                            className="absolute right-0.5 bottom-0.5 h-2 w-2 rounded-full"
                            style={{ backgroundColor: meta.swatches[3] }}
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                            {meta.name}
                          </span>
                          <span className="block truncate text-[11px] text-[#8E6F94] dark:text-[#BBA7CE]">
                            {meta.subtitle}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {onToggleSound && (
                <div className="flex items-center justify-between gap-3 border-t border-[#EFE0EE] pt-3.5 dark:border-[#3D3158]">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-[#3B2640] dark:text-[#FAF4FC]">
                      {soundEnabled ? (
                        <Volume2
                          className="h-4 w-4 text-[#C25686] dark:text-[#F6D88C]"
                          aria-hidden="true"
                        />
                      ) : (
                        <VolumeX
                          className="h-4 w-4 text-[#9E83A1] dark:text-[#8E7AA4]"
                          aria-hidden="true"
                        />
                      )}
                      <span>轻拟真交互音效</span>
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[#7D5F84] dark:text-[#BBA7CE]">
                      盖章落印、翻阅卡册与暗房快门声（纯本地合成，默认静音）
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={soundEnabled}
                    data-testid="profile-sound-toggle-btn"
                    onClick={onToggleSound}
                    className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border p-0.5 cursor-pointer transition-colors ${
                      soundEnabled
                        ? 'border-[#C25686] bg-[#C25686] dark:border-[#F6D88C] dark:bg-[#D49F4A]'
                        : 'border-[#DFC6E2] bg-[#F1E4F2] dark:border-[#4B3B6B] dark:bg-[#241B38]'
                    }`}
                  >
                    <span className="sr-only">
                      {soundEnabled ? '关闭轻拟真交互音效' : '开启轻拟真交互音效'}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${
                        soundEnabled ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right 7-Column Royal Honors & Cameo Seals Hall */}
        <div className="space-y-4 lg:col-span-7">
          {/* 1.5 European Royal Court Medals Hall (影藏勋章殿) */}
          <div
            data-testid="cinema-medals-section"
            className="royal-court-card relative overflow-hidden p-4 min-[420px]:p-5"
          >
            <RoyalFiligreeCorners variant="gold" size="md" insetClassName="inset-[5px]" />

            <div className="relative z-10 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <RoyalCrownEmblem size={15} className="text-[#CFA052] dark:text-[#F4D284]" />
                  <h2 className="font-editorial text-[18px] font-semibold text-[#3B2640] md:text-base dark:text-[#FAF4FC]">
                    影藏勋章殿
                  </h2>
                  <RoyalSparkleCluster tone="gold" className="h-3.5 w-4" />
                </div>
                <p className="mt-0.5 text-[13px] text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]">
                  欧式宫廷珐琅纹章 · 依类型、标签与关系图谱动态授勋晋阶
                </p>
              </div>
              <span className="shrink-0 whitespace-nowrap rounded-full border border-[#E9CFA8] bg-[#FFFBF2] px-2.5 py-0.5 font-mono text-[12px] font-semibold tabular-nums text-[#9B6B22] md:text-xs dark:border-[#5D4978] dark:bg-[#2B2042] dark:text-[#F6D88C]">
                {unlockedMedals.length} / {medals.length}
              </span>
            </div>

            {/* Royal Velvet Featured Crest Display Strip */}
            {unlockedMedals.length > 0 && (
              <div className="royal-velvet-stage relative z-10 mt-3.5 overflow-hidden rounded-2xl p-3.5 text-[#FDF7FE]">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.12em] text-[#F5DCAA]">
                    <Sparkles className="h-3 w-3 text-[#F7D88B]" aria-hidden="true" />
                    <span>宫廷荣耀陈列 · 轻点鉴赏铭文</span>
                  </p>
                </div>
                <div className="h-scroll-rail no-scrollbar mt-2.5 flex gap-2.5 pb-0.5">
                  {unlockedMedals.slice(0, 6).map((medal) => (
                    <button
                      key={`featured-${medal.id}`}
                      type="button"
                      onClick={() => setInspectingMedal(medal)}
                      aria-label={`赏析荣耀勋章「${medal.title}」`}
                      className="flex w-[86px] shrink-0 flex-col items-center rounded-xl border border-[#F2CE82]/30 bg-white/[0.06] px-2 py-2 text-center transition-all hover:border-[#F5D68E]/70 hover:bg-white/[0.1] cursor-pointer min-[420px]:w-[90px] md:w-[80px]"
                    >
                      <CinemaMedalSvg
                        category={medal.category}
                        motif={medal.motif}
                        tier={medal.tier}
                        monogram={medal.monogram}
                        size={52}
                      />
                      <span className="mt-1 w-full truncate text-[12px] font-medium text-[#FFFDFB] md:text-[11px]">
                        {medal.shortTitle}
                      </span>
                      <span className="text-[10.5px] text-[#F8DC96] whitespace-nowrap md:text-[10px]">
                        {medal.tierLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Category Filter Tabs */}
            <div
              role="tablist"
              aria-label="勋章分类筛选"
              className="relative z-10 mt-3.5 grid grid-cols-4 gap-1 rounded-xl border border-[#EFE0EE] bg-[#F8EFF8] p-1 dark:border-[#3D3158] dark:bg-[#221A34]"
            >
              {(
                [
                  { id: 'all', label: '全部', count: medals.length },
                  {
                    id: 'type',
                    label: '类型',
                    count: medals.filter((m) => m.category === 'type').length,
                  },
                  {
                    id: 'tag',
                    label: '标签',
                    count: medals.filter((m) => m.category === 'tag').length,
                  },
                  {
                    id: 'relation',
                    label: '关联',
                    count: medals.filter((m) => m.category === 'relation').length,
                  },
                ] as const
              ).map((tab) => {
                const active = medalFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMedalFilter(tab.id)}
                    className={`min-h-[40px] rounded-lg px-1.5 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-all md:min-h-[36px] md:text-xs ${
                      active
                        ? 'border border-[#EBCFB8]/80 bg-white text-[#9D3E70] shadow-[0_2px_8px_-4px_rgba(164,92,152,0.3)] dark:border-[#5D497A] dark:bg-[#32254E] dark:text-[#FCE1A0]'
                        : 'text-[#7F6286] hover:text-[#3B2640] dark:text-[#B4A0C6] dark:hover:text-[#FAF4FC]'
                    }`}
                  >
                    {tab.label}
                    <span className="ml-0.5 font-mono text-[11px] tabular-nums opacity-75 md:text-[10px]">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Graphical European Royal Medal Grid */}
            <div className="relative z-10 mt-3.5 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {visibleMedals.map((medal) => {
                const isGoldOrCrimson =
                  medal.tier === 'gold' || medal.tier === 'crimson';
                return (
                  <button
                    key={medal.id}
                    type="button"
                    data-testid={`medal-card-${medal.id}`}
                    data-unlocked={medal.unlocked ? 'true' : 'false'}
                    data-tier={medal.tier}
                    onClick={() => setInspectingMedal(medal)}
                    aria-label={`查看影藏勋章「${medal.title}」（${medal.tierLabel}）`}
                    className={`group flex flex-col items-center rounded-2xl border p-2.5 text-center transition-all cursor-pointer active:scale-[0.98] ${
                      medal.unlocked
                        ? isGoldOrCrimson
                          ? 'border-[#E6C38A] bg-gradient-to-b from-[#FFFFFF] via-[#FFF9F2] to-[#FFF4FA] shadow-[0_6px_16px_-10px_rgba(202,146,72,0.36)] hover:border-[#D49D4C] dark:border-[#ECC87E]/55 dark:from-[#33244C] dark:via-[#2B1F43] dark:to-[#241A39] dark:hover:border-[#F8DC96]'
                          : 'border-[#E7CCE4] bg-gradient-to-b from-[#FFFFFF] via-[#FFF8FC] to-[#F7F1FF] shadow-[0_5px_14px_-10px_rgba(164,96,158,0.28)] hover:border-[#D48CB8] dark:border-[#534073] dark:from-[#2C2144] dark:via-[#271D3D] dark:to-[#221A36] dark:hover:border-[#F2B4D8]'
                        : 'border-[#EFE0EE] bg-[#FCF7FC]/85 hover:border-[#DEC6E2] dark:border-[#392E52] dark:bg-[#211932]/85 dark:hover:border-[#524172]'
                    }`}
                  >
                    <CinemaMedalSvg
                      category={medal.category}
                      motif={medal.motif}
                      tier={medal.tier}
                      monogram={medal.monogram}
                      size={66}
                      className="transition-transform duration-200 group-hover:scale-[1.06]"
                    />
                    <p
                      className={`mt-1.5 w-full truncate text-[12.5px] font-semibold leading-tight md:text-xs ${
                        medal.unlocked
                          ? 'text-[#3B2640] dark:text-[#FAF4FC]'
                          : 'text-[#866A8E] dark:text-[#AD99C2]'
                      }`}
                    >
                      {medal.shortTitle}
                    </p>
                    <p className="mt-0.5 line-clamp-1 w-full text-[11px] text-[#8E6F94] md:text-[10px] dark:text-[#A894BC]">
                      {medal.unlocked ? medal.tierLabel : '待授勋'}
                    </p>
                    <span
                      className={`mt-1 font-mono text-[11px] tabular-nums md:text-[10px] ${
                        medal.unlocked
                          ? medal.tier === 'crimson'
                            ? 'font-semibold text-[#BD467C] dark:text-[#F8B4D6]'
                            : medal.tier === 'gold'
                              ? 'font-semibold text-[#9F6E22] dark:text-[#F6D88C]'
                              : 'font-semibold text-[#6F4D8C] dark:text-[#D8C2FC]'
                          : 'text-[#A086A8] dark:text-[#8E7AA4]'
                      }`}
                    >
                      {medal.nextTarget !== null
                        ? `${medal.current} / ${medal.target}`
                        : '满阶'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. European Royal Cameo Seal Book (馆藏印记册) */}
          <div
            data-testid="collector-stamps-section"
            className="royal-court-card relative overflow-hidden p-4 min-[420px]:p-5"
          >
            <RoyalFiligreeCorners variant="rose" size="sm" insetClassName="inset-[5px]" />

            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="font-editorial text-[18px] font-semibold text-[#3B2640] md:text-base dark:text-[#FAF4FC]">
                    馆藏火漆印记册
                  </h2>
                  <RoyalSparkleCluster tone="rose" className="h-3.5 w-4" />
                </div>
                <p className="mt-0.5 text-[13px] text-[#7D5F84] md:text-xs dark:text-[#BBA7CE]">
                  收录、关联与打磨档案即可点亮专属欧式宫廷火漆浮雕印
                </p>
              </div>
              <span className="shrink-0 whitespace-nowrap rounded-full border border-[#EBCBE0] bg-[#FFF4FA] px-2.5 py-0.5 font-mono text-[12px] font-semibold tabular-nums text-[#B4467C] md:text-xs dark:border-[#594270] dark:bg-[#2C2042] dark:text-[#F6B4D6]">
                {unlockedCount} / {stamps.length}
              </span>
            </div>

            <div className="relative z-10 mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {stamps.map((stamp, idx) => {
                const isGold = stamp.tone === 'gold';
                const sealVariant: 'zhuwen' | 'baiwen' =
                  idx % 3 === 1 ? 'baiwen' : 'zhuwen';
                return (
                  <div
                    key={stamp.id}
                    data-testid={`stamp-${stamp.id}`}
                    data-unlocked={stamp.unlocked ? 'true' : 'false'}
                    className={`flex flex-col items-center rounded-2xl border p-2.5 text-center transition-all ${
                      stamp.unlocked
                        ? isGold
                          ? 'border-[#E8C994] bg-gradient-to-b from-[#FFFFFF] via-[#FFFBF2] to-[#FFF6FA] shadow-[0_4px_12px_-6px_rgba(202,152,68,0.28)] dark:border-[#ECC87E]/50 dark:from-[#302446] dark:via-[#2A1F3F] dark:to-[#241B38]'
                          : 'border-[#EBC8DC] bg-gradient-to-b from-[#FFFFFF] via-[#FFF6FA] to-[#F8F2FF] shadow-[0_4px_12px_-6px_rgba(192,90,148,0.22)] dark:border-[#5D4478] dark:from-[#302246] dark:via-[#291D3E] dark:to-[#231936]'
                        : 'border-[#EFE0EE] bg-[#FCF7FC]/85 dark:border-[#392E52] dark:bg-[#211932]/85'
                    }`}
                  >
                    <ArchivalSealStamp
                      title={stamp.title}
                      tone={stamp.tone}
                      unlocked={stamp.unlocked}
                      variant={sealVariant}
                      size={66}
                    />

                    <p
                      className={`mt-2 text-[12.5px] font-semibold leading-tight md:text-xs ${
                        stamp.unlocked
                          ? 'text-[#3B2640] dark:text-[#FAF4FC]'
                          : 'text-[#866A8E] dark:text-[#AD99C2]'
                      }`}
                    >
                      {stamp.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#8D6E94] md:text-[10px] dark:text-[#A692BA]">
                      {stamp.desc}
                    </p>
                    <span
                      className={`mt-1.5 font-mono text-[11px] tabular-nums md:text-[10px] ${
                        stamp.unlocked
                          ? isGold
                            ? 'font-semibold text-[#9F6E22] dark:text-[#F6D88C]'
                            : 'font-semibold text-[#BD467C] dark:text-[#F6B4D6]'
                          : 'text-[#A086A8] dark:text-[#8E7AA4]'
                      }`}
                    >
                      {stamp.unlocked
                        ? '✦ 已点亮'
                        : `${stamp.current} / ${stamp.target}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Cinephile Annual Archive Report */}
      <CinephileReportSection
        items={items}
        checkInDates={collector.checkInDates}
        onSelectItem={onSelectItem}
        onFilterByCreatorName={onFilterByCreatorName}
      />

      {/* Bottom 2-Column Utilities & Data Management Shelf */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-6">
          {/* Web App Installation Card */}
          <div
            data-testid="webapp-install-card"
            className="royal-court-card p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-editorial text-[18px] font-semibold text-[#3B2640] md:text-base dark:text-[#FAF4FC]">
                独立 Web App 与离线安装
              </h2>
              <span className="font-mono text-[11.5px] text-[#8D6E94] md:text-[11px] dark:text-[#BBA7CE]">
                {runtimeMode === 'static'
                  ? '纯静态本地模式'
                  : '服务端直连 + 本地离线双模'}
              </span>
            </div>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#7A5E82] md:text-xs dark:text-[#C4B0D6]">
              支持将光影志添加到手机主屏幕或安装为桌面独立窗口，断网时仍可翻阅全部本地藏馆、手记与宫廷勋章。
            </p>
            <div className="mt-4">
              <PWAInstallButton variant="card" />
            </div>
          </div>

          {/* Douban Direct / Static Relay Bridge Card */}
          <div
            data-testid="douban-relay-card"
            className="royal-court-card p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-[#C25686] dark:text-[#F6B4D6]" aria-hidden="true" />
                <h2 className="font-editorial text-[18px] font-semibold text-[#3B2640] md:text-base dark:text-[#FAF4FC]">
                  豆瓣影视直连通道
                </h2>
              </div>
              <span className="font-mono text-[11.5px] text-[#358672] md:text-[11px] dark:text-[#7CDCC2]">
                {runtimeMode === 'server'
                  ? '服务端已内置直连'
                  : relayInput
                    ? '已启用自建中转'
                    : '已内置免配置直连'}
              </span>
            </div>

            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#7A5E82] md:text-xs dark:text-[#C4B0D6]">
              {runtimeMode === 'server'
                ? '当前已默认直连 IMDb（评分、奖项、高清海报与主创）并原生融合豆瓣中文片名、评分、简介与剧照，开箱即用。'
                : '当前纯静态/手机端已免配置直连 IMDb（全球稳定无防盗链）并自动启用豆瓣中文信息辅助。如需在静态环境下进一步增强豆瓣中文评分与原站剧照，可按需展开绑定个人中转地址。'}
            </p>

            <button
              type="button"
              onClick={() => setRelayExpanded((prev) => !prev)}
              aria-expanded={relayExpanded}
              className="mt-3 inline-flex min-h-[40px] items-center text-[13px] font-medium text-[#9D3F72] underline underline-offset-4 hover:text-[#C25686] cursor-pointer md:min-h-0 md:text-xs dark:text-[#F4B4D6] dark:hover:text-[#FCE1A0]"
            >
              {relayExpanded ? '收起高级中转配置' : '高级选项：绑定自建中转（可选）'}
            </button>

            {relayExpanded && (
              <div className="mt-3.5 space-y-3 border-t border-[#EFE0EE] pt-3.5 dark:border-[#3D3158]">
                <div>
                  <label
                    htmlFor="douban-relay-url-input"
                    className="block text-[13px] font-medium text-[#5A4062] md:text-xs dark:text-[#D5C3E6]"
                  >
                    豆瓣桥接地址（Cloudflare Worker 或本应用后端 URL）
                  </label>
                  <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                    <input
                      id="douban-relay-url-input"
                      type="url"
                      value={relayInput}
                      onChange={(e) => {
                        setRelayInput(e.target.value);
                        if (relayStatus) setRelayStatus('');
                      }}
                      placeholder="https://your-douban-relay.workers.dev"
                      className="h-12 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 font-mono text-[16px] text-[#3B2640] placeholder:text-[#A488AA] focus:border-[#C25686] focus:bg-white focus:outline-none sm:flex-1 md:h-10 md:px-3 md:text-xs dark:border-[#493A68] dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA4] dark:focus:border-[#ECC87E]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const saved = saveDoubanRelayUrl(relayInput);
                        setRelayInput(saved);
                        setRelayStatus(
                          saved
                            ? `已保存豆瓣桥接地址：${saved}`
                            : '已清空自定义豆瓣桥接地址。'
                        );
                      }}
                      className="hero-dream-cta h-12 rounded-xl px-4 text-[14px] font-medium whitespace-nowrap cursor-pointer md:h-10 md:text-xs"
                    >
                      保存地址
                    </button>
                  </div>
                  {relayStatus && (
                    <p role="status" className="mt-1.5 break-all text-[13px] text-[#358672] md:text-xs dark:text-[#7CDCC2]">
                      {relayStatus}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EFE0EE] bg-[#FCF7FC] px-3.5 py-3 dark:border-[#3D3158] dark:bg-[#241C38]">
                  <span className="min-w-0 text-[13px] leading-relaxed text-[#7A5E82] md:text-xs dark:text-[#C4B0D6]">
                    零服务器成本：30 行 Cloudflare Worker 脚本（仓库路径 <code className="break-all font-mono text-[#3B2640] dark:text-[#FAF4FC]">cloudflare-worker/douban-proxy.js</code>）
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          CLOUDFLARE_WORKER_SNIPPET
                        );
                        setWorkerCopied(true);
                        window.setTimeout(() => setWorkerCopied(false), 2200);
                      } catch {
                        setRelayStatus('请直接查看项目中的 cloudflare-worker/douban-proxy.js 文件。');
                      }
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#E6C8E2] bg-white px-3 text-[13px] font-medium text-[#6B3B62] cursor-pointer hover:border-[#C25686] md:h-8 md:text-xs dark:border-[#4D3D6E] dark:bg-[#292040] dark:text-[#F4D6EC] dark:hover:border-[#ECC87E]"
                  >
                    {workerCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#358672] dark:text-[#7CDCC2]" aria-hidden="true" />
                        已复制 Worker 代码
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        复制 Worker 脚本
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-6">
          {/* Export Backup Card */}
          <div className="royal-court-card p-5">
            <h2 className="font-editorial text-[18px] font-semibold text-[#3B2640] md:text-base dark:text-[#FAF4FC]">
              备份与导出
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#7A5E82] md:text-xs dark:text-[#C4B0D6]">
              {runtimeMode === 'static'
                ? '当前数据安全保存于浏览器本地存储（无需登录账号）。跨设备同步或长期归档建议定期导出 JSON 备份文件。'
                : '数据已实时保存至服务端与当前浏览器，无需登录第三方账号。你可以随时导出 JSON 备份文件。'}
            </p>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="hero-dream-cta mt-4 inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-5 text-[14.5px] font-medium cursor-pointer md:text-sm"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              导出全部馆藏（JSON）
            </button>
          </div>

          {/* Import Card */}
          <div className="royal-court-card p-5">
            <h2 className="font-editorial text-[18px] font-semibold text-[#3B2640] md:text-base dark:text-[#FAF4FC]">
              导入恢复
            </h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#7A5E82] md:text-xs dark:text-[#C4B0D6]">
              导入备份时会自动按分类与名称去重，不会覆盖已有笔记。
            </p>

            <div className="mt-4">
              <label
                htmlFor="mobile-backup-file"
                className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-[#E6C8E2] bg-gradient-to-b from-[#FFFFFF] to-[#FDF2F8] px-5 text-[14.5px] font-medium text-[#6B3B62] cursor-pointer active:scale-[0.98] hover:border-[#D498C4] md:text-sm dark:border-[#4D3D6E] dark:from-[#2C2244] dark:to-[#221A36] dark:text-[#F4D6EC] dark:hover:border-[#ECC87E]"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                从手机文件选择 JSON 导入
              </label>
              <input
                id="mobile-backup-file"
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="sr-only"
              />
            </div>

            <div className="mt-4">
              <label
                htmlFor="mobile-backup-paste"
                className="block text-[13px] text-[#7A5E82] md:text-xs dark:text-[#C4B0D6]"
              >
                或粘贴 JSON 备份文本
              </label>
              <textarea
                id="mobile-backup-paste"
                rows={3}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder='{"items": [...]}'
                className="mt-1.5 w-full rounded-xl border border-[#E8D2E8] bg-[#FFFBFD] px-3.5 py-2.5 font-mono text-[16px] text-[#3B2640] placeholder:text-[#A488AA] focus:border-[#C25686] focus:bg-white focus:outline-none md:text-xs dark:border-[#493A68] dark:bg-[#1E1730] dark:text-[#FAF4FC] dark:placeholder:text-[#8E7AA4] dark:focus:border-[#ECC87E]"
              />
              <button
                type="button"
                disabled={importing}
                onClick={() => void runImport(jsonInput)}
                className="hero-dream-cta mt-3 h-12 w-full sm:w-auto rounded-xl px-5 text-[14.5px] font-medium cursor-pointer disabled:opacity-50 md:h-11 md:text-sm"
              >
                {importing ? '导入中…' : '解析并合并导入'}
              </button>
            </div>
          </div>

          {/* Clear All */}
          {items.length > 0 && (
            <div className="royal-court-card p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#3B2640] md:text-sm dark:text-[#FAF4FC]">
                    清空全部馆藏
                  </h2>
                  <p className="mt-0.5 text-[13px] text-[#7A5E82] md:text-xs dark:text-[#BBA7CE]">
                    清除所有已收录条目，建议先导出备份。
                  </p>
                </div>
                {!confirmClearAll ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-[#EEB8CE] bg-[#FFF2F7] px-4 text-[14px] font-medium text-[#AE3569] cursor-pointer hover:border-[#D984AC] md:h-11 md:text-xs dark:border-[#6A3552] dark:bg-[#3A1E30] dark:text-[#F8A8CE]"
                  >
                    <Trash2 className="h-4 w-4 md:h-3.5 md:w-3.5" aria-hidden="true" />
                    清空全部
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await onReplaceAll([]);
                        setConfirmClearAll(false);
                        setFeedback({
                          type: 'success',
                          message: '已清空全部馆藏。',
                        });
                      }}
                      className="h-12 flex-1 sm:flex-initial rounded-xl bg-[#C24075] px-4 text-[14px] font-medium text-white cursor-pointer md:h-11 md:text-xs"
                    >
                      确认清空
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="h-12 flex-1 sm:flex-initial rounded-xl border border-[#E6C8E2] bg-white px-4 text-[14px] text-[#6B3B62] cursor-pointer md:h-11 md:text-xs dark:border-[#493A68] dark:bg-[#261E3A] dark:text-[#E5D4EC]"
                    >
                      取消
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {feedback && (
        <p
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-2xl border px-4 py-3 text-[13px] md:text-xs ${
            feedback.type === 'error'
              ? 'border-[#EEB8CE] bg-[#FFF2F7] text-[#AE3569] dark:border-[#6A3552] dark:bg-[#3A1E30] dark:text-[#F8A8CE]'
              : 'border-[#BEE6D8] bg-[#F2FCF9] text-[#2A7C64] dark:border-[#2C5B4D] dark:bg-[#17302A] dark:text-[#7CE0C4]'
          }`}
        >
          {feedback.message}
        </p>
      )}
      <MedalInspectModal
        medal={inspectingMedal}
        onClose={() => setInspectingMedal(null)}
        onFilterByTag={onFilterByTag}
      />
    </section>
  );
}
