import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { TimerStatus } from '@/domain/models/focus';
import { detectRuntimePlatform } from '@/platform/detector';

export type NativeTimerAction = 'pause' | 'resume' | 'reset';

export interface NativeTimerSyncPayload {
  status: TimerStatus;
  phaseLabel: string;
  taskTitle: string;
  formattedTime: string;
  isStopwatch: boolean;
  remainingMs: number;
  elapsedMs: number;
  progressPermille: number;
  todayMinutes: number;
  todaySessions: number;
  liveNotificationEnabled: boolean;
}

interface FocusNativeBridge {
  syncTimerState(payload: NativeTimerSyncPayload): Promise<{ ok: boolean }>;
  setKeepScreenOn(options: { enabled: boolean }): Promise<{ ok: boolean }>;
  setSystemBarsAppearance(options: { isLight: boolean; backgroundColor: string }): Promise<{ ok: boolean }>;
  addListener(
    eventName: 'timerAction',
    listenerFunc: (event: { action: NativeTimerAction }) => void,
  ): Promise<PluginListenerHandle>;
}

const FocusNative = registerPlugin<FocusNativeBridge>('FocusNative');

/**
 * Android 原生 Window FLAG_KEEP_SCREEN_ON 常亮控制（弥补 WebView WakeLock 容易失效的问题）。
 */
export async function setNativeKeepScreenOn(enabled: boolean): Promise<boolean> {
  if (detectRuntimePlatform() !== 'capacitor') return false;
  try {
    await FocusNative.setKeepScreenOn({ enabled });
    return true;
  } catch {
    return false;
  }
}

/**
 * Android 原生双系统栏（状态栏 + 底部导航栏）明暗图标与底色同步，防止素纸浅色模式下底部导航图标发白。
 */
export async function setNativeSystemBarsAppearance(
  isLight: boolean,
  backgroundColor: string,
): Promise<void> {
  if (detectRuntimePlatform() !== 'capacitor') return;
  try {
    await FocusNative.setSystemBarsAppearance({ isLight, backgroundColor });
  } catch {
    // ignore
  }
}

/**
 * 同步专注状态至 Android 锁屏实时倒计时通知与桌面小组件（非原生平台自动跳过）。
 */
export async function syncNativeFocusState(payload: NativeTimerSyncPayload): Promise<void> {
  if (detectRuntimePlatform() !== 'capacitor') return;
  try {
    await FocusNative.syncTimerState(payload);
  } catch {
    // 忽略插件不可用或系统限制
  }
}

/**
 * 订阅来自 Android 通知栏操作按钮的计时指令（暂停 / 继续 / 结束）。
 */
export function subscribeNativeTimerAction(
  onAction: (action: NativeTimerAction) => void,
): () => void {
  if (detectRuntimePlatform() !== 'capacitor') {
    return () => {};
  }

  let disposed = false;
  let removeHandle: (() => void) | null = null;

  void FocusNative.addListener('timerAction', ({ action }) => {
    if (action === 'pause' || action === 'resume' || action === 'reset') {
      onAction(action);
    }
  })
    .then((handle) => {
      if (disposed) {
        void handle.remove();
      } else {
        removeHandle = () => {
          void handle.remove();
        };
      }
    })
    .catch(() => {});

  return () => {
    disposed = true;
    removeHandle?.();
  };
}
