import type { ComponentProps } from 'react';
import { cn } from '../utils/cn';

function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex field-sizing-content min-h-24 w-full rounded-md px-3 py-2 text-sm leading-relaxed border border-input bg-background transition-[color,border-color,box-shadow] outline-none hover:border-muted-foreground/40 dark:bg-input/30',
        'placeholder:text-muted-foreground dark:bg-input/30',
        'focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15',
        'disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-field disabled:opacity-60',
        'aria-invalid:border-destructive aria-invalid:ring-destructive/20',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
