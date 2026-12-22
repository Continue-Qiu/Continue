import { useCallback, useEffect, useRef, useState } from 'react';
import { CLOCK_FACES } from '@/domain/constants/presets';
import { computeTimerView } from '@/domain/engine/timerEngine';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { useTaskStore } from '@/features/tasks/store/useTaskStore';
import { playChime } from '@/infrastructure/audio/chimePlayer';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { platform } from '@/platform';
import { useToastStore } from '@/shared/store/useToastStore';
import { formatStopwatchMs, formatTimerMs } from '@/shared/utils/time';

export type AppTabId = 'focus' | 'sound' | 'tasks' | 'insights' | 'settings';

const PHASE_LABEL_MAP = {
  focus: '专注中',
  shortBreak: '短休片刻',
  longBreak: '深度休息',
} as const;

const TAB_ORDER: AppTabId[] = ['focus', 'sound', 'tasks', 'insights', 'settings'];

/**
 * 挂载于 AppShell 顶层，永不随页面切换卸载。
 * 保证切到清单/声景/洞察/设置时：
 * 1. 倒计时仍按墙钟精准推进并到点弹出复盘弹窗；
 * 2. WakeLock、标签标题、Document PiP 持续同步；
 * 3. 桌面 / 外接键盘全套快捷键始终可用。
 */
