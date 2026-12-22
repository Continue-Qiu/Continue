import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { detectRuntimePlatform } from '@/platform/detector';
import type { HapticStyle } from '@/platform/types';

/**
 * 触觉反馈适配层：
 * 原生 Capacitor（Android / iOS）调用系统级震动马达；
 * Web / PWA 使用 Vibration API 降级。
 */
export function triggerHaptic(style: HapticStyle = 'light'): void {
  if (detectRuntimePlatform() === 'capacitor') {
    if (style === 'success') {
      void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
    } else if (style === 'medium') {
      void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    } else {
      void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    }
    return;
  }

  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }

  try {
    if (style === 'light') {
      navigator.vibrate(10);
    } else if (style === 'medium') {
      navigator.vibrate(22);
    } else {
      navigator.vibrate([16, 48, 24]);
    }
  } catch {
    // 某些浏览器在非用户手势下会静默拒绝
  }
}
