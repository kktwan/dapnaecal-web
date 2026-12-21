import type { ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { cn } from '../utils/cn';
import { CodeBlock } from './CodeBlock';

type Props = {
  /** HTTP 상태 코드 등 (404, 500 …). 있으면 경고 아이콘 대신 크게 보인다 */
  status?: number;
  title: ReactNode;
  description?: ReactNode;
  /** 에러 원문 (개발자 확인용) */
  detail?: string;
  /** 하단 버튼 (새로고침 · 다시 시도 · 처음으로 …) */
  actions?: ReactNode;
  /** 화면 전체 높이 가운데 정렬 (Layout 바깥에서 쓸 때) */
  fullScreen?: boolean;
  className?: string;
};

/** 에러 화면 공통 모양. ErrorBoundary(앱 전체)와 RouteErrorPage(라우트)가 같이 쓴다 */
export function ErrorFallback({ status, title, description, detail, actions, fullScreen, className }: Props) {
  return (
    <section
      role="alert"
      className={cn(
        'mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-4 py-20 text-center',
        fullScreen && 'min-h-screen justify-center',
        className,
      )}
    >
      {status !== undefined ? (
        <p className="text-4xl font-bold tracking-tight tabular-nums">{status}</p>
      ) : (
        <span className="grid size-14 place-items-center rounded-full bg-destructive/10 text-destructive">
          <TriangleAlert className="size-7" aria-hidden />
        </span>
      )}
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {detail && (
        <CodeBlock className="max-h-60 w-full overflow-auto text-left whitespace-pre-wrap text-destructive">
          {detail}
        </CodeBlock>
      )}
      {actions && <div className="flex flex-wrap justify-center gap-2">{actions}</div>}
    </section>
  );
}
