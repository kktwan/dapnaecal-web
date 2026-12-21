import type { ComponentProps } from 'react';
import { cn } from '../utils/cn';

function Input({ className, type, ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'flex h-9 w-full min-w-0 rounded-md px-3 py-1 text-sm border border-input bg-background transition-[color,border-color,box-shadow] outline-none hover:border-muted-foreground/40 dark:bg-input/30',
        'placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30',
        'file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground',
        'focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15',
        'disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-field disabled:opacity-60',
        'aria-invalid:border-destructive aria-invalid:ring-destructive/20',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
