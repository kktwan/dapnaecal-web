import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';
import { cn } from '../utils/cn';
import { Button, type ButtonProps } from './button';

export type ActionMenuItem =
  | {
      key: string;
      label: ReactNode;
      icon?: ReactNode;
      onSelect: () => void;
      /** 삭제·종료처럼 되돌리기 어려운 작업이면 빨간 글자 */
      destructive?: boolean;
      disabled?: boolean;
      /** 마우스를 올리면 보이는 안내 (비활성 사유 등) */
      title?: string;
    }
  | { key: string; separator: true };

type Props = {
  items: ActionMenuItem[];
  /** 트리거 버튼 접근성 이름 */
  label?: string;
  /** 트리거 버튼 스타일 (기본 ghost, 상세 헤더는 outline 권장) */
  triggerVariant?: ButtonProps['variant'];
  /** 트리거 버튼 클래스 */
  triggerClassName?: string;
  /** 메뉴 정렬 (기본 오른쪽 끝 맞춤) */
  align?: 'start' | 'end';
  disabled?: boolean;
  /** 아이콘(⋯) 대신 글자 버튼으로 (예: 도구 ▾) */
  triggerContent?: ReactNode;
};

/**
 * [⋯] 보조 작업 메뉴. 바깥 클릭 / Escape 로 닫히고, 항목을 고르면 닫은 뒤 onSelect 를 부른다.
 *   <ActionMenu items={[{ key: 'delete', label: '삭제', destructive: true, onSelect: onDelete }]} />
 */
export function ActionMenu({
  items,
  label = '더보기',
  triggerVariant = 'ghost',
  triggerClassName,
  align = 'end',
  disabled,
  triggerContent,
}: Props) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; ready: boolean }>({ top: 0, left: 0, ready: false });
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const close = () => {
    setOpen(false);
    setPos((p) => (p.ready ? { ...p, ready: false } : p));
  };

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const tr = triggerRef.current?.getBoundingClientRect();
      const mr = menuRef.current?.getBoundingClientRect();
      if (!tr || !mr) return;
      const gap = 4;
      const pad = 8;
      let top = tr.bottom + gap;
      if (top + mr.height > window.innerHeight - pad && tr.top - gap - mr.height >= pad) {
        top = tr.top - gap - mr.height;
      }
      let left = align === 'end' ? tr.right - mr.width : tr.left;
      left = Math.max(pad, Math.min(left, window.innerWidth - mr.width - pad));
      setPos({ top, left, ready: true });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        close();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // 앞뒤·연속 구분선은 그리지 않는다
  const visible = items.filter((item, i, arr) => {
    if (!('separator' in item)) return true;
    const prev = arr.slice(0, i).filter((x) => !('separator' in x));
    const next = arr.slice(i + 1).filter((x) => !('separator' in x));
    return prev.length > 0 && next.length > 0 && !('separator' in arr[i - 1]);
  });

  return (
    <div ref={triggerRef} className="relative">
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerContent ? 'sm' : 'icon'}
        className={cn(triggerContent ? 'h-8 text-xs' : 'size-8 text-muted-foreground', triggerClassName)}
        onClick={() => (open ? close() : setOpen(true))}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
      >
        {triggerContent ?? <MoreHorizontal className="size-4" aria-hidden />}
      </Button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ top: pos.top, left: pos.left }}
            className={cn(
              'fixed z-50 min-w-36 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md',
              pos.ready ? 'animate-in fade-in-0 zoom-in-95' : 'invisible',
            )}
          >
            {visible.map((item) =>
              'separator' in item ? (
                <div key={item.key} className="my-1 h-px bg-border" role="separator" />
              ) : (
                <button
                  key={item.key}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  title={item.title}
                  onClick={() => {
                    close();
                    item.onSelect();
                  }}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs whitespace-nowrap transition-colors enabled:hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-3.5 [&_svg]:shrink-0',
                    item.destructive && 'text-destructive enabled:hover:bg-destructive/10',
                  )}
                >
                  {item.icon}
                  {item.label}
                </button>
              ),
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
