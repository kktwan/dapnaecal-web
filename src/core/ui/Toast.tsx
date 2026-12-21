import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { cn } from '../utils/cn';
import { ToastContext, type ToastApi, type ToastType } from './toast-context';

type ToastItem = { id: number; type: ToastType; message: string };

const DEFAULT_DURATION = 3000;
const ERROR_DURATION = 5000;
/** 동시에 보이는 최대 개수 (넘치면 오래된 것부터 닫힌다) */
const MAX_TOASTS = 3;

const ICONS = {
  success: <CircleCheck className="size-4 text-success" aria-hidden />,
  error: <CircleAlert className="size-4 text-destructive" aria-hidden />,
  info: <Info className="size-4 text-muted-foreground" aria-hidden />,
} satisfies Record<ToastType, ReactNode>;

/** 화면 상단 중앙 알림. 앱 최상단(app/providers.tsx)에서 한 번만 감싼다. 사용은 useToast() */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  // show() 안에서 현재 목록을 보려고 ref 로도 들고 있다 (같은 알림 중복 확인)
  const itemsRef = useRef<ToastItem[]>([]);
  const seq = useRef(0);
  const timers = useRef(new Map<number, number>());

  const update = useCallback((next: (list: ToastItem[]) => ToastItem[]) => {
    itemsRef.current = next(itemsRef.current);
    setItems(itemsRef.current);
  }, []);

  const clearTimer = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) window.clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const dismiss = useCallback(
    (id: number) => {
      update((list) => list.filter((t) => t.id !== id));
      clearTimer(id);
    },
    [update, clearTimer],
  );

  const startTimer = useCallback(
    (id: number, duration: number) => {
      clearTimer(id);
      if (duration > 0)
        timers.current.set(
          id,
          window.setTimeout(() => dismiss(id), duration),
        );
    },
    [clearTimer, dismiss],
  );

  const show = useCallback(
    (type: ToastType, message: string, duration = DEFAULT_DURATION) => {
      // 같은 알림이 떠 있으면 새로 쌓지 않고 표시 시간만 다시 시작한다
      const same = itemsRef.current.find((t) => t.type === type && t.message === message);
      if (same) {
        startTimer(same.id, duration);
        return;
      }
      const id = ++seq.current;
      const overflow = itemsRef.current.slice(0, Math.max(0, itemsRef.current.length - (MAX_TOASTS - 1)));
      overflow.forEach((t) => clearTimer(t.id));
      update((list) => [...list.slice(-(MAX_TOASTS - 1)), { id, type, message }]);
      startTimer(id, duration);
    },
    [startTimer, clearTimer, update],
  );

  // 언마운트 시 남은 타이머 정리
  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => window.clearTimeout(t));
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      show,
      dismiss,
      success: (m, d) => show('success', m, d),
      error: (m, d) => show('error', m, d ?? ERROR_DURATION),
      info: (m, d) => show('info', m, d),
    }),
    [show, dismiss],
  );

  return (
    <ToastContext value={api}>
      {children}
      {createPortal(
        <div
          className="pointer-events-none fixed top-16 left-1/2 z-[60] flex w-[min(380px,calc(100vw-2rem))] -translate-x-1/2 flex-col gap-2"
          aria-live="polite"
        >
          {items.map((t) => (
            <div
              key={t.id}
              role={t.type === 'error' ? 'alert' : 'status'}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-lg border bg-popover p-3.5 pr-2 text-sm text-popover-foreground shadow-lg',
                t.type === 'error' && 'border-destructive/30',
                t.type === 'success' && 'border-success/30',
              )}
            >
              <span className="mt-0.5">{ICONS[t.type]}</span>
              <span className="min-w-0 flex-1 leading-relaxed">{t.message}</span>
              <button
                type="button"
                aria-label="알림 닫기"
                onClick={() => dismiss(t.id)}
                className="rounded-sm p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext>
  );
}
