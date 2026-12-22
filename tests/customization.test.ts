import { beforeEach, describe, expect, it } from 'vitest';
import { ACCENT_PRESETS, DEFAULT_DOCK_ITEMS, SOUND_PROFILES } from '@/domain/constants/presets';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';

describe('customization — 布局工坊、全局液态玻璃与声学主题校验', () => {
  beforeEach(() => {
    useSettingsStore.getState().resetDefaults();
  });

  it('包含 3 套声学反馈主题与 6 款宝石强调色预设', () => {
    expect(SOUND_PROFILES).toHaveLength(3);
    expect(ACCENT_PRESETS).toHaveLength(6);
  });

  it('支持导航栏位置、专注舞台构图与表盘尺寸缩放安全夹紧', () => {
    const store = useSettingsStore.getState();
    store.setNavPosition('left');
    store.setFocusStageLayout('split');
    store.setClockScale(1.8);
    expect(useSettingsStore.getState().navPosition).toBe('left');
    expect(useSettingsStore.getState().focusStageLayout).toBe('split');
    expect(useSettingsStore.getState().clockScale).toBe(1.25);

    store.setClockScale(0.3);
    expect(useSettingsStore.getState().clockScale).toBe(0.75);
  });

  it('支持全局液态玻璃预设切换与参数自定义', () => {
    const store = useSettingsStore.getState();
    store.applyGlassPreset('crystal');
    expect(useSettingsStore.getState().glassOpacity).toBe(0.28);
    expect(useSettingsStore.getState().glassBlur).toBe(26);

    store.applyGlassPreset('frosted');
    expect(useSettingsStore.getState().glassOpacity).toBe(0.66);
    expect(useSettingsStore.getState().glassBlur).toBe(40);
  });

  it('支持快捷 Dock 按钮自由增减、左右调序与一键恢复默认', () => {
    const store = useSettingsStore.getState();
    expect(useSettingsStore.getState().dockItems).toEqual(DEFAULT_DOCK_ITEMS);

    // 移动第 2 项（clock）到第 1 位
    store.moveDockItem('clock', -1);
    expect(useSettingsStore.getState().dockItems[0]).toBe('clock');
    expect(useSettingsStore.getState().dockItems[1]).toBe('sound');

    // 新增 zen，移除 breathe
    store.toggleDockItem('zen');
    store.toggleDockItem('breathe');
    expect(useSettingsStore.getState().dockItems).toContain('zen');
    expect(useSettingsStore.getState().dockItems).not.toContain('breathe');

    // 一键恢复默认布局参数
    store.resetLayoutDefaults();
    expect(useSettingsStore.getState().dockItems).toEqual(DEFAULT_DOCK_ITEMS);
    expect(useSettingsStore.getState().navPosition).toBe('auto');
  });

  it('导入备份时忽略非法的强调色预设并保留当前选择', () => {
    const store = useSettingsStore.getState();
    store.setAccentPreset('iris');
    expect(useSettingsStore.getState().accentPreset).toBe('iris');

    store.hydrate({ accentPreset: 'not-a-preset' as never });
    expect(useSettingsStore.getState().accentPreset).toBe('iris');

    store.hydrate({ accentPreset: 'theme' });
    expect(useSettingsStore.getState().accentPreset).toBe('theme');
  });
});
