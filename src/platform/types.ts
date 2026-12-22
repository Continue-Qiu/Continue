export type RuntimePlatform = 'web' | 'pwa' | 'capacitor' | 'tauri';

export type DeviceFormFactor = 'phone' | 'phone-landscape' | 'tablet' | 'desktop';

export type OsHint = 'android' | 'ios' | 'windows' | 'macos' | 'linux' | 'unknown';

export interface PlatformCapabilities {
  runtime: RuntimePlatform;
  formFactor: DeviceFormFactor;
  osHint: OsHint;
  isTouch: boolean;
  isNative: boolean;
  isStandalonePwa: boolean;
  supportsWebAudio: boolean;
  supportsWakeLock: boolean;
  supportsNotifications: boolean;
  supportsMediaSession: boolean;
  supportsVibration: boolean;
  supportsDocumentPiP: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
}

export type HapticStyle = 'light' | 'medium' | 'success';

export interface PiPSessionCallbacks {
  onToggle: () => void;
  onReset: () => void;
  onClose: () => void;
}

export interface PiPUpdatePayload {
  timeText: string;
  phaseLabel: string;
  taskTitle: string;
  isRunning: boolean;
}
