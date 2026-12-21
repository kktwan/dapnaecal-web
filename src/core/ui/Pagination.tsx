import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './button';

type Props = {
  /** 현재 페이지 (1부터) */
  page: number;
  /** 전체 건수 */
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
  /** 한 번에 보여줄 번호 버튼 수 */
  maxButtons?: number;
};

/** 이전 / 번호 / 다음 페이저. 번호는 현재 페이지를 가운데 두고 maxButtons 개까지만 */
export function Pagination({ page, total, pageSize, onChange, maxButtons = 10 }: Props) {
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const count = Math.min(maxButtons, lastPage);
  const from = Math.max(1, Math.min(page - Math.floor(maxButtons / 2) + 1, lastPage - count + 1));
  const pages = Array.from({ length: count }, (_, i) => from + i);

  return (
    <nav className="flex flex-wrap items-center justify-center gap-1 py-4" aria-label="페이지 이동">
      <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft aria-hidden />
        이전
      </Button>
      {pages.map((n) => (
        <Button
          key={n}
          variant={n === page ? 'outline' : 'ghost'}
          size="sm"
          className="min-w-8 px-2 tabular-nums"
          aria-current={n === page ? 'page' : undefined}
          onClick={() => onChange(n)}
        >
          {n}
        </Button>
      ))}
      <Button variant="ghost" size="sm" disabled={page >= lastPage} onClick={() => onChange(page + 1)}>
        다음
        <ChevronRight aria-hidden />
      </Button>
    </nav>
  );
}
