import type { ComponentProps } from 'react';
import { cn } from '../utils/cn';

type Props = ComponentProps<'pre'> & {
  /** 넘기면 보기 좋게 들여쓴 JSON 으로 보여준다 (children 대신) */
  json?: unknown;
};

/** JSON·코드·에러 원문 미리보기 (고정폭 글꼴, 넘치면 가로 스크롤) */
export function CodeBlock({ json, className, children, ...props }: Props) {
  return (
    <pre
      data-slot="code-block"
      className={cn('overflow-x-auto rounded-lg border bg-muted/50 p-3 font-mono text-xs leading-relaxed', className)}
      {...props}
    >
      {json !== undefined ? JSON.stringify(json, null, 2) : children}
    </pre>
  );
}
