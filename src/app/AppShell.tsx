import {
  AudioLines,
  BarChart3,
  Settings,
  Timer,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AmbientCanvas } from '@/app/AmbientCanvas';
import { FocusView } from '@/features/focus/components/FocusView';
import { SessionCompleteSheet } from '@/features/focus/components/SessionCompleteSheet';
import {
  useGlobalFocusRuntime,
  type AppTabId,
} from '@/features/focus/hooks/useTimerTicker';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { InsightsView } from '@/features/insights/components/InsightsView';
import { SettingsView } from '@/features/settings/components/SettingsView';
import { UpdateVersionSheet } from '@/features/settings/components/UpdateVersionSheet';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { SoundscapeView } from '@/features/soundscape/components/SoundscapeView';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { platform } from '@/platform';
import { useDeviceProfile } from '@/platform/useDeviceProfile';
import { cn } from '@/shared/utils/cn';

const NAV_ITEMS: Array<{
  id: AppTabId;
  label: string;
  icon: typeof Timer;
}> = [
  { id: 'focus', label: '专注', icon: Timer },
  { id: 'sound', label: '声景', icon: AudioLines },
  { id: 'insights', label: '洞察', icon: BarChart3 },
  { id: 'settings', label: '设置', icon: Settings },
];

export type EffectiveNavLayout = 'bottom' | 'left' | 'top';

