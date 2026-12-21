import { Loader2 } from 'lucide-react';
import { cn } from '../utils/cn';

type Props = {
  label?: string;
  /** 한 줄짜리 작은 로딩 표시 (카드·표·모달 안). 기본은 페이지 영역을 채우는 큰 표시 */
  inline?: boolean;
  className?: string;
};

/** 페이지 코드(lazy chunk)나 데이터를 기다리는 동안 보여주는 자리 표시 */
export function PageLoader({ label = '불러오는 중…', inline = false, className }: Props) {
  if (inline) {
    return (
      <span
        className={cn('inline-flex items-center gap-2 text-sm text-muted-foreground', className)}
        role="status"
        aria-live="polite"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <div
      className={cn('flex min-h-48 items-center justify-center gap-2.5 text-sm text-muted-foreground', className)}
      role="status"
      aria-live="polite"
    >
      <Loader2 className="size-5 animate-spin" aria-hidden />
      <span>{label}</span>
    </div>
  );
}
