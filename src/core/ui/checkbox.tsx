import type { ComponentProps } from 'react';
import { cn } from '../utils/cn';

type CheckboxProps = Omit<ComponentProps<'input'>, 'type' | 'checked' | 'onChange' | 'ref'> & {
  /** 'indeterminate' 면 일부 선택 상태(—)로 그린다 */
  checked?: boolean | 'indeterminate';
  onCheckedChange?: (checked: boolean) => void;
};

/** shadcn/ui Checkbox 와 같은 API. 의존성 없이 네이티브 input 을 쓴다 (키보드·스크린리더 기본 지원) */
function Checkbox({ className, checked = false, onCheckedChange, ...props }: CheckboxProps) {
  return (
    <input
      type="checkbox"
      data-slot="checkbox"
      ref={(el) => {
        if (el) el.indeterminate = checked === 'indeterminate';
      }}
      checked={checked === true}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      className={cn(
        'size-4 shrink-0 cursor-pointer rounded-[4px] align-middle accent-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export { Checkbox, type CheckboxProps };
