import { useEffect, useState } from 'react';

/**
 * 값이 delay(ms) 동안 바뀌지 않을 때만 갱신된 값을 돌려준다.
 * 예) 입력할 때마다 검색하지 않고 멈췄을 때만 검색
 *   const debounced = useDebounce(keyword, 300);
 *   useQuery({ queryKey: ['search', debounced], ... })
 */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(id);
  }, [value, delay]);

  return debounced;
}
