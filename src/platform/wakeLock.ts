interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (event: 'release', handler: () => void) => void;
}

interface NavigatorWithWakeLock extends Navigator {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

let activeSentinel: WakeLockSentinelLike | null = null;

/**
 * 屏幕常亮适配层：
 * Web / PWA 使用 Screen Wake Lock API；
 * 后续封装 Capacitor 时在此处切换为 `@capacitor-community/keep-awake`。
 */
export async function acquireWakeLock(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as NavigatorWithWakeLock;
  if (!nav.wakeLock) return false;
  if (activeSentinel && !activeSentinel.released) return true;

  try {
    const sentinel = await nav.wakeLock.request('screen');
    sentinel.addEventListener('release', () => {
      if (activeSentinel === sentinel) {
        activeSentinel = null;
      }
    });
    activeSentinel = sentinel;
    return true;
  } catch {
    return false;
  }
}

export async function releaseWakeLock(): Promise<void> {
  if (!activeSentinel) return;
  try {
    await activeSentinel.release();
  } catch {
    // 忽略已释放句柄
  } finally {
    activeSentinel = null;
  }
}
