import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { cn } from '../utils/cn';

type Props = {
  /** 이 스크롤(px) 이상 내려갔을 때 버튼 표시 (기본 360) */
  threshold?: number;
  className?: string;
};

/** 긴 화면에서 맨 위로 한 번에 이동하는 플로팅 원형 버튼 */
export function ScrollToTopButton({ threshold = 360, className }: Props) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > threshold);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold]);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="맨 위로 이동"
      title="맨 위로"
      className={cn(
        'fixed right-6 bottom-16 z-30 inline-flex size-10 items-center justify-center rounded-full border bg-card/95 text-foreground shadow-md backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
        className,
      )}
    >
      <ArrowUp className="size-4" aria-hidden />
    </button>
  );
}
