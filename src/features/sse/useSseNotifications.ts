import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '@/core/ui';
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
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setConnected(false);
      return;
    }
    const token = getStoredAccessToken();
    if (!token) return;

    const es = new EventSource(`/api/v1/sse/stream?token=${encodeURIComponent(token)}`);

    es.addEventListener('connected', (event) => {
      setConnected(true);
      try {
        const data = JSON.parse((event as MessageEvent).data) as { message?: string };
        if (data.message) toastRef.current.info(data.message, 2500);
      } catch {
        // ignore
      }
    });

    es.addEventListener('notification', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          type?: 'success' | 'error' | 'info';
          message?: string;
          timestamp?: number;
        };
        if (data.message) {
          const type = data.type ?? 'info';
          toastRef.current.show(type, data.message, 3600);
          setNotifications((prev) => [
            {
              id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              type,
              message: data.message!,
              timestamp: data.timestamp ?? Date.now(),
              read: false,
            },
            ...prev.slice(0, 29),
          ]);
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
