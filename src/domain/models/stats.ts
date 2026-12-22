export interface DailyMetric {
  dateKey: string;
  label: string;
  minutes: number;
  sessions: number;
}

export interface HeatmapCell {
  dateKey: string;
  minutes: number;
  sessions: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface TagStat {
  tagId: string;
  name: string;
  color: string;
  minutes: number;
  sessions: number;
  percentage: number;
}

export interface InsightsSummary {
  todayMinutes: number;
  todaySessions: number;
  weekMinutes: number;
  weekSessions: number;
  totalMinutes: number;
  totalSessions: number;
  currentStreak: number;
  longestStreak: number;
  averageRating: number | null;
  dailySeries: DailyMetric[];
  heatmapCells: HeatmapCell[];
  tagStats: TagStat[];
}
