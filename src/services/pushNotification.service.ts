/**
 * Cross-device Push Notification Service
 * Supports Desktop (Chrome, Edge, Firefox, Safari) and Mobile (Android Chrome, iOS Safari 16.4+ PWA)
 */

export interface NotificationOptions {
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: { url?: string; [key: string]: unknown };
  requireInteraction?: boolean;
}

class PushNotificationService {
  private swRegistration: ServiceWorkerRegistration | null = null;
  private isSupported: boolean = false;

  constructor() {
    this.isSupported = typeof window !== 'undefined' && 'Notification' in window;
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      this.initServiceWorker();
    }
  }

  private async initServiceWorker() {
    try {
      this.swRegistration = await navigator.serviceWorker.register('/sw.js');
    } catch (err) {
      console.warn('[PushNotification] Service worker registration failed:', err);
    }
  }

  public get supported(): boolean {
    return this.isSupported;
  }

  public get permission(): NotificationPermission {
    if (!this.isSupported) return 'denied';
    return Notification.permission;
  }

  /**
   * Requests permission to send notifications. Works across desktop and mobile browsers.
   */
  public async requestPermission(): Promise<NotificationPermission> {
    if (!this.isSupported) {
      throw new Error('Notifications are not supported on this device/browser.');
    }

    try {
      const permission = await Notification.requestPermission();
      return permission;
    } catch {
      // Callback-based fallback for older browsers
      return new Promise((resolve) => {
        Notification.requestPermission((perm) => resolve(perm));
      });
    }
  }

  /**
   * Sends a local push notification immediately via Service Worker (preferred for Android / PWA)
   * or native Notification API.
   */
  public async send(title: string, options: NotificationOptions): Promise<boolean> {
    if (!this.isSupported || this.permission !== 'granted') {
      return false;
    }

    const defaultIcon = '/favicon.svg';
    const opts: NotificationOptions = {
      icon: defaultIcon,
      badge: defaultIcon,
      ...options,
    };

    try {
      // If service worker is ready and supports showNotification, use it (required on mobile Chrome / iOS PWA)
      if (this.swRegistration && 'showNotification' in this.swRegistration) {
        await this.swRegistration.showNotification(title, opts as unknown as globalThis.NotificationOptions);
        return true;
      }

      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, opts as unknown as globalThis.NotificationOptions);
        return true;
      }

      // Fallback for standard desktop browsers
      const notification = new Notification(title, opts as unknown as globalThis.NotificationOptions);
      if (opts.data?.url) {
        notification.onclick = () => {
          window.focus();
          if (opts.data?.url) {
            window.location.href = opts.data.url;
          }
        };
      }
      return true;
    } catch (err) {
      console.error('[PushNotification] Failed to display notification:', err);
      return false;
    }
  }
}

export const pushNotifications = new PushNotificationService();
