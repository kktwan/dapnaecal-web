/** Base64Url → UTF-8 문자열. 형식이 잘못됐으면 예외를 던진다 */
const decodeBase64Url = (segment: string): string => {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

/**
 * JWT payload 의 exp(초)를 밀리초로 돌려준다.
 * 토큰이 없거나 형식이 잘못됐거나 exp 가 없으면 null
 */
export const getJwtExpMs = (token?: string | null): number | null => {
  if (!token) return null;
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const claims: unknown = JSON.parse(decodeBase64Url(payload));
    if (!claims || typeof claims !== 'object' || !('exp' in claims)) return null;
    const { exp } = claims as { exp?: unknown };
    return typeof exp === 'number' && Number.isFinite(exp) ? exp * 1000 : null;
  } catch {
    return null;
  }
};

const pad2 = (n: number) => String(n).padStart(2, '0');

/** 남은 초 → '00:00' · 'MM:SS' · 'H:MM:SS' */
export const formatCountdown = (remainingSeconds: number): string => {
  if (remainingSeconds <= 0) return '00:00';
  const total = Math.floor(remainingSeconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return hours > 0 ? `${hours}:${pad2(minutes)}:${pad2(seconds)}` : `${pad2(minutes)}:${pad2(seconds)}`;
};
