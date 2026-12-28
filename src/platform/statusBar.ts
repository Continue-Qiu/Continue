import { StatusBar, Style } from '@capacitor/status-bar';
import { THEMES } from '@/domain/constants/presets';
import type { ThemeId } from '@/domain/models/focus';
import { detectRuntimePlatform } from '@/platform/detector';
import { setNativeSystemBarsAppearance } from '@/platform/nativeFocus';

/**
 * 原生双系统栏（状态栏 + 底部导航栏）适配层：
 * 全屏透明 Edge-to-Edge 模式下，同时切换顶部状态栏与底部导航栏明暗图标及原生底色，
 * 让动态模糊背景无缝穿透且在「素纸」浅色模式下导航图标依然清晰可辨。
 */
export async function syncNativeStatusBar(theme: ThemeId): Promise<void> {
  if (detectRuntimePlatform() !== 'capacitor') return;
  const isLight = theme === 'paper';
  const themeColor = THEMES.find((item) => item.id === theme)?.themeColor ?? '#111110';
  await setNativeSystemBarsAppearance(isLight, themeColor);
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({
      style: isLight ? Style.Light : Style.Dark,
    });
  } catch {
    // 忽略不支持动态状态栏的旧系统
  }
}
