import { FOCUS_MODES } from '@/domain/constants/presets';
import type {
  DurationConfig,
  FocusModeId,
  FocusModePreset,
  TimerPhase,
  TimerSnapshot,
  TimerView,
} from '@/domain/models/focus';

const MINUTE_MS = 60_000;

export function getModePreset(mode: FocusModeId): FocusModePreset {
  return FOCUS_MODES.find((item) => item.id === mode) ?? FOCUS_MODES[0];
}

export function resolvePhaseDurationMs(
  mode: FocusModeId,
  phase: TimerPhase,
  customDurations: DurationConfig,
): number {
  const preset = getModePreset(mode);
  if (mode === 'flow' && phase === 'focus') {
    return 0;
  }

  const config: DurationConfig =
    mode === 'custom'
      ? customDurations
      : {
          focusMinutes: preset.focusMinutes || customDurations.focusMinutes,
          shortBreakMinutes: preset.shortBreakMinutes,
          longBreakMinutes: preset.longBreakMinutes,
          cyclesBeforeLongBreak: preset.cyclesBeforeLongBreak,
        };

  if (phase === 'focus') return Math.max(1, config.focusMinutes) * MINUTE_MS;
  if (phase === 'shortBreak') return Math.max(1, config.shortBreakMinutes) * MINUTE_MS;
  return Math.max(1, config.longBreakMinutes) * MINUTE_MS;
}

export function createInitialTimer(
  mode: FocusModeId,
  customDurations: DurationConfig,
  phase: TimerPhase = 'focus',
  completedFocusInCycle = 0,
): TimerSnapshot {
  return {
    mode,
    phase,
    status: 'idle',
    durationMs: resolvePhaseDurationMs(mode, phase, customDurations),
    startedAtMs: null,
    targetEndAtMs: null,
    accumulatedMs: 0,
    completedFocusInCycle,
  };
}

export function startTimer(snapshot: TimerSnapshot, nowMs: number): TimerSnapshot {
  if (snapshot.status === 'running') {
    return snapshot;
  }

  const isStopwatch = snapshot.mode === 'flow' && snapshot.phase === 'focus';
  const baseAccumulated = snapshot.status === 'paused' ? snapshot.accumulatedMs : 0;

  if (isStopwatch) {
    return {
      ...snapshot,
      status: 'running',
      startedAtMs: nowMs,
      targetEndAtMs: null,
      accumulatedMs: baseAccumulated,
    };
  }

  const remainingMs = Math.max(0, snapshot.durationMs - baseAccumulated);
  if (remainingMs === 0) {
    return {
      ...snapshot,
      status: 'completed',
      startedAtMs: null,
      targetEndAtMs: null,
      accumulatedMs: snapshot.durationMs,
    };
  }

  return {
    ...snapshot,
    status: 'running',
    startedAtMs: nowMs,
    targetEndAtMs: nowMs + remainingMs,
    accumulatedMs: baseAccumulated,
  };
}

export function pauseTimer(snapshot: TimerSnapshot, nowMs: number): TimerSnapshot {
  if (snapshot.status !== 'running' || snapshot.startedAtMs === null) {
    return snapshot;
  }

  const deltaMs = Math.max(0, nowMs - snapshot.startedAtMs);
  const nextAccumulated =
    snapshot.durationMs > 0
      ? Math.min(snapshot.durationMs, snapshot.accumulatedMs + deltaMs)
      : snapshot.accumulatedMs + deltaMs;

  return {
    ...snapshot,
    status: 'paused',
    startedAtMs: null,
    targetEndAtMs: null,
    accumulatedMs: nextAccumulated,
  };
}

export function resumeTimer(snapshot: TimerSnapshot, nowMs: number): TimerSnapshot {
  if (snapshot.status !== 'paused') {
    return snapshot;
  }
  return startTimer(snapshot, nowMs);
}

export function resetTimer(
  snapshot: TimerSnapshot,
  customDurations: DurationConfig,
): TimerSnapshot {
  return createInitialTimer(
    snapshot.mode,
    customDurations,
    snapshot.phase,
    snapshot.completedFocusInCycle,
  );
}

