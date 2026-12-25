import { beforeEach, describe, expect, it } from 'vitest';
import {
  AMBIENT_SPEED_DEFAULT,
  AMBIENT_SPEED_MAX,
  AMBIENT_SPEED_MIN,
  CLOCK_DIGIT_COLORS,
  CLOCK_DIGIT_CUSTOM_COLOR_DEFAULT,
  CLOCK_DIGIT_SCALE_DEFAULT,
  CLOCK_DIGIT_SCALE_MAX,
  CLOCK_DIGIT_SCALE_MIN,
  STANDBY_DIGIT_STYLES,
  resolveClockDigitColor,
  sanitizeAmbientSpeed,
  sanitizeClockDigitColor,
  sanitizeClockDigitScale,
  sanitizeClockDigitStyle,
  sanitizeClockHexColor,
} from '@/features/settings/preferences';
import {
  extractPersistedSettings,
  useSettingsStore,
} from '@/features/settings/store/useSettingsStore';
import { buildBackupPayload, parseBackupFile } from '@/infrastructure/storage/localRepository';

const get = useSettingsStore.getState;

describe('待机巨幕数字与背景流速', () => {
  beforeEach(() => get().resetDefaults());

  it('以待机巨幕作为默认表盘，同时保留圆润字形与随主题颜色', () => {
    expect(get()).toMatchObject({
      clockFace: 'standby',
      clockDigitScale: CLOCK_DIGIT_SCALE_DEFAULT,
      clockDigitStyle: 'rounded',
      clockDigitColor: 'theme',
      clockDigitCustomColor: CLOCK_DIGIT_CUSTOM_COLOR_DEFAULT,
      ambientStyle: 'glow',
      ambientSource: 'flow',
      ambientSpeed: AMBIENT_SPEED_DEFAULT,
      appearanceDefaultsVersion: 2,
    });
    expect(STANDBY_DIGIT_STYLES.map((item) => item.id)).toEqual([
      'rounded', 'thin', 'serif', 'mono',
    ]);
    expect(CLOCK_DIGIT_COLORS).toHaveLength(7);
  });

  it('拒绝非法备份值并把流速与数字大小夹紧在安全范围内', () => {
    expect(sanitizeClockDigitScale(0.2, 1)).toBe(CLOCK_DIGIT_SCALE_MIN);
    expect(sanitizeClockDigitScale(3, 1)).toBe(CLOCK_DIGIT_SCALE_MAX);
    expect(sanitizeClockDigitScale(Number.NaN, 1)).toBe(1);
    expect(sanitizeClockDigitStyle('comic-sans', 'rounded')).toBe('rounded');
    expect(sanitizeClockDigitColor('neon-rainbow', 'theme')).toBe('theme');
    expect(sanitizeClockHexColor('red', '#ffffff')).toBe('#ffffff');
    expect(sanitizeClockHexColor('#AaBbCc', '#ffffff')).toBe('#aabbcc');
    expect(sanitizeAmbientSpeed(0, 1)).toBe(AMBIENT_SPEED_MIN);
    expect(sanitizeAmbientSpeed(99, 1)).toBe(AMBIENT_SPEED_MAX);
    expect(sanitizeAmbientSpeed(Number.NaN, 1)).toBe(1);
  });

  it('为深浅主题解析对应颜色，自定义色值原样生效', () => {
    expect(resolveClockDigitColor('theme', '#abcdef', 'paper')).toBeNull();
    expect(resolveClockDigitColor('amber', '#abcdef', 'obsidian')).toBe('#FFD084');
    expect(resolveClockDigitColor('amber', '#abcdef', 'paper')).toBe('#8B4B0A');
    expect(resolveClockDigitColor('custom', '#12AB34', 'obsidian')).toBe('#12ab34');
    expect(resolveClockDigitColor('custom', '#12AB34', 'paper')).toBe('#12ab34');
  });

  it('更新样式、颜色、自定义颜色和流速，并包含在备份往返中', () => {
    get().setClockDigitScale(1.24);
    get().setClockDigitStyle('serif');
    get().setClockDigitColor('sky');
    get().setAmbientSource('video');
    get().setAmbientSpeed(1.35);
    expect(get()).toMatchObject({
      clockDigitScale: 1.24,
      clockDigitStyle: 'serif',
      clockDigitColor: 'sky',
      ambientSource: 'video',
      ambientSpeed: 1.35,
    });

    get().setClockDigitCustomColor('#A1B2C3');
    expect(get()).toMatchObject({ clockDigitColor: 'custom', clockDigitCustomColor: '#a1b2c3' });
    get().setClockDigitCustomColor('not-a-color');
    expect(get().clockDigitCustomColor).toBe('#a1b2c3');
    get().setAmbientSpeed(9);
    expect(get().ambientSpeed).toBe(AMBIENT_SPEED_MAX);

    const backup = buildBackupPayload({
      sessions: [],
      sound: {},
      settings: extractPersistedSettings(get()),
    });
    get().resetDefaults();
    expect(get()).toMatchObject({
      clockDigitScale: 1,
      clockDigitStyle: 'rounded',
      clockDigitColor: 'theme',
      ambientStyle: 'glow',
      ambientSource: 'flow',
      ambientSpeed: 1,
    });
    const parsed = parseBackupFile(JSON.stringify(backup));
    get().hydrate(parsed?.settings as Parameters<ReturnType<typeof get>['hydrate']>[0]);
    expect(get()).toMatchObject({
      clockDigitScale: 1.24,
      clockDigitStyle: 'serif',
      clockDigitColor: 'custom',
      clockDigitCustomColor: '#a1b2c3',
      ambientSource: 'video',
      ambientSpeed: AMBIENT_SPEED_MAX,
    });
  });

  it('已移除纯色流与丝绒后，旧版背景风格均安全回退到沉浸流光', () => {
    get().hydrate({
      ambientStyle: 'mono-flow' as never,
      ambientSource: 'slideshow' as never,
    });
    expect(get()).toMatchObject({ ambientStyle: 'glow', ambientSource: 'flow' });
    get().hydrate({
      ambientStyle: 'silk' as never,
    });
    expect(get().ambientStyle).toBe('glow');
    get().setAmbientSource('video');
    get().setAmbientSource('unknown' as never);
    expect(get().ambientSource).toBe('video');
  });
});
