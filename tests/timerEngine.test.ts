import { describe, expect, it } from 'vitest';
import {
  adjustIdleDuration,
  computeTimerView,
  createInitialTimer,
  getNextPhaseTransition,
  pauseTimer,
  resumeTimer,
  setIdleDurationMinutes,
  skipPhase,
  startTimer,
} from '@/domain/engine/timerEngine';
import type { DurationConfig } from '@/domain/models/focus';
import { formatFocusDisplayMs } from '@/shared/utils/time';

const customConfig: DurationConfig = {
  focusMinutes: 30,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
};

describe('timerEngine — 零漂移状态机', () => {
  it('倒计时开始后切后台 15 分钟恢复仍精确无漂移', () => {
    const t0 = 1_700_000_000_000;
    const initial = createInitialTimer('pomodoro', customConfig);
    const running = startTimer(initial, t0);

    const viewAfter15m = computeTimerView(running, t0 + 15 * 60_000);
    expect(viewAfter15m.remainingMs).toBe(10 * 60_000);
    expect(viewAfter15m.elapsedMs).toBe(15 * 60_000);
    expect(viewAfter15m.progress).toBeCloseTo(0.6, 5);
    expect(viewAfter15m.isFinished).toBe(false);

    const viewFinished = computeTimerView(running, t0 + 25 * 60_000);
    expect(viewFinished.remainingMs).toBe(0);
    expect(viewFinished.progress).toBe(1);
    expect(viewFinished.isFinished).toBe(true);
  });

  it('暂停与继续能够准确累计已专注时长', () => {
    const t0 = 1_700_000_000_000;
    const running = startTimer(createInitialTimer('pomodoro', customConfig), t0);
    const paused = pauseTimer(running, t0 + 6 * 60_000);
    expect(paused.status).toBe('paused');
    expect(paused.accumulatedMs).toBe(6 * 60_000);

    // 暂停挂起 10 分钟不应消耗倒计时
    const pausedView = computeTimerView(paused, t0 + 16 * 60_000);
    expect(pausedView.remainingMs).toBe(19 * 60_000);

    // 继续后 4 分钟，总耗时 10 分钟，剩余 15 分钟
    const resumed = resumeTimer(paused, t0 + 16 * 60_000);
    const afterResume = computeTimerView(resumed, t0 + 20 * 60_000);
    expect(afterResume.remainingMs).toBe(15 * 60_000);
    expect(afterResume.elapsedMs).toBe(10 * 60_000);
  });

  it('长休周期转换正确计算 shortBreak 与 longBreak', () => {
    expect(getNextPhaseTransition('pomodoro', 'focus', 0, customConfig)).toEqual({
      nextPhase: 'shortBreak',
      nextCompletedFocusInCycle: 1,
    });
    expect(getNextPhaseTransition('pomodoro', 'focus', 3, customConfig)).toEqual({
      nextPhase: 'longBreak',
      nextCompletedFocusInCycle: 0,
    });
    expect(getNextPhaseTransition('pomodoro', 'longBreak', 0, customConfig)).toEqual({
      nextPhase: 'focus',
      nextCompletedFocusInCycle: 0,
    });
  });

  it('心流正计时模式支持无上限累计且不会自动结束', () => {
    const t0 = 1_700_000_000_000;
    const flow = startTimer(createInitialTimer('flow', customConfig), t0);
    const view = computeTimerView(flow, t0 + 75 * 60_000);
    expect(view.isStopwatch).toBe(true);
    expect(view.isFinished).toBe(false);
    expect(view.displayMs).toBe(75 * 60_000);
    expect(view.progress).toBeCloseTo(0.25, 4);
  });

  it('空闲状态允许微调时长且跳过阶段能切换到休息', () => {
    const initial = createInitialTimer('pomodoro', customConfig);
    const adjusted = adjustIdleDuration(initial, 10);
    expect(adjusted.durationMs).toBe(35 * 60_000);

    const exact = setIdleDurationMinutes(initial, 42);
    expect(exact.durationMs).toBe(42 * 60_000);
    expect(setIdleDurationMinutes(initial, 0).durationMs).toBe(1 * 60_000);
    expect(setIdleDurationMinutes(initial, 999).durationMs).toBe(180 * 60_000);

    const running = startTimer(initial, 1_700_000_000_000);
    expect(setIdleDurationMinutes(running, 10).durationMs).toBe(25 * 60_000);

    const skipped = skipPhase(initial, customConfig);
    expect(skipped.phase).toBe('shortBreak');
    expect(skipped.durationMs).toBe(5 * 60_000);
  });

  it('专注显示在 60 秒内展示分秒，达到 60 秒后切换为时:分', () => {
    // 正向计时（stopwatch）
    expect(formatFocusDisplayMs(0, true)).toBe('00:00');
    expect(formatFocusDisplayMs(1_000, true)).toBe('00:01');
    expect(formatFocusDisplayMs(59_999, true)).toBe('00:59');
    expect(formatFocusDisplayMs(60_000, true)).toBe('00:01');
    expect(formatFocusDisplayMs(119_999, true)).toBe('00:01');
    expect(formatFocusDisplayMs(120_000, true)).toBe('00:02');
    expect(formatFocusDisplayMs(3_599_000, true)).toBe('00:59');
    expect(formatFocusDisplayMs(3_600_000, true)).toBe('01:00');
    expect(formatFocusDisplayMs(5_700_000, true)).toBe('01:35');

    // 倒计时（countdown）
    expect(formatFocusDisplayMs(0, false)).toBe('00:00');
    expect(formatFocusDisplayMs(1_000, false)).toBe('00:01');
    expect(formatFocusDisplayMs(59_000, false)).toBe('00:59');
    expect(formatFocusDisplayMs(60_000, false)).toBe('00:01');
    expect(formatFocusDisplayMs(1_500_000, false)).toBe('00:25');
    expect(formatFocusDisplayMs(3_600_000, false)).toBe('01:00');
    expect(formatFocusDisplayMs(5_400_000, false)).toBe('01:30');
  });
});
