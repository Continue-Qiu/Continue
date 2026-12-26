import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CLOCK_FACES, FOCUS_TAGS } from '@/domain/constants/presets';
import {
  GUARDRAIL_GENTLE_DELAY_MS,
  GUARDRAIL_STRICT_PAUSE_MS,
  evaluateGuardrailReturn,
} from '@/domain/engine/focusGuardrail';
import { calculateInsights } from '@/domain/engine/statsCalculator';
import { computeTimerView } from '@/domain/engine/timerEngine';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { playChime } from '@/infrastructure/audio/chimePlayer';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { platform } from '@/platform';
import { useToastStore } from '@/shared/store/useToastStore';
import { formatStopwatchMs, formatTimerMs } from '@/shared/utils/time';

export type AppTabId = 'focus' | 'sound' | 'insights' | 'settings';

const PHASE_LABEL_MAP = {
  focus: '专注中',
  shortBreak: '短休片刻',
  longBreak: '深度休息',
} as const;

const TAB_ORDER: AppTabId[] = ['focus', 'sound', 'insights', 'settings'];

export function useGlobalFocusRuntime(options: {
  activeTab: AppTabId;
  onSelectTab: (tab: AppTabId) => void;
}) {
  const { activeTab, onSelectTab } = options;

  const snapshot = useFocusStore((state) => state.snapshot);
  const sessions = useFocusStore((state) => state.sessions);
  const intention = useFocusStore((state) => state.intention);
  const pendingReview = useFocusStore((state) => state.pendingReview);
  const start = useFocusStore((state) => state.start);
  const pause = useFocusStore((state) => state.pause);
  const resume = useFocusStore((state) => state.resume);
  const reset = useFocusStore((state) => state.reset);
  const adjustDuration = useFocusStore((state) => state.adjustDuration);
  const toggleZenMode = useFocusStore((state) => state.toggleZenMode);
  const setZenMode = useFocusStore((state) => state.setZenMode);
  const setHudAwake = useFocusStore((state) => state.setHudAwake);
  const completeCurrentPhase = useFocusStore((state) => state.completeCurrentPhase);

  const soundChimeEnabled = useSettingsStore((state) => state.soundChimeEnabled);
  const wakeLockEnabled = useSettingsStore((state) => state.wakeLockEnabled);
  const notificationsEnabled = useSettingsStore((state) => state.notificationsEnabled);
  const guardrailMode = useSettingsStore((state) => state.guardrailMode);

  const pushToast = useToastStore((state) => state.push);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const completionLockRef = useRef(false);
  const leftAtRef = useRef<number | null>(null);
  const guardrailTimerRef = useRef<number | null>(null);

  const todayStats = useMemo(() => {
    const insights = calculateInsights(sessions, new Date(), FOCUS_TAGS);
    return {
      minutes: insights.todayMinutes,
      sessions: insights.todaySessions,
    };
  }, [sessions]);

  const activeLabel = intention.trim() || '保持专注';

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

  // Android 锁屏/通知栏快捷操作按钮双向同步（暂停 / 继续 / 结束）
  useEffect(() => {
    return platform.nativeFocus.subscribeTimerAction((action) => {
      const current = useFocusStore.getState().snapshot;
      if (action === 'pause' && current.status === 'running') {
        pause();
        triggerTactile('press');
      } else if (action === 'resume' && current.status === 'paused') {
        resume();
        triggerTactile('press');
      } else if (action === 'reset' && current.status !== 'idle') {
        reset();
        triggerTactile('reset');
      }
    });
  }, [pause, resume, reset]);

  // Android 锁屏实时倒计时服务与桌面小组件状态同步（按状态变更与进度分桶节流触发）
  const progressBucket = Math.floor(view.progress * 40);
  useEffect(() => {
    const latestSnapshot = useFocusStore.getState().snapshot;
    const latestView = computeTimerView(latestSnapshot, Date.now());
    const latestTime = latestView.isStopwatch
      ? formatStopwatchMs(latestView.displayMs)
      : formatTimerMs(latestView.displayMs);
    void platform.nativeFocus.syncTimerState({
      status: latestSnapshot.status,
      phaseLabel: PHASE_LABEL_MAP[latestSnapshot.phase],
      taskTitle: activeLabel,
      formattedTime: latestTime,
      isStopwatch: latestView.isStopwatch,
      remainingMs: latestView.remainingMs,
      elapsedMs: latestView.elapsedMs,
      progressPermille: Math.round(latestView.progress * 1000),
      todayMinutes: todayStats.minutes,
      todaySessions: todayStats.sessions,
      liveNotificationEnabled: notificationsEnabled,
    });
  }, [
    snapshot.status,
    snapshot.phase,
    snapshot.startedAtMs,
    snapshot.durationMs,
    snapshot.mode,
    progressBucket,
    activeLabel,
    todayStats.minutes,
    todayStats.sessions,
    notificationsEnabled,
  ]);

  // 可选专注护栏：仅在专注进行中且用户开启「温和提醒 / 严格护栏」时监测切出并返回行为
  useEffect(() => {
    const clearGuardrailTimer = () => {
      if (guardrailTimerRef.current !== null) {
        window.clearTimeout(guardrailTimerRef.current);
        guardrailTimerRef.current = null;
      }
    };

    if (
      guardrailMode === 'off' ||
      snapshot.status !== 'running' ||
      snapshot.phase !== 'focus'
    ) {
      leftAtRef.current = null;
      clearGuardrailTimer();
      return clearGuardrailTimer;
    }

    const unsub = platform.lifecycle.subscribeVisibility((isActive) => {
      const current = useFocusStore.getState().snapshot;
      if (current.status !== 'running' || current.phase !== 'focus') {
        leftAtRef.current = null;
        clearGuardrailTimer();
        return;
      }

      if (!isActive) {
        leftAtRef.current = Date.now();
        clearGuardrailTimer();
        guardrailTimerRef.current = window.setTimeout(() => {
          const latest = useFocusStore.getState().snapshot;
          if (latest.status !== 'running' || latest.phase !== 'focus') return;
          if (notificationsEnabled) {
            platform.notifications.send(
              guardrailMode === 'strict' ? '严格专注护栏提醒' : '仍在专注中',
              guardrailMode === 'strict'
                ? `切出超过 ${GUARDRAIL_STRICT_PAUSE_MS / 1000} 秒将自动暂停计时，点击立即返回 Continue。`
                : '点此回到 Continue，继续保持心流。',
            );
          }
          platform.haptics.trigger('medium');
        }, GUARDRAIL_GENTLE_DELAY_MS);
      } else {
        clearGuardrailTimer();
        const leftAt = leftAtRef.current;
        leftAtRef.current = null;
        if (leftAt === null) return;
        const awayMs = Date.now() - leftAt;
        const outcome = evaluateGuardrailReturn(guardrailMode, awayMs);
        if (outcome === 'strict_pause') {
          pause();
          platform.haptics.trigger('medium');
          pushToast('严格护栏：切出超过 10 秒已自动暂停，准备好后点击继续', 'warning');
        } else if (outcome === 'gentle_nudge') {
          platform.haptics.trigger('light');
          pushToast(`欢迎回到专注 · 刚才切出 ${Math.max(1, Math.round(awayMs / 1000))} 秒`, 'info');
        }
      }
    });

    return () => {
      clearGuardrailTimer();
      unsub();
    };
  }, [guardrailMode, snapshot.status, snapshot.phase, notificationsEnabled, pause, pushToast]);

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
        taskTitle: activeLabel,
        isRunning: snapshot.status === 'running',
      });
    }
  }, [formattedTime, snapshot.phase, snapshot.status, activeLabel]);

  // 键盘快捷键：Space / R / C / M / F / 1–4 / ↑↓ / Esc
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

      setHudAwake(true);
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
      } else if (key === 'c') {
        const nextId = useSettingsStore.getState().cycleClockFace();
        const meta = CLOCK_FACES.find((item) => item.id === nextId);
        triggerTactile('detent');
        if (meta) pushToast(`表盘已切换为「${meta.name}」`, 'info');
      } else if (key === 'f') {
        toggleZenMode();
        triggerTactile('detent');
      } else if (key === 'm') {
        triggerTactile('detent');
        void useSoundStore.getState().toggleEnabled();
      } else if (event.key === 'Escape') {
        setZenMode(false);
        setHudAwake(true);
      } else if (event.key >= '1' && event.key <= '4') {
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
    pushToast,
    reset,
    resume,
    setHudAwake,
    setZenMode,
    soundChimeEnabled,
    start,
    toggleZenMode,
  ]);

  return {
    view,
    formattedTime,
    activeLabel,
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

export function useTimerDisplay() {
  const snapshot = useFocusStore((state) => state.snapshot);
  const intention = useFocusStore((state) => state.intention);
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

  return {
    view,
    formattedTime,
    activeLabel: intention.trim() || '保持专注',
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
