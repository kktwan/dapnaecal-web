import { QueryClient, type QueryClientConfig } from '@tanstack/react-query';

/** Gallup 공통 TanStack Query 기본 옵션 (각 앱에서 new QueryClient(DEFAULT_QUERY_CLIENT_OPTIONS) 로 사용) */
export const DEFAULT_QUERY_CLIENT_OPTIONS = {
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
  },
} as const satisfies QueryClientConfig;

/** Gallup 공통 TanStack QueryClient 팩토리 (앱별 옵션 덮어쓰기 가능) */
export const createQueryClient = (overrides?: QueryClientConfig) =>
  new QueryClient({
    defaultOptions: {
      queries: {
        ...DEFAULT_QUERY_CLIENT_OPTIONS.defaultOptions.queries,
        ...overrides?.defaultOptions?.queries,
      },
      mutations: {
        ...overrides?.defaultOptions?.mutations,
      },
    },
    ...overrides,
  });

export const queryClient = createQueryClient();
