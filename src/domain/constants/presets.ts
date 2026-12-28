import type {
  AccentPresetId,
  ClockFaceId,
  DockItemId,
  FocusModePreset,
  FocusTag,
  SoundProfileId,
  ThemeId,
} from '@/domain/models/focus';
import type { SoundChannelMeta, SoundLevels, SoundPreset } from '@/domain/models/soundscape';

export const FOCUS_MODES: FocusModePreset[] = [
  {
    id: 'flow',
    label: '正向计时',
    shortLabel: '正向',
    description: '默认从 00:00 正向累计，不设上限，随时结束并记录投入。',
    isStopwatch: true,
    focusMinutes: 0,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    cyclesBeforeLongBreak: 4,
  },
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
  { id: 'mindful', name: '冥想放空', color: '#9B72A8' },
];

export const SOUND_CHANNELS: SoundChannelMeta[] = [
  { id: 'rain', name: '檐下雨幕', subtitle: '立体声粉噪细雨与微滴', defaultVolume: 0.5 },
  { id: 'thunder', name: '远雷低鸣', subtitle: '低频隆隆远雷缓慢起伏', defaultVolume: 0.18 },
  { id: 'forest', name: '松林晚风', subtitle: '双声道异步扫频树林风声', defaultVolume: 0 },
  { id: 'ocean', name: '海岸潮汐', subtitle: '非对称涨退立体声海浪', defaultVolume: 0 },
  { id: 'fireplace', name: '炉火围炉', subtitle: '炉膛暖轰鸣与木柴噼啪', defaultVolume: 0 },
  { id: 'cafe', name: '午后咖啡', subtitle: '柔和人声暖底与偶发瓷响', defaultVolume: 0 },
  { id: 'train', name: '夜间列车', subtitle: '规律双拍铁轨与窗外风噪', defaultVolume: 0 },
  { id: 'stream', name: '山涧溪流', subtitle: '双路流动带通清澈水声', defaultVolume: 0 },
  { id: 'brownNoise', name: '深度暖噪', subtitle: '丝滑棕噪屏蔽外界人声', defaultVolume: 0.28 },
  { id: 'binaural', name: '心流谐振', subtitle: '10Hz Alpha 泛音与双耳拍', defaultVolume: 0.14 },
];

export const EMPTY_SOUND_LEVELS: SoundLevels = {
  rain: 0,
  thunder: 0,
  forest: 0,
  ocean: 0,
  fireplace: 0,
  cafe: 0,
  train: 0,
  stream: 0,
  brownNoise: 0,
  binaural: 0,
};

export const DEFAULT_SOUND_LEVELS: SoundLevels = {
  ...EMPTY_SOUND_LEVELS,
  rain: 0.5,
  thunder: 0.18,
  brownNoise: 0.28,
  binaural: 0.14,
};

