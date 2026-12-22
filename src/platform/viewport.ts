import type { DeviceFormFactor, OsHint } from '@/platform/types';

export interface DeviceProfile {
  formFactor: DeviceFormFactor;
  osHint: OsHint;
  width: number;
  height: number;
  isCoarsePointer: boolean;
  isLandscape: boolean;
  keyboardOpen: boolean;
}

/**
 * 纯函数终端形态判定（供单测与运行时共用）
 */
export function classifyFormFactor(
  width: number,
  height: number,
  isCoarsePointer: boolean,
): DeviceFormFactor {
  const isLandscape = width > height;
  if (isLandscape && height <= 520 && width < 1024) {
    return 'phone-landscape';
  }
  if (width < 768) {
    return 'phone';
  }
  if (width < 1024 || (isCoarsePointer && width <= 1366)) {
    return 'tablet';
  }
  return 'desktop';
}

export function detectOsHint(): OsHint {
  if (typeof navigator === 'undefined') return 'unknown';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('android')) return 'android';
  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')) return 'ios';
  if (ua.includes('windows')) return 'windows';
  if (ua.includes('mac os x') || ua.includes('macintosh')) return 'macos';
  if (ua.includes('linux')) return 'linux';
  return 'unknown';
}

export function readCurrentDeviceProfile(baseHeight?: number): DeviceProfile {
  if (typeof window === 'undefined') {
    return {
      formFactor: 'desktop',
      osHint: 'unknown',
      width: 1280,
      height: 800,
      isCoarsePointer: false,
      isLandscape: true,
      keyboardOpen: false,
    };
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const visualHeight = window.visualViewport?.height ?? height;
  const refHeight = baseHeight ?? height;
  const keyboardOpen = isCoarsePointer && refHeight - visualHeight > 140;

  return {
    formFactor: classifyFormFactor(width, height, isCoarsePointer),
    osHint: detectOsHint(),
    width,
    height,
    isCoarsePointer,
    isLandscape: width > height,
    keyboardOpen,
  };
}

export function getFormFactorLabel(formFactor: DeviceFormFactor): string {
  switch (formFactor) {
    case 'phone':
      return '手机竖屏';
    case 'phone-landscape':
      return '手机横屏（桌面时钟）';
    case 'tablet':
      return '平板模式';
    case 'desktop':
      return '电脑桌面';
  }
}
