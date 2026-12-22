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
import { SoundscapeView } from '@/features/soundscape/components/SoundscapeView';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { platform } from '@/platform';
import { useDeviceProfile } from '@/platform/useDeviceProfile';
import { cn } from '@/shared/utils/cn';

const NAV_ITEMS: Array<{ id: AppTabId; label: string; icon: typeof Timer }> = [
  { id: 'focus', label: '专注', icon: Timer },
  { id: 'sound', label: '声景', icon: AudioLines },
  { id: 'insights', label: '洞察', icon: BarChart3 },
  { id: 'settings', label: '设置', icon: Settings },
];

function SoundLevelBars({ active }: { active: boolean }) {
  return (
    <span className="inline-flex items-end gap-[2px] h-3">
      {[0, 1, 2].map((idx) => (
        <span
          key={idx}
          className={cn(
            'w-[2px] rounded-full transition-colors',
            active
              ? 'h-full bg-[var(--accent-break)] animate-level'
              : 'h-1.5 bg-current opacity-60',
          )}
          style={{ animationDelay: `${idx * 0.22}s` }}
        />
      ))}
    </span>
  );
}

export function AppShell() {
  const [activeTab, setActiveTab] = useState<AppTabId>('focus');
  const profile = useDeviceProfile();

  const zenMode = useFocusStore((state) => state.zenMode);
  const hudAwake = useFocusStore((state) => state.hudAwake);
  const setZenMode = useFocusStore((state) => state.setZenMode);
  const setHudAwake = useFocusStore((state) => state.setHudAwake);
  const snapshot = useFocusStore((state) => state.snapshot);
  const soundEnabled = useSoundStore((state) => state.enabled);
  const toggleSound = useSoundStore((state) => state.toggleEnabled);

  const timerRunning = snapshot.status === 'running';
  const timerActive = snapshot.status !== 'idle';

  const handleSelectTab = useCallback(
    (tab: AppTabId) => {
      if (tab === activeTab) return;
      triggerTactile('detent');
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

  const { formattedTime } = useGlobalFocusRuntime({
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

  // 专注运行且 HUD 处于睡眠态时，所有导航浮层平滑淡出（固定定位，零布局抖动！）
  const navFadedOut = activeTab === 'focus' && (zenMode || (timerRunning && !hudAwake));
  const isTabletPortrait = profile.formFactor === 'tablet' && !profile.isLandscape;
  const useBottomNav = profile.formFactor === 'phone' || isTabletPortrait;
  const useRailNav =
    profile.formFactor === 'phone-landscape' ||
    (profile.formFactor === 'tablet' && profile.isLandscape);
  const useTopNav = profile.formFactor === 'desktop';
  const activeNavIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === activeTab),
  );

  return (
    <div className="relative app-viewport overflow-hidden bg-[var(--surface-0)]">
      {/* 全屏有机模糊动态背景（穿透 Android 15 透明状态栏与导航栏，彻底解决顶部断层） */}
      <AmbientCanvas />
      {/* 超细静态胶片颗粒层 */}
      <div className="grain-overlay" aria-hidden="true" />

      {/* 1. 电脑桌面：顶部悬浮极简导航栏 */}
      {useTopNav && (
        <header
          className={cn(
            'fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-7 border-b transition-all duration-500 ease-out safe-top-pad safe-side-pad',
            activeTab === 'focus'
              ? 'border-transparent bg-transparent'
              : 'border-[var(--hairline)] surface-bar',
            navFadedOut
              ? 'opacity-0 -translate-y-2 pointer-events-none'
              : 'opacity-100 translate-y-0',
          )}
          style={{ minHeight: 'calc(62px + var(--safe-top))' }}
        >
          <button
            type="button"
            onClick={() => handleSelectTab('focus')}
            className="inline-flex items-center gap-2.5 cursor-pointer group min-w-[136px]"
          >
            <img
              src="/icons/logo-white.png"
              alt="Continue"
              className="h-6 w-6 brand-logo-mark object-contain transition-transform group-hover:scale-105"
            />
            <span className="text-[13px] font-semibold tracking-[-0.01em] text-[var(--ink-1)]">
              Continue
            </span>
          </button>

          <nav
            aria-label="主导航"
            className="relative inline-grid grid-cols-4 items-center p-1 rounded-xl surface-well"
          >
            <span
              aria-hidden="true"
              className="absolute top-1 bottom-1 left-1 rounded-[9px] bg-[var(--surface-2)] border border-[var(--hairline-strong)] shadow-[inset_0_1px_0_var(--specular),0_1px_3px_rgba(0,0,0,0.22)] transition-transform duration-300"
              style={{
                width: 'calc((100% - 8px) / 4)',
                transform: `translateX(${activeNavIndex * 100}%)`,
                transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={cn(
                    'relative z-10 h-8 px-4 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors duration-200 whitespace-nowrap',
                    active ? 'text-[var(--ink-1)]' : 'text-[var(--ink-3)] hover:text-[var(--ink-2)]',
                  )}
                >
                  <span>{item.label}</span>
                  {item.id === 'sound' && soundEnabled && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-break)]" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center justify-end gap-2 min-w-[136px]">
            {activeTab !== 'focus' && timerActive && (
              <button
                type="button"
                onClick={() => handleSelectTab('focus')}
                className="inline-flex items-center gap-2 h-8 px-3 rounded-full surface-panel hover:border-[var(--hairline-strong)] cursor-pointer transition-colors"
                title="返回专注计时"
              >
                <span
                  className={cn('h-1.5 w-1.5 rounded-full', timerRunning && 'animate-pulse')}
                  style={{
                    backgroundColor:
                      snapshot.phase !== 'focus' ? 'var(--accent-break)' : 'var(--accent)',
                  }}
                />
                <span className="tabular-nums text-xs font-medium text-[var(--ink-1)]">
                  {formattedTime}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerTactile('detent');
                void toggleSound();
              }}
              aria-label={soundEnabled ? '静音声景' : '开启声景'}
              title={soundEnabled ? '静音 (M)' : '开启声景 (M)'}
              className={cn(
                'h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 border cursor-pointer transition-colors',
                soundEnabled
                  ? 'surface-panel border-[var(--hairline-strong)] text-[var(--accent-break)]'
                  : 'border-transparent text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)]',
              )}
            >
              <SoundLevelBars active={soundEnabled} />
            </button>
          </div>
        </header>
      )}

      {/* 2. 平板 & 手机横屏：左侧悬浮 Navigation Rail（完整安全区适配） */}
      {useRailNav && (
        <aside
          className={cn(
            'fixed top-0 bottom-0 left-0 z-30 flex flex-col items-center justify-between border-r transition-all duration-500 ease-out',
            profile.formFactor === 'phone-landscape' ? 'w-[60px] px-1.5' : 'w-[76px] px-2',
            activeTab === 'focus'
              ? 'border-transparent bg-transparent'
              : 'border-[var(--hairline)] surface-bar',
            navFadedOut
              ? 'opacity-0 -translate-x-2 pointer-events-none'
              : 'opacity-100 translate-x-0',
          )}
          style={{
            paddingTop: 'max(1rem, var(--safe-top))',
            paddingBottom: 'max(1rem, var(--safe-bottom))',
            paddingLeft: 'max(0.375rem, var(--safe-left))',
          }}
        >
          <button
            type="button"
            onClick={() => handleSelectTab('focus')}
            className="flex flex-col items-center gap-1 cursor-pointer"
            aria-label="Continue 首页"
          >
            <img
              src="/icons/logo-white.png"
              alt="Continue"
              className={cn(
                'brand-logo-mark object-contain',
                profile.formFactor === 'phone-landscape' ? 'h-7 w-7' : 'h-8 w-8',
              )}
            />
          </button>

          <nav className="flex flex-col items-center gap-2 w-full" aria-label="侧边导航">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  aria-label={item.label}
                  className={cn(
                    'relative w-full rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors',
                    profile.formFactor === 'phone-landscape' ? 'min-h-[44px] py-1.5' : 'min-h-[54px] py-2',
                    active
                      ? 'surface-panel text-[var(--ink-1)]'
                      : 'text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)]/60',
                  )}
                >
                  {active && (
                    <span className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] rounded-r-full bg-[var(--accent)]" />
                  )}
                  <div className="relative">
                    <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2 : 1.6} />
                    {item.id === 'sound' && soundEnabled && (
                      <span className="absolute -top-0.5 -right-1 h-1.5 w-1.5 rounded-full bg-[var(--accent-break)]" />
                    )}
                    {item.id === 'focus' && timerRunning && activeTab !== 'focus' && (
                      <span className="absolute -top-0.5 -right-1 h-1.5 w-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
                    )}
                  </div>
                  {profile.formFactor !== 'phone-landscape' && (
                    <span className="text-[10px] font-medium">{item.label}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex flex-col items-center gap-2">
            {activeTab !== 'focus' && timerActive && (
              <button
                type="button"
                onClick={() => handleSelectTab('focus')}
                className="px-1.5 py-1 rounded-md surface-panel text-[10px] tabular-nums font-medium text-[var(--ink-1)] cursor-pointer"
                title="返回专注"
              >
                {formattedTime}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerTactile('detent');
                void toggleSound();
              }}
              aria-label={soundEnabled ? '静音声景' : '开启声景'}
              className="h-9 w-9 rounded-xl inline-flex items-center justify-center text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-[var(--surface-1)]/60 cursor-pointer"
            >
              <SoundLevelBars active={soundEnabled} />
            </button>
          </div>
        </aside>
      )}

      {/* 3. 手机竖屏 & 平板竖屏：悬浮透明顶栏（顶部安全区自然融入动态背景） */}
      {useBottomNav && (
        <header
          className={cn(
            'fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-4 sm:px-7 border-b transition-all duration-500 ease-out safe-top-pad',
            activeTab === 'focus'
              ? 'border-transparent bg-transparent'
              : 'border-[var(--hairline)] surface-bar',
            navFadedOut
              ? 'opacity-0 -translate-y-2 pointer-events-none'
              : 'opacity-100 translate-y-0',
          )}
          style={{ minHeight: isTabletPortrait ? 'calc(54px + var(--safe-top))' : 'calc(48px + var(--safe-top))' }}
        >
          <div className="inline-flex items-center gap-2">
            <img src="/icons/logo-white.png" alt="Continue" className="h-5 w-5 brand-logo-mark object-contain" />
            <span className="text-xs font-semibold tracking-[-0.01em] text-[var(--ink-1)]">
              Continue
            </span>
          </div>
          {activeTab !== 'focus' && timerActive ? (
            <button
              type="button"
              onClick={() => handleSelectTab('focus')}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full surface-panel cursor-pointer"
            >
              <span
                className={cn('h-1.5 w-1.5 rounded-full', timerRunning && 'animate-pulse')}
                style={{
                  backgroundColor:
                    snapshot.phase !== 'focus' ? 'var(--accent-break)' : 'var(--accent)',
                }}
              />
              <span className="tabular-nums text-[11px] font-medium text-[var(--ink-1)]">
                {formattedTime}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                triggerTactile('detent');
                void toggleSound();
              }}
              aria-label={soundEnabled ? '静音声景' : '开启声景'}
              className="h-9 px-2 inline-flex items-center gap-1.5 text-[var(--ink-2)] hover:text-[var(--ink-1)] cursor-pointer"
            >
              <SoundLevelBars active={soundEnabled} />
            </button>
          )}
        </header>
      )}

      {/* 主内容画布：固定占位安全区，专注页内容全屏居中永不跳动 */}
      <main
        className="relative z-10 h-full calm-scroll transition-[padding] duration-500 ease-out"
        style={{
          paddingTop: useTopNav
            ? activeTab === 'focus'
              ? 'var(--safe-top)'
              : 'calc(62px + var(--safe-top))'
            : useBottomNav
              ? activeTab === 'focus'
                ? 'var(--safe-top)'
                : isTabletPortrait
                  ? 'calc(54px + var(--safe-top))'
                  : 'calc(48px + var(--safe-top))'
              : 'var(--safe-top)',
          paddingBottom:
            useBottomNav && activeTab !== 'focus' && !profile.keyboardOpen
              ? 'calc(88px + var(--safe-bottom))'
              : 'var(--safe-bottom)',
          paddingLeft:
            useRailNav && !navFadedOut
              ? profile.formFactor === 'phone-landscape'
                ? 'calc(60px + var(--safe-left))'
                : 'calc(76px + var(--safe-left))'
              : 'var(--safe-left)',
          paddingRight: 'var(--safe-right)',
        }}
      >
        <div
          key={activeTab}
          className={cn('view-enter', activeTab === 'focus' ? 'h-full' : 'min-h-full')}
        >
          {activeTab === 'focus' && (
            <FocusView formFactor={profile.formFactor} useBottomNav={useBottomNav} />
          )}
          {activeTab === 'sound' && <SoundscapeView />}
          {activeTab === 'insights' && <InsightsView />}
          {activeTab === 'settings' && <SettingsView />}
        </div>
      </main>

      {/* 3b. 手机竖屏 & 平板竖屏：iOS 液态玻璃态悬浮胶囊底部导航栏 */}
      {useBottomNav && !profile.keyboardOpen && (
        <nav
          aria-label="底部导航"
          style={{
            bottom: 'calc(12px + var(--safe-bottom))',
            transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className={cn(
            'fixed left-1/2 -translate-x-1/2 z-30 rounded-full p-[5px] ios-glass-nav select-none transition-all duration-500',
            isTabletPortrait
              ? 'w-[min(calc(100vw-48px),408px)]'
              : 'w-[min(calc(100vw-28px),364px)]',
            navFadedOut
              ? 'opacity-0 translate-y-5 scale-[0.96] pointer-events-none'
              : 'opacity-100 translate-y-0 scale-100',
          )}
        >
          <div className="relative grid grid-cols-4 items-center">
            {/* 弹簧滑动玻璃胶囊选中块 */}
            <span
              aria-hidden="true"
              className="ios-glass-pill pointer-events-none absolute inset-y-0 left-0 rounded-full transition-transform duration-350"
              style={{
                width: '25%',
                transform: `translateX(${activeNavIndex * 100}%)`,
                transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={cn(
                    'relative z-10 flex flex-col items-center justify-center gap-[2px] h-[50px] rounded-full cursor-pointer transition-all duration-200 active:scale-[0.92]',
                    active
                      ? 'text-[var(--ink-1)]'
                      : 'text-[var(--ink-2)]/75 hover:text-[var(--ink-1)]',
                  )}
                >
                  <div
                    className={cn(
                      'relative transition-transform duration-250',
                      active ? 'scale-[1.06]' : 'scale-100',
                    )}
                  >
                    <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.15 : 1.65} />
                    {item.id === 'sound' && soundEnabled && (
                      <span className="absolute -top-0.5 -right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent-break)] shadow-[0_0_6px_var(--accent-break)]" />
                    )}
                    {item.id === 'focus' && timerRunning && activeTab !== 'focus' && (
                      <span className="absolute -top-0.5 -right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
                    )}
                  </div>
                  <span
                    className={cn(
                      'text-[10.5px] tracking-[-0.01em] leading-none',
                      active ? 'font-semibold' : 'font-medium',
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
    </div>
  );
}
