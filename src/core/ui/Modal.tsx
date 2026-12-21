import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '../utils/cn';
import { Button } from './button';

type Props = {
  open: boolean;
  title?: ReactNode;
  /** Escape 키, 바깥(배경) 클릭, 닫기 버튼 */
  onClose: () => void;
  children?: ReactNode;
  /** 하단 버튼 영역 */
  footer?: ReactNode;
  /** 배경 클릭으로 닫을지 (기본 true) */
  closeOnBackdrop?: boolean;
  /** 접근성 역할 (확인 창은 alertdialog) */
  role?: 'dialog' | 'alertdialog';
  /** 상자 너비 (기본 md). 내용이 길면 본문만 스크롤된다 */
  size?: 'md' | 'lg' | 'xl' | '4xl';
  /** 본문 글자색을 기본 전경색으로 (입력 폼 모달) */
  plainBody?: boolean;
};

const SIZE_CLASS = { md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-3xl', '4xl': 'max-w-4xl' } as const;

/** 중첩 모달(Modal 위 ConfirmDialog 등) 닫힘 순서가 꼬여 body overflow:hidden 이 남는 현상 방지 */
let openModalCount = 0;
let savedBodyOverflow = '';

function lockBodyScroll() {
  if (openModalCount === 0) {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  openModalCount += 1;
}

function unlockBodyScroll() {
  openModalCount = Math.max(0, openModalCount - 1);
  if (openModalCount === 0) {
    document.body.style.overflow = savedBodyOverflow;
  }
}

/** 가벼운 모달. body 에 portal 로 띄우고, 열릴 때 포커스를 옮기고 닫히면 원래 자리로 돌려준다 */
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  closeOnBackdrop = true,
  role = 'dialog',
  size = 'md',
  plainBody,
}: Props) {
  const titleId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  // 최신 onClose 를 effect 에서 쓰기 위해 (onClose 가 바뀔 때마다 effect 를 다시 걸지 않도록)
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const box = boxRef.current;
    // data-autofocus → 첫 입력/버튼 → 상자 자체 순으로 포커스
    (
      box?.querySelector<HTMLElement>('[data-autofocus]') ??
      box?.querySelector<HTMLElement>(
        '[data-modal-body] input, [data-modal-body] button, [data-modal-footer] button',
      ) ??
      box
    )?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    document.addEventListener('keydown', onKey);
    lockBodyScroll();
    return () => {
      document.removeEventListener('keydown', onKey);
      unlockBodyScroll();
      prevFocus?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={boxRef}
        role={role}
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={cn(
          'flex max-h-[calc(100dvh-2rem)] w-full flex-col gap-3.5 rounded-xl border bg-background p-5 text-foreground shadow-lg outline-none',
          SIZE_CLASS[size],
        )}
      >
        {title && (
          <div className="flex shrink-0 items-center justify-between gap-4">
            <h2 id={titleId} className="text-[15px] leading-snug font-semibold tracking-tight">
              {title}
            </h2>
            <Button
              variant="ghost"
              size="icon"
              className="-mr-1.5 size-7 text-muted-foreground"
              aria-label="닫기"
              onClick={onClose}
            >
              <X className="size-4" />
            </Button>
          </div>
        )}
        {children && (
          <div
            data-modal-body
            className={cn(
              '-mx-5 min-h-0 overflow-y-auto px-5 text-sm leading-relaxed',
              plainBody ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            {children}
          </div>
        )}
        {footer && (
          <div data-modal-footer className="flex shrink-0 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
