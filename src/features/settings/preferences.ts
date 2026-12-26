export const UI_FONTS = {
  default: {
    label: '应用默认',
    stack: 'Inter, "SF Pro Text", -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  },
  sans: {
    label: '现代黑体',
    stack: '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", "Roboto", system-ui, sans-serif',
  },
  serif: {
    label: '雅致宋体',
    stack: '"Songti SC", "Noto Serif CJK SC", "Noto Serif SC", SimSun, Georgia, serif',
  },
  kai: {
    label: '书写楷体',
    stack: '"Kaiti SC", KaiTi, STKaiti, "Noto Serif CJK SC", "Noto Serif SC", cursive, serif',
  },
  mono: {
    label: '等宽字体',
    stack: 'ui-monospace, SFMono-Regular, "JetBrains Mono", Consolas, Menlo, monospace',
  },
} as const;

export type FontFamilyId = keyof typeof UI_FONTS;

export function sanitizeFontFamily(input: unknown, fallback: FontFamilyId): FontFamilyId {
  return typeof input === 'string' && Object.hasOwn(UI_FONTS, input)
    ? (input as FontFamilyId)
    : fallback;
}

export const EXPERIENCE_PRESETS = [
  { id: 'minimal', label: '极简', description: '仅保留表盘与主要操作，收起专注辅助控件。' },
  { id: 'standby', label: '待机巨幕', description: '沉浸流光背景搭配 StandBy 超大数字时钟。' },
  { id: 'default', label: '默认', description: '恢复标准导航、舞台布局与快捷操作。' },
  { id: 'custom', label: '自定义', description: '保留你在布局工坊调整的布局与玻璃质感。' },
] as const;

export type ExperiencePresetId = (typeof EXPERIENCE_PRESETS)[number]['id'];

/** 待机巨幕数字样式：仅作用于 StandBy 超大时间数字，独立于全局界面字体。 */
export const STANDBY_DIGIT_STYLES = [
  { id: 'rounded', label: '圆润', description: '经典待机' },
  { id: 'thin', label: '纤薄', description: '轻盈细线' },
  { id: 'serif', label: '衬线', description: '书卷气息' },
  { id: 'mono', label: '等宽', description: '数码仪器' },
] as const;

export type ClockDigitStyleId = (typeof STANDBY_DIGIT_STYLES)[number]['id'];

export function sanitizeClockDigitStyle(
  input: unknown,
  fallback: ClockDigitStyleId,
): ClockDigitStyleId {
  return typeof input === 'string' && STANDBY_DIGIT_STYLES.some((item) => item.id === input)
    ? (input as ClockDigitStyleId)
    : fallback;
}

/** 待机巨幕数字颜色：可选跟随主题、成对的主题色，或完全自定义的十六进制颜色。 */
export const CLOCK_DIGIT_COLORS = [
  { id: 'theme', label: '随主题', dark: null, light: null },
  { id: 'ivory', label: '暖瓷', dark: '#FFF1DA', light: '#4B321D' },
  { id: 'amber', label: '琥珀金', dark: '#FFD084', light: '#8B4B0A' },
  { id: 'coral', label: '珊瑚橘', dark: '#FF9D82', light: '#A53D2C' },
  { id: 'sky', label: '澄空蓝', dark: '#9CD8FF', light: '#155F85' },
  { id: 'mint', label: '青瓷绿', dark: '#9BE3C2', light: '#14644D' },
  { id: 'lilac', label: '雾紫', dark: '#D4BEFF', light: '#5D3B9D' },
] as const;

export type ClockDigitColorId = (typeof CLOCK_DIGIT_COLORS)[number]['id'] | 'custom';

export const CLOCK_DIGIT_CUSTOM_COLOR_DEFAULT = '#E7B46A';

export function sanitizeClockDigitColor(
  input: unknown,
  fallback: ClockDigitColorId,
): ClockDigitColorId {
  return input === 'custom' ||
    (typeof input === 'string' && CLOCK_DIGIT_COLORS.some((item) => item.id === input))
    ? (input as ClockDigitColorId)
    : fallback;
}

export function sanitizeClockHexColor(input: unknown, fallback: string): string {
  return typeof input === 'string' && /^#[0-9a-f]{6}$/i.test(input)
    ? input.toLowerCase()
    : fallback;
}

export function resolveClockDigitColor(
  choice: ClockDigitColorId,
  customColor: string,
  theme: ThemeId,
): string | null {
  if (choice === 'theme') return null;
  if (choice === 'custom') {
    return sanitizeClockHexColor(customColor, CLOCK_DIGIT_CUSTOM_COLOR_DEFAULT);
  }
  const preset = CLOCK_DIGIT_COLORS.find((item) => item.id === choice);
  if (!preset || preset.id === 'theme') return null;
  return theme === 'paper' ? preset.light : preset.dark;
}

/** 主页背景流速倍率：1.0× 保持当前默认观感。 */
export const AMBIENT_SPEED_MIN = 0.5;
export const AMBIENT_SPEED_MAX = 2;
export const AMBIENT_SPEED_DEFAULT = 1;
export const AMBIENT_SPEED_STEP = 0.05;

export function sanitizeAmbientSpeed(input: unknown, fallback: number): number {
  if (typeof input !== 'number' || !Number.isFinite(input)) return fallback;
  return Math.round(Math.min(AMBIENT_SPEED_MAX, Math.max(AMBIENT_SPEED_MIN, input)) * 100) / 100;
}

/** 时钟数字大小倍率：作用于全部 7 款表盘的时间读数尺寸。 */
export const CLOCK_DIGIT_SCALE_MIN = 0.65;
export const CLOCK_DIGIT_SCALE_MAX = 1.45;
export const CLOCK_DIGIT_SCALE_DEFAULT = 1;
export const CLOCK_DIGIT_SCALE_STEP = 0.01;

export const CLOCK_DIGIT_SIZE_PRESETS = [
  { id: 'compact', label: '纤小', scale: 0.78 },
  { id: 'medium', label: '适中', scale: 0.9 },
  { id: 'standard', label: '标准', scale: 1 },
  { id: 'large', label: '醒目', scale: 1.18 },
  { id: 'poster', label: '巨幕', scale: 1.35 },
] as const;

export function sanitizeClockDigitScale(input: unknown, fallback: number): number {
  if (typeof input !== 'number' || !Number.isFinite(input)) return fallback;
  return Math.round(
    Math.min(CLOCK_DIGIT_SCALE_MAX, Math.max(CLOCK_DIGIT_SCALE_MIN, input)) * 100,
  ) / 100;
}

export const GUARDRAIL_MODES = [
  { id: 'off', label: '关闭', description: '不监测切出，保持纯粹静默计时。' },
  { id: 'gentle', label: '温和提醒', description: '切出超过 5 秒发送提醒，不中断计时。' },
  { id: 'strict', label: '严格护栏', description: '切出超过 10 秒自动暂停，回归后需手动继续。' },
] as const;

export function sanitizeGuardrailMode(
  input: unknown,
  fallback: FocusGuardrailMode,
): FocusGuardrailMode {
  return input === 'off' || input === 'gentle' || input === 'strict' ? input : fallback;
}
import type { FocusGuardrailMode, ThemeId } from '@/domain/models/focus';