export function AppShell() {
  const [activeTab, setActiveTab] = useState<AppTabId>('focus');

  const profile = useDeviceProfile();

  const navPosition = useSettingsStore((state) => state.navPosition);
  const zenMode = useFocusStore((state) => state.zenMode);
  const idleSnapped = useFocusStore((state) => state.idleSnapped);
  const setZenMode = useFocusStore((state) => state.setZenMode);
  const setHudAwake = useFocusStore((state) => state.setHudAwake);
  const snapshot = useFocusStore((state) => state.snapshot);
  const soundEnabled = useSoundStore((state) => state.enabled);

  const timerRunning = snapshot.status === 'running';

  const handleSelectTab = useCallback(
    (tab: AppTabId) => {
      triggerTactile('detent');
      if (tab === activeTab) return;
      setActiveTab(tab);
      setHudAwake(true);
      if (typeof window !== 'undefined') {
        try {
          window.history.pushState({ continueTab: tab }, '', window.location.pathname);
        } catch {
          // ignore
        }
      }
    },
    [activeTab, setHudAwake],
  );

  useGlobalFocusRuntime({
    activeTab,
    onSelectTab: handleSelectTab,
  });

  const latestStateRef = useRef({ activeTab, zenMode });
  latestStateRef.current = { activeTab, zenMode };

  useEffect(() => {
    const onPopState = () => {
      const { activeTab: tab, zenMode: zen } = latestStateRef.current;
      if (zen) {
        setZenMode(false);
        return;
      }
      if (tab !== 'focus') {
        setActiveTab('focus');
      }
    };
    const unsubscribeNativeBack = platform.lifecycle.subscribeNativeBackButton(() => {
      const { activeTab: tab, zenMode: zen } = latestStateRef.current;
      if (zen) {
        setZenMode(false);
        return true;
      }
      if (tab !== 'focus') {
        setActiveTab('focus');
        return true;
      }
      return false;
    });
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      unsubscribeNativeBack();
    };
  }, [setZenMode]);

  const navFadedOut = activeTab === 'focus' && (zenMode || idleSnapped || timerRunning);
  const isTabletPortrait = profile.formFactor === 'tablet' && !profile.isLandscape;

  // 支持用户强制指定任意导航位置，也支持三端自适应
  const effectiveNav: EffectiveNavLayout =
    navPosition !== 'auto'
      ? navPosition
      : profile.formFactor === 'desktop'
        ? 'top'
        : profile.formFactor === 'phone-landscape' ||
            (profile.formFactor === 'tablet' && profile.isLandscape)
          ? 'left'
          : 'bottom';

  const useBottomNav = effectiveNav === 'bottom';
  const useRailNav = effectiveNav === 'left';
  const useTopNav = effectiveNav === 'top';

  const activeNavIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === activeTab),
  );

  return (
    <div className="relative app-viewport overflow-hidden bg-[var(--surface-0)]">
      {/* 全屏动态背景（与沉浸场景流光同步或实景视频） */}
      <AmbientCanvas />
      <div className="grain-overlay" aria-hidden="true" />

      {/* 1. 单一顶部悬浮胶囊主导航（桌面默认，或用户手动指定「顶浮岛」） */}
      {useTopNav && (
        <header
          inert={navFadedOut ? true : undefined}
          className={cn(
            'fixed top-0 left-0 right-0 z-30 pointer-events-none flex items-center justify-center px-3 pt-2.5 safe-top-pad safe-side-pad transition-all duration-400 ease-out',
            navFadedOut
              ? 'opacity-0 -translate-y-3'
              : 'opacity-100 translate-y-0',
          )}
        >
          <nav
            aria-label="主导航"
            className="pointer-events-auto relative inline-grid grid-cols-4 items-center p-[4px] rounded-full ios-glass-nav select-none"
          >
            <span
              aria-hidden="true"
              className="ios-glass-pill pointer-events-none absolute top-[4px] bottom-[4px] left-[4px] rounded-full transition-transform duration-300"
              style={{
                width: 'calc((100% - 8px) / 4)',
                transform: `translate3d(${activeNavIndex * 100}%, 0, 0)`,
                transitionTimingFunction: 'cubic-bezier(0.32, 0.72, 0, 1)',
              }}
            />
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-active={active ? 'true' : undefined}
                  onClick={() => handleSelectTab(item.id)}
                  className={cn(
                    'nav-tab-btn group relative z-10 h-9 px-3.5 sm:px-5 rounded-full text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors duration-150 whitespace-nowrap',
                    active
                      ? 'text-[var(--ink-1)] font-semibold'
                      : 'text-[var(--ink-2)]/75 hover:text-[var(--ink-1)] font-medium',
                  )}
                >
                  <span className="nav-tab-icon relative inline-flex items-center justify-center">
                    <Icon className="h-[15px] w-[15px]" strokeWidth={active ? 2.25 : 1.75} />
                    {item.id === 'sound' && soundEnabled && (
                      <span className="absolute -top-0.5 -right-1 h-1.5 w-1.5 rounded-full bg-[var(--accent-break)]" />
                    )}
                    {item.id === 'focus' && timerRunning && activeTab !== 'focus' && (
                      <span className="absolute -top-0.5 -right-1 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                    )}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </header>
      )}

      {/* 2. 单一左侧悬浮胶囊主导航（横屏默认，或用户手动指定「左悬浮」） */}
      {useRailNav && (
        <aside
          inert={navFadedOut ? true : undefined}
          className={cn(
            'fixed top-1/2 -translate-y-1/2 z-30 flex flex-col items-center justify-center ios-glass-nav rounded-[28px] p-1.5 select-none transition-all duration-400 ease-out',
            profile.formFactor === 'phone-landscape'
              ? 'w-[54px] max-h-[calc(100dvh-16px)] py-2'
              : 'w-[66px] max-h-[calc(100dvh-32px)] py-2.5',
            navFadedOut
              ? 'opacity-0 -translate-x-5 scale-[0.96] pointer-events-none'
              : 'opacity-100 translate-x-0 scale-100',
          )}
          style={{
            left: 'max(10px, calc(8px + var(--safe-left)))',
          }}
        >
          <nav className="relative flex flex-col items-center gap-1 w-full" aria-label="侧边导航">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-active={active ? 'true' : undefined}
                  onClick={() => handleSelectTab(item.id)}
                  aria-label={item.label}
                  className={cn(
                    'nav-tab-btn group relative w-full rounded-[20px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors duration-150',
                    profile.formFactor === 'phone-landscape' ? 'min-h-[42px] py-1.5' : 'min-h-[52px] py-1.5',
                    active
                      ? 'ios-glass-pill text-[var(--ink-1)]'
                      : 'text-[var(--ink-2)]/75 hover:text-[var(--ink-1)]',
                  )}
                >
                  <span className="nav-tab-icon relative inline-flex items-center justify-center">
                    <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.25 : 1.7} />
                    {item.id === 'sound' && soundEnabled && (
                      <span className="absolute -top-0.5 -right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent-break)]" />
                    )}
                    {item.id === 'focus' && timerRunning && activeTab !== 'focus' && (
                      <span className="absolute -top-0.5 -right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                    )}
                  </span>
                  {profile.formFactor !== 'phone-landscape' && (
                    <span className={cn('text-[10px]', active ? 'font-semibold' : 'font-medium')}>
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>
      )}

      {/* 主内容画布 */}
      <main
        className="relative z-10 h-full calm-scroll transition-[padding] duration-400 ease-out"
        style={{
          paddingTop: useTopNav
            ? activeTab === 'focus'
              ? 'var(--safe-top)'
              : 'calc(64px + var(--safe-top))'
            : useBottomNav
              ? activeTab === 'focus'
                ? 'var(--safe-top)'
                : 'calc(12px + var(--safe-top))'
              : 'var(--safe-top)',
          paddingBottom:
            useBottomNav && activeTab !== 'focus' && !profile.keyboardOpen
              ? 'calc(88px + var(--safe-bottom))'
              : 'var(--safe-bottom)',
          paddingLeft:
            useRailNav && !navFadedOut
              ? profile.formFactor === 'phone-landscape'
                ? 'calc(72px + var(--safe-left))'
                : 'calc(86px + var(--safe-left))'
              : 'var(--safe-left)',
          paddingRight: 'var(--safe-right)',
        }}
      >
        <div className={activeTab === 'focus' ? 'h-full' : 'min-h-full'}>
          {activeTab === 'focus' && (
            <FocusView formFactor={profile.formFactor} effectiveNav={effectiveNav} />
          )}
          {activeTab === 'sound' && <SoundscapeView />}
          {activeTab === 'insights' && <InsightsView />}
          {activeTab === 'settings' && <SettingsView />}
        </div>
      </main>

      {/* 3. 单一底部悬浮胶囊主导航（手机 / 平板竖屏默认） */}
      {useBottomNav && !profile.keyboardOpen && (
        <nav
          aria-label="底部导航"
          inert={navFadedOut ? true : undefined}
          style={{
            bottom: 'calc(12px + var(--safe-bottom))',
            transform: navFadedOut
              ? 'translate3d(-50%, 24px, 0) scale(0.96)'
              : 'translate3d(-50%, 0, 0) scale(1)',
            transitionTimingFunction: 'cubic-bezier(0.32, 0.72, 0, 1)',
          }}
          className={cn(
            'fixed left-1/2 z-30 rounded-full p-[5px] ios-glass-nav select-none transition-[opacity,transform] duration-300',
            isTabletPortrait || profile.formFactor === 'desktop'
              ? 'w-[min(calc(100vw-48px),400px)]'
              : 'w-[min(calc(100vw-28px),352px)]',
            navFadedOut
              ? 'opacity-0 pointer-events-none'
              : 'opacity-100',
          )}
        >
          <div className="relative grid grid-cols-4 items-center">
            <span
              aria-hidden="true"
              className="ios-glass-pill pointer-events-none absolute inset-y-0 left-0 rounded-full transition-transform duration-300"
              style={{
                width: '25%',
                transform: `translate3d(${activeNavIndex * 100}%, 0, 0)`,
                transitionTimingFunction: 'cubic-bezier(0.32, 0.72, 0, 1)',
              }}
            />

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-active={active ? 'true' : undefined}
                  onClick={() => handleSelectTab(item.id)}
                  className={cn(
                    'nav-tab-btn group relative z-10 flex flex-col items-center justify-center gap-[3px] h-[50px] rounded-full cursor-pointer transition-colors duration-150',
                    active
                      ? 'text-[var(--ink-1)]'
                      : 'text-[var(--ink-2)]/70 hover:text-[var(--ink-1)]',
                  )}
                >
                  <span className="nav-tab-icon relative inline-flex items-center justify-center">
                    <Icon
                      className={cn(
                        'h-[19px] w-[19px] transition-transform duration-200',
                        active ? 'text-[var(--accent)]' : '',
                      )}
                      strokeWidth={active ? 2.25 : 1.65}
                    />
                    {item.id === 'sound' && soundEnabled && (
                      <span className="absolute -top-0.5 -right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent-break)]" />
                    )}
                    {item.id === 'focus' && timerRunning && activeTab !== 'focus' && (
                      <span className="absolute -top-0.5 -right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                    )}
                  </span>
                  <span
                    className={cn(
                      'text-[10.5px] tracking-[-0.01em] leading-none transition-colors duration-150',
                      active ? 'font-semibold text-[var(--ink-1)]' : 'font-medium',
                    )}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <SessionCompleteSheet />
      <UpdateVersionSheet />
    </div>
  );
}
