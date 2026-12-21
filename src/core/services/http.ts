import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';

export type AuthTokens = {
  accessToken: string | null;
  refreshToken: string | null;
};

export type HttpInterceptorsOptions = {
  /** axios 인스턴스 (기본: axios 기본 인스턴스 — Orval 생성 코드와 호환) */
  instance?: AxiosInstance;
  /** Bearer 토큰을 붙일 경로 prefix (기본: '/api') */
  apiBaseUrl?: string;
  /** 401 이어도 refresh 를 시도하지 않을 경로 판별 함수 */
  isAuthUrl?: (url?: string) => boolean;
  /** 만료된 accessToken 을 붙이지 않을 refresh 경로 */
  refreshEndpoint?: string;
  /** refreshToken 으로 새 accessToken 을 발급받는 함수 */
  refreshAccessToken: (refreshToken: string) => Promise<string | null>;
};

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

/**
 * Gallup 공통 Axios 인증 인터셉터 설정.
 * - 요청: apiBaseUrl 하위 요청에 Bearer 토큰 자동 첨부
 * - 응답: 401 발생 시 동시 요청을 하나의 refresh Promise 로 묶어 1회 재발급 후 재시도
 */
export function setupHttpInterceptors(options: HttpInterceptorsOptions) {
  const instance = options.instance ?? axios;
  const baseUrl = (options.apiBaseUrl ?? '/api').replace(/\/+$/, '');
  const apiPrefix = `${baseUrl}/`;
  const refreshEndpoint = options.refreshEndpoint ?? `${baseUrl}/token/auth/refresh`;
  const isApiUrl = (url?: string) => !!url && url.startsWith(apiPrefix);
  const isAuthUrl =
    options.isAuthUrl ??
    ((url?: string) =>
      !!url &&
      (url.startsWith(`${baseUrl}/token/auth/`) || url.split('?')[0] === `${baseUrl}/api/v1/auth/login`));

  let tokens: AuthTokens = { accessToken: null, refreshToken: null };
  let onUnauthorized: (() => void) | null = null;
  let onTokenRefreshed: ((accessToken: string) => void) | null = null;
  let refreshPromise: Promise<string | null> | null = null;

  const setAuthTokens = (next: Partial<AuthTokens>) => {
    tokens = { ...tokens, ...next };
  };

  const clearAuthTokens = () => {
    tokens = { accessToken: null, refreshToken: null };
  };

  const setUnauthorizedHandler = (fn: (() => void) | null) => {
    onUnauthorized = fn;
    return () => {
      if (onUnauthorized === fn) onUnauthorized = null;
    };
  };

  const setTokenRefreshedHandler = (fn: ((accessToken: string) => void) | null) => {
    onTokenRefreshed = fn;
    return () => {
      if (onTokenRefreshed === fn) onTokenRefreshed = null;
    };
  };

  const reqId = instance.interceptors.request.use((config) => {
    if (tokens.accessToken && isApiUrl(config.url) && config.url !== refreshEndpoint) {
      config.headers.Authorization = `Bearer ${tokens.accessToken}`;
    }
    return config;
  });

  const resId = instance.interceptors.response.use(
    (res) => res,
    async (error) => {
      const config = error?.config as RetriableConfig | undefined;
      if (
        error?.response?.status !== 401 ||
        !config ||
        config._retry ||
        !isApiUrl(config.url) ||
        isAuthUrl(config.url)
      ) {
        return Promise.reject(error);
      }

      if (!tokens.refreshToken) {
        onUnauthorized?.();
        return Promise.reject(error);
      }

      config._retry = true;
      try {
        if (!refreshPromise) {
          const rt = tokens.refreshToken;
          refreshPromise = options
            .refreshAccessToken(rt)
            .then((nextAccess) => {
              if (!nextAccess) return null;
              tokens = { ...tokens, accessToken: nextAccess };
              onTokenRefreshed?.(nextAccess);
              return nextAccess;
            })
            .catch(() => null)
            .finally(() => {
              refreshPromise = null;
            });
        }
        const nextAccess = await refreshPromise;
        if (!nextAccess) {
          clearAuthTokens();
          onUnauthorized?.();
          return Promise.reject(error);
        }
        config.headers.Authorization = `Bearer ${nextAccess}`;
        return instance(config);
      } catch {
        clearAuthTokens();
        onUnauthorized?.();
        return Promise.reject(error);
      }
    },
  );

  const eject = () => {
    instance.interceptors.request.eject(reqId);
    instance.interceptors.response.eject(resId);
  };

  return {
    setAuthTokens,
    clearAuthTokens,
    setUnauthorizedHandler,
    setTokenRefreshedHandler,
    eject,
  };
}
