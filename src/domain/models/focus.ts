export type FocusModeId = 'pomodoro' | 'deep' | 'flow' | 'custom';

export type TimerPhase = 'focus' | 'shortBreak' | 'longBreak';

export type TimerStatus = 'idle' | 'running' | 'paused' | 'completed';

export type ThemeId = 'obsidian' | 'forest' | 'paper';

export type AmbientBackdropMode = 'off' | 'subtle' | 'immersive';

export type AmbientStyleId = 'glow';

/** 背景来源：流动效果或与当前声景匹配的实景视频 */
export type AmbientSourceId = 'flow' | 'video';

/** 专注护栏模式：关闭 / 切出温和提醒 / 切出超时自动暂停 */
export type FocusGuardrailMode = 'off' | 'gentle' | 'strict';

/** 全局界面材质风格：默认哑光 / 液态玻璃 */
export type SurfaceStyleId = 'default' | 'glass';

/** 交互微音效与钟磬提示音风格 */
export type SoundProfileId = 'crystal' | 'mechanical' | 'zen';

/** 导航栏布局位置 */
export type NavPosition = 'auto' | 'bottom' | 'left' | 'top';

/** 专注主页舞台构图模式 */
export type FocusStageLayout = 'minimal' | 'split';

/** 主题宝石强调色预设 */
export type AccentPresetId = 'vermilion' | 'ocean' | 'emerald' | 'iris' | 'amber' | 'rose';

/** 专注底部胶囊 Dock 可自选与排序的工具按钮 */
export type DockItemId = 'sound' | 'clock' | 'breathe' | 'setup' | 'layout' | 'zen' | 'pip';

export type ClockFaceId =
  | 'chronograph'
  | 'flip'
  | 'bauhaus'
  | 'editorial'
  | 'dotmatrix'
  | 'vessel'
  | 'standby';

export interface FocusModePreset {
  id: FocusModeId;
  label: string;
  shortLabel: string;
  description: string;
  isStopwatch: boolean;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
}

export interface FocusTag {
  id: string;
  name: string;
  color: string;
}

export interface DurationConfig {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
}

export interface TimerSnapshot {
  mode: FocusModeId;
  phase: TimerPhase;
  status: TimerStatus;
  /** 目标倒计时时长（毫秒）；正计时（flow）模式下为 0 */
  durationMs: number;
  /** 当前运行段起始的墙钟时间戳（Date.now()） */
  startedAtMs: number | null;
  /** 倒计时预期结束的墙钟时间戳（Date.now()） */
  targetEndAtMs: number | null;
  /** 暂停前已累计的有效时长（毫秒） */
  accumulatedMs: number;
  /** 当前长休周期内已完成的专注轮次 */
  completedFocusInCycle: number;
}

export interface TimerView {
  displayMs: number;
  elapsedMs: number;
  remainingMs: number;
  progress: number;
  isStopwatch: boolean;
  isFinished: boolean;
}

export interface FocusSession {
  id: string;
  mode: FocusModeId;
  phase: 'focus';
  tagId: string;
  intention?: string | null;
  /** 兼容旧版导出记录的可选字段 */
  taskId?: string | null;
  taskTitle?: string | null;
  durationSec: number;
  startedAt: string;
  completedAt: string;
  /** 专注质量评分 1~5 */
  rating?: number;
  note?: string;
}

export interface PendingSessionReview {
  mode: FocusModeId;
  tagId: string;
  intention: string | null;
  durationSec: number;
  startedAt: string;
  completedAt: string;
  nextPhase: TimerPhase;
  nextCompletedFocusInCycle: number;
}
