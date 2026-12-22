import type { ClockFaceId, FocusModePreset, FocusTag, ThemeId } from '@/domain/models/focus';
import type { SoundChannelMeta, SoundLevels, SoundPreset } from '@/domain/models/soundscape';

export const FOCUS_MODES: FocusModePreset[] = [
  {
    id: 'pomodoro',
    label: '经典番茄',
    shortLabel: '25m',
    description: '25 分钟专注，5 分钟短休。',
    isStopwatch: false,
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    cyclesBeforeLongBreak: 4,
  },
  {
    id: 'deep',
    label: '深度工作',
    shortLabel: '50m',
    description: '面向复杂思考的长时段沉浸窗口。',
    isStopwatch: false,
    focusMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 20,
    cyclesBeforeLongBreak: 3,
  },
  {
    id: 'flow',
    label: '心流正计时',
    shortLabel: '正计时',
    description: '不设上限，记录实际投入时长。',
    isStopwatch: true,
    focusMinutes: 0,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    cyclesBeforeLongBreak: 4,
  },
  {
    id: 'custom',
    label: '自定义',
    shortLabel: '自定义',
    description: '按自己的节奏设定时长与周期。',
    isStopwatch: false,
    focusMinutes: 35,
    shortBreakMinutes: 7,
    longBreakMinutes: 18,
    cyclesBeforeLongBreak: 4,
  },
];

export const FOCUS_TAGS: FocusTag[] = [
  { id: 'coding', name: '深度研发', color: '#D96B43' },
  { id: 'learning', name: '学习阅读', color: '#5C86B8' },
  { id: 'writing', name: '写作思考', color: '#5B9A79' },
  { id: 'design', name: '设计创作', color: '#C9933E' },
  { id: 'planning', name: '日常规划', color: '#9B72A8' },
];

export const SOUND_CHANNELS: SoundChannelMeta[] = [
  { id: 'rain', name: '雨夜细语', subtitle: '粉噪滤波细雨', defaultVolume: 0.45 },
  { id: 'wind', name: '林间微风', subtitle: '低频扫频风声', defaultVolume: 0 },
  { id: 'ocean', name: '海岸潮汐', subtitle: '周期性海浪声', defaultVolume: 0 },
  { id: 'brownNoise', name: '暖调底噪', subtitle: '屏蔽人声干扰', defaultVolume: 0.3 },
  { id: 'fireplace', name: '炉火轻响', subtitle: '暖底与偶发噼啪', defaultVolume: 0 },
  { id: 'binaural', name: 'Alpha 节拍', subtitle: '10Hz 双耳频差', defaultVolume: 0.12 },
];

export const DEFAULT_SOUND_LEVELS: SoundLevels = {
  rain: 0.45,
  wind: 0,
  ocean: 0,
  brownNoise: 0.3,
  fireplace: 0,
  binaural: 0.12,
};

export const SOUND_PRESETS: SoundPreset[] = [
  {
    id: 'night-code',
    name: '深夜代码',
    description: '细雨 · 暖噪 · 轻节拍',
    levels: {
      rain: 0.48,
      wind: 0.08,
      ocean: 0,
      brownNoise: 0.34,
      fireplace: 0,
      binaural: 0.16,
    },
  },
  {
    id: 'rainy-reading',
    name: '雨窗阅读',
    description: '窗雨 · 炉火 · 微风',
    levels: {
      rain: 0.56,
      wind: 0.14,
      ocean: 0,
      brownNoise: 0.12,
      fireplace: 0.42,
      binaural: 0,
    },
  },
  {
    id: 'forest-calm',
    name: '远山潮声',
    description: '林风 · 潮汐 · 轻节拍',
    levels: {
      rain: 0,
      wind: 0.46,
      ocean: 0.48,
      brownNoise: 0.16,
      fireplace: 0,
      binaural: 0.14,
    },
  },
];

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  english: string;
  description: string;
  surface: string;
  card: string;
  ink: string;
  accent: string;
  accentBreak: string;
  themeColor: string;
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'obsidian',
    name: '墨石',
    english: 'Graphite',
    description: '暖炭黑哑光，搭配焦橙仪器指针',
    surface: '#111110',
    card: '#181816',
    ink: '#F2EFE9',
    accent: '#E55B34',
    accentBreak: '#5CA07B',
    themeColor: '#111110',
  },
  {
    id: 'paper',
    name: '素纸',
    english: 'Alabaster',
    description: '棉纸米白与朱砂色，适合日间书写',
    surface: '#F4F1EA',
    card: '#FCFBF8',
    ink: '#1C1B18',
    accent: '#C94622',
    accentBreak: '#2E7858',
    themeColor: '#F4F1EA',
  },
  {
    id: 'forest',
    name: '松烟',
    english: 'Moss',
    description: '桧木墨绿配暖赭金，沉静低噪',
    surface: '#0E1311',
    card: '#151C19',
    ink: '#ECEFE9',
    accent: '#D69B4A',
    accentBreak: '#63B08D',
    themeColor: '#0E1311',
  },
];

export interface BreathingPattern {
  id: string;
  name: string;
  description: string;
  phases: Array<{ label: string; seconds: number; scale: number }>;
}

export const BREATHING_PATTERNS: BreathingPattern[] = [
  {
    id: 'box',
    name: '方块 4-4-4-4',
    description: '匀长四拍，适合开始前收拢注意力。',
    phases: [
      { label: '吸气', seconds: 4, scale: 1.32 },
      { label: '屏息', seconds: 4, scale: 1.32 },
      { label: '呼气', seconds: 4, scale: 0.78 },
      { label: '停顿', seconds: 4, scale: 0.78 },
    ],
  },
  {
    id: 'relax',
    name: '舒缓 4-7-8',
    description: '拉长呼气节奏，适合休息时降压。',
    phases: [
      { label: '轻吸', seconds: 4, scale: 1.32 },
      { label: '保持', seconds: 7, scale: 1.32 },
      { label: '慢呼', seconds: 8, scale: 0.76 },
    ],
  },
];

export interface ClockFaceMeta {
  id: ClockFaceId;
  name: string;
  english: string;
  description: string;
  supportsDialDrag: boolean;
}

export const CLOCK_FACES: ClockFaceMeta[] = [
  {
    id: 'chronograph',
    name: '精密刻度',
    english: 'Chrono',
    description: '60 根径向表盘刻度，支持外环旋转拨动调时。',
    supportsDialDrag: true,
  },
  {
    id: 'flip',
    name: '机械翻页',
    english: 'Split-Flap',
    description: '经典双翻页数字卡片，带中缝铰链与 3D 翻落动效。',
    supportsDialDrag: false,
  },
  {
    id: 'bauhaus',
    name: '指针时间盘',
    english: 'Bauhaus',
    description: '扇形余量色块搭配模拟指针，直观感知时间流逝。',
    supportsDialDrag: true,
  },
  {
    id: 'editorial',
    name: '极简巨幕',
    english: 'Editorial',
    description: '瑞士平面排版大号数字与水平标尺，无多余装饰。',
    supportsDialDrag: false,
  },
  {
    id: 'dotmatrix',
    name: '点阵仪表',
    english: 'Matrix',
    description: '5×7 精密像素点阵视窗与分段电平进度条。',
    supportsDialDrag: false,
  },
  {
    id: 'vessel',
    name: '刻度容器',
    english: 'Vessel',
    description: '立式玻璃刻度槽与平缓升降液位，具象呈现余量。',
    supportsDialDrag: false,
  },
];

export const MIN_RECORDABLE_FOCUS_SECONDS = 15;
