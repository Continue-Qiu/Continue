import { detectRuntimePlatform, getPlatformCapabilities } from '@/platform/detector';
import { triggerHaptic } from '@/platform/haptics';
import {
  subscribeAppResume,
  subscribeAppVisibility,
  subscribeNativeBackButton,
} from '@/platform/lifecycle';
import {
  subscribeNativeTimerAction,
  syncNativeFocusState,
} from '@/platform/nativeFocus';
import { clearMediaSession, updateMediaSession } from '@/platform/mediaSession';
import {
  requestNotificationPermission,
  sendSystemNotification,
  syncDocumentTitle,
} from '@/platform/notifications';
import { closePiPWindow, isPiPOpen, openPiPWindow, updatePiPWindow } from '@/platform/pip';
import { syncNativeStatusBar } from '@/platform/statusBar';
import {
  classifyFormFactor,
  detectOsHint,
  getFormFactorLabel,
  readCurrentDeviceProfile,
} from '@/platform/viewport';
import { acquireWakeLock, releaseWakeLock } from '@/platform/wakeLock';

/**
 * 统一平台能力门面（Adapter Pattern）
 * 业务层仅通过 `platform` 调用宿主能力，Web / PWA 与 Capacitor 原生无缝切换。
 */
export const platform = {
  detectRuntimePlatform,
  getCapabilities: getPlatformCapabilities,
  viewport: {
    classifyFormFactor,
    detectOsHint,
    getFormFactorLabel,
    readProfile: readCurrentDeviceProfile,
  },
  haptics: {
    trigger: triggerHaptic,
  },
  statusBar: {
    sync: syncNativeStatusBar,
  },
  mediaSession: {
    update: updateMediaSession,
    clear: clearMediaSession,
  },
  notifications: {
    syncTitle: syncDocumentTitle,
    requestPermission: requestNotificationPermission,
    send: sendSystemNotification,
  },
  wakeLock: {
    acquire: acquireWakeLock,
    release: releaseWakeLock,
  },
  lifecycle: {
    subscribeResume: subscribeAppResume,
    subscribeVisibility: subscribeAppVisibility,
    subscribeNativeBackButton,
  },
  nativeFocus: {
    syncTimerState: syncNativeFocusState,
    subscribeTimerAction: subscribeNativeTimerAction,
  },
  pip: {
    open: openPiPWindow,
    update: updatePiPWindow,
    close: closePiPWindow,
    isOpen: isPiPOpen,
  },
};
