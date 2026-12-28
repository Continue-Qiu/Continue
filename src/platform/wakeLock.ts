import { setNativeKeepScreenOn } from '@/platform/nativeFocus';

let activeSentinel: WakeLockSentinel | null = null;

/**
 * 屏幕常亮适配层：
 * - Android 原生客户端直接设置 Window FLAG_KEEP_SCREEN_ON（专注桌面时钟永不息屏）
 * - Web / PWA 使用 Screen Wake Lock API
 */
export async function acquireWakeLock(): Promise<boolean> {
  const nativeOk = await setNativeKeepScreenOn(true);
  if (typeof navigator === 'undefined') return nativeOk;
  if (!navigator.wakeLock) return nativeOk;
  if (activeSentinel && !activeSentinel.released) return true;

  try {
    const sentinel = await navigator.wakeLock.request('screen');
    sentinel.addEventListener('release', () => {
      if (activeSentinel === sentinel) {
        activeSentinel = null;
      }
    });
    activeSentinel = sentinel;
    return true;
  } catch {
    return nativeOk;
  }
}

export async function releaseWakeLock(): Promise<void> {
  void setNativeKeepScreenOn(false);
  if (!activeSentinel) return;
  try {
    await activeSentinel.release();
  } catch {
    // 忽略已释放句柄
  } finally {
    activeSentinel = null;
  }
}
