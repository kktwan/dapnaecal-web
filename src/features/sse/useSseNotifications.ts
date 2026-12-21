import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/core/ui';
import { getStoredAccessToken } from '@/features/auth/auth-store';

export function useSseNotifications(
  enabled: boolean,
  onSync: (resource: string) => void,
) {
  const toast = useToast();
  const [connected, setConnected] = useState(false);

  const onSyncRef = useRef(onSync);
  const toastRef = useRef(toast);
  onSyncRef.current = onSync;
  toastRef.current = toast;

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
        };
        if (data.message) {
          toastRef.current.show(data.type ?? 'info', data.message, 3200);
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

  return { sseConnected: connected };
}
