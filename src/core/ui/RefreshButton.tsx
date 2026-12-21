import { RefreshCw } from 'lucide-react';
import { cn } from '../utils/cn';
import { Button, type ButtonProps } from './button';

type Props = {
  /** 조회·재요청 중이면 아이콘 회전 */
  loading?: boolean;
  onClick: () => void;
  disabled?: boolean;
  label?: string;
  variant?: ButtonProps['variant'];
  className?: string;
};

/** 화면 공통 새로고침 아이콘 버튼 (기본 outline · 32px 정사각형) */
export function RefreshButton({
  loading = false,
  onClick,
  disabled = false,
  label = '새로고침',
  variant = 'outline',
  className,
}: Props) {
  return (
    <Button
      type="button"
      variant={variant}
      size="icon"
      className={cn('size-8 shrink-0 text-muted-foreground hover:text-foreground', className)}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
    >
      <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} aria-hidden />
    </Button>
  );
}
