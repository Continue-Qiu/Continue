import { StatusBar, Style } from '@capacitor/status-bar';
import { THEMES } from '@/domain/constants/presets';
import type { ThemeId } from '@/domain/models/focus';
import { detectRuntimePlatform } from '@/platform/detector';

/**
 * 原生状态栏适配层：
 * 依据当前材质主题同步 Android/iOS 状态栏文字与背景配色。
 */
export async function syncNativeStatusBar(theme: ThemeId): Promise<void> {
  if (detectRuntimePlatform() !== 'capacitor') return;
  const meta = THEMES.find((item) => item.id === theme) ?? THEMES[0];
  try {
    // 注意：Capacitor Style.Dark 表示深色背景搭配浅色文字
    await StatusBar.setStyle({
      style: theme === 'paper' ? Style.Light : Style.Dark,
    });
    await StatusBar.setBackgroundColor({ color: meta.themeColor });
  } catch {
    // 忽略不支持动态状态栏的旧系统或模拟器
  }
}
