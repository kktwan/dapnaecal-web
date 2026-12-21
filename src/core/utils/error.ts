import axios from 'axios';

// 백엔드 공통 응답(ApiResponse) 오류 형식
//   { success: false, message: "...", errors?: [{ field, message }] }
// 예) 401 인증 실패 / 423 계정 잠금 / 400 @Valid 검증 실패

type FieldError = { field?: string; message?: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** 응답 본문(JSON 문자열일 수도 있다)을 객체로 */
const toBody = (data: unknown): unknown => {
  if (typeof data !== 'string') return data;
  const text = data.trim();
  if (!text.startsWith('{')) return text;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
};

/** ApiResponse 의 errors 배열 → "field: message" 줄 목록 */
const readFieldErrors = (body: Record<string, unknown>): string[] => {
  if (!Array.isArray(body.errors)) return [];
  return (body.errors as unknown[])
    .filter(isRecord)
    .map((fe: FieldError) => {
      const msg = typeof fe.message === 'string' ? fe.message.trim() : '';
      const field = typeof fe.field === 'string' ? fe.field.trim() : '';
      if (!msg) return field;
      return field ? `${field}: ${msg}` : msg;
    })
    .filter(Boolean);
};

export type ApiErrorInfo = {
  /** HTTP 상태코드 (HTTP 에러가 아니면 undefined) */
  status?: number;
  /** 사람이 읽을 대표 메시지 */
  message: string;
  /** 필드 검증 오류 ("field: message") */
  fieldErrors: string[];
};

const STATUS_MESSAGES: Record<number, string> = {
  400: '잘못된 요청입니다.',
  401: '로그인이 필요하거나 세션이 만료되었습니다.',
  403: '접근 권한이 없습니다.',
  404: '요청한 정보를 찾을 수 없습니다.',
  408: '요청 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.',
  409: '이미 처리 중이거나 충돌하는 요청입니다.',
  413: '업로드 파일 크기가 허용 한도를 초과했습니다.',
  429: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.',
  500: '서버 내부 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
  502: '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.',
  503: '서버가 일시적으로 응답하지 않습니다. 잠시 후 다시 시도해 주세요.',
  504: '서버 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.',
};

const isHtmlResponse = (text: string) => /^<(!doctype|html)\b/i.test(text);

/** 에러에서 상태코드·서버 메시지·필드 오류를 꺼낸다 */
export const parseApiError = (e: unknown): ApiErrorInfo => {
  if (axios.isAxiosError(e)) {
    const status = e.response?.status;
    if (!e.response) {
      const isTimeout = e.code === 'ECONNABORTED' || /timeout/i.test(e.message);
      return {
        status,
        message: isTimeout
          ? '요청 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.'
          : '서버에 연결할 수 없습니다. 네트워크 상태를 확인해 주세요.',
        fieldErrors: [],
      };
    }

    const body = toBody(e.response.data);
    if (isRecord(body)) {
      const fieldErrors = readFieldErrors(body);
      const message =
        (typeof body.message === 'string' && body.message.trim()) ||
        (typeof body.error === 'string' && body.error.trim()) ||
        (fieldErrors.length ? '' : (status != null ? STATUS_MESSAGES[status] : undefined) || JSON.stringify(body));
      return { status, message, fieldErrors };
    }
    const text = typeof body === 'string' ? body.trim() : '';
    const fallback = (status != null ? STATUS_MESSAGES[status] : undefined) || '요청을 처리하지 못했습니다.';
    return { status, message: text && !isHtmlResponse(text) ? text : fallback, fieldErrors: [] };
  }
  if (e instanceof Error) return { message: e.message, fieldErrors: [] };
  return { message: String(e), fieldErrors: [] };
};

/** 토스트용 한 줄 메시지 (상태코드 없이 서버 메시지만, 필드 오류는 첫 번째만 덧붙임) */
export const toErrorMessage = (e: unknown, fallback = '요청을 처리하지 못했습니다.'): string => {
  const { message, fieldErrors } = parseApiError(e);
  const first = fieldErrors[0];
  if (message && first) return `${message} (${first})`;
  return message || first || fallback;
};

// API 에러를 문구로: HTTP 에러면 "상태코드 + 서버 메시지" (+ 필드 오류 줄), 그 외(ApiResponseError 등)는 메시지만
export const toErrorText = (e: unknown): string => {
  const { status, message, fieldErrors } = parseApiError(e);
  const head = [status, message].filter((v) => v !== undefined && v !== '').join(' ');
  return [head, ...fieldErrors.map((f) => `· ${f}`)].filter(Boolean).join('\n');
};
