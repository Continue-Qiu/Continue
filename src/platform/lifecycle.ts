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
 * 监听应用进入前台 / 退到后台状态变化（用于专注护栏与状态同步）。
 */
export function subscribeAppVisibility(onChange: (isActive: boolean) => void): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }

  let lastState = document.visibilityState === 'visible';
  const emit = (next: boolean) => {
    if (next === lastState) return;
    lastState = next;
    onChange(next);
  };

  const handleVisibility = () => {
    emit(document.visibilityState === 'visible');
  };

  document.addEventListener('visibilitychange', handleVisibility);

  let disposed = false;
  let removeNative: (() => void) | null = null;
  if (detectRuntimePlatform() === 'capacitor') {
    void CapApp.addListener('appStateChange', ({ isActive }) => {
      emit(isActive);
    })
      .then((handle) => {
        if (disposed) {
          void handle.remove();
        } else {
          removeNative = () => {
            void handle.remove();
          };
        }
      })
      .catch(() => {});
  }

  return () => {
    disposed = true;
    document.removeEventListener('visibilitychange', handleVisibility);
    removeNative?.();
  };
}

const backDismissStack: Array<() => void> = [];

/**
 * 向全局返回栈注册一个可关闭的浮层/抽屉回调（LIFO）。
 * Android 硬件/手势返回键会优先逐层关闭最顶层抽屉，避免直接退到后台。
 */
export function pushBackDismissHandler(onDismiss: () => void): () => void {
  backDismissStack.push(onDismiss);
  return () => {
    const idx = backDismissStack.lastIndexOf(onDismiss);
    if (idx !== -1) {
      backDismissStack.splice(idx, 1);
    }
  };
}

/**
 * 尝试消费一次顶层抽屉关闭，返回是否已消费。
 */
export function consumeTopBackDismiss(): boolean {
  const top = backDismissStack[backDismissStack.length - 1];
  if (!top) return false;
  top();
  return true;
}

/**
 * 订阅原生 Android 系统返回键。
 * 回调返回 true 表示已消费（例如关闭弹窗、退出沉浸态或回到主页）；返回 false 则交由系统最小化至后台。
 */
export function subscribeNativeBackButton(onBack: () => boolean): () => void {
  if (detectRuntimePlatform() !== 'capacitor') {
    return () => {};
  }

  let removed = false;
  let removeHandle: (() => void) | null = null;

  void CapApp.addListener('backButton', () => {
    if (consumeTopBackDismiss()) {
      return;
    }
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
