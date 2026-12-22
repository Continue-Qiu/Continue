import { describe, expect, it } from 'vitest';
import { calculateInsights } from '@/domain/engine/statsCalculator';
import type { FocusSession } from '@/domain/models/focus';

function makeSession(
  id: string,
  date: Date,
  durationMin: number,
  tagId = 'coding',
  rating = 5,
): FocusSession {
  const started = new Date(date.getTime() - durationMin * 60_000);
  return {
    id,
    mode: 'pomodoro',
    phase: 'focus',
    tagId,
    taskId: null,
    taskTitle: '测试专注',
    durationSec: durationMin * 60,
    startedAt: started.toISOString(),
    completedAt: date.toISOString(),
    rating,
  };
}

describe('statsCalculator — 洞察聚合与连续天数', () => {
  it('正确计算今日时长、本周总量、标签占比与连续天数', () => {
    const now = new Date(2026, 11, 22, 15, 0, 0);
    const sessions: FocusSession[] = [
      makeSession('1', new Date(2026, 11, 22, 10, 0), 50, 'coding', 5),
      makeSession('2', new Date(2026, 11, 22, 14, 0), 25, 'writing', 4),
      makeSession('3', new Date(2026, 11, 21, 11, 0), 25, 'coding', 4),
      makeSession('4', new Date(2026, 11, 20, 9, 0), 50, 'coding', 5),
      // 间隔一天，用于验证最长连续天数 vs 当前连续天数
      makeSession('5', new Date(2026, 11, 18, 9, 0), 25, 'learning', 3),
    ];

    const summary = calculateInsights(sessions, now);
    expect(summary.todayMinutes).toBe(75);
    expect(summary.todaySessions).toBe(2);
    expect(summary.weekMinutes).toBe(175);
    expect(summary.totalSessions).toBe(5);
    expect(summary.currentStreak).toBe(3);
    expect(summary.longestStreak).toBe(3);
    expect(summary.averageRating).toBe(4.2);
    expect(summary.dailySeries).toHaveLength(7);
    expect(summary.heatmapCells).toHaveLength(84);
    expect(summary.tagStats[0].tagId).toBe('coding');
    expect(summary.tagStats[0].minutes).toBe(125);
  });

  it('空记录返回安全的零值结构', () => {
    const summary = calculateInsights([], new Date(2026, 11, 22, 12, 0));
    expect(summary.todayMinutes).toBe(0);
    expect(summary.currentStreak).toBe(0);
    expect(summary.averageRating).toBeNull();
    expect(summary.dailySeries).toHaveLength(7);
    expect(summary.heatmapCells).toHaveLength(84);
  });
});
