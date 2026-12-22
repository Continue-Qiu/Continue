import { LocalNotifications } from '@capacitor/local-notifications';
import { detectRuntimePlatform } from '@/platform/detector';

const DEFAULT_TITLE = 'Continue · 专注';
let nativeNotifSeq = 1;

export function syncDocumentTitle(text: string | null): void {
  if (typeof document === 'undefined') return;
  document.title = text ? `${text} · Continue` : DEFAULT_TITLE;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (detectRuntimePlatform() === 'capacitor') {
    try {
      const status = await LocalNotifications.requestPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'default';
    }
  }

  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendSystemNotification(title: string, body: string): void {
  if (detectRuntimePlatform() === 'capacitor') {
    const id = nativeNotifSeq;
    nativeNotifSeq = (nativeNotifSeq % 100_000) + 1;
    void LocalNotifications.schedule({
      notifications: [
        {
          id,
          title,
          body,
          schedule: { at: new Date(Date.now() + 120) },
          smallIcon: 'ic_stat_continue',
          iconColor: '#E55B34',
        },
      ],
    }).catch(() => {});
    return;
  }

  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return;
  }
  try {
    new Notification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/favicon.png',
      tag: 'continue-focus-timer',
      silent: true,
    });
  } catch {
    // 某些移动端浏览器仅允许 ServiceWorkerRegistration.showNotification
  }
}
