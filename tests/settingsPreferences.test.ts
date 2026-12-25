import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { version } from '../package.json';
import { SettingsView } from '@/features/settings/components/SettingsView';
import { UI_FONTS } from '@/features/settings/preferences';
import { extractPersistedSettings, useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { buildBackupPayload, parseBackupFile } from '@/infrastructure/storage/localRepository';

const get = useSettingsStore.getState;

describe('settings experience and typography', () => {
  beforeEach(() => get().resetDefaults());

  it('toggles focus controls without changing independent preferences', () => {
    get().setFontFamily('serif');
    get().setTheme('paper');
    get().setAmbientBackdrop('subtle');
    get().updateCustomDurations({ focusMinutes: 50 });

    get().applyExperiencePreset('minimal');
    expect(get()).toMatchObject({
      experiencePreset: 'minimal', focusStageLayout: 'minimal',
      showStatusLine: false, showQuickAdjust: false, showFocusDock: false,
      fontFamily: 'serif', theme: 'paper', ambientBackdrop: 'subtle', customDurations: { focusMinutes: 50 },
    });

    get().applyExperiencePreset('default');
    expect(get()).toMatchObject({
      experiencePreset: 'default', showStatusLine: true, showQuickAdjust: true, showFocusDock: true,
      fontFamily: 'serif', theme: 'paper', ambientBackdrop: 'subtle', customDurations: { focusMinutes: 50 },
    });
  });

  it('keeps the custom layout when switching between built-in presets', () => {
    get().setFocusStageLayout('split');
    get().setNavPosition('left');
    get().setClockScale(1.2);
    get().toggleDockItem('zen');
    expect(get().experiencePreset).toBe('custom');

    get().applyExperiencePreset('minimal');
    get().applyExperiencePreset('default');
    get().applyExperiencePreset('custom');
    expect(get()).toMatchObject({
      experiencePreset: 'custom', focusStageLayout: 'split', navPosition: 'left', clockScale: 1.2,
    });
    expect(get().dockItems).toContain('zen');
  });

  it('round-trips font, active preset, and the inactive custom layout in a backup', () => {
    get().setFontFamily('kai');
    get().setNavPosition('top');
    get().applyExperiencePreset('minimal');
    const backup = buildBackupPayload({ sessions: [], sound: {}, settings: extractPersistedSettings(get()) });

    get().resetDefaults();
    expect(get()).toMatchObject({ fontFamily: 'default', experiencePreset: 'default', customExperienceLayout: null });
    const restored = parseBackupFile(JSON.stringify(backup));
    expect(restored).not.toBeNull();
    get().hydrate(restored?.settings as Parameters<ReturnType<typeof get>['hydrate']>[0]);
    expect(get()).toMatchObject({ fontFamily: 'kai', experiencePreset: 'minimal', showFocusDock: false });
    get().applyExperiencePreset('custom');
    expect(get()).toMatchObject({ navPosition: 'top', showFocusDock: true });
  });

  it('infers a custom layout for legacy settings and rejects unknown font names', () => {
    get().hydrate({ navPosition: 'bottom', clockScale: 1.1 });
    expect(get()).toMatchObject({ experiencePreset: 'custom', fontFamily: 'default' });
    get().setFontFamily('mono');
    get().hydrate({ fontFamily: 'constructor' as never, experiencePreset: 'unknown' as never });
    expect(get()).toMatchObject({ experiencePreset: 'custom', fontFamily: 'mono' });
    expect(new Set(Object.values(UI_FONTS).map(({ stack }) => stack)).size).toBe(5);
  });

  it('applies standby preset with glow backdrop and StandBy clock face', () => {
    get().setAmbientBackdrop('off');
    get().applyExperiencePreset('standby');
    expect(get()).toMatchObject({
      experiencePreset: 'standby',
      clockFace: 'standby',
      ambientStyle: 'glow',
      ambientBackdrop: 'immersive',
      showQuickAdjust: false,
      showFocusDock: true,
    });

    const backup = buildBackupPayload({ sessions: [], sound: {}, settings: extractPersistedSettings(get()) });
    get().resetDefaults();
    const restored = parseBackupFile(JSON.stringify(backup));
    get().hydrate(restored?.settings as Parameters<ReturnType<typeof get>['hydrate']>[0]);
    expect(get()).toMatchObject({
      experiencePreset: 'standby',
      clockFace: 'standby',
      ambientStyle: 'glow',
    });

    get().applyExperiencePreset('default');
    expect(get()).toMatchObject({
      experiencePreset: 'default',
      clockFace: 'standby',
      ambientStyle: 'glow',
      showQuickAdjust: true,
    });
  });

  it('renders collapsed secondary controls, local font choices, and the package version', () => {
    const markup = renderToStaticMarkup(createElement(SettingsView));
    expect(markup.match(/<details\b[^>]*>/g)).toHaveLength(6);
    expect(markup).not.toMatch(/<details\b[^>]*\bopen\s*=/);
    expect(markup).not.toMatch(/动态背景风格|动态背景浓度|纯色流/);
    expect(markup).toContain('全局字体');
    expect(markup).toContain('雅致宋体');
    expect(markup).toContain('待机巨幕数字');
    expect(markup).toContain('数字大小');
    expect(markup).toContain('背景流速');
    expect(markup).toContain('数字样式');
    expect(markup).toContain('数字颜色');
    expect(markup).toContain('背景来源');
    expect(markup).toContain('实景视频');
    expect(markup).toContain('流动效果');
    expect(markup).not.toContain('丝绒');
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain(`Continue（专注） · v${version}`);
  });
});
