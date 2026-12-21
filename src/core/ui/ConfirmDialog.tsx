import type { ReactNode } from 'react';
import { AlertTriangle, CircleAlert, Loader2 } from 'lucide-react';
import { cn } from '../utils/cn';
import { Button } from './button';
import { Modal } from './Modal';

type Props = {
  open: boolean;
  title: ReactNode;
  message?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  /** 삭제처럼 되돌릴 수 없는 작업이면 빨간 아이콘·버튼 */
  danger?: boolean;
  /** 확인 처리 중 (버튼 비활성화) */
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * window.confirm 대신 쓰는 공용 확인 창 (좌측 원형 아이콘 + 제목/본문 + 취소/확인).
 *   <ConfirmDialog open={open} title="삭제할까요?" danger onConfirm={doDelete} onCancel={() => setOpen(false)} />
 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmText = '확인',
  cancelText = '취소',
  danger,
  pending,
  onConfirm,
  onCancel,
}: Props) {
  const Icon = danger ? AlertTriangle : CircleAlert;

  return (
    <Modal
      open={open}
      plainBody
      onClose={onCancel}
      role="alertdialog"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onCancel} disabled={pending}>
            {cancelText}
          </Button>
          <Button
            variant={danger ? 'destructive' : 'default'}
            size="sm"
            onClick={onConfirm}
            disabled={pending}
            data-autofocus
          >
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            {confirmText}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3.5">
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-full',
            danger ? 'bg-destructive/12 text-destructive' : 'bg-primary/12 text-primary',
          )}
          aria-hidden
        >
          <Icon className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
          <h2 className="text-[15px] leading-snug font-semibold tracking-tight text-foreground">{title}</h2>
          {message && <div className="text-[13px] leading-relaxed text-muted-foreground">{message}</div>}
        </div>
      </div>
    </Modal>
  );
}
