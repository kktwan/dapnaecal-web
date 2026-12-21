import type { AuthUser } from '@/features/auth/AuthModal';

const USER_KEY = 'dapnaecal_auth_user';
const TOKEN_KEY = 'dapnaecal_access_token';

export function getStoredAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function getStoredAccessToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredAuthSession(user: AuthUser | null, accessToken?: string | null) {
  if (!user) {
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(TOKEN_KEY);
  } else {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    if (accessToken) localStorage.setItem(TOKEN_KEY, accessToken);
  }
}
