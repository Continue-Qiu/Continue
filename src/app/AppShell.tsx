import { useCallback, useEffect, useRef, useState } from 'react';
import { AmbientCanvas } from '@/app/AmbientCanvas';
import { FloatingNavBar } from '@/app/FloatingNavBar';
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
import { consumeTopBackDismiss } from '@/platform/lifecycle';
import { useDeviceProfile } from '@/platform/useDeviceProfile';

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
      if (consumeTopBackDismiss()) return;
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
                : 'calc(94px + var(--safe-bottom))'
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

      {/* 全端统一 iOS 液态流体胶囊底部导航 */}
      {!profile.keyboardOpen && (
        <FloatingNavBar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          fadedOut={navFadedOut}
          isPhoneLandscape={isPhoneLandscape}
          isWideViewport={isWideViewport}
          soundEnabled={soundEnabled}
          timerRunning={timerRunning}
        />
      )}

      <SessionCompleteSheet />
      <UpdateVersionSheet />
    </div>
  );
}
