import { describe, expect, it } from 'vitest';
import { EMPTY_SOUND_LEVELS, SOUND_CHANNELS, SOUND_PRESETS } from '@/domain/constants/presets';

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
});
