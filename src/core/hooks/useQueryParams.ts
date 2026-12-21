import { useCallback, useMemo } from 'react';
import { useSearchParams, type NavigateOptions } from 'react-router';

export type QueryValue = string | number | boolean | null | undefined;
export type QueryPatch = Record<string, QueryValue>;

/**
 * 검색 조건·페이지 같은 화면 상태를 주소(?q=..&page=..)에 두기 위한 useSearchParams 래퍼.
 *
 *   const { get, getNumber, update } = useQueryParams();
 *   const page = getNumber('page', 1);
 *   update({ q: '홍길동', page: null });   // null / undefined / '' 는 주소에서 지운다
 */
export function useQueryParams() {
  const [params, setParams] = useSearchParams();

  const get = useCallback((key: string, fallback = '') => params.get(key) ?? fallback, [params]);

  const getNumber = useCallback(
    (key: string, fallback = 0) => {
      const raw = params.get(key);
      if (raw === null || raw.trim() === '') return fallback;
      const n = Number(raw);
      return Number.isFinite(n) ? n : fallback;
    },
    [params],
  );

  const update = useCallback(
    (patch: QueryPatch, options?: NavigateOptions) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(patch).forEach(([k, v]) =>
          v === null || v === undefined || v === '' ? next.delete(k) : next.set(k, String(v)),
        );
        return next;
      }, options),
    [setParams],
  );

  return useMemo(() => ({ params, get, getNumber, update }), [params, get, getNumber, update]);
}
