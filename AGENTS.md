# AGENTS.md — dapnaecal-web

AI 코딩 에이전트 및 외부 유지보수자를 위한 **답내캘(Dapnaecal) 프론트엔드(React + PWA)** 운영·개발 가이드입니다.

- **Production URL**: `https://dapnaecal.duckdns.org`
- **Backend Repo**: `kktwan/dapnaecal-api` (로컬: `D:\pra\dapnaecal-api`)
- **Frontend Repo**: `kktwan/dapnaecal-web` (로컬: `D:\pra\dapnaecal-web`)

---

## 1. 기술 스택 & 디렉토리 구조

- **Stack**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Radix UI, React Router v8, TanStack React Query v5, Axios
- **디렉토리**:
  ```text
  public/
  ├── manifest.json           # PWA 매니페스트 (display: standalone)
  ├── sw.js                   # Web Push Service Worker (push, notificationclick)
  └── icons/                  # PNG 앱 아이콘 (192, 512, apple-touch-icon)
  src/
  ├── core/ui/                # 공용 UI 컴포넌트 (Button, Input, Toast 등)
  ├── features/
  │   ├── api/client.ts       # Axios 인스턴스(/api/v1, JWT 자동 주입) 및 전체 API 함수
  │   ├── auth/               # AuthModal 타입, localStorage 세션(auth-store.ts)
  │   ├── calendar/
  │   │   ├── CalendarWorkspace.tsx  # 메인 캘린더/사이드바/헤더/알림함/세션 타이머
  │   │   ├── EventModal.tsx         # 일정 등록·수정 모달 (30분 단위 시간 + 알림 + 장소 검색)
  │   │   ├── EventSearchBar.tsx     # 상단 일정 검색
  │   │   ├── MiniCalendar.tsx       # 좌측 미니 캘린더
  │   │   ├── seed-data.ts           # 비로그인 둘러보기용 샘플 데이터
  │   │   └── types.ts               # CalendarItem, CalendarEvent, TodoItem 타입
  │   ├── ai/
  │   │   ├── AiChatPanel.tsx        # 우측 슬라이드 AI 채팅 (DB 대화 복원 + CRUD 카드)
  │   │   └── parseKoreanSchedule.ts # 오프라인/폴백용 한국어 자연어 파서
  │   ├── push/web-push.ts           # VAPID 구독/해제/테스트 및 iOS Safari PWA 안내
  │   └── sse/
  │       ├── useSseNotifications.ts # SSE 연결, DB 알림함 로드, 읽음/비우기
  │       └── FloatingTodayDock.tsx  # 하단 라이트 글래스 오늘 일정/할 일 플로팅 도크
  └── pages/
      ├── LoginPage.tsx              # 첫 화면(h-[100dvh] 모바일 무스크롤)
      ├── OAuthCallbackPage.tsx      # /oauth/callback/:provider 처리
      └── InviteJoinPage.tsx         # /invite/:code 공유 캘린더 참여 처리
  ```

---

## 2. 빌드 및 검증 명령어

```bash
npm install
npm run dev      # 로컬 개발 서버 (http://localhost:5173, /api -> localhost:8080 프록시)
npm run build    # tsc -b && vite build (배포 전 반드시 0 에러 확인)
```

---

## 3. 배포 (GitHub Actions + Blue-Green)

- `main` 브랜치 푸시 → `.github/workflows/deploy.yml`이 ARM64 Nginx 컨테이너 이미지를 빌드해 GHCR에 푸시하고, A1 서버에서 `/data/dapnaecal/deploy-web.sh`로 Blue-Green 무중단 교체합니다.
- 문서만 수정 시 커밋 메시지에 `[skip ci]`를 붙이면 불필요한 빌드를 건너뜁니다.
- `deploy-web.sh` 헬스체크는 IPv6(`::1`) 이슈를 피하기 위해 반드시 `http://127.0.0.1:80/health`를 사용합니다.

---

## 4. UI / UX 디자인 원칙 & 주의사항 (Gotchas)

1. **디자인 선호도**:
   - 밝고 깔끔한 라이트 톤 기본 (하단 `FloatingTodayDock`도 다크가 아닌 라이트 글래스 유지).
   - 메인 워크스페이스 외곽에 무거운 그림자/테두리 지양.
   - 모바일 로그인 화면(`LoginPage.tsx`)은 `h-[100dvh] overflow-hidden`으로 세로 스크롤이 생기지 않게 유지.
2. **시간대 처리**:
   - 서버에서 오는 ISO 타임스탬프를 `.slice(0, 16)`으로 자르지 말고 반드시 `client.ts`의 `toLocalDateTimeInput()`을 사용하세요(UTC/KST 9시간 오차 방지).
3. **SSE 무한 재연결 방지**:
   - `useSseNotifications`의 `useEffect` 의존성 배열은 `[enabled]`만 유지하고, 콜백(`onSync`, `toast`)은 `useRef`로 참조하세요.
   - SSE 최초 `connected` 이벤트에서는 안내 토스트를 띄우지 않습니다(조용히 백그라운드 연결).
4. **우측 AI 슬라이드 패널 스크롤 버그 방지**:
   - `AiChatPanel` 자동 스크롤 시 `scrollIntoView()` 대신 `listRef.current.scrollTop = listRef.current.scrollHeight`를 사용하고, 외부 컨테이너는 `overflow-clip`을 유지하세요(가로 밀림 및 닫기 버튼 무반응 방지).
5. **일정 더블클릭 이벤트 전파**:
   - 일정 바의 `onDoubleClick`은 `e.stopPropagation()` 후 해당 일정 수정 모달을 열고, 새 일정 추가 버튼/빈 날짜 셀은 항상 `setEditingEvent(null)`을 함께 호출하세요.
6. **프로필 & 세션 동기화**:
   - `CalendarWorkspace` 마운트 시 및 SSE `profile` 이벤트 수신 시 `GET /api/v1/auth/me`로 최신 닉네임을 동기화합니다.
   - `AiChatPanel`의 `/ai/chat` 호출은 반드시 JWT 인터셉터가 붙은 `apiClient`를 사용해야 서버 DB에 대화가 저장됩니다.
7. **브라우저 뒤로가기(bfcache)**:
   - `LoginPage.tsx`의 `pageshow` 리스너로 OAuth 페이지에서 뒤로가기 시 로딩 스피너가 멈추지 않도록 유지하세요.
