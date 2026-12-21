import { createContext, useContext } from 'react';
import type { AuthToken, AuthUser } from './token-storage';

export type LoginCredentials = {
  username: string;
  password: string;
};

export type AuthState = {
  /** 로그인 응답 토큰 (accessToken, refreshToken, expiresIn …). 로그인 전이면 null */
  token: AuthToken | null;
  /** 로그인 사용자 (userId, name, role). 로그인 전이면 null */
  user: AuthUser | null;
  /** 로그인 계정 ID (= user.userId). 로그인 전이면 null */
  username: string | null;
  /** accessToken 존재 여부 */
  isAuthenticated: boolean;
  /** 사내 표준 로그인 API 호출 → 토큰 발급·세션 저장까지 한 번에 처리 */
  login: (credentials: LoginCredentials) => Promise<AuthUser>;
  /** 외부/SSO 등에서 발급받은 토큰·사용자를 직접 세션에 등록 */
  signIn: (tokens: AuthToken, user: AuthUser) => void;
  /** 로그아웃 (토큰·세션·사용자 스코프 스토리지 초기화) */
  signOut: () => void;
  /** accessToken 수동 연장 (상단 [연장] 버튼용) */
  refreshSession: () => Promise<string>;
};

export const AuthContext = createContext<AuthState | null>(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth 는 AuthProvider 안에서만 사용해야 합니다.');
  return ctx;
};
