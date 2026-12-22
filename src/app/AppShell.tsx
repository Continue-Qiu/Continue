import {
  AudioLines,
  BarChart3,
  CheckSquare,
  Settings,
  Timer,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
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
import { TasksView } from '@/features/tasks/components/TasksView';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { platform } from '@/platform';
import { useDeviceProfile } from '@/platform/useDeviceProfile';
import { cn } from '@/shared/utils/cn';

const NAV_ITEMS: Array<{ id: AppTabId; label: string; icon: typeof Timer }> = [
  { id: 'focus', label: '专注', icon: Timer },
  { id: 'sound', label: '声景', icon: AudioLines },
  { id: 'tasks', label: '清单', icon: CheckSquare },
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
  const setZenMode = useFocusStore((state) => state.setZenMode);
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
      if (typeof window !== 'undefined') {
        try {
          window.history.pushState({ continueTab: tab }, '', window.location.pathname);
        } catch {
          // ignore
        }
      }
    },
    [activeTab],
  );

  // 全局挂载后台计时引擎、WakeLock、PiP 与桌面键盘快捷键
  const { formattedTime } = useGlobalFocusRuntime({
    activeTab,
    onSelectTab: handleSelectTab,
  });

  // 安卓系统侧滑/返回键联动：优先退出沉浸态，其次返回专注页，避免直接误退应用
  const latestStateRef = useRef({ activeTab, zenMode });
  latestStateRef.current = { activeTab, zenMode };

  useEffect(() => {
    if (zenMode && typeof window !== 'undefined') {
      try {
        window.history.pushState({ continueZen: true }, '', window.location.pathname);
      } catch {
        // ignore
      }
    }
  }, [zenMode]);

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

  const hideChrome = zenMode && activeTab === 'focus';
  const useRailNav =
    profile.formFactor === 'tablet' || profile.formFactor === 'phone-landscape';
  const useBottomNav = profile.formFactor === 'phone';
  const useTopNav = profile.formFactor === 'desktop';
  const activeNavIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === activeTab),
  );

  return (
    <div
      className={cn(
        'relative app-viewport flex overflow-hidden bg-[var(--surface-0)]',
        useRailNav ? 'flex-row' : 'flex-col',
      )}
    >
      {/* 极细腻静态纸感颗粒层 */}
      <div className="grain-overlay" aria-hidden="true" />

      {/* 1. 电脑桌面：顶部极简导航栏 + 居中弹簧滑块 */}
      {!hideChrome && useTopNav && (
        <header
          className={cn(
            'flex relative z-20 items-center justify-between h-[62px] px-7 border-b border-[var(--hairline)] bg-[var(--surface-0)]/95 shrink-0 transition-opacity duration-300',
            timerRunning && activeTab === 'focus' && 'opacity-72 hover:opacity-100',
          )}
        >
          <button
            type="button"
            onClick={() => handleSelectTab('focus')}
            className="inline-flex items-center gap-2.5 cursor-pointer group min-w-[144px]"
          >
            <img
              src="/favicon.svg"
              alt="Continue"
              className="h-6 w-6 rounded-md transition-transform group-hover:scale-105"
            />
            <span className="text-[13px] font-semibold tracking-[-0.01em] text-[var(--ink-1)]">
              Continue
            </span>
          </button>

          <nav
            aria-label="主导航"
            className="relative inline-grid grid-cols-5 items-center p-1 rounded-xl surface-well"
          >
            <span
              aria-hidden="true"
              className="absolute top-1 bottom-1 left-1 rounded-[9px] bg-[var(--surface-2)] border border-[var(--hairline-strong)] shadow-[inset_0_1px_0_var(--specular),0_1px_3px_rgba(0,0,0,0.2)] transition-transform duration-300"
              style={{
                width: 'calc((100% - 8px) / 5)',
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

          <div className="flex items-center justify-end gap-2 min-w-[144px]">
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
                  ? 'bg-[var(--surface-2)] border-[var(--hairline-strong)] text-[var(--accent-break)]'
                  : 'border-transparent text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)]',
              )}
            >
              <SoundLevelBars active={soundEnabled} />
            </button>
          </div>
        </header>
      )}

      {/* 2. 平板 & 手机横屏：左侧 Navigation Rail（Material 3 / iPadOS 标准） */}
      {!hideChrome && useRailNav && (
        <aside
          className={cn(
            'relative z-20 flex flex-col items-center justify-between py-4 border-r border-[var(--hairline)] bg-[var(--surface-0)]/95 shrink-0 transition-opacity duration-300',
            profile.formFactor === 'phone-landscape' ? 'w-[60px] px-1.5' : 'w-[76px] px-2',
            timerRunning && activeTab === 'focus' && 'opacity-78 hover:opacity-100',
          )}
        >
          <button
            type="button"
            onClick={() => handleSelectTab('focus')}
            className="flex flex-col items-center gap-1 cursor-pointer"
            aria-label="Continue 首页"
          >
            <img
              src="/favicon.svg"
              alt="Continue"
              className={cn(
                'rounded-lg',
                profile.formFactor === 'phone-landscape' ? 'h-7 w-7' : 'h-8 w-8',
              )}
            />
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
                    'relative w-full rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors',
                    profile.formFactor === 'phone-landscape' ? 'min-h-[42px] py-1.5' : 'min-h-[52px] py-2',
                    active
                      ? 'bg-[var(--surface-2)] text-[var(--ink-1)]'
                      : 'text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)]',
                  )}
                >
                  {active && (
                    <span className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] rounded-r-full bg-[var(--accent)]" />
                  )}
                  <div className="relative">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2 : 1.6} />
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
              className="h-9 w-9 rounded-xl inline-flex items-center justify-center text-[var(--ink-3)] hover:bg-[var(--surface-1)] cursor-pointer"
            >
              <SoundLevelBars active={soundEnabled} />
            </button>
          </div>
        </aside>
      )}

      {/* 3. 安卓手机竖屏：极简顶栏 */}
      {!hideChrome && useBottomNav && (
        <header className="relative z-20 flex items-center justify-between h-12 px-4 shrink-0 border-b border-[var(--hairline)] bg-[var(--surface-0)]/95">
          <div className="inline-flex items-center gap-2">
            <img src="/favicon.svg" alt="Continue" className="h-5 w-5 rounded-[5px]" />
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
              className="h-9 px-2 inline-flex items-center gap-1.5 text-[var(--ink-3)] cursor-pointer"
            >
              <SoundLevelBars active={soundEnabled} />
            </button>
          )}
        </header>
      )}

      {/* 主内容画布 */}
      <main
        className={cn(
          'relative z-10 flex-1 calm-scroll min-w-0',
          useBottomNav && !hideChrome && !profile.keyboardOpen ? 'pb-20' : 'pb-0',
        )}
      >
        <div key={activeTab} className="view-enter min-h-full">
          {activeTab === 'focus' && <FocusView formFactor={profile.formFactor} />}
          {activeTab === 'sound' && <SoundscapeView />}
          {activeTab === 'tasks' && <TasksView onJumpToFocus={() => handleSelectTab('focus')} />}
          {activeTab === 'insights' && <InsightsView />}
          {activeTab === 'settings' && <SettingsView />}
        </div>
      </main>

      {/* 3b. 安卓手机竖屏：底部安全区 Tab Bar（软键盘弹起时自动隐藏防遮挡） */}
      {!hideChrome && useBottomNav && !profile.keyboardOpen && (
        <nav
          className="fixed bottom-0 left-0 right-0 z-30 bg-[var(--surface-0)]/96 border-t border-[var(--hairline)] safe-bottom pt-1 px-2"
          aria-label="底部导航"
        >
          <div className="grid grid-cols-5 items-center max-w-md mx-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={cn(
                    'relative flex flex-col items-center justify-center gap-0.5 min-h-[50px] cursor-pointer transition-colors',
                    active ? 'text-[var(--ink-1)]' : 'text-[var(--ink-3)]',
                  )}
                >
                  {active && (
                    <span className="absolute top-0 h-[2px] w-6 rounded-full bg-[var(--accent)]" />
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
                  <span className="text-[10px] font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* 全局复盘弹窗：无论停留在哪个页面，专注到点都可立即结算 */}
      <SessionCompleteSheet />
    </div>
  );
}
