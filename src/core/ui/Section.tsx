import type { ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';

type Props = {
  title: ReactNode;
  description?: ReactNode;
  /** 흐리게 + 입력 막기 (로그인 전 등) */
  disabled?: boolean;
  className?: string;
  children: ReactNode;
};

/** 제목이 있는 카드 한 덩어리 */
export function Section({ title, description, disabled, className, children }: Props) {
  return (
    <Card
      aria-disabled={disabled || undefined}
      className={cn('mb-4', disabled && 'pointer-events-none opacity-55 select-none', className)}
    >
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}
