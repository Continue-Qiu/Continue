import type { PlatformCapabilities, RuntimePlatform } from '@/platform/types';
import { readCurrentDeviceProfile } from '@/platform/viewport';

interface WindowWithRuntimeGlobals extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
  };
  __TAURI_INTERNALS__?: unknown;
  __TAURI__?: unknown;
  documentPictureInPicture?: {
    requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
  };
  webkitAudioContext?: typeof AudioContext;
}

export function detectRuntimePlatform(): RuntimePlatform {
  if (typeof window === 'undefined') return 'web';
  const win = window as WindowWithRuntimeGlobals;

  if (win.Capacitor?.isNativePlatform?.()) {
    return 'capacitor';
  }
  if (win.__TAURI_INTERNALS__ || win.__TAURI__) {
    return 'tauri';
  }

  const standaloneMedia = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standaloneMedia || iosStandalone) {
    return 'pwa';
  }

  return 'web';
}

export function getPlatformCapabilities(): PlatformCapabilities {
  if (typeof window === 'undefined') {
    return {
      runtime: 'web',
      formFactor: 'desktop',
      osHint: 'unknown',
      isTouch: false,
      isNative: false,
      isStandalonePwa: false,
      supportsWebAudio: false,
      supportsWakeLock: false,
      supportsNotifications: false,
      supportsMediaSession: false,
      supportsVibration: false,
      supportsDocumentPiP: false,
      notificationPermission: 'unsupported',
    };
  }

  const win = window as WindowWithRuntimeGlobals;
  const runtime = detectRuntimePlatform();
  const profile = readCurrentDeviceProfile();
  const supportsNotifications = typeof Notification !== 'undefined';

  return {
    runtime,
    formFactor: profile.formFactor,
    osHint: profile.osHint,
    isTouch: profile.isCoarsePointer,
    isNative: runtime === 'capacitor' || runtime === 'tauri',
    isStandalonePwa: runtime === 'pwa',
    supportsWebAudio: Boolean(window.AudioContext || win.webkitAudioContext),
    supportsWakeLock: 'wakeLock' in navigator,
    supportsNotifications,
    supportsMediaSession: 'mediaSession' in navigator,
    supportsVibration: typeof navigator.vibrate === 'function',
    supportsDocumentPiP: Boolean(win.documentPictureInPicture?.requestWindow),
    notificationPermission: supportsNotifications ? Notification.permission : 'unsupported',
  };
}
