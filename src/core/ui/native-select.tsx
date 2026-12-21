import type { ComponentProps } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../utils/cn';

type NativeSelectProps = Omit<ComponentProps<'select'>, 'size'> & {
  /** 입력 높이 프리셋 (SelectTrigger 의 size 와 동일: default=36px, sm=32px) */
  size?: 'default' | 'sm';
};

/**
 * 브라우저 기본 <select> 를 Input 과 같은 모양으로 (옵션 목록은 OS 기본 UI)
 * className(너비 등)은 화살표를 감싼 바깥 칸에 준다 → 화살표가 항상 칸 안쪽 오른쪽에 붙는다
 */
function NativeSelect({ className, size = 'default', ...props }: NativeSelectProps) {
  return (
    <div data-slot="native-select-wrapper" className={cn('relative w-full', className)}>
      <select
        data-slot="native-select"
        className={cn(
          'flex w-full min-w-0 appearance-none rounded-md border border-input bg-background py-1 pr-8 pl-3 transition-[color,border-color,box-shadow] outline-none hover:border-muted-foreground/40 dark:bg-input/30',
          size === 'sm' ? 'h-8 text-xs' : 'h-9 text-sm',
          'focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15',
          'disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-field disabled:opacity-60',
        )}
        {...props}
      />
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  );
}

export { NativeSelect };
