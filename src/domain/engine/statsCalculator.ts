import { FOCUS_TAGS } from '@/domain/constants/presets';
import type { FocusSession, FocusTag } from '@/domain/models/focus';
import type {
  DailyMetric,
  HeatmapCell,
  InsightsSummary,
  TagStat,
} from '@/domain/models/stats';

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

function computeHeatmapLevel(minutes: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  if (minutes < 25) return 1;
  if (minutes < 60) return 2;
  if (minutes < 120) return 3;
  return 4;
}

function calculateStreaks(activeDayKeys: Set<string>, todayDate: Date): {
  currentStreak: number;
  longestStreak: number;
} {
  if (activeDayKeys.size === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  // 当前连续天数：若今天尚无记录，允许从昨天起算（保持温和鼓励语义）
  const todayKey = toLocalDateKey(todayDate);
  const yesterdayKey = toLocalDateKey(addDays(todayDate, -1));
  let currentStreak = 0;

  let cursor: Date | null = null;
  if (activeDayKeys.has(todayKey)) {
    cursor = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());
  } else if (activeDayKeys.has(yesterdayKey)) {
    cursor = addDays(todayDate, -1);
  }

  while (cursor && activeDayKeys.has(toLocalDateKey(cursor))) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // 历史最长连续天数
  const sortedKeys = Array.from(activeDayKeys).sort();
  let longestStreak = 0;
  let running = 0;
  let prevTime: number | null = null;

  for (const key of sortedKeys) {
    const [y, m, d] = key.split('-').map(Number);
    const currentMs = new Date(y, m - 1, d).getTime();
    if (prevTime !== null && Math.round((currentMs - prevTime) / 86_400_000) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevTime = currentMs;
  }

  return { currentStreak, longestStreak };
}

export function calculateInsights(
  sessions: FocusSession[],
  nowDate: Date = new Date(),
  tags: FocusTag[] = FOCUS_TAGS,
): InsightsSummary {
  const dailyMap = new Map<string, { seconds: number; sessions: number }>();
  const tagMap = new Map<string, { seconds: number; sessions: number }>();

  let totalSeconds = 0;
  let ratingSum = 0;
  let ratingCount = 0;

  for (const session of sessions) {
    const parsed = new Date(session.completedAt);
    if (Number.isNaN(parsed.getTime())) continue;

    const key = toLocalDateKey(parsed);
    const dayBucket = dailyMap.get(key) ?? { seconds: 0, sessions: 0 };
    dayBucket.seconds += session.durationSec;
    dayBucket.sessions += 1;
    dailyMap.set(key, dayBucket);

    const tagBucket = tagMap.get(session.tagId) ?? { seconds: 0, sessions: 0 };
    tagBucket.seconds += session.durationSec;
    tagBucket.sessions += 1;
    tagMap.set(session.tagId, tagBucket);

    totalSeconds += session.durationSec;
    if (typeof session.rating === 'number' && session.rating >= 1 && session.rating <= 5) {
      ratingSum += session.rating;
      ratingCount += 1;
    }
  }

  const todayKey = toLocalDateKey(nowDate);
  const todayBucket = dailyMap.get(todayKey);
  const todayMinutes = todayBucket ? Math.round(todayBucket.seconds / 60) : 0;
  const todaySessions = todayBucket ? todayBucket.sessions : 0;

  const dailySeries: DailyMetric[] = [];
  let weekSeconds = 0;
  let weekSessions = 0;

  for (let offset = -6; offset <= 0; offset += 1) {
    const date = addDays(nowDate, offset);
    const key = toLocalDateKey(date);
    const bucket = dailyMap.get(key);
    const seconds = bucket?.seconds ?? 0;
    const count = bucket?.sessions ?? 0;
    weekSeconds += seconds;
    weekSessions += count;
    dailySeries.push({
      dateKey: key,
      label: offset === 0 ? '今天' : `周${WEEKDAY_LABELS[date.getDay()]}`,
      minutes: Math.round(seconds / 60),
      sessions: count,
    });
  }

  // 12 周（84 天）专注热力图
  const heatmapCells: HeatmapCell[] = [];
  for (let offset = -83; offset <= 0; offset += 1) {
    const date = addDays(nowDate, offset);
    const key = toLocalDateKey(date);
    const bucket = dailyMap.get(key);
    const minutes = bucket ? Math.round(bucket.seconds / 60) : 0;
    heatmapCells.push({
      dateKey: key,
      minutes,
      sessions: bucket?.sessions ?? 0,
      level: computeHeatmapLevel(minutes),
    });
  }

  const activeDayKeys = new Set<string>();
  for (const [key, bucket] of dailyMap.entries()) {
    if (bucket.seconds > 0) activeDayKeys.add(key);
  }

  const { currentStreak, longestStreak } = calculateStreaks(activeDayKeys, nowDate);

  const tagStats: TagStat[] = Array.from(tagMap.entries())
    .map(([tagId, bucket]) => {
      const meta = tags.find((t) => t.id === tagId) ?? {
        id: tagId,
        name: '其他专注',
        color: '#8896ab',
      };
      const minutes = Math.round(bucket.seconds / 60);
      const percentage = totalSeconds > 0 ? Math.round((bucket.seconds / totalSeconds) * 100) : 0;
      return {
        tagId,
        name: meta.name,
        color: meta.color,
        minutes,
        sessions: bucket.sessions,
        percentage,
      };
    })
    .sort((a, b) => b.minutes - a.minutes);

  return {
    todayMinutes,
    todaySessions,
    weekMinutes: Math.round(weekSeconds / 60),
    weekSessions,
    totalMinutes: Math.round(totalSeconds / 60),
    totalSessions: sessions.length,
    currentStreak,
    longestStreak,
    averageRating: ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(1)) : null,
    dailySeries,
    heatmapCells,
    tagStats,
  };
}
