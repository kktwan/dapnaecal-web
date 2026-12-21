// Gallup 백엔드 공통 응답 처리 (rest-api, fast-api, gofm …)
//
// Gallup 백엔드는 대부분 { RETURN: { TYPE, MESSAGE }, DATA } 껍데기로 응답한다.
//  - 명세에 DATA 의 모양이 없으면 orval 은 응답 타입을 {[key: string]: unknown} 으로만 만든다
//  - 실패도 HTTP 200 + RETURN.TYPE = 'E' 로 올 수 있다 → 그냥 두면 React Query 가 "성공"으로 처리한다
// 그래서 응답을 unwrapApiResponse() 로 한 번 벗기고, 'E' 면 ApiResponseError 로 바꾼다.
//
//   const data = unwrapApiResponse<Item[]>(await getSomething());

export type ApiReturn = {
  /** 'S' = 성공, 'E' = 실패 (백엔드에 따라 다른 코드가 올 수 있음) */
  TYPE: 'S' | 'E' | string;
  MESSAGE: string;
};

export type ApiResult<T> = {
  RETURN: ApiReturn;
  DATA: T;
};

/** 응답은 HTTP 200 이지만 RETURN.TYPE 이 'E' 인 경우 */
export class ApiResponseError extends Error {
  readonly type: string;

  constructor(message: string, type = 'E') {
    super(message || '요청을 처리하지 못했습니다.');
    this.name = 'ApiResponseError';
    this.type = type;
  }
}

/** RETURN/DATA 껍데기인지 확인 */
export const isApiResult = (body: unknown): body is ApiResult<unknown> =>
  typeof body === 'object' && body !== null && 'RETURN' in body;

/**
 * axios 응답({ data }) 또는 본문 자체를 받아 DATA 만 돌려준다.
 * RETURN.TYPE 이 'E' 면 ApiResponseError 를 던진다.
 */
export const unwrapApiResponse = <T>(res: { data: unknown }): T => {
  const body = res.data as ApiResult<T> | undefined;
  if (body?.RETURN?.TYPE === 'E') throw new ApiResponseError(body.RETURN.MESSAGE, body.RETURN.TYPE);
  return body?.DATA as T;
};

/* ── 차세대 rest-api 공통 응답 (com.gallup.core.dto.ApiResponse<T>) ── */

export type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data?: T | null;
};

/** ApiResponse<T> 껍데기를 벗긴다. success=false 면 ApiResponseError, 데이터가 없으면 null */
export const unwrap = async <T>(req: Promise<{ data: ApiEnvelope<T> }>): Promise<T | null> => {
  const body = (await req).data;
  if (body && body.success === false) throw new ApiResponseError(body.message);
  return body?.data ?? null;
};

/** 목록 응답 (null → []) */
export const unwrapList = async <T>(req: Promise<{ data: ApiEnvelope<T[]> }>): Promise<T[]> =>
  (await unwrap(req)) ?? [];

/** 응답 데이터가 꼭 있어야 하는 변경 API (없으면 오류) */
export const unwrapRequired = async <T>(req: Promise<{ data: ApiEnvelope<T> }>, what: string): Promise<T> => {
  const data = await unwrap(req);
  if (data == null) throw new ApiResponseError(`${what} 결과를 받지 못했습니다.`);
  return data;
};

/** 빈 문자열 · undefined · null 파라미터 제거 (서버 기본값 사용) */
export const compactParams = <T extends object>(params?: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  ) as Partial<T>;
