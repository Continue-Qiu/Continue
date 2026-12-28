import {
  AudioLines,
  BarChart3,
  Settings,
  Timer,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AppTabId } from '@/features/focus/hooks/useTimerTicker';
import { platform } from '@/platform';
import { cn } from '@/shared/utils/cn';

const NAV_ITEMS: Array<{
  id: AppTabId;
  label: string;
  icon: typeof Timer;
  iconAnimClass: string;
}> = [
  { id: 'focus', label: '专注', icon: Timer, iconAnimClass: 'fluid-icon-timer' },
  { id: 'sound', label: '声景', icon: AudioLines, iconAnimClass: 'fluid-icon-sound' },
  { id: 'insights', label: '洞察', icon: BarChart3, iconAnimClass: 'fluid-icon-insights' },
  { id: 'settings', label: '设置', icon: Settings, iconAnimClass: 'fluid-icon-settings' },
];

interface FloatingNavBarProps {
  activeTab: AppTabId;
  onSelectTab: (tab: AppTabId) => void;
  fadedOut: boolean;
  isPhoneLandscape: boolean;
  isWideViewport: boolean;
  soundEnabled: boolean;
  timerRunning: boolean;
}

/**
 * iOS 液态流体胶囊底部导航栏
 * - 双层光学折射胶囊底座 + 随焦点滑动的环境漫反射底光
 * - 弹性拉伸滑动光囊（切换时液态横向拉伸并欠阻尼回弹）
 * - 点击触发微光扩散涟漪、轻触觉震动与四款差异化语义物理图标回弹
 */
export function FloatingNavBar({
  activeTab,
  onSelectTab,
  fadedOut,
  isPhoneLandscape,
  isWideViewport,
  soundEnabled,
  timerRunning,
}: FloatingNavBarProps) {
  const activeNavIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === activeTab),
  );

  const [pillMorphNonce, setPillMorphNonce] = useState(0);
  const [tabBursts, setTabBursts] = useState<Record<AppTabId, number>>({
    focus: 0,
    sound: 0,
    insights: 0,
    settings: 0,
  });
  const [ripple, setRipple] = useState<{ tab: AppTabId; nonce: number } | null>(null);
  const prevTabRef = useRef<AppTabId>(activeTab);

  // 键盘快捷键 1-4 切换标签时也同步触发液态形变与图标物理回弹
  useEffect(() => {
    if (prevTabRef.current !== activeTab) {
      prevTabRef.current = activeTab;
      setPillMorphNonce((n) => n + 1);
      setTabBursts((prev) => ({ ...prev, [activeTab]: prev[activeTab] + 1 }));
    }
  }, [activeTab]);

  const handlePressTab = (tab: AppTabId) => {
    platform.haptics.trigger('light');
    setRipple((prev) => ({ tab, nonce: (prev?.nonce ?? 0) + 1 }));
    setTabBursts((prev) => ({ ...prev, [tab]: prev[tab] + 1 }));
    if (tab !== activeTab) {
      setPillMorphNonce((n) => n + 1);
    }
    onSelectTab(tab);
  };

  return (
    <nav
      aria-label="底部导航"
      inert={fadedOut ? true : undefined}
      style={{
        bottom: isPhoneLandscape
          ? 'calc(8px + var(--safe-bottom))'
          : 'calc(14px + var(--safe-bottom))',
        transform: fadedOut
          ? 'translate3d(-50%, 28px, 0) scale(0.95)'
          : 'translate3d(-50%, 0, 0) scale(1)',
        transitionTimingFunction: 'cubic-bezier(0.32, 0.72, 0, 1)',
      }}
      className={cn(
        'fluid-nav-dock fixed left-1/2 z-30 rounded-full select-none transition-[opacity,transform] duration-300',
        isPhoneLandscape
          ? 'p-[4px] w-[min(calc(100vw-32px),388px)]'
          : isWideViewport
            ? 'p-[6px] w-[min(calc(100vw-48px),420px)]'
            : 'p-[6px] w-[min(calc(100vw-26px),372px)]',
        fadedOut ? 'opacity-0 pointer-events-none' : 'opacity-100',
      )}
    >
      {/* 随激活位平滑漫游的柔和底光折射 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full overflow-hidden"
      >
        <span
          className="fluid-nav-ambient-glow absolute inset-y-0 left-0 transition-transform duration-400"
          style={{
            width: '25%',
            transform: `translate3d(${activeNavIndex * 100}%, 0, 0)`,
            transitionTimingFunction: 'cubic-bezier(0.34, 1.32, 0.42, 1)',
          }}
        />
      </div>

      <div className="relative grid grid-cols-4 items-center">
        {/* 弹性拉伸滑动液态光囊 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 transition-transform duration-380"
          style={{
            width: '25%',
            transform: `translate3d(${activeNavIndex * 100}%, 0, 0)`,
            transitionTimingFunction: 'cubic-bezier(0.34, 1.32, 0.42, 1)',
          }}
        >
          <span
            key={pillMorphNonce}
            className={cn(
              'fluid-nav-pill block h-full w-full rounded-full',
              pillMorphNonce > 0 && 'fluid-pill-morph',
            )}
          />
        </div>

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const burstKey = tabBursts[item.id];
          const showRipple = ripple?.tab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              data-active={active ? 'true' : undefined}
              onClick={() => handlePressTab(item.id)}
              className={cn(
                'fluid-nav-btn group relative z-10 flex items-center justify-center rounded-full cursor-pointer transition-colors duration-200',
                isPhoneLandscape
                  ? 'flex-row gap-1.5 h-[40px]'
                  : 'flex-col gap-[3.5px] h-[54px]',
                active
                  ? 'text-[var(--ink-1)]'
                  : 'text-[var(--ink-2)]/72 hover:text-[var(--ink-1)]',
              )}
            >
              {/* 点击扩散微光涟漪 */}
              {showRipple && ripple && (
                <span
                  key={ripple.nonce}
                  aria-hidden="true"
                  className="fluid-nav-ripple pointer-events-none absolute h-10 w-10 rounded-full"
                />
              )}

              <span className="fluid-nav-icon-wrap relative inline-flex items-center justify-center">
                <span
                  key={burstKey}
                  className={cn(
                    'inline-flex items-center justify-center',
                    burstKey > 0 && item.iconAnimClass,
                  )}
                >
                  <Icon
                    className={cn(
                      'transition-colors duration-200',
                      isPhoneLandscape ? 'h-[16px] w-[16px]' : 'h-[19px] w-[19px]',
                      active ? 'text-[var(--accent)]' : 'group-hover:text-[var(--ink-1)]',
                    )}
                    strokeWidth={active ? 2.3 : 1.7}
                  />
                </span>

                {item.id === 'sound' && soundEnabled && (
                  <span className="fluid-live-dot absolute -top-0.5 -right-1.5 h-[6px] w-[6px] rounded-full bg-[var(--accent-break)]" />
                )}
                {item.id === 'focus' && timerRunning && activeTab !== 'focus' && (
                  <span className="fluid-live-dot absolute -top-0.5 -right-1.5 h-[6px] w-[6px] rounded-full bg-[var(--accent)]" />
                )}
              </span>

              <span
                className={cn(
                  'fluid-nav-label tracking-[-0.01em] leading-none transition-all duration-200',
                  isPhoneLandscape ? 'text-[11px]' : 'text-[10.5px]',
                  active
                    ? 'font-semibold text-[var(--ink-1)]'
                    : 'font-medium opacity-85 group-hover:opacity-100',
                )}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
