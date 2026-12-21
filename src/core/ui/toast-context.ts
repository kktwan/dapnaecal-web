import { createContext, useContext } from 'react';

export type ToastType = 'success' | 'error' | 'info';

export type ToastApi = {
  /** duration(ms) 후 자동으로 닫힌다. 0 이면 직접 닫을 때까지 유지 */
  show: (type: ToastType, message: string, duration?: number) => void;
  success: (message: string, duration?: number) => void;
  error: (message: string, duration?: number) => void;
  info: (message: string, duration?: number) => void;
  dismiss: (id: number) => void;
};

export const ToastContext = createContext<ToastApi | null>(null);

/**
 *   const toast = useToast();
 *   toast.success('저장했습니다');
 *   toast.error(toErrorText(e));
 */
export const useToast = (): ToastApi => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast 는 ToastProvider 안에서만 사용');
  return ctx;
};
