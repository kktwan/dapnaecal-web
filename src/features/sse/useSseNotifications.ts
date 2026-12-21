import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '@/core/ui';
import {
  apiClearNotifications,
  apiFetchNotifications,
  apiMarkAllNotificationsRead,
} from '@/features/api/client';
import { getStoredAccessToken } from '@/features/auth/auth-store';

export interface SseNotificationItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
  timestamp: number;
  read: boolean;
}

export function useSseNotifications(
  enabled: boolean,
  onSync: (resource: string) => void,
) {
  const toast = useToast();
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState<SseNotificationItem[]>([]);

  const onSyncRef = useRef(onSync);
  const toastRef = useRef(toast);
  onSyncRef.current = onSync;
  toastRef.current = toast;

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => (n.read ? n : { ...n, read: true })));
    if (getStoredAccessToken()) {
      void apiMarkAllNotificationsRead().catch(() => {});
    }
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    if (getStoredAccessToken()) {
      void apiClearNotifications().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setConnected(false);
      setNotifications([]);
      return;
    }
    const token = getStoredAccessToken();
    if (!token) return;

    let active = true;
    void apiFetchNotifications()
      .then((list) => {
        if (!active) return;
        setNotifications(
          list.map((n) => ({
            id: String(n.id),
            type: n.type ?? 'info',
            message: n.message,
            timestamp: n.timestamp,
            read: n.read,
          })),
        );
      })
      .catch(() => {});

    const es = new EventSource(`/api/v1/sse/stream?token=${encodeURIComponent(token)}`);

    es.addEventListener('connected', () => {
      setConnected(true);
    });

    es.addEventListener('notification', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          id?: number | string;
          type?: 'success' | 'error' | 'info';
          message?: string;
          timestamp?: number;
        };
        if (data.message) {
          const type = data.type ?? 'info';
          const itemId =
            data.id != null
              ? String(data.id)
              : `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          toastRef.current.show(type, data.message, 3600);
          setNotifications((prev) => {
            if (prev.some((p) => p.id === itemId)) return prev;
            return [
              {
                id: itemId,
                type,
                message: data.message!,
                timestamp: data.timestamp ?? Date.now(),
                read: false,
              },
              ...prev.slice(0, 29),
            ];
          });
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('sync', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as { resource?: string };
        if (data.resource) onSyncRef.current(data.resource);
      } catch {
        // ignore
      }
    });

    es.onerror = () => {
      setConnected(false);
    };

    return () => {
      active = false;
      es.close();
      setConnected(false);
    };
  }, [enabled]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return {
    sseConnected: connected,
    notifications,
    unreadCount,
    markAllRead,
    clearNotifications,
  };
}
