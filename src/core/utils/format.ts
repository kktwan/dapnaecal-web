// 화면 표시용 포맷 함수 (순수 함수, 어떤 기능에서도 쓸 수 있다)

const pad = (n: number) => String(n).padStart(2, '0');

/** 20111123 → 2011-11-23 (8자리가 아니면 그대로) */
export const ymd = (v?: string | null) =>
  v && v.length === 8 ? `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}` : (v ?? '');

/** 2359 → 23:59 (4자리가 아니면 그대로) */
export const hm = (v?: string | null) => (v && v.length === 4 ? `${v.slice(0, 2)}:${v.slice(2)}` : (v ?? ''));

const toDate = (v: Date | string | number | null | undefined): Date | null => {
  if (v === null || v === undefined || v === '') return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Date | ISO 문자열 | timestamp → 2024-01-31 (잘못된 값이면 fallback) */
export const formatDate = (v: Date | string | number | null | undefined, fallback = '') => {
  const d = toDate(v);
  return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : fallback;
};

/** Date | ISO 문자열 | timestamp → 2024-01-31 13:05:09 */
export const formatDateTime = (v: Date | string | number | null | undefined, fallback = '') => {
  const d = toDate(v);
  return d ? `${formatDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` : fallback;
};

/** Date | ISO 문자열 | timestamp → 13:05:09 */
export const formatTime = (v: Date | string | number | null | undefined, fallback = '') => {
  const d = toDate(v);
  return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` : fallback;
};

/** 1234567 → 1,234,567 (숫자가 아니면 fallback) */
export const formatNumber = (v: number | string | null | undefined, fallback = '-', options?: Intl.NumberFormatOptions) => {
  if (v === null || v === undefined || v === '') return fallback;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n.toLocaleString('ko-KR', options) : fallback;
};
