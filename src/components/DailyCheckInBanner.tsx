import { Bell, BellOff, Stamp, X } from 'lucide-react';
import type {
  BrowserNotificationPermissionState,
  DailyCheckInReminderState,
} from '../utils/checkInReminder';

interface DailyCheckInBannerProps {
  reminder: DailyCheckInReminderState;
  browserNotifyEnabled: boolean;
  notificationPermission: BrowserNotificationPermissionState;
  onCheckInToday: () => Promise<void>;
  onToggleBrowserNotify: () => Promise<void>;
  onDismissToday: () => void;
}

export function DailyCheckInBanner({
  reminder,
  browserNotifyEnabled,
  notificationPermission,
  onCheckInToday,
  onToggleBrowserNotify,
  onDismissToday,
}: DailyCheckInBannerProps) {
  if (!reminder.shouldShowBanner) return null;

  const notifyActive =
    browserNotifyEnabled && notificationPermission === 'granted';

  return (
    <aside
      aria-label="今日巡馆盖章提醒"
      data-testid="daily-checkin-banner"
      className="mx-auto max-w-[1180px] px-4 pt-2.5 min-[420px]:px-5 md:px-8 md:pt-4"
    >
      <div className="flex flex-col gap-2.5 rounded-xl border border-[#ECD6EA] bg-[#FFFBFD]/95 px-3.5 py-2.5 shadow-[0_6px_18px_-14px_rgba(154,92,152,0.22)] sm:flex-row sm:items-center sm:justify-between dark:border-[#463664] dark:bg-[#231B36]/95">
        {/* Top / Left: Seal Mark + Readable Editorial Copy + Mobile Dismiss */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Stamp
            className="h-4 w-4 shrink-0 text-[#C25686] dark:text-[#F6B4D6]"
            aria-hidden="true"
          />

          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium leading-snug text-[#3B2640] dark:text-[#FAF4FC]">
              {reminder.headline}
              <span className="hidden font-normal text-[#8E6F94] lg:inline dark:text-[#BBA7CE]">
                {' · '}
                {reminder.encouragement}
              </span>
            </p>
            <p className="mt-0.5 text-[12px] leading-snug text-[#8E6F94] lg:hidden dark:text-[#BBA7CE]">
              {reminder.encouragement}
            </p>
          </div>

          <button
            type="button"
            data-testid="reminder-dismiss-btn-mobile"
            onClick={onDismissToday}
            aria-label="今日暂不提醒"
            className="-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#8E6F94] transition-colors hover:bg-[#FAF0F8] hover:text-[#3B2640] cursor-pointer sm:hidden dark:text-[#BBA7CE] dark:hover:bg-[#31254A] dark:hover:text-[#FAF4FC]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Bottom / Right Actions: Primary Stamp CTA + Browser Notify Toggle + Desktop Dismiss */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#EFE0EE] pt-2 sm:border-t-0 sm:pt-0 dark:border-[#3D3158]">
          {notificationPermission !== 'unsupported' && (
            <button
              type="button"
              data-testid="reminder-notify-btn"
              onClick={() => void onToggleBrowserNotify()}
              aria-pressed={notifyActive}
              aria-label={
                notifyActive
                  ? '关闭浏览器每日巡馆通知'
                  : '开启浏览器每日巡馆通知'
              }
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer sm:h-8 ${
                notifyActive
                  ? 'border-[#D69AC7] bg-[#FDF0F7] text-[#BD4E82] dark:border-[#ECC87E]/65 dark:bg-[#2F2348] dark:text-[#F6D88C]'
                  : 'border-transparent text-[#8E6F94] hover:border-[#ECD6EA] hover:bg-[#FAF0F8] hover:text-[#3B2640] dark:text-[#BBA7CE] dark:hover:border-[#493A68] dark:hover:bg-[#2B2242] dark:hover:text-[#FAF4FC]'
              }`}
            >
              {notifyActive ? (
                <>
                  <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>已开通知</span>
                </>
              ) : (
                <>
                  <BellOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>每日通知</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            data-testid="reminder-stamp-btn"
            onClick={() => void onCheckInToday()}
            className="hero-dream-cta inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-3 text-xs font-medium whitespace-nowrap cursor-pointer sm:h-8"
          >
            <span>{reminder.ctaLabel}</span>
          </button>

          <button
            type="button"
            data-testid="reminder-dismiss-btn"
            onClick={onDismissToday}
            aria-label="今日暂不提醒"
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#8E6F94] transition-colors hover:bg-[#FAF0F8] hover:text-[#3B2640] cursor-pointer sm:flex dark:text-[#BBA7CE] dark:hover:bg-[#31254A] dark:hover:text-[#FAF4FC]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
