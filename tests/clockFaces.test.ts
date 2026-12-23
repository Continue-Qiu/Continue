import { describe, expect, it } from 'vitest';
import { CLOCK_FACES } from '@/domain/constants/presets';
import { DOT_MATRIX_GLYPHS } from '@/features/focus/components/clocks/dotMatrixFont';
import { DEFAULT_SETTINGS } from '@/features/settings/store/useSettingsStore';

describe('clockFaces — 多风格钟表预设与点阵字库校验', () => {
  it('包含 7 款唯一钟表样式且默认 chronograph 排在首位', () => {
    expect(CLOCK_FACES).toHaveLength(7);
    const ids = new Set(CLOCK_FACES.map((item) => item.id));
    expect(ids.size).toBe(7);
    expect(CLOCK_FACES[0].id).toBe('chronograph');
    expect(ids.has('flip')).toBe(true);
    expect(ids.has('bauhaus')).toBe(true);
    expect(ids.has('editorial')).toBe(true);
    expect(ids.has('dotmatrix')).toBe(true);
    expect(ids.has('vessel')).toBe(true);
    expect(ids.has('standby')).toBe(true);
    expect(DEFAULT_SETTINGS.clockFace).toBe('standby');
  });

  it('5×7 点阵字库覆盖 0-9 与冒号且矩阵维度一致', () => {
    for (let d = 0; d <= 9; d += 1) {
      const glyph = DOT_MATRIX_GLYPHS[String(d)];
      expect(glyph).toBeDefined();
      expect(glyph).toHaveLength(7);
      glyph.forEach((row) => expect(row).toHaveLength(5));
    }
    const colon = DOT_MATRIX_GLYPHS[':'];
    expect(colon).toBeDefined();
    expect(colon).toHaveLength(7);
    colon.forEach((row) => expect(row).toHaveLength(3));
  });
});
