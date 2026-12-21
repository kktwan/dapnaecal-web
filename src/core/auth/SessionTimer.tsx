import { useEffect, useRef, useState } from 'react';
import { Clock, RefreshCw } from 'lucide-react';
import { Button } from '../ui/button';
import { useToast } from '../ui/toast-context';
import { cn } from '../utils/cn';
import { useAuth } from './auth-context';
import { formatCountdown, getJwtExpMs } from './jwt';

const WARNING_THRESHOLD_SECONDS = 5 * 60;
const TICK_INTERVAL_MS = 1000;

const toRemainingSec = (expMs: number, now: number) => Math.max(0, Math.ceil((expMs - now) / 1000));

/** 상단 메뉴용: 로그인(accessToken) 남은 시간 + [연장] 버튼 */
export function SessionTimer() {
  const { token, signOut, refreshSession } = useAuth();
  const toast = useToast();
  const expMs = getJwtExpMs(token?.accessToken);

  const [now, setNow] = useState(() => Date.now());
  const [extending, setExtending] = useState(false);
  const expiredRef = useRef(false);

  useEffect(() => {
    if (expMs == null) return;
    expiredRef.current = false;

    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (toRemainingSec(expMs, current) > 0 || expiredRef.current) return;
      expiredRef.current = true;
      toast.error('로그인 시간이 만료되었습니다. 다시 로그인해 주세요.');
      signOut();
    };

    tick();
    const id = window.setInterval(tick, TICK_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [expMs, signOut, toast]);

  if (expMs == null) return null;

  const remainingSec = toRemainingSec(expMs, now);
  const isWarning = remainingSec <= WARNING_THRESHOLD_SECONDS;

  const onExtend = async () => {
    setExtending(true);
    try {
      await refreshSession();
      toast.success('로그인 시간이 연장되었습니다.');
    } catch {
      toast.error('로그인 시간을 연장하지 못했습니다. 다시 로그인해 주세요.');
      signOut();
    } finally {
      setExtending(false);
    }
  };

  return (
    <div
      className={cn(
        'inline-flex h-7 shrink-0 items-center gap-1 text-xs transition-colors',
        isWarning ? 'rounded-full bg-destructive/10 px-2.5 text-destructive' : 'text-muted-foreground',
      )}
    >
      <span className="flex items-center gap-1.5" title="로그인 남은 시간" role="timer" aria-live="off">
        <Clock className={cn('size-3.5', !isWarning && 'text-muted-foreground/80')} aria-hidden />
        <span className="sr-only">로그인 남은 시간: </span>
        <span className={cn('font-medium tabular-nums', !isWarning && 'text-foreground/80')}>
          {formatCountdown(remainingSec)}
        </span>
      </span>
      <Button
        variant="ghost"
        size="sm"
        className={cn(
          'h-6 rounded-md px-1.5 text-xs font-medium text-muted-foreground hover:text-foreground',
          isWarning && 'text-destructive hover:bg-destructive/15 hover:text-destructive',
        )}
        onClick={onExtend}
        disabled={extending}
        title="로그인 시간 연장"
      >
        <RefreshCw className={cn('size-3', extending && 'animate-spin')} aria-hidden />
        <span className="hidden sm:inline">연장</span>
        <span className="sr-only sm:hidden">로그인 시간 연장</span>
      </Button>
    </div>
  );
}
