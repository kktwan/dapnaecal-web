import axios from 'axios';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { STORAGE_KEYS } from '../constants/storage';
import { setupHttpInterceptors } from '../services/http';
import { ApiResponseError } from '../utils/api-response';
import { AuthContext, type AuthState, type LoginCredentials } from './auth-context';
import { loadSession, saveSession, type AuthToken, type AuthUser, type StoredSession } from './token-storage';

export type AuthProviderProps = {
  children: ReactNode;
  /** rest-api 경로 prefix (기본: '/api') */
  apiBaseUrl?: string;
  /** 사내 직원 로그인 API 경로 (기본: `${apiBaseUrl}/api/v1/auth/login`) */
  loginEndpoint?: string;
  /** accessToken 재발급 API 경로 (기본: `${apiBaseUrl}/token/auth/refresh`) */
  refreshEndpoint?: string;
  /** sessionStorage 키 (기본: 'auth.session') */
  storageKey?: string;
  /** 로그아웃 시 함께 지울 사용자별 sessionStorage 키 목록 */
  clearStorageKeysOnSignOut?: readonly string[];
  /** 로그아웃 시 추가 실행할 콜백 (예: queryClient.clear()) */
  onSignOut?: () => void;
  /** 커스텀 refresh 함수 (미지정 시 기본 Gallup rest-api refresh 사용) */
  onRefreshToken?: (refreshToken: string) => Promise<string | null>;
};

/** 재발급 응답에서 accessToken 추출 (raw string / JSON { accessToken } / ApiResponse 모두 지원) */
const readAccessToken = (data: unknown): string | null => {
  let body: unknown = data;
  if (typeof body === 'string') {
    const text = body.trim();
    if (!text.startsWith('{')) return text || null;
    try {
      body = JSON.parse(text);
    } catch {
      return null;
    }
  }
  if (body && typeof body === 'object') {
    const o = body as Record<string, unknown>;
    if (typeof o.accessToken === 'string' && o.accessToken) return o.accessToken;
    if (o.data && typeof o.data === 'object') {
      const inner = o.data as Record<string, unknown>;
      if (typeof inner.accessToken === 'string' && inner.accessToken) return inner.accessToken;
    }
  }
  return null;
};

type LoginResponseEnvelope = {
  success?: boolean;
  message?: string;
  data?: {
    accessToken?: string;
    refreshToken?: string;
    expiresIn?: number;
    tokenType?: string;
    user?: AuthUser;
  };
};

/**
 * Gallup 사내 표준 인증 Provider.
 * - 토큰 발급(login) · 세션 복원/저장(sessionStorage) · Axios Bearer 첨부 · 401 자동 재발급 · 수동 연장(refreshSession)을 일괄 제공
 * - 각 서비스는 로그인 화면 디자인(LoginPage)만 자유롭게 구현하고 useAuth().login() 만 호출하면 된다.
 */
