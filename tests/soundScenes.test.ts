import { describe, expect, it } from 'vitest';
import { EMPTY_SOUND_LEVELS, SOUND_CHANNELS, SOUND_PRESETS } from '@/domain/constants/presets';
import { hashSilkSeed, resolveSilkStops } from '@/features/soundscape/constants/silkPalettes';

describe('soundScenes — 10 轨声道与 8 套场景氛围校验', () => {
  it('包含 10 条唯一声道', () => {
    expect(SOUND_CHANNELS).toHaveLength(10);
    const ids = new Set(SOUND_CHANNELS.map((item) => item.id));
    expect(ids.size).toBe(10);
    expect(Object.keys(EMPTY_SOUND_LEVELS)).toHaveLength(10);
  });

  it('包含 8 套唯一场景，且均具备深色与浅色三色动态背景调色盘', () => {
    expect(SOUND_PRESETS).toHaveLength(8);
    const ids = new Set(SOUND_PRESETS.map((item) => item.id));
    expect(ids.size).toBe(8);

    for (const preset of SOUND_PRESETS) {
      expect(preset.palette.dark).toHaveLength(3);
      expect(preset.palette.light).toHaveLength(3);
      expect(Object.keys(preset.levels)).toHaveLength(10);
      if (preset.isSilent) {
        const sum = Object.values(preset.levels).reduce((a, b) => a + b, 0);
        expect(sum).toBe(0);
      }
    }
  });

  it('8 套场景均具备合法的 4 阶丝绸极光 RGB 色板与确定性种子', () => {
    for (const preset of SOUND_PRESETS) {
      for (const isLight of [false, true]) {
        const stops = resolveSilkStops(preset, isLight);
        for (const rgb of [stops.valley, stops.primary, stops.secondary, stops.crest]) {
          expect(rgb).toHaveLength(3);
          for (const ch of rgb) {
            expect(ch).toBeGreaterThanOrEqual(0);
            expect(ch).toBeLessThanOrEqual(255);
          }
        }
        expect(Number.isFinite(stops.angle)).toBe(true);
      }
      const seeds = hashSilkSeed(preset.id);
      expect(seeds).toHaveLength(3);
      expect(seeds.every((n) => Number.isFinite(n))).toBe(true);
    }
  });
});
