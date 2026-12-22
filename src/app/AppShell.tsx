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
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { SoundscapeView } from '@/features/soundscape/components/SoundscapeView';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { platform } from '@/platform';
import { useDeviceProfile } from '@/platform/useDeviceProfile';
import { MotionIcon, type IconMotionVariant } from '@/shared/components/MotionIcon';
import { cn } from '@/shared/utils/cn';

const NAV_ITEMS: Array<{
  id: AppTabId;
  label: string;
  icon: typeof Timer;
  motion: IconMotionVariant;
}> = [
  { id: 'focus', label: '专注', icon: Timer, motion: 'swing' },
  { id: 'sound', label: '声景', icon: AudioLines, motion: 'wave' },
  { id: 'insights', label: '洞察', icon: BarChart3, motion: 'rise' },
  { id: 'settings', label: '设置', icon: Settings, motion: 'rotate' },
];

function SoundLevelBars({ active }: { active: boolean }) {
  return (
    <span className="inline-flex items-end gap-[2.5px] h-3.5">
      {[0, 1, 2].map((idx) => (
        <span
          key={idx}
          className={cn(
            'w-[2px] rounded-full transition-all duration-200',
            active
              ? 'h-full bg-[var(--accent-break)] animate-level'
              : 'h-1.5 bg-current opacity-65',
          )}
          style={{ animationDelay: `${idx * 0.22}s` }}
        />
      ))}
    </span>
  );
}

export type EffectiveNavLayout = 'bottom' | 'left' | 'top';