export function AuthProvider({
  children,
  apiBaseUrl = '/api',
  loginEndpoint,
  refreshEndpoint,
  storageKey = STORAGE_KEYS.AUTH_SESSION,
  clearStorageKeysOnSignOut = [],
  onSignOut,
  onRefreshToken,
}: AuthProviderProps) {
  const normalizedBase = apiBaseUrl.replace(/\/+$/, '');
  const resolvedLoginUrl = loginEndpoint ?? `${normalizedBase}/api/v1/auth/login`;
  const resolvedRefreshUrl = refreshEndpoint ?? `${normalizedBase}/token/auth/refresh`;

  const refreshFn = useCallback(
    async (refreshToken: string): Promise<string | null> => {
      if (onRefreshToken) return onRefreshToken(refreshToken);
      const res = await axios.post(resolvedRefreshUrl, { refreshToken });
      return readAccessToken(res.data);
    },
    [onRefreshToken, resolvedRefreshUrl],
  );

  // 첫 렌더 전에 인터셉터와 저장된 세션을 동기 초기화해야 자식 화면의 첫 API 호출부터 Bearer 토큰이 붙는다
  const httpRef = useRef<ReturnType<typeof setupHttpInterceptors> | null>(null);
  const ensureHttp = useCallback(() => {
    if (!httpRef.current) {
      httpRef.current = setupHttpInterceptors({
        apiBaseUrl: normalizedBase,
        refreshEndpoint: resolvedRefreshUrl,
        isAuthUrl: (url) =>
          !!url &&
          (url.startsWith(`${normalizedBase}/token/auth/`) || url.split('?')[0] === resolvedLoginUrl),
        refreshAccessToken: refreshFn,
      });
    }
    return httpRef.current;
  }, [normalizedBase, refreshFn, resolvedLoginUrl, resolvedRefreshUrl]);

  // 렌더 시점에 1회 동기 확보
  ensureHttp();

  const syncAuthTokens = useCallback(
    (s: StoredSession | null) => {
      const http = ensureHttp();
      if (s) {
        http.setAuthTokens({
          accessToken: s.token.accessToken ?? null,
          refreshToken: s.token.refreshToken ?? null,
        });
      } else {
        http.clearAuthTokens();
      }
    },
    [ensureHttp],
  );

  const [session, setSession] = useState<StoredSession | null>(() => {
    const restored = loadSession(storageKey);
    syncAuthTokens(restored);
    return restored;
  });

  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const signIn = useCallback(
    (tokens: AuthToken, user: AuthUser) => {
      const userId = user.userId?.trim() || null;
      const next: StoredSession = { token: tokens, user: { ...user, userId: userId ?? undefined }, username: userId };
      syncAuthTokens(next);
      saveSession(next, storageKey);
      setSession(next);
    },
    [storageKey, syncAuthTokens],
  );

  const login = useCallback(
    async ({ username, password }: LoginCredentials): Promise<AuthUser> => {
      const trimmed = username.trim();
      const res = await axios.post<LoginResponseEnvelope>(resolvedLoginUrl, { username: trimmed, password });
      const envelope = res.data;
      if (envelope?.success === false) {
        throw new ApiResponseError(envelope.message || '로그인에 실패했습니다.');
      }
      const body = envelope?.data;
      if (!body?.accessToken) {
        throw new ApiResponseError(envelope?.message || '로그인 응답에 accessToken 이 없습니다.');
      }
      const user: AuthUser = { ...body.user, userId: body.user?.userId || trimmed };
      signIn(
        {
          accessToken: body.accessToken,
          refreshToken: body.refreshToken,
          expiresIn: body.expiresIn,
          tokenType: body.tokenType,
        },
        user,
      );
      return user;
    },
    [resolvedLoginUrl, signIn],
  );

  const onSignOutRef = useRef(onSignOut);
  const clearKeysRef = useRef(clearStorageKeysOnSignOut);
  useEffect(() => {
    onSignOutRef.current = onSignOut;
    clearKeysRef.current = clearStorageKeysOnSignOut;
  });

  const signOut = useCallback(() => {
    syncAuthTokens(null);
    saveSession(null, storageKey);
    setSession(null);
    try {
      clearKeysRef.current.forEach((key) => sessionStorage.removeItem(key));
    } catch {
      // 스토리지 접근 실패 시 무시
    }
    onSignOutRef.current?.();
  }, [storageKey, syncAuthTokens]);

  const refreshSession = useCallback(async (): Promise<string> => {
    const rt = session?.token.refreshToken;
    if (!rt) throw new Error('refreshToken 없음');
    const nextAccess = await refreshFn(rt);
    if (!nextAccess) throw new Error('재발급 응답에 accessToken 이 없습니다.');
    httpRef.current?.setAuthTokens({ accessToken: nextAccess });
    setSession((prev) => {
      if (!prev) return prev;
      const next: StoredSession = { ...prev, token: { ...prev.token, accessToken: nextAccess } };
      saveSession(next, storageKey);
      return next;
    });
    return nextAccess;
  }, [refreshFn, session?.token.refreshToken, storageKey]);

  // React StrictMode(개발 모드 mount → cleanup → remount)에서도 인터셉터와 토큰이 유지되도록 마운트 시 복구
  useEffect(() => {
    const http = ensureHttp();
    syncAuthTokens(sessionRef.current);
    const offRefreshed = http.setTokenRefreshedHandler((accessToken) =>
      setSession((prev) => {
        if (!prev) return prev;
        const next: StoredSession = { ...prev, token: { ...prev.token, accessToken } };
        saveSession(next, storageKey);
        return next;
      }),
    );
    const offUnauthorized = http.setUnauthorizedHandler(signOut);
    return () => {
      offRefreshed();
      offUnauthorized();
      http.eject();
      if (httpRef.current === http) httpRef.current = null;
    };
  }, [ensureHttp, signOut, storageKey, syncAuthTokens]);

  const value = useMemo<AuthState>(
    () => ({
      token: session?.token ?? null,
      user: session?.user ?? null,
      username: session?.user?.userId ?? session?.username ?? null,
      isAuthenticated: !!session?.token.accessToken,
      login,
      signIn,
      signOut,
      refreshSession,
    }),
    [session, login, signIn, signOut, refreshSession],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