export const SOUND_PRESETS: SoundPreset[] = [
  {
    id: 'rainy-study',
    name: '雨夜书房',
    english: 'Rainy Study',
    description: '细雨打檐 · 远雷轻响 · 暖噪',
    palette: {
      dark: ['#1e3a52', '#172536', '#3d4d63'],
      light: ['#b8cede', '#d9e3ec', '#c5cad3'],
      tempo: 'slow',
    },
    levels: {
      ...EMPTY_SOUND_LEVELS,
      rain: 0.54,
      thunder: 0.2,
      brownNoise: 0.26,
      binaural: 0.12,
    },
  },
  {
    id: 'winter-hearth',
    name: '冬夜壁炉',
    english: 'Winter Hearth',
    description: '炉火噼啪 · 窗外细雨 · 暖底',
    palette: {
      dark: ['#5e311d', '#2b1b16', '#8a4c2a'],
      light: ['#edd1be', '#f3e4d7', '#d8b79e'],
      tempo: 'flicker',
    },
    levels: {
      ...EMPTY_SOUND_LEVELS,
      fireplace: 0.62,
      rain: 0.24,
      brownNoise: 0.2,
    },
  },
  {
    id: 'pine-mist',
    name: '松林晨雾',
    english: 'Pine Mist',
    description: '林间晚风 · 清澈山溪 · 泛音',
    palette: {
      dark: ['#1c3d34', '#162925', '#3e5e4f'],
      light: ['#c3dcd2', '#dfeae4', '#b7ccc0'],
      tempo: 'slow',
    },
    levels: {
      ...EMPTY_SOUND_LEVELS,
      forest: 0.52,
      stream: 0.42,
      binaural: 0.1,
    },
  },
  {
    id: 'deep-tide',
    name: '深海潮汐',
    english: 'Deep Tide',
    description: '非对称海浪 · 远方海风 · 棕噪',
    palette: {
      dark: ['#133b4a', '#102430', '#2c5a68'],
      light: ['#b6d8e0', '#d6e9ec', '#b3cdd5'],
      tempo: 'tide',
    },
    levels: {
      ...EMPTY_SOUND_LEVELS,
      ocean: 0.62,
      forest: 0.18,
      brownNoise: 0.16,
    },
  },
  {
    id: 'afternoon-cafe',
    name: '午后咖啡馆',
    english: 'Warm Cafe',
    description: '柔和低语 · 窗外微雨 · 炉暖',
    palette: {
      dark: ['#4d3826', '#261e18', '#75563b'],
      light: ['#e9dac7', '#f1e8dc', '#d4be9f'],
      tempo: 'slow',
    },
    levels: {
      ...EMPTY_SOUND_LEVELS,
      cafe: 0.56,
      rain: 0.18,
      fireplace: 0.16,
    },
  },
  {
    id: 'midnight-train',
    name: '午夜列车',
    english: 'Night Train',
    description: '双拍铁轨 · 平稳风噪 · 细雨',
    palette: {
      dark: ['#26293d', '#161822', '#4c465e'],
      light: ['#cdcde0', '#e2e2ec', '#c3bdd4'],
      tempo: 'glide',
    },
    levels: {
      ...EMPTY_SOUND_LEVELS,
      train: 0.58,
      rain: 0.22,
      brownNoise: 0.24,
    },
  },
  {
    id: 'orbit-flow',
    name: '星轨心流',
    english: 'Orbit Flow',
    description: 'Alpha 谐振 · 丝滑棕噪',
    palette: {
      dark: ['#312442', '#171522', '#523c54'],
      light: ['#d9cde3', '#eae3ee', '#ccb8c9'],
      tempo: 'tide',
    },
    levels: {
      ...EMPTY_SOUND_LEVELS,
      binaural: 0.42,
      brownNoise: 0.36,
      forest: 0.12,
    },
  },
  {
    id: 'pure-silence',
    name: '纯粹静音',
    english: 'Silence',
    description: '无声留白 · 仅保留柔和呼吸光场',
    palette: {
      dark: ['#2c2823', '#191816', '#3f3830'],
      light: ['#e7e1d6', '#f2eee6', '#d8d0c3'],
      tempo: 'slow',
    },
    levels: { ...EMPTY_SOUND_LEVELS },
    isSilent: true,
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
  {
    id: 'standby',
    name: '待机巨幕',
    english: 'StandBy',
    description: 'iOS 待机风格圆润超大数字，竖屏双行叠排、横屏铺满视觉中心。',
    supportsDialDrag: false,
  },
];

export const MIN_RECORDABLE_FOCUS_SECONDS = 15;

export interface AccentPresetMeta {
  id: AccentPresetId;
  name: string;
  dark: string;
  darkHover: string;
  light: string;
  lightHover: string;
  ink: string;
}

export const ACCENT_PRESETS: AccentPresetMeta[] = [
  {
    id: 'vermilion',
    name: '朱砂',
    dark: '#E55B34',
    darkHover: '#F06B45',
    light: '#C94622',
    lightHover: '#B53C1A',
    ink: '#FAF7F2',
  },
  {
    id: 'ocean',
    name: '海盐青',
    dark: '#2E98C4',
    darkHover: '#3DA9D6',
    light: '#1E789E',
    lightHover: '#176587',
    ink: '#FAF7F2',
  },
  {
    id: 'emerald',
    name: '松石绿',
    dark: '#38A67D',
    darkHover: '#46B88E',
    light: '#247D5B',
    lightHover: '#1D684B',
    ink: '#FAF7F2',
  },
  {
    id: 'iris',
    name: '极光紫',
    dark: '#8B64E8',
    darkHover: '#9B77F2',
    light: '#6B45C7',
    lightHover: '#5A37B0',
    ink: '#FAF7F2',
  },
  {
    id: 'amber',
    name: '琥珀金',
    dark: '#D89634',
    darkHover: '#E4A446',
    light: '#B5761A',
    lightHover: '#9B6313',
    ink: '#15130E',
  },
  {
    id: 'rose',
    name: '暮云粉',
    dark: '#D95B7A',
    darkHover: '#E56C8A',
    light: '#B83E5D',
    lightHover: '#A1324E',
    ink: '#FAF7F2',
  },
];

export interface SoundProfileMeta {
  id: SoundProfileId;
  name: string;
  english: string;
  description: string;
}

export const SOUND_PROFILES: SoundProfileMeta[] = [
  {
    id: 'crystal',
    name: '液态琉璃',
    english: 'Liquid Crystal',
    description: '清透玻璃水滴泛音与水晶颂钵立体声谐振',
  },
  {
    id: 'mechanical',
    name: '精密机械',
    english: 'Horology',
    description: '腕表擒纵棘轮微响与暖音钟琴和弦',
  },
  {
    id: 'zen',
    name: '木鱼颂钵',
    english: 'Zen Bowl',
    description: '温润紫檀木轻叩与藏式铜钵自然拍频余韵',
  },
];

export interface DockItemMeta {
  id: DockItemId;
  label: string;
  description: string;
}

export const DOCK_ITEM_CATALOG: DockItemMeta[] = [
  { id: 'sound', label: '声景', description: '打开声景轮盘，滑动选择专注场景' },
  { id: 'clock', label: '表盘', description: '7 款工业与待机巨幕钟表样式速切' },
  { id: 'breathe', label: '呼吸', description: '方块 4-4-4-4 与 4-7-8 呼吸引导' },
  { id: 'setup', label: '专注设定', description: '切换番茄/正计时模式、分类与意图' },
  { id: 'layout', label: '布局工坊', description: '自定义导航位置、玻璃通透度与表盘缩放' },
  { id: 'zen', label: '纯粹沉浸', description: '一键隐藏全部外围控件进入无扰状态' },
  { id: 'pip', label: '悬浮小窗', description: '桌面浏览器置顶迷你计时小窗' },
];

export const DEFAULT_DOCK_ITEMS: DockItemId[] = ['sound', 'clock', 'breathe', 'setup', 'layout'];
