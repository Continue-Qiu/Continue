import { StatusBar, Style } from '@capacitor/status-bar';
import type { ThemeId } from '@/domain/models/focus';
import { detectRuntimePlatform } from '@/platform/detector';

/**
 * 原生状态栏适配层：
 * 全屏透明 Edge-to-Edge 模式下，仅动态切换状态栏文字/图标明暗对比色，不再覆盖背景色，
 * 让动态模糊背景无缝穿透顶部状态栏。
 */
export async function syncNativeStatusBar(theme: ThemeId): Promise<void> {
  if (detectRuntimePlatform() !== 'capacitor') return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({
      style: theme === 'paper' ? Style.Light : Style.Dark,
    });
  } catch {
    // 忽略不支持动态状态栏的旧系统
  }
}