export function AppShell() {
  const [activeTab, setActiveTab] = useState<AppTabId>('focus');
  const [logoBurst, setLogoBurst] = useState(0);
  const [soundBurst, setSoundBurst] = useState(0);
  const [tabBursts, setTabBursts] = useState<Record<AppTabId, number>>({
    focus: 0,
    sound: 0,
    insights: 0,
    settings: 0,
  });

  const profile = useDeviceProfile();

  const navPosition = useSettingsStore((state) => state.navPosition);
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
      setTabBursts((prev) => ({ ...prev, [tab]: prev[tab] + 1 }));
      if (tab === activeTab) {
        triggerTactile('detent');
        return;
      }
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

  const navFadedOut = activeTab === 'focus' && (zenMode || (timerRunning && !hudAwake));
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

  const handleBrandClick = () => {
    setLogoBurst((n) => n + 1);
    handleSelectTab('focus');
  };

  const handleSoundToggle = () => {
    setSoundBurst((n) => n + 1);
    triggerTactile('toggle');
    void toggleSound();
  };

  return (
    <div className="relative app-viewport overflow-hidden bg-[var(--surface-0)]">
      {/* 全屏动态流体舞台（支持哑光丝绒 / 柔雾光晕双引擎） */}
      <AmbientCanvas />
      <div className="grain-overlay" aria-hidden="true" />

      {/* 1. 顶部悬浮 iOS 液态玻璃浮岛导航（桌面默认，或用户手动指定「顶浮岛」） */}
      {useTopNav && (
        <header
          inert={navFadedOut ? true : undefined}
          className={cn(
            'fixed top-0 left-0 right-0 z-30 pointer-events-none flex items-center justify-between gap-2 px-3 sm:px-7 pt-2.5 safe-top-pad safe-side-pad transition-all duration-500 ease-out',
            navFadedOut
              ? 'opacity-0 -translate-y-3'
              : 'opacity-100 translate-y-0',
          )}
        >
          {/* 左岛：品牌玻璃胶囊 */}
          <button
            type="button"
            onClick={handleBrandClick}
            className="group pointer-events-auto ios-glass-nav h-11 px-3.5 sm:px-4 rounded-full inline-flex items-center gap-2.5 cursor-pointer transition-transform duration-200 active:scale-[0.93]"
          >
            <MotionIcon burstKey={logoBurst} variant="pop">
              <img
                src="/icons/logo-white.png"
                alt="Continue"
                className="h-5 w-5 brand-logo-mark object-contain"
              />
            </MotionIcon>
            <span className="hidden sm:inline text-[13px] font-semibold tracking-[-0.01em] text-[var(--ink-1)]">
              Continue
            </span>
          </button>

          {/* 中岛：弹簧滑动液态玻璃导航胶囊 */}
          <nav
            aria-label="主导航"
            className="pointer-events-auto relative inline-grid grid-cols-4 items-center p-[4px] rounded-full ios-glass-nav select-none"
          >
            <span
              aria-hidden="true"
              className="ios-glass-pill pointer-events-none absolute top-[4px] bottom-[4px] left-[4px] rounded-full transition-transform duration-350"
              style={{
                width: 'calc((100% - 8px) / 4)',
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
                    'group relative z-10 h-9 px-3 sm:px-4 rounded-full text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all duration-200 whitespace-nowrap active:scale-[0.93]',
                    active
                      ? 'text-[var(--ink-1)] font-semibold'
                      : 'text-[var(--ink-2)]/80 hover:text-[var(--ink-1)] font-medium',
                  )}
                >
                  <MotionIcon
                    burstKey={tabBursts[item.id]}
                    variant={item.motion}
                    className="hidden md:inline-flex"
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={active ? 2.1 : 1.7} />
                  </MotionIcon>
                  <span>{item.label}</span>
                  {item.id === 'sound' && soundEnabled && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-break)] shadow-[0_0_6px_var(--accent-break)]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* 右岛：计时状态回跳胶囊 + 声景开关圆岛 */}
          <div className="pointer-events-auto flex items-center justify-end gap-2">
            {activeTab !== 'focus' && timerActive && (
              <button
                type="button"
                onClick={() => handleSelectTab('focus')}
                className="inline-flex items-center gap-2 h-11 px-3.5 rounded-full ios-glass-nav cursor-pointer transition-transform active:scale-[0.94]"
                title="返回专注计时"
              >
                <span
                  className={cn('h-1.5 w-1.5 rounded-full', timerRunning && 'animate-pulse')}
                  style={{
                    backgroundColor:
                      snapshot.phase !== 'focus' ? 'var(--accent-break)' : 'var(--accent)',
                  }}
                />
                <span className="tabular-nums text-xs font-semibold text-[var(--ink-1)]">
                  {formattedTime}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSoundToggle}
              aria-label={soundEnabled ? '静音声景' : '开启声景'}
              title={soundEnabled ? '静音 (M)' : '开启声景 (M)'}
              className={cn(
                'group h-11 w-11 rounded-full ios-glass-nav inline-flex items-center justify-center cursor-pointer transition-all active:scale-[0.9]',
                soundEnabled ? 'text-[var(--accent-break)]' : 'text-[var(--ink-2)] hover:text-[var(--ink-1)]',
              )}
            >
              <MotionIcon burstKey={soundBurst} variant="wave" showHalo>
                <SoundLevelBars active={soundEnabled} />
              </MotionIcon>
            </button>
          </div>
        </header>
      )}

      {/* 2. 左侧离边悬浮 iOS 液态玻璃胶囊栏（横屏默认，或用户手动指定「左悬浮」） */}
      {useRailNav && (
        <aside
          inert={navFadedOut ? true : undefined}
          className={cn(
            'fixed top-1/2 -translate-y-1/2 z-30 flex flex-col items-center justify-between gap-3 ios-glass-nav rounded-[30px] p-1.5 select-none transition-all duration-500 ease-out',
            profile.formFactor === 'phone-landscape'
              ? 'w-[54px] max-h-[calc(100dvh-16px)] py-2'
              : 'w-[66px] max-h-[calc(100dvh-32px)] py-3',
            navFadedOut
              ? 'opacity-0 -translate-x-5 scale-[0.96] pointer-events-none'
              : 'opacity-100 translate-x-0 scale-100',
          )}
          style={{
            left: 'max(10px, calc(8px + var(--safe-left)))',
          }}
        >
          <button
            type="button"
            onClick={handleBrandClick}
            className="group h-10 w-10 rounded-full inline-flex items-center justify-center hover:bg-white/10 cursor-pointer transition-transform active:scale-90"
            aria-label="Continue 首页"
          >
            <MotionIcon burstKey={logoBurst} variant="pop">
              <img
                src="/icons/logo-white.png"
                alt="Continue"
                className="h-6 w-6 brand-logo-mark object-contain"
              />
            </MotionIcon>
          </button>

          <nav className="flex flex-col items-center gap-1.5 w-full" aria-label="侧边导航">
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
                    'group relative w-full rounded-[22px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all duration-200 active:scale-[0.91]',
                    profile.formFactor === 'phone-landscape' ? 'min-h-[40px] py-1' : 'min-h-[52px] py-1.5',
                    active
                      ? 'ios-glass-pill text-[var(--ink-1)]'
                      : 'text-[var(--ink-2)]/75 hover:text-[var(--ink-1)] hover:bg-white/6',
                  )}
                >
                  <MotionIcon
                    burstKey={tabBursts[item.id]}
                    variant={item.motion}
                    showHalo={active}
                  >
                    <div className="relative">
                      <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.15 : 1.65} />
                      {item.id === 'sound' && soundEnabled && (
                        <span className="absolute -top-0.5 -right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent-break)] shadow-[0_0_6px_var(--accent-break)]" />
                      )}
                      {item.id === 'focus' && timerRunning && activeTab !== 'focus' && (
                        <span className="absolute -top-0.5 -right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
                      )}
                    </div>
                  </MotionIcon>
                  {profile.formFactor !== 'phone-landscape' && (
                    <span className={cn('text-[10px]', active ? 'font-semibold' : 'font-medium')}>
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex flex-col items-center gap-1.5">
            {activeTab !== 'focus' && timerActive && (
              <button
                type="button"
                onClick={() => handleSelectTab('focus')}
                className="px-2 py-1 rounded-full surface-panel text-[10px] tabular-nums font-semibold text-[var(--ink-1)] cursor-pointer active:scale-90"
                title="返回专注"
              >
                {formattedTime}
              </button>
            )}
            <button
              type="button"
              onClick={handleSoundToggle}
              aria-label={soundEnabled ? '静音声景' : '开启声景'}
              className={cn(
                'group h-9 w-9 rounded-full inline-flex items-center justify-center hover:bg-white/10 cursor-pointer transition-all active:scale-90',
                soundEnabled ? 'text-[var(--accent-break)]' : 'text-[var(--ink-2)]',
              )}
            >
              <MotionIcon burstKey={soundBurst} variant="wave" showHalo>
                <SoundLevelBars active={soundEnabled} />
              </MotionIcon>
            </button>
          </div>
        </aside>
      )}

      {/* 3. 底部导航模式下的顶部轻悬浮液态玻璃微岛（品牌徽标 + 声景/计时快捷岛） */}
      {useBottomNav && (
        <header
          inert={navFadedOut ? true : undefined}
          className={cn(
            'fixed top-0 left-0 right-0 z-30 pointer-events-none flex items-center justify-between px-4 sm:px-7 pt-2.5 safe-top-pad transition-all duration-500 ease-out',
            navFadedOut
              ? 'opacity-0 -translate-y-2'
              : 'opacity-100 translate-y-0',
          )}
        >
          <button
            type="button"
            onClick={handleBrandClick}
            className="group pointer-events-auto ios-glass-nav h-9 px-3 rounded-full inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-[0.92]"
          >
            <MotionIcon burstKey={logoBurst} variant="pop">
              <img
                src="/icons/logo-white.png"
                alt="Continue"
                className="h-4.5 w-4.5 brand-logo-mark object-contain"
              />
            </MotionIcon>
            <span className="text-xs font-semibold tracking-[-0.01em] text-[var(--ink-1)]">
              Continue
            </span>
          </button>

          {activeTab !== 'focus' && timerActive ? (
            <button
              type="button"
              onClick={() => handleSelectTab('focus')}
              className="pointer-events-auto inline-flex items-center gap-1.5 h-9 px-3 rounded-full ios-glass-nav cursor-pointer transition-transform active:scale-[0.92]"
            >
              <span
                className={cn('h-1.5 w-1.5 rounded-full', timerRunning && 'animate-pulse')}
                style={{
                  backgroundColor:
                    snapshot.phase !== 'focus' ? 'var(--accent-break)' : 'var(--accent)',
                }}
              />
              <span className="tabular-nums text-[11px] font-semibold text-[var(--ink-1)]">
                {formattedTime}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSoundToggle}
              aria-label={soundEnabled ? '静音声景' : '开启声景'}
              className={cn(
                'group pointer-events-auto h-9 w-9 rounded-full ios-glass-nav inline-flex items-center justify-center cursor-pointer transition-all active:scale-[0.9]',
                soundEnabled ? 'text-[var(--accent-break)]' : 'text-[var(--ink-2)] hover:text-[var(--ink-1)]',
              )}
            >
              <MotionIcon burstKey={soundBurst} variant="wave" showHalo>
                <SoundLevelBars active={soundEnabled} />
              </MotionIcon>
            </button>
          )}
        </header>
      )}

      {/* 主内容画布 */}
      <main
        className="relative z-10 h-full calm-scroll transition-[padding] duration-500 ease-out"
        style={{
          paddingTop: useTopNav
            ? activeTab === 'focus'
              ? 'var(--safe-top)'
              : 'calc(64px + var(--safe-top))'
            : useBottomNav
              ? activeTab === 'focus'
                ? 'var(--safe-top)'
                : 'calc(52px + var(--safe-top))'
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
        <div
          key={activeTab}
          className={cn('view-enter', activeTab === 'focus' ? 'h-full' : 'min-h-full')}
        >
          {activeTab === 'focus' && (
            <FocusView formFactor={profile.formFactor} effectiveNav={effectiveNav} />
          )}
          {activeTab === 'sound' && <SoundscapeView />}
          {activeTab === 'insights' && <InsightsView />}
          {activeTab === 'settings' && <SettingsView />}
        </div>
      </main>

      {/* 3b. 底部 iOS 液态玻璃态悬浮胶囊导航栏 */}
      {useBottomNav && !profile.keyboardOpen && (
        <nav
          aria-label="底部导航"
          inert={navFadedOut ? true : undefined}
          style={{
            bottom: 'calc(12px + var(--safe-bottom))',
            transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className={cn(
            'fixed left-1/2 -translate-x-1/2 z-30 rounded-full p-[5px] ios-glass-nav select-none transition-all duration-500',
            isTabletPortrait || profile.formFactor === 'desktop'
              ? 'w-[min(calc(100vw-48px),412px)]'
              : 'w-[min(calc(100vw-28px),366px)]',
            navFadedOut
              ? 'opacity-0 translate-y-5 scale-[0.96] pointer-events-none'
              : 'opacity-100 translate-y-0 scale-100',
          )}
        >
          <div className="relative grid grid-cols-4 items-center">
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
                    'group relative z-10 flex flex-col items-center justify-center gap-[2px] h-[50px] rounded-full cursor-pointer transition-all duration-200 active:scale-[0.9]',
                    active
                      ? 'text-[var(--ink-1)]'
                      : 'text-[var(--ink-2)]/75 hover:text-[var(--ink-1)]',
                  )}
                >
                  <MotionIcon
                    burstKey={tabBursts[item.id]}
                    variant={item.motion}
                    showHalo={active}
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
                  </MotionIcon>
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
