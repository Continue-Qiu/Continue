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

export type EffectiveNavLayout = 'bottom';

export function AppShell() {
  const [activeTab, setActiveTab] = useState<AppTabId>('focus');

  const profile = useDeviceProfile();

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
  const isPhoneLandscape = profile.formFactor === 'phone-landscape';
  const isWideViewport = profile.formFactor === 'desktop' || profile.formFactor === 'tablet';

  const activeNavIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === activeTab),
  );

  return (
    <div className="relative app-viewport overflow-hidden bg-[var(--surface-0)]">
      {/* 全屏动态背景（与沉浸场景流光同步或实景视频） */}
      <AmbientCanvas />
      <div className="grain-overlay" aria-hidden="true" />

      {/* 主内容画布 */}
      <main
        className="relative z-10 h-full calm-scroll transition-[padding] duration-400 ease-out"
        style={{
          paddingTop:
            activeTab === 'focus'
              ? 'var(--safe-top)'
              : 'calc(12px + var(--safe-top))',
          paddingBottom:
            activeTab !== 'focus' && !profile.keyboardOpen
              ? isPhoneLandscape
                ? 'calc(68px + var(--safe-bottom))'
                : 'calc(88px + var(--safe-bottom))'
              : 'var(--safe-bottom)',
          paddingLeft: 'var(--safe-left)',
          paddingRight: 'var(--safe-right)',
        }}
      >
        <div className={activeTab === 'focus' ? 'h-full' : 'min-h-full'}>
          {activeTab === 'focus' && (
            <FocusView formFactor={profile.formFactor} effectiveNav="bottom" />
          )}
          {activeTab === 'sound' && <SoundscapeView />}
          {activeTab === 'insights' && <InsightsView />}
          {activeTab === 'settings' && <SettingsView />}
        </div>
      </main>

      {/* 全端统一底部悬浮胶囊主导航（移除侧边与顶部导航，手机/平板横竖屏及桌面统一置底） */}
      {!profile.keyboardOpen && (
        <nav
          aria-label="底部导航"
          inert={navFadedOut ? true : undefined}
          style={{
            bottom: isPhoneLandscape
              ? 'calc(8px + var(--safe-bottom))'
              : 'calc(12px + var(--safe-bottom))',
            transform: navFadedOut
              ? 'translate3d(-50%, 24px, 0) scale(0.96)'
              : 'translate3d(-50%, 0, 0) scale(1)',
            transitionTimingFunction: 'cubic-bezier(0.32, 0.72, 0, 1)',
          }}
          className={cn(
            'fixed left-1/2 z-30 rounded-full ios-glass-nav select-none transition-[opacity,transform] duration-300',
            isPhoneLandscape
              ? 'p-[4px] w-[min(calc(100vw-32px),380px)]'
              : isWideViewport
                ? 'p-[5px] w-[min(calc(100vw-48px),408px)]'
                : 'p-[5px] w-[min(calc(100vw-28px),360px)]',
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
                    'nav-tab-btn group relative z-10 flex items-center justify-center rounded-full cursor-pointer transition-colors duration-150',
                    isPhoneLandscape
                      ? 'flex-row gap-1.5 h-[38px]'
                      : 'flex-col gap-[3px] h-[50px]',
                    active
                      ? 'text-[var(--ink-1)]'
                      : 'text-[var(--ink-2)]/70 hover:text-[var(--ink-1)]',
                  )}
                >
                  <span className="nav-tab-icon relative inline-flex items-center justify-center">
                    <Icon
                      className={cn(
                        'transition-transform duration-200',
                        isPhoneLandscape ? 'h-[16px] w-[16px]' : 'h-[19px] w-[19px]',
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
                      'tracking-[-0.01em] leading-none transition-colors duration-150',
                      isPhoneLandscape ? 'text-[11px]' : 'text-[10.5px]',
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