export function getNextPhaseTransition(
  mode: FocusModeId,
  currentPhase: TimerPhase,
  completedFocusInCycle: number,
  customDurations: DurationConfig,
): { nextPhase: TimerPhase; nextCompletedFocusInCycle: number } {
  const preset = getModePreset(mode);
  const cyclesTarget =
    mode === 'custom' ? Math.max(1, customDurations.cyclesBeforeLongBreak) : preset.cyclesBeforeLongBreak;

  if (currentPhase === 'focus') {
    const nextCount = completedFocusInCycle + 1;
    if (nextCount >= cyclesTarget) {
      return { nextPhase: 'longBreak', nextCompletedFocusInCycle: 0 };
    }
    return { nextPhase: 'shortBreak', nextCompletedFocusInCycle: nextCount };
  }

  return { nextPhase: 'focus', nextCompletedFocusInCycle: completedFocusInCycle };
}

export function skipPhase(
  snapshot: TimerSnapshot,
  customDurations: DurationConfig,
): TimerSnapshot {
  const { nextPhase, nextCompletedFocusInCycle } =
    snapshot.phase === 'focus'
      ? { nextPhase: 'shortBreak' as TimerPhase, nextCompletedFocusInCycle: snapshot.completedFocusInCycle }
      : getNextPhaseTransition(
          snapshot.mode,
          snapshot.phase,
          snapshot.completedFocusInCycle,
          customDurations,
        );

  return createInitialTimer(snapshot.mode, customDurations, nextPhase, nextCompletedFocusInCycle);
}

export function adjustIdleDuration(
  snapshot: TimerSnapshot,
  deltaMinutes: number,
): TimerSnapshot {
  if (snapshot.status !== 'idle' || (snapshot.mode === 'flow' && snapshot.phase === 'focus')) {
    return snapshot;
  }
  const minMs = MINUTE_MS;
  const maxMs = 180 * MINUTE_MS;
  const nextDurationMs = Math.min(maxMs, Math.max(minMs, snapshot.durationMs + deltaMinutes * MINUTE_MS));
  return {
    ...snapshot,
    durationMs: nextDurationMs,
  };
}

export function setIdleDurationMinutes(
  snapshot: TimerSnapshot,
  minutes: number,
): TimerSnapshot {
  if (snapshot.status !== 'idle' || (snapshot.mode === 'flow' && snapshot.phase === 'focus')) {
    return snapshot;
  }
  const clamped = Math.round(Math.min(180, Math.max(1, minutes)));
  return {
    ...snapshot,
    durationMs: clamped * MINUTE_MS,
  };
}

/**
 * 纯函数投影：依据当前墙钟时间戳计算计时器显示视图，切后台 / 息屏恢复零漂移。
 */
export function computeTimerView(snapshot: TimerSnapshot, nowMs: number): TimerView {
  const isStopwatch = snapshot.mode === 'flow' && snapshot.phase === 'focus';

  if (isStopwatch) {
    const runningDelta =
      snapshot.status === 'running' && snapshot.startedAtMs !== null
        ? Math.max(0, nowMs - snapshot.startedAtMs)
        : 0;
    const elapsedMs = snapshot.accumulatedMs + runningDelta;
    // 正计时模式下进度环每 60 分钟完成温柔循环
    const cycleMs = 60 * MINUTE_MS;
    const progress = elapsedMs === 0 ? 0 : (elapsedMs % cycleMs) / cycleMs || 1;
    return {
      displayMs: elapsedMs,
      elapsedMs,
      remainingMs: 0,
      progress,
      isStopwatch: true,
      isFinished: false,
    };
  }

  let elapsedMs = snapshot.accumulatedMs;
  if (snapshot.status === 'running' && snapshot.startedAtMs !== null) {
    if (snapshot.targetEndAtMs !== null) {
      const remainingFromTarget = Math.max(0, snapshot.targetEndAtMs - nowMs);
      elapsedMs = Math.min(snapshot.durationMs, Math.max(0, snapshot.durationMs - remainingFromTarget));
    } else {
      elapsedMs = Math.min(
        snapshot.durationMs,
        snapshot.accumulatedMs + Math.max(0, nowMs - snapshot.startedAtMs),
      );
    }
  } else if (snapshot.status === 'completed') {
    elapsedMs = snapshot.durationMs;
  }

  const remainingMs = Math.max(0, snapshot.durationMs - elapsedMs);
  const progress =
    snapshot.durationMs > 0 ? Math.min(1, Math.max(0, elapsedMs / snapshot.durationMs)) : 0;
  const isFinished =
    snapshot.status === 'running' &&
    snapshot.targetEndAtMs !== null &&
    nowMs >= snapshot.targetEndAtMs;

  return {
    displayMs: remainingMs,
    elapsedMs,
    remainingMs,
    progress,
    isStopwatch: false,
    isFinished,
  };
}
