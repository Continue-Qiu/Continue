import type { SoundPreset } from '@/domain/models/soundscape';

export type Rgb = readonly [number, number, number];

export interface SilkStops {
  /** 深谷暗褶 */
  valley: Rgb;
  /** 主色绸带 */
  primary: Rgb;
  /** 异色交织副绸带 */
  secondary: Rgb;
  /** 折痕提亮色 */
  crest: Rgb;
  /** 折痕倾角（弧度） */
  angle: number;
}

/**
 * 8 套沉浸场景的手工调色 4 阶双色丝绸极光色板（深色 / 浅色双主题）
 */
export const SILK_PALETTES: Record<string, { dark: SilkStops; light: SilkStops }> = {
  'rainy-study': {
    dark: {
      valley: [7, 15, 28],
      primary: [20, 78, 124],
      secondary: [46, 52, 126],
      crest: [48, 148, 192],
      angle: 0.42,
    },
    light: {
      valley: [144, 174, 204],
      primary: [178, 206, 232],
      secondary: [176, 186, 224],
      crest: [228, 240, 250],
      angle: 0.42,
    },
  },
  'winter-hearth': {
    dark: {
      valley: [20, 8, 6],
      primary: [138, 42, 18],
      secondary: [86, 22, 38],
      crest: [224, 114, 36],
      angle: -0.35,
    },
    light: {
      valley: [204, 140, 104],
      primary: [234, 182, 144],
      secondary: [220, 156, 138],
      crest: [250, 228, 204],
      angle: -0.35,
    },
  },
  'pine-mist': {
    dark: {
      valley: [7, 22, 18],
      primary: [18, 92, 72],
      secondary: [24, 72, 92],
      crest: [58, 156, 124],
      angle: 0.18,
    },
    light: {
      valley: [136, 184, 166],
      primary: [176, 216, 200],
      secondary: [160, 198, 208],
      crest: [228, 244, 236],
      angle: 0.18,
    },
  },
  'deep-tide': {
    dark: {
      valley: [5, 18, 30],
      primary: [12, 86, 118],
      secondary: [24, 48, 108],
      crest: [28, 164, 176],
      angle: -0.22,
    },
    light: {
      valley: [124, 180, 198],
      primary: [168, 216, 228],
      secondary: [152, 182, 216],
      crest: [224, 245, 248],
      angle: -0.22,
    },
  },
  'afternoon-cafe': {
    dark: {
      valley: [19, 12, 8],
      primary: [108, 64, 30],
      secondary: [76, 38, 44],
      crest: [188, 128, 62],
      angle: 0.55,
    },
    light: {
      valley: [194, 164, 128],
      primary: [226, 202, 170],
      secondary: [212, 178, 152],
      crest: [247, 236, 220],
      angle: 0.55,
    },
  },
  'midnight-train': {
    dark: {
      valley: [9, 10, 24],
      primary: [44, 48, 112],
      secondary: [84, 38, 96],
      crest: [86, 112, 184],
      angle: 0.08,
    },
    light: {
      valley: [158, 164, 206],
      primary: [192, 198, 230],
      secondary: [196, 172, 214],
      crest: [236, 238, 250],
      angle: 0.08,
    },
  },
  'orbit-flow': {
    dark: {
      valley: [12, 8, 26],
      primary: [76, 34, 124],
      secondary: [26, 66, 122],
      crest: [154, 72, 168],
      angle: -0.48,
    },
    light: {
      valley: [176, 152, 208],
      primary: [210, 192, 234],
      secondary: [172, 192, 228],
      crest: [242, 234, 250],
      angle: -0.48,
    },
  },
  'pure-silence': {
    dark: {
      valley: [14, 13, 12],
      primary: [48, 42, 36],
      secondary: [34, 38, 46],
      crest: [92, 80, 66],
      angle: 0.28,
    },
    light: {
      valley: [198, 188, 174],
      primary: [224, 216, 204],
      secondary: [206, 206, 204],
      crest: [245, 240, 232],
      angle: 0.28,
    },
  },
};

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const num = Number.parseInt(clean, 16);
  if (Number.isNaN(num)) return [32, 36, 44];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function resolveSilkStops(preset: SoundPreset, isLight: boolean): SilkStops {
  const curated = SILK_PALETTES[preset.id];
  if (curated) {
    return isLight ? curated.light : curated.dark;
  }
  const [c1, c2, c3] = isLight ? preset.palette.light : preset.palette.dark;
  return {
    valley: hexToRgb(c2),
    primary: hexToRgb(c1),
    secondary: hexToRgb(c3),
    crest: hexToRgb(c1),
    angle: 0.3,
  };
}

export function hashSilkSeed(id: string): [number, number, number] {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const a = ((h >>> 0) % 628) / 100;
  const b = ((h >>> 8) % 628) / 100 + 1.7;
  const c = ((h >>> 16) % 628) / 100 + 3.4;
  return [a, b, c];
}
