import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type AppNotification } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { pushNotifications } from '../services/pushNotification.service';

const LAST_PUSH_KEY = 'osas_notif_last_push';

interface UseNotificationsOptions {
  /** How often to re-fetch. Defaults to 30s; pass 0 to disable polling. */
  pollIntervalMs?: number;
  /** Show a browser notification when new unread items arrive. */
  enablePush?: boolean;
  limit?: number;
}

const EMPTY: AppNotification[] = [];

/**
 * Loads the signed-in user's notifications from the API, keeps them fresh
 * while the app is open, and exposes optimistic read/delete actions.
 */
export function useNotifications(options: UseNotificationsOptions = {}) {
  const { pollIntervalMs = 30_000, enablePush = false, limit = 50 } = options;
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [notifications, setNotifications] = useState<AppNotification[]>(EMPTY);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const primedRef = useRef(false);
  const lastPushIdRef = useRef<string | null>(null);

  const browserPushEnabled = useCallback((): boolean => {
    if (!userId) return false;
    try {
      const saved = localStorage.getItem(`osas_notifs_${userId}`);
      return saved ? JSON.parse(saved)?.browser === true : false;
    } catch {
      return false;
    }
  }, [userId]);

  const refresh = useCallback(async () => {
    if (!userId) return;

    try {
      const data = await api.notifications.list(limit);
      setNotifications(data.items);
      setUnreadCount(data.unreadCount);
      setError(null);

      if (enablePush) {
        const newest = data.items[0] ?? null;
        if (!primedRef.current) {
          // First load of the session: record the current state without firing
          // notifications for history the user has already seen.
          primedRef.current = true;
          lastPushIdRef.current = newest?.id ?? null;
          localStorage.setItem(LAST_PUSH_KEY, lastPushIdRef.current ?? '');
        } else if (newest && !newest.isRead && newest.id !== lastPushIdRef.current) {
          lastPushIdRef.current = newest.id;
          localStorage.setItem(LAST_PUSH_KEY, newest.id);
          if (browserPushEnabled() && pushNotifications.permission === 'granted') {
            void pushNotifications.send(newest.title, {
              body: newest.message,
              tag: newest.id,
              data: newest.link ? { url: newest.link } : undefined,
            });
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, [userId, limit, enablePush, browserPushEnabled]);

  useEffect(() => {
    primedRef.current = false;
    lastPushIdRef.current = null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!userId || pollIntervalMs <= 0) return;
    const timer = window.setInterval(() => void refresh(), pollIntervalMs);

    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId, pollIntervalMs, refresh]);

  const markRead = useCallback(async (id: string) => {
    let wasUnread = false;
    setNotifications((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        if (!n.isRead) wasUnread = true;
        return { ...n, isRead: true };
      })
    );
    if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));

    try {
      await api.notifications.markRead(id);
    } catch {
      void refresh();
    }
  }, [refresh]);

  const markAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await api.notifications.markAllRead();
    } catch {
      void refresh();
    }
  }, [refresh]);

  const remove = useCallback(async (id: string) => {
    setNotifications((prev) => {
      const target = prev.find((n) => n.id === id);
      if (target && !target.isRead) setUnreadCount((c) => Math.max(0, c - 1));
      return prev.filter((n) => n.id !== id);
    });
    try {
      await api.notifications.remove(id);
    } catch {
      void refresh();
    }
  }, [refresh]);

  return {
    notifications,
    unreadCount,
    loading,
    error,
    refresh,
    markRead,
    markAllRead,
    remove,
  };
}

/** Human-friendly timestamps for notification lists. */
export function formatNotificationTime(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
