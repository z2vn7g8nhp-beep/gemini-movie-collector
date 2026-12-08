import {
  Compass,
  FolderHeart,
  History,
  Moon,
  PlusSquare,
  Stamp,
  Sun,
  UserRound,
} from 'lucide-react';
import {
  getSkinMeta,
  type ThemeMode,
  type ThemeSkin,
} from '../utils/theme';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { RoyalSparkleCluster } from './RoyalCourtOrnaments';

export type AppTab = 'library' | 'timeline' | 'search' | 'create' | 'profile';

interface MobileNavBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  totalCount: number;
}

const TABS: Array<{
  id: AppTab;
  label: string;
  Icon: typeof FolderHeart;
}> = [
  { id: 'library', label: '藏馆', Icon: FolderHeart },
  { id: 'timeline', label: '回忆', Icon: History },
  { id: 'search', label: '搜片', Icon: Compass },
  { id: 'create', label: '建档', Icon: PlusSquare },
  { id: 'profile', label: '我的', Icon: UserRound },
];

export function MobileNavBar({
  activeTab,
  onSelectTab,
  totalCount,
}: MobileNavBarProps) {
  return (
    <nav
      aria-label="底部主导航"
      data-testid="mobile-nav-bar"
      className="fixed bottom-0 left-0 right-0 z-40 w-full max-w-[100vw] overflow-hidden border-t border-[#E6C7DF]/90 bg-[#FFFBFD]/94 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] shadow-[0_-4px_18px_-8px_rgba(166,94,156,0.18)] md:hidden dark:border-[#493866] dark:bg-[#19122A]/95"
    >
      <div className="grid h-[56px] grid-cols-5 items-center px-1">
        {TABS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectTab(id)}
              className={`relative flex h-full min-h-[44px] min-w-0 flex-col items-center justify-center gap-1 cursor-pointer transition-colors duration-150 active:scale-[0.95] ${
                active
                  ? 'text-[#BD4E82] dark:text-[#F6D88C]'
                  : 'text-[#876D8A] hover:text-[#3B2640] dark:text-[#A995BC] dark:hover:text-[#FAF4FC]'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 h-[2.5px] w-8 -translate-x-1/2 rounded-b-full bg-gradient-to-r from-[#E57CA8] via-[#E5BE78] to-[#9E7AE0] dark:from-[#F4A6CE] dark:via-[#F6D88C] dark:to-[#C6A8FA]"
                />
              )}
              <Icon
                className={`h-[19px] w-[19px] shrink-0 transition-transform duration-150 ${
                  active ? 'scale-[1.04] stroke-[2.1]' : 'stroke-[1.6]'
                }`}
                aria-hidden="true"
              />
              <span className="max-w-full truncate text-[10.5px] font-medium leading-none tracking-tight whitespace-nowrap">
                {label}
                {id === 'library' && totalCount > 0 ? `(${totalCount})` : ''}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

interface AppTopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  totalCount: number;
  needsDailyCheckIn?: boolean;
  onQuickCheckIn?: () => void;
  theme?: ThemeMode;
  skin?: ThemeSkin;
  onToggleTheme?: () => void;
}

const TAB_TITLES: Record<AppTab, string> = {
  library: '光影志',
  timeline: '收藏历程',
  search: '寻片入册',
  create: '手工建档',
  profile: '馆主档案',
};

export function AppTopBar({
  activeTab,
  onSelectTab,
  totalCount,
  needsDailyCheckIn = false,
  onQuickCheckIn,
  theme = 'light',
  skin = 'dawn',
  onToggleTheme,
}: AppTopBarProps) {
  const isDark = theme === 'dark';
  const skinLabel = getSkinMeta(skin).name.slice(0, 2);

  return (
    <header className="sticky top-0 z-30 w-full max-w-full overflow-x-clip border-b border-[#E8C8E0]/85 bg-[#FFFBFD]/95 backdrop-blur-xl pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] shadow-[0_1px_12px_-6px_rgba(196,134,176,0.18)] transition-colors duration-200 dark:border-[#493866]/90 dark:bg-[#19122A]/95">
      {/* Mobile Compact App Bar (48px — luminous pearl-sakura frosted header) */}
      <div className="flex h-[48px] items-center justify-between gap-2 px-4 min-[420px]:px-5 md:hidden">
        <button
          type="button"
          onClick={() => onSelectTab('library')}
          aria-label="光影志 · 返回藏馆首页"
          className="group flex min-h-[36px] min-w-0 items-center gap-2 font-editorial text-[18px] font-semibold tracking-[0.08em] text-[#3B2640] whitespace-nowrap cursor-pointer dark:text-[#FAF4FC]"
        >
          {activeTab === 'library' && (
            <BrandLogo
              size={22}
              className="shrink-0 transition-transform duration-200 group-active:scale-95"
            />
          )}
          <span className="truncate">{TAB_TITLES[activeTab]}</span>
          <RoyalSparkleCluster size={13} className="shrink-0 opacity-85" />
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          {onToggleTheme && (
            <button
              type="button"
              data-testid="theme-toggle-btn-mobile"
              onClick={onToggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? '切换为浅色白纸模式' : '切换为深色暗房模式'}
              title={isDark ? '切换浅色模式' : '切换深色模式'}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#8D6B94] cursor-pointer active:scale-[0.96] transition-colors hover:bg-[#FAF0F8] hover:text-[#BD4E82] dark:text-[#E5B8DE] dark:hover:bg-[#271F3D] dark:hover:text-[#FAF4FC]"
            >
              {isDark ? (
                <Sun className="h-[17px] w-[17px]" aria-hidden="true" />
              ) : (
                <Moon className="h-[17px] w-[17px]" aria-hidden="true" />
              )}
            </button>
          )}

          <PWAInstallButton variant="topbar" />
          {needsDailyCheckIn && onQuickCheckIn && (
            <button
              type="button"
              data-testid="topbar-checkin-icon"
              onClick={onQuickCheckIn}
              aria-label="今日尚未巡馆盖章，点击立即盖章"
              title="今日尚未巡馆盖章，点击立即盖章"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#EBCBE0] bg-gradient-to-b from-[#FFFFFF] to-[#FDF2F8] px-2.5 text-[12px] font-medium text-[#7B4067] whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] transition-colors hover:border-[#DDA6CA] dark:border-[#4D3B6C] dark:bg-[#271F3D] dark:text-[#F6B4D6]"
            >
              <Stamp className="h-3.5 w-3.5 shrink-0 text-[#C25686] dark:text-[#F6B4D6]" aria-hidden="true" />
              <span>盖章</span>
            </button>
          )}

          {activeTab !== 'search' ? (
            <button
              type="button"
              onClick={() => onSelectTab('search')}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-[#E6C5DF] bg-gradient-to-b from-[#FFFFFF] to-[#FDF1F8] px-3 text-[12px] font-medium text-[#7A3F68] shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_2px_6px_rgba(164,92,152,0.1)] whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] transition-colors hover:border-[#D69AC7] dark:border-[#534073] dark:from-[#2C2245] dark:to-[#221A36] dark:text-[#F6D4EA]"
            >
              收新卡
            </button>
          ) : (
            <span className="font-mono text-[12px] tabular-nums text-[#8A6D8E] whitespace-nowrap shrink-0 dark:text-[#B8A2CA]">
              已藏 {totalCount} 册
            </span>
          )}
        </div>
      </div>

      {/* Desktop 3-Zone Top Bar (md+): Brand Lockup — 5 Nav Links — Quiet Actions */}
      <div className="mx-auto hidden h-[62px] max-w-[1180px] items-center justify-between gap-6 px-8 md:flex">
        <button
          type="button"
          onClick={() => onSelectTab('library')}
          aria-label="光影志 · 返回藏馆首页"
          className="group flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-90"
        >
          <BrandLogo
            size={28}
            className="transition-transform duration-200 ease-out group-hover:scale-[1.04]"
          />
          <span className="flex items-center gap-2">
            <span className="font-editorial text-[20px] font-semibold tracking-[0.12em] text-[#3B2640] dark:text-[#FAF4FC]">
              光影志
            </span>
            <RoyalSparkleCluster size={14} className="shrink-0 opacity-90" />
            <span className="hidden border-l border-[#ECD9EA] pl-2 text-[11px] font-normal tracking-[0.14em] text-[#8E6F94] lg:inline dark:border-[#493A68] dark:text-[#BBA7CE]">
              私人电影收藏卡册
            </span>
          </span>
        </button>

        <nav aria-label="主导航" className="flex items-center gap-8">
          {TABS.map(({ id, label }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelectTab(id)}
                className={`relative py-2 text-[14px] font-medium tracking-[0.04em] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'text-[#BD4E82] dark:text-[#F6D88C]'
                    : 'text-[#7F6482] hover:text-[#3B2640] dark:text-[#B4A0C6] dark:hover:text-[#FAF4FC]'
                }`}
              >
                <span>{label}</span>
                {id === 'library' && totalCount > 0 && (
                  <span
                    className={`ml-1 font-mono text-[11px] tabular-nums ${
                      active
                        ? 'text-[#BD4E82]/85 dark:text-[#F6D88C]'
                        : 'text-[#8D7290]/80 dark:text-[#9E8AB2]'
                    }`}
                  >
                    {totalCount}
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-[1px] h-[2px] rounded-full bg-gradient-to-r from-[#E57CA8] via-[#E5BE78] to-[#9E7AE0] dark:from-[#F4A6CE] dark:via-[#F6D88C] dark:to-[#C6A8FA] transition-all duration-200 ${
                    active ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-50'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {onToggleTheme && (
            <button
              type="button"
              data-testid="theme-toggle-btn"
              onClick={onToggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? '切换为浅色白纸模式' : '切换为深色暗房模式'}
              title={isDark ? '切换浅色模式' : '切换深色模式'}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-transparent px-2.5 text-xs font-medium text-[#7F6482] whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:border-[#ECD9EA] hover:bg-[#FFFBFD] hover:text-[#3B283E] active:scale-[0.97] dark:text-[#E5B8DE] dark:hover:border-[#493A68] dark:hover:bg-[#251E38] dark:hover:text-[#FAF4FC]"
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{skinLabel}</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{skinLabel}</span>
                </>
              )}
            </button>
          )}

          <PWAInstallButton variant="topbar" />
          {needsDailyCheckIn && onQuickCheckIn && (
            <button
              type="button"
              data-testid="topbar-checkin-icon-desktop"
              onClick={onQuickCheckIn}
              aria-label="今日尚未巡馆盖章，点击立即盖章"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#ECD6EA] bg-[#FFFBFD] px-3 text-xs font-medium text-[#7A3F68] whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:border-[#D69AC7] dark:border-[#534073] dark:bg-[#271F3D] dark:text-[#F6B4D6]"
            >
              <Stamp className="h-3.5 w-3.5 shrink-0 text-[#C25686] dark:text-[#F6B4D6]" aria-hidden="true" />
              <span>巡馆盖章</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelectTab('search')}
            className="hero-dream-cta h-9 rounded-xl px-3.5 text-[12.5px] font-medium tracking-[0.03em] whitespace-nowrap shrink-0 cursor-pointer"
          >
            收录新卡
          </button>
        </div>
      </div>
    </header>
  );
}
