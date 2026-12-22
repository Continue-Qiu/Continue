import { App as CapApp } from '@capacitor/app';
import { detectRuntimePlatform } from '@/platform/detector';

/**
 * 应用前后台生命周期监听适配层（Web / PWA + Capacitor 原生统一接口）
 */
export function subscribeAppResume(onResume: () => void): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }

  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      onResume();
    }
  };

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('focus', onResume);

  let removeNative: (() => void) | null = null;
  if (detectRuntimePlatform() === 'capacitor') {
    void CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) onResume();
    })
      .then((handle) => {
        removeNative = () => {
          void handle.remove();
        };
      })
      .catch(() => {});
  }

  return () => {
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('focus', onResume);
    removeNative?.();
  };
}

/**
 * 订阅原生 Android 系统返回键。
 * 回调返回 true 表示已消费（例如退出沉浸态或回到主页）；返回 false 则交由系统最小化至后台。
 */
export function subscribeNativeBackButton(onBack: () => boolean): () => void {
  if (detectRuntimePlatform() !== 'capacitor') {
    return () => {};
  }

  let removed = false;
  let removeHandle: (() => void) | null = null;

  void CapApp.addListener('backButton', () => {
    const consumed = onBack();
    if (!consumed) {
      void CapApp.minimizeApp().catch(() => {
        void CapApp.exitApp().catch(() => {});
      });
    }
  })
    .then((handle) => {
      if (removed) {
        void handle.remove();
      } else {
        removeHandle = () => {
          void handle.remove();
        };
      }
    })
    .catch(() => {});

  return () => {
    removed = true;
    removeHandle?.();
  };
}
