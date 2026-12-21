# dapnaecal-web

**답내캘 (답답해서 내가 만든 AI 캘린더)** 프론트엔드 웹 & PWA 애플리케이션입니다.

- **Live Service**: https://dapnaecal.duckdns.org
- **Backend Repo**: [kktwan/dapnaecal-api](https://github.com/kktwan/dapnaecal-api)

---

## Tech Stack
- **Core**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Radix UI
- **Routing / State**: React Router v8, TanStack React Query v5, Axios (`src/features/api/client.ts`)
- **PWA / Realtime**: Web App Manifest (`public/manifest.json`), Service Worker (`public/sw.js`), Web Push API, EventSource (SSE)
- **Deploy**: Multi-stage Docker (Node → Nginx), GitHub Actions ARM64 → GHCR → Oracle Cloud A1 Blue-Green 무중단 배포

---

## Key Features
- **다중 캘린더 & 공유 협업**
  - 개인 · 공유 캘린더 생성, 표시 ON/OFF, 삭제/나가기
  - 초대 코드 복사 & 참여, 공유 캘린더별 연결 멤버 목록 표시
  - 공유 일정 댓글 및 실시간 SSE 동기화
- **AI 캘린더 비서 (슬라이드 채팅 패널)**
  - Gemini AI 대화로 자연어 일정 등록 · 수정 · 삭제 · 브리핑 · 할 일 관리
  - 대화 내역 서버 DB 영구 저장 (새로고침 및 PC ↔ 모바일 동기화 + 대화 비우기)
- **편리한 일정 관리 UX**
  - 월간 / 주간 / 일간 / 목록 4종 뷰 + 모바일 최적화 레이아웃
  - 30분 단위 시간 선택 + `+30분 / +1시간 / +2시간 / +3시간` 원클릭 버튼
  - 일정 시작 전 알림 설정 (`정시 / 10분 전 / 30분 전 / 1시간 전 / 하루 전`)
  - 카카오 로컬 장소 검색 및 지도(카카오맵/네이버지도) 연동
- **실시간 알림 & PWA 웹 푸시**
  - 상단 알림 벨(읽지 않은 뱃지 + DB 영구 알림함) & 실시간 토스트
  - 안드로이드(Chrome) & 아이폰(iOS 16.4+ Safari 홈 화면 추가) **잠금화면 Web Push 알림** 지원
  - 하단 플로팅 오늘 일정 · 해야 할 일 도크
- **소셜 로그인 & 세션 관리**
  - 카카오 / Google OAuth2 로그인 및 닉네임 변경(기기 간 실시간 동기화)
  - 헤더 로그인 남은 시간 카운트다운(`MM:SS`) 및 원클릭 30분 세션 연장

---

## Project Structure

```text
src/
├── core/                 # 공통 UI 컴포넌트 (Button, Input, Toast 등)
├── features/
│   ├── ai/               # AI 채팅 패널 및 한국어 로컬 파서
│   ├── api/              # Axios 클라이언트 및 REST API 함수
│   ├── auth/             # OAuth2/이메일 인증 및 세션 저장소
│   ├── calendar/         # 메인 캘린더 워크스페이스, 일정 모달, 검색바, 미니 캘린더
│   ├── push/             # PWA Web Push 구독/해제/테스트 유틸
│   └── sse/              # SSE 실시간 알림 훅 및 하단 플로팅 도크
└── pages/                # LoginPage, OAuthCallbackPage, InviteJoinPage
public/
├── manifest.json         # PWA 매니페스트
├── sw.js                 # Web Push Service Worker
└── icons/                # PWA PNG 아이콘 (192, 512, apple-touch-icon)
```

---

## Local Development

```bash
npm install
npm run dev      # http://localhost:5173 (백엔드 /api 프록시: localhost:8080)
npm run build    # TypeScript 검사 + 프로덕션 빌드
```

## Deployment
`main` 브랜치 푸시 시 `.github/workflows/deploy.yml`이 ARM64 Nginx 정적 이미지를 빌드하여 GHCR에 푸시하고, Oracle Cloud A1 서버에서 Blue-Green 무중단 배포를 수행합니다.
