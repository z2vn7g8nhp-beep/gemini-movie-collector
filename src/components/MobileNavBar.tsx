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
import type { ThemeMode } from '../utils/theme';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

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
      className="fixed bottom-0 left-0 right-0 z-40 w-full max-w-[100vw] overflow-hidden border-t border-[#E5E2DD] bg-[#FFFDFC]/96 backdrop-blur-md pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] shadow-[0_-2px_10px_-6px_rgba(0,0,0,0.06)] md:hidden dark:border-[#2F2922] dark:bg-[#171411]/96"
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
                  ? 'text-[#8E2825] dark:text-[#ECCB81]'
                  : 'text-[#6C6763] hover:text-[#242221] dark:text-[#9D9487] dark:hover:text-[#F3EFE6]'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 h-[2px] w-6 -translate-x-1/2 rounded-b-full bg-[#8E2825] dark:bg-[#E4C37A]"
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
  onToggleTheme,
}: AppTopBarProps) {
  const isDark = theme === 'dark';

  return (
    <header className="sticky top-0 z-30 w-full max-w-full overflow-x-clip border-b border-[#E5E2DD] bg-[#F6F5F2]/95 backdrop-blur-md pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] transition-colors duration-200 dark:border-[#2E2821]/90 dark:bg-[#141210]/93">
      {/* Mobile Compact App Bar (48px — clean warm-white paper header) */}
      <div className="flex h-[48px] items-center justify-between gap-2.5 px-4 min-[420px]:px-5 md:hidden">
        <button
          type="button"
          onClick={() => onSelectTab('library')}
          aria-label="光影志 · 返回藏馆首页"
          className="group flex min-w-0 items-center gap-2 font-editorial text-[18px] font-semibold tracking-[0.1em] text-[#242221] whitespace-nowrap cursor-pointer dark:text-[#F3EFE6]"
        >
          {activeTab === 'library' && (
            <BrandLogo
              size={22}
              className="transition-transform duration-200 group-active:scale-95"
            />
          )}
          <span className="truncate">{TAB_TITLES[activeTab]}</span>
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
              className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg text-[#6C6763] cursor-pointer active:scale-[0.96] transition-colors hover:text-[#242221] dark:text-[#D4AF6A] dark:hover:text-[#F3EFE6]"
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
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
              className="inline-flex h-[32px] items-center gap-1 rounded-md border border-[#E5E2DD] bg-[#FFFDFC] px-2 text-[11.5px] font-medium text-[#242221] whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] transition-colors hover:border-[#CFCBC4] dark:border-[#383128] dark:bg-[#1F1B17] dark:text-[#F28C7B]"
            >
              <Stamp className="h-3.5 w-3.5 shrink-0 text-[#6C6763] dark:text-[#F28C7B]" aria-hidden="true" />
              <span>盖章</span>
            </button>
          )}

          {activeTab !== 'search' ? (
            <button
              type="button"
              onClick={() => onSelectTab('search')}
              className="inline-flex h-[32px] items-center justify-center rounded-lg border border-[#E5E2DD] bg-[#FFFDFC] px-2.5 text-[12px] font-medium text-[#242221] whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] transition-colors hover:border-[#CFCBC4] dark:border-[#383128] dark:bg-[#1F1B17] dark:text-[#ECE5D9]"
            >
              收新卡
            </button>
          ) : (
            <span className="font-mono text-[12px] tabular-nums text-[#6C6763] whitespace-nowrap shrink-0 dark:text-[#9A9184]">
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
          <span className="flex items-baseline gap-2">
            <span className="font-editorial text-[20px] font-semibold tracking-[0.12em] text-[#242221] dark:text-[#F4EFE6]">
              光影志
            </span>
            <span className="hidden border-l border-[#E5E2DD] pl-2 text-[11px] font-normal tracking-[0.14em] text-[#6C6763] lg:inline dark:border-[#3A332A] dark:text-[#A39887]">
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
                    ? 'text-[#8E2825] dark:text-[#FAF7F0]'
                    : 'text-[#6C6763] hover:text-[#242221] dark:text-[#A59D90] dark:hover:text-[#F3EFE6]'
                }`}
              >
                <span>{label}</span>
                {id === 'library' && totalCount > 0 && (
                  <span
                    className={`ml-1 font-mono text-[11px] tabular-nums ${
                      active
                        ? 'text-[#8E2825]/85 dark:text-[#E4C37A]'
                        : 'text-[#6C6763]/80 dark:text-[#9A9184]'
                    }`}
                  >
                    {totalCount}
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-[1px] h-[2px] bg-[#8E2825] dark:bg-[#E4C37A] transition-all duration-200 ${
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
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-transparent px-2.5 text-xs font-medium text-[#6C6763] whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:border-[#E5E2DD] hover:bg-[#FFFDFC] hover:text-[#242221] active:scale-[0.97] dark:text-[#D4AF6A] dark:hover:border-[#3A342D] dark:hover:bg-[#1D1A17] dark:hover:text-[#F5DC9B]"
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>白纸</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>暗房</span>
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
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E2DD] bg-[#FFFDFC] px-3 text-xs font-medium text-[#242221] whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:border-[#CFCBC4] dark:border-[#6B3229] dark:bg-[#2F1814] dark:text-[#F28C7B] dark:hover:bg-[#3F201A]"
            >
              <Stamp className="h-3.5 w-3.5 shrink-0 text-[#6C6763] dark:text-[#F28C7B]" aria-hidden="true" />
              <span>巡馆盖章</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelectTab('search')}
            className="h-9 rounded-lg border border-[#8E2825] bg-[#8E2825] px-3.5 text-[12.5px] font-medium tracking-[0.03em] text-[#FFFDFC] whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:bg-[#741F1D] active:scale-[0.98]"
          >
            收录新卡
          </button>
        </div>
      </div>
    </header>
  );
}
