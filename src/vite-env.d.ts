/// <reference types="vite/client" />

// .env 에 추가한 VITE_* 값은 여기에도 타입을 적는다 (오타·누락을 컴파일 단계에서 잡기 위해)
interface ImportMetaEnv {
  readonly VITE_APP_TITLE?: string;
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
