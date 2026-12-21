import { STORAGE_KEYS } from '../constants/storage';

export type AuthToken = {
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  tokenType?: string;
};

export type AuthUser = {
  userId?: string;
  name?: string;
  role?: string;
  [key: string]: unknown;
};

export type StoredSession = {
  token: AuthToken;
  user?: AuthUser;
  username: string | null;
};

export type AuthSession = StoredSession;

const isToken = (v: unknown): v is AuthToken =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as AuthToken).accessToken === 'string' &&
  !!(v as AuthToken).accessToken;

const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);

const toUser = (v: unknown): AuthUser | undefined => {
  if (typeof v !== 'object' || v === null) return undefined;
  const o = v as Record<string, unknown>;
  const user: AuthUser = { ...o, userId: str(o.userId), name: str(o.name), role: str(o.role) };
  return user.userId || user.name ? user : undefined;
};

export const loadSession = (storageKey: string = STORAGE_KEYS.AUTH_SESSION): StoredSession | null => {
  try {
    sessionStorage.removeItem('auth.token');
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession> | null;
    if (!parsed || !isToken(parsed.token)) return null;
    const user = toUser(parsed.user);
    const username = user?.userId ?? (typeof parsed.username === 'string' ? parsed.username : null);
    return { token: parsed.token, user, username };
  } catch {
    return null;
  }
};

export const saveSession = (session: StoredSession | null, storageKey: string = STORAGE_KEYS.AUTH_SESSION) => {
  try {
    if (session) sessionStorage.setItem(storageKey, JSON.stringify(session));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // 저장소 접근이 막힌 환경에서도 메모리 상태로는 동작한다
  }
};
