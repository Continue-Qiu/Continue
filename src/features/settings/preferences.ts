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
  { id: 'standby', label: '待机巨幕', description: '纯色流动背景搭配 StandBy 超大数字时钟。' },
  { id: 'default', label: '默认', description: '恢复标准导航、舞台布局与快捷操作。' },
  { id: 'custom', label: '自定义', description: '保留你在布局工坊调整的布局与玻璃质感。' },
] as const;

export type ExperiencePresetId = (typeof EXPERIENCE_PRESETS)[number]['id'];