export function useGlobalFocusRuntime(options: {
  activeTab: AppTabId;
  onSelectTab: (tab: AppTabId) => void;
}) {
  const { activeTab, onSelectTab } = options;

  const snapshot = useFocusStore((state) => state.snapshot);
  const activeTaskId = useFocusStore((state) => state.activeTaskId);
  const pendingReview = useFocusStore((state) => state.pendingReview);
  const start = useFocusStore((state) => state.start);
  const pause = useFocusStore((state) => state.pause);
  const resume = useFocusStore((state) => state.resume);
  const reset = useFocusStore((state) => state.reset);
  const adjustDuration = useFocusStore((state) => state.adjustDuration);
  const toggleZenMode = useFocusStore((state) => state.toggleZenMode);
  const setZenMode = useFocusStore((state) => state.setZenMode);
  const completeCurrentPhase = useFocusStore((state) => state.completeCurrentPhase);

  const soundChimeEnabled = useSettingsStore((state) => state.soundChimeEnabled);
  const wakeLockEnabled = useSettingsStore((state) => state.wakeLockEnabled);
  const notificationsEnabled = useSettingsStore((state) => state.notificationsEnabled);

  const tasks = useTaskStore((state) => state.tasks);
  const pushToast = useToastStore((state) => state.push);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const completionLockRef = useRef(false);

  const activeTaskTitle =
    tasks.find((item) => item.id === activeTaskId)?.title ?? '保持专注';

  const handleFinish = useCallback(
    (timestamp: number) => {
      if (completionLockRef.current) return;
      completionLockRef.current = true;
      const result = completeCurrentPhase(timestamp);
      if (result.kind === 'focus') {
        if (soundChimeEnabled) playChime('focusComplete');
        platform.haptics.trigger('success');
        if (notificationsEnabled) {
          platform.notifications.send('专注已完成', '留几秒记录一下本次状态吧。');
        }
      } else if (result.kind === 'break') {
        if (soundChimeEnabled) playChime('breakComplete');
        platform.haptics.trigger('medium');
        if (notificationsEnabled) {
          platform.notifications.send('休息结束', '准备好继续下一轮专注了吗？');
        }
        pushToast('休息结束，已回到专注阶段', 'info');
      }
      setNowMs(Date.now());
    },
    [completeCurrentPhase, notificationsEnabled, pushToast, soundChimeEnabled],
  );

  useEffect(() => {
    if (snapshot.status !== 'running') {
      completionLockRef.current = false;
    }
  }, [snapshot.status]);

  // 200ms 轻刷新驱动纯函数墙钟投影，切回前台立即校准
  useEffect(() => {
    setNowMs(Date.now());
    if (snapshot.status !== 'running') return;

    const tick = () => {
      const current = Date.now();
      setNowMs(current);
      const latestView = computeTimerView(useFocusStore.getState().snapshot, current);
      if (latestView.isFinished) {
        handleFinish(current);
      }
    };

    const timer = window.setInterval(tick, 200);
    const unsubscribeResume = platform.lifecycle.subscribeResume(() => {
      tick();
      if (wakeLockEnabled && useFocusStore.getState().snapshot.status === 'running') {
        void platform.wakeLock.acquire();
      }
    });

    return () => {
      window.clearInterval(timer);
      unsubscribeResume();
    };
  }, [snapshot.status, snapshot.startedAtMs, handleFinish, wakeLockEnabled]);

  // 屏幕常亮管理
  useEffect(() => {
    if (snapshot.status === 'running' && wakeLockEnabled) {
      void platform.wakeLock.acquire();
    } else {
      void platform.wakeLock.release();
    }
    return () => {
      if (snapshot.status !== 'running') {
        void platform.wakeLock.release();
      }
    };
  }, [snapshot.status, wakeLockEnabled]);

  const view = computeTimerView(snapshot, nowMs);
  const formattedTime = view.isStopwatch
    ? formatStopwatchMs(view.displayMs)
    : formatTimerMs(view.displayMs);

  // 浏览器标签标题与 Document PiP 同步
  useEffect(() => {
    if (snapshot.status === 'running') {
      platform.notifications.syncTitle(`${formattedTime} · ${PHASE_LABEL_MAP[snapshot.phase]}`);
    } else if (snapshot.status === 'paused') {
      platform.notifications.syncTitle(`${formattedTime} · 已暂停`);
    } else {
      platform.notifications.syncTitle(null);
    }

    if (platform.pip.isOpen()) {
      platform.pip.update({
        timeText: formattedTime,
        phaseLabel:
          snapshot.status === 'running'
            ? PHASE_LABEL_MAP[snapshot.phase]
            : snapshot.status === 'paused'
              ? '已暂停'
              : '准备开始',
        taskTitle: activeTaskTitle,
        isRunning: snapshot.status === 'running',
      });
    }
  }, [formattedTime, snapshot.phase, snapshot.status, activeTaskTitle]);

  // 电脑 & 平板外接键盘全套快捷键
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditable || pendingReview || event.metaKey || event.ctrlKey || event.altKey) return;

      const key = event.key.toLowerCase();

      if (event.code === 'Space') {
        event.preventDefault();
        const current = useFocusStore.getState().snapshot;
        if (current.status === 'running') {
          pause();
          triggerTactile('press');
        } else if (current.status === 'paused') {
          resume();
          triggerTactile('press');
        } else {
          start();
          triggerTactile('press');
          if (soundChimeEnabled) playChime('start');
        }
      } else if (key === 'r') {
        if (useFocusStore.getState().snapshot.status !== 'idle') {
          reset();
          triggerTactile('reset');
        }
      } else if (key === 'f') {
        toggleZenMode();
        triggerTactile('detent');
      } else if (key === 'c') {
        const nextId = useSettingsStore.getState().cycleClockFace();
        const meta = CLOCK_FACES.find((item) => item.id === nextId);
        triggerTactile('detent');
        if (meta) {
          pushToast(`表盘已切换为「${meta.name}」`, 'info');
        }
      } else if (key === 'm') {
        triggerTactile('detent');
        void useSoundStore.getState().toggleEnabled();
      } else if (event.key === 'Escape') {
        setZenMode(false);
      } else if (event.key >= '1' && event.key <= '5') {
        const idx = Number(event.key) - 1;
        const tab = TAB_ORDER[idx];
        if (tab && tab !== activeTab) {
          triggerTactile('detent');
          onSelectTab(tab);
        }
      } else if (activeTab === 'focus' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
        const current = useFocusStore.getState().snapshot;
        if (current.status === 'idle' && current.mode !== 'flow') {
          event.preventDefault();
          adjustDuration(event.key === 'ArrowUp' ? 5 : -5);
          triggerTactile('detent');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    adjustDuration,
    onSelectTab,
    pause,
    pendingReview,
    reset,
    resume,
    setZenMode,
    soundChimeEnabled,
    start,
    toggleZenMode,
  ]);

  return {
    view,
    formattedTime,
    activeTaskTitle,
    phaseLabel:
      snapshot.status === 'running'
        ? PHASE_LABEL_MAP[snapshot.phase]
        : snapshot.status === 'paused'
          ? '已暂停'
          : snapshot.phase === 'focus'
            ? snapshot.mode === 'flow'
              ? '心流计时'
              : '准备专注'
            : snapshot.phase === 'shortBreak'
              ? '短休准备'
              : '长休准备',
  };
}

/**
 * 轻量订阅显示态，供 FocusView 与各端迷你计时胶囊共用（不再额外创建定时器）
 */
export function useTimerDisplay() {
  const snapshot = useFocusStore((state) => state.snapshot);
  const activeTaskId = useFocusStore((state) => state.activeTaskId);
  const tasks = useTaskStore((state) => state.tasks);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    if (snapshot.status !== 'running') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [snapshot.status, snapshot.startedAtMs]);

  const view = computeTimerView(snapshot, nowMs);
  const formattedTime = view.isStopwatch
    ? formatStopwatchMs(view.displayMs)
    : formatTimerMs(view.displayMs);
  const activeTaskTitle =
    tasks.find((item) => item.id === activeTaskId)?.title ?? '保持专注';

  return {
    view,
    formattedTime,
    activeTaskTitle,
    phaseLabel:
      snapshot.status === 'running'
        ? PHASE_LABEL_MAP[snapshot.phase]
        : snapshot.status === 'paused'
          ? '已暂停'
          : snapshot.phase === 'focus'
            ? snapshot.mode === 'flow'
              ? '心流计时'
              : '准备专注'
            : snapshot.phase === 'shortBreak'
              ? '短休准备'
              : '长休准备',
  };
}
