import {
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Copy,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  MoreHorizontal,
  Navigation,
  PanelRight,
  Pencil,
  Plus,
  RefreshCw,
  Repeat,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button, Input, useToast } from '@/core/ui';
import { AiChatPanel } from '@/features/ai/AiChatPanel';
import {
  apiAddEventComment,
  apiCreateCalendar,
  apiCreateEvent,
  apiCreateTodo,
  apiDeleteCalendar,
  apiDeleteEvent,
  apiDeleteTodo,
  apiDisconnectGoogleCalendar,
  apiExtendSession,
  apiFetchCalendars,
  apiFetchEvents,
  apiFetchMe,
  apiFetchTodos,
  apiGetGoogleSyncAuthorizeUrl,
  apiGetGoogleSyncStatus,
  apiImportIcs,
  apiJoinCalendarByInviteCode,
  apiSyncGoogleCalendar,
  apiToggleCalendarVisibility,
  apiToggleTodo,
  apiUpdateEvent,
  apiUpdateProfileName,
  type GoogleSyncStatusDto,
} from '@/features/api/client';
import { type AuthUser } from '@/features/auth/AuthModal';
import {
  getStoredAccessToken,
  getStoredAuthUser,
  setStoredAuthSession,
} from '@/features/auth/auth-store';
import { EventModal } from '@/features/calendar/EventModal';
import { EventSearchBar } from '@/features/calendar/EventSearchBar';
import { MiniCalendar } from '@/features/calendar/MiniCalendar';
import { FloatingTodayDock } from '@/features/sse/FloatingTodayDock';
import { useSseNotifications } from '@/features/sse/useSseNotifications';
import {
  getExistingPushSubscription,
  sendTestWebPush,
  subscribeWebPush,
  unsubscribeWebPush,
} from '@/features/push/web-push';
import {
  INITIAL_CALENDARS,
  INITIAL_EVENTS,
  INITIAL_TODOS,
  toLocalDateKey,
} from '@/features/calendar/seed-data';
import type {
  CalendarEvent,
  CalendarItem,
  CalendarView,
  TodoItem,
} from '@/features/calendar/types';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const PALETTE = ['#3B82F6', '#8B5CF6', '#EC4899', '#10B981', '#F59E0B', '#06B6D4'];

function getMonthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

function getWeekDays(anchor: Date): Date[] {
  const start = new Date(anchor);
  start.setDate(anchor.getDate() - anchor.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

function eventOccursOnDate(event: CalendarEvent, dateKey: string): boolean {
  const startKey = event.startAt.slice(0, 10);
  const endKey = event.endAt.slice(0, 10);
  return dateKey >= startKey && dateKey <= endKey;
}

function getJwtRemainingSeconds(token: string | null): number | null {
  if (!token) return null;
  try {
    const payloadPart = token.split('.')[1];
    if (!payloadPart) return null;
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(base64)) as { exp?: number };
    if (typeof json.exp !== 'number') return null;
    return Math.max(0, Math.floor(json.exp - Date.now() / 1000));
  } catch {
    return null;
  }
}

function formatSessionTimer(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatDDay(dateKey: string): string {
  const [y, m, d] = dateKey.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return '';
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'D-Day';
  return diffDays > 0 ? `D-${diffDays}` : `D+${Math.abs(diffDays)}`;
}

const PROVIDER_BADGE: Record<AuthUser['provider'], { label: string; bg: string; text: string }> = {
  KAKAO: { label: '카카오', bg: '#FEE500', text: '#191919' },
  NAVER: { label: '네이버', bg: '#03C75A', text: '#FFFFFF' },
  GOOGLE: { label: 'Google', bg: '#4285F4', text: '#FFFFFF' },
  LOCAL: { label: '이메일', bg: '#3B82F6', text: '#FFFFFF' },
};

export function CalendarWorkspace() {
  const navigateRouter = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialLoggedIn = Boolean(getStoredAuthUser() && getStoredAccessToken());
  const [calendars, setCalendars] = useState<CalendarItem[]>(() =>
    initialLoggedIn ? [] : INITIAL_CALENDARS,
  );
  const [events, setEvents] = useState<CalendarEvent[]>(() =>
    initialLoggedIn ? [] : INITIAL_EVENTS,
  );
  const [todos, setTodos] = useState<TodoItem[]>(() =>
    initialLoggedIn ? [] : INITIAL_TODOS,
  );

  const [view, setView] = useState<CalendarView>('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDateKey, setSelectedDateKey] = useState(() => toLocalDateKey(new Date()));
  const [selectedEventId, setSelectedEventId] = useState<string | null>(() =>
    initialLoggedIn ? null : (INITIAL_EVENTS[0]?.id ?? null),
  );
  const [modalDateKey, setModalDateKey] = useState<string | null>(null);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [showLeftDrawer, setShowLeftDrawer] = useState(false);
  const [showRightPanel, setShowRightPanel] = useState(false);
  const [draggingEventId, setDraggingEventId] = useState<string | null>(null);
  const [dragOverDateKey, setDragOverDateKey] = useState<string | null>(null);
  const [touchGhost, setTouchGhost] = useState<{
    title: string;
    color: string;
    x: number;
    y: number;
  } | null>(null);
  const touchDragRef = useRef<{
    timer: number | null;
    startX: number;
    startY: number;
    event: CalendarEvent | null;
    color: string;
    active: boolean;
    overDateKey: string | null;
  }>({
    timer: null,
    startX: 0,
    startY: 0,
    event: null,
    color: '#3B82F6',
    active: false,
    overDateKey: null,
  });
  const suppressTouchClickRef = useRef(false);

  // 모바일 롱프레스 터치 드래그 중 스크롤 방지
  useEffect(() => {
    if (!touchGhost) return;
    const preventScroll = (e: TouchEvent) => {
      e.preventDefault();
    };
    window.addEventListener('touchmove', preventScroll, { passive: false });
    return () => window.removeEventListener('touchmove', preventScroll);
  }, [touchGhost]);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [editingNickname, setEditingNickname] = useState(false);
  const [nicknameInput, setNicknameInput] = useState('');
  const [rightTab, setRightTab] = useState<'ai' | 'details'>('ai');
  const [darkMode, setDarkMode] = useState(false);

  const toast = useToast();
  const [user, setUser] = useState<AuthUser | null>(() => getStoredAuthUser());
  const hasServerAuth = Boolean(user && getStoredAccessToken());
  const [sessionRemainingSec, setSessionRemainingSec] = useState<number | null>(() =>
    getJwtRemainingSeconds(getStoredAccessToken()),
  );
  const [extendingSession, setExtendingSession] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [googleSyncStatus, setGoogleSyncStatus] = useState<GoogleSyncStatusDto>({ connected: false });
  const [googleSyncing, setGoogleSyncing] = useState(false);

  useEffect(() => {
    if (!hasServerAuth) {
      setGoogleSyncStatus({ connected: false });
      return;
    }
    void apiGetGoogleSyncStatus()
      .then((st) => setGoogleSyncStatus(st))
      .catch(() => {});
  }, [hasServerAuth]);

  useEffect(() => {
    if (searchParams.get('googleSynced') !== '1') return;
    const imp = searchParams.get('imported') ?? '0';
    const upd = searchParams.get('updated') ?? '0';
    toast.success(`Google 캘린더 양방향 연동 완료! (가져옴 ${imp}건, 업데이트 ${upd}건)`);
    const next = new URLSearchParams(searchParams);
    next.delete('googleSynced');
    next.delete('imported');
    next.delete('updated');
    setSearchParams(next, { replace: true });
    void apiGetGoogleSyncStatus().then(setGoogleSyncStatus).catch(() => {});
  }, [searchParams, setSearchParams, toast]);

  const handleConnectGoogleCalendar = async () => {
    if (!hasServerAuth) {
      toast.info('Google 캘린더 연동은 로그인 후 이용할 수 있습니다.');
      return;
    }
    try {
      const url = await apiGetGoogleSyncAuthorizeUrl();
      window.location.href = url;
    } catch {
      toast.error('Google 캘린더 연동 URL을 가져오지 못했습니다.');
    }
  };

  const handleSyncGoogleCalendar = async () => {
    if (googleSyncing || !hasServerAuth) return;
    setGoogleSyncing(true);
    try {
      const res = await apiSyncGoogleCalendar();
      const [cals, evs] = await Promise.all([apiFetchCalendars(), apiFetchEvents()]);
      if (cals.length > 0) setCalendars(cals);
      setEvents(evs);
      setGoogleSyncStatus(await apiGetGoogleSyncStatus());
      toast.success(`동기화 완료 (추가 ${res.imported} · 수정 ${res.updated} · 삭제 ${res.deleted})`);
    } catch {
      toast.error('Google 캘린더 동기화에 실패했습니다. 다시 연결해 주세요.');
    } finally {
      setGoogleSyncing(false);
    }
  };

  const handleDisconnectGoogleCalendar = async () => {
    if (!window.confirm('Google 캘린더 양방향 연동을 해제하시겠습니까? (가져온 일정은 유지됩니다)')) {
      return;
    }
    try {
      await apiDisconnectGoogleCalendar();
      setGoogleSyncStatus({ connected: false });
      toast.info('Google 캘린더 연동이 해제되었습니다.');
    } catch {
      toast.error('연동 해제에 실패했습니다.');
    }
  };

  useEffect(() => {
    if (!hasServerAuth) {
      setPushSubscribed(false);
      return;
    }
    void getExistingPushSubscription().then((sub) => setPushSubscribed(Boolean(sub)));
  }, [hasServerAuth]);

  const handleTogglePush = async () => {
    if (pushLoading || !hasServerAuth) return;
    setPushLoading(true);
    try {
      if (pushSubscribed) {
        await unsubscribeWebPush();
        setPushSubscribed(false);
        toast.info('휴대폰/브라우저 푸시 알림이 꺼졌습니다.');
      } else {
        const res = await subscribeWebPush();
        if (res.ok) {
          setPushSubscribed(true);
          toast.success('휴대폰/브라우저 푸시 알림이 켜졌습니다!');
        } else if (res.reason) {
          toast.info(res.reason);
        }
      }
    } catch {
      toast.error('푸시 알림 설정 중 오류가 발생했습니다.');
    } finally {
      setPushLoading(false);
    }
  };

  const handleSendTestPush = async () => {
    try {
      await sendTestWebPush();
      toast.info('테스트 푸시를 발송했습니다! 잠시 후 기기 알림을 확인해 주세요.');
    } catch {
      toast.error('테스트 푸시 발송에 실패했습니다.');
    }
  };

  useEffect(() => {
    if (!hasServerAuth) {
      setSessionRemainingSec(null);
      return;
    }
    const tick = () => {
      const rem = getJwtRemainingSeconds(getStoredAccessToken());
      setSessionRemainingSec(rem);
      if (rem === 0) {
        setStoredAuthSession(null);
        setUser(null);
        toast.info('로그인 세션이 만료되었습니다. 다시 로그인해 주세요.');
        void navigateRouter('/', { replace: true });
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [hasServerAuth, navigateRouter, toast]);

  const handleExtendSession = async () => {
    if (extendingSession || !hasServerAuth || !user) return;
    setExtendingSession(true);
    try {
      const data = await apiExtendSession();
      setStoredAuthSession(user, data.accessToken);
      setSessionRemainingSec(getJwtRemainingSeconds(data.accessToken));
      toast.success('로그인 시간이 30분 연장되었습니다.');
    } catch {
      toast.error('세션 연장에 실패했습니다. 다시 로그인해 주세요.');
    } finally {
      setExtendingSession(false);
    }
  };

  const syncCurrentUserProfile = useCallback(async () => {
    try {
      const me = await apiFetchMe();
      setUser((prev) => {
        if (!prev) return prev;
        const next: AuthUser = {
          ...prev,
          name: me.name,
          email: me.email,
          provider: me.provider,
          avatarUrl: me.avatarUrl,
        };
        setStoredAuthSession(next, getStoredAccessToken());
        return next;
      });
    } catch {
      // ignore
    }
  }, []);

  const handleSseSync = useCallback(async (resource: string) => {
    try {
      if (resource === 'profile') {
        await syncCurrentUserProfile();
        setCalendars(await apiFetchCalendars());
        setEvents(await apiFetchEvents());
      } else if (resource === 'calendars') {
        setCalendars(await apiFetchCalendars());
      } else if (resource === 'events') {
        setEvents(await apiFetchEvents());
      } else if (resource === 'todos') {
        setTodos(await apiFetchTodos());
      }
    } catch {
      // ignore
    }
  }, [syncCurrentUserProfile]);

  const {
    sseConnected,
    notifications,
    unreadCount,
    markAllRead,
    clearNotifications,
  } = useSseNotifications(hasServerAuth, (r) => void handleSseSync(r));

  const [showNewCal, setShowNewCal] = useState(false);
  const [showCalMoreMenu, setShowCalMoreMenu] = useState(false);
  const [showIcsModal, setShowIcsModal] = useState(false);
  const [icsTargetCalId, setIcsTargetCalId] = useState('');
  const [icsUrlInput, setIcsUrlInput] = useState('');
  const [icsImporting, setIcsImporting] = useState(false);
  const [newCalName, setNewCalName] = useState('');
  const [newCalType, setNewCalType] = useState<'PERSONAL' | 'SHARED'>('SHARED');
  const [newCalColor, setNewCalColor] = useState(PALETTE[2]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showJoinCal, setShowJoinCal] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');

  const [todoInput, setTodoInput] = useState('');
  const [commentInput, setCommentInput] = useState('');

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    root.classList.toggle('light', !darkMode);
  }, [darkMode]);

  // 로그인된 경우 실제 백엔드 DB 데이터 로드 (내 최신 프로필 포함)
  useEffect(() => {
    if (!hasServerAuth) return;
    let active = true;
    void (async () => {
      try {
        void syncCurrentUserProfile();
        const [cals, evs, tds] = await Promise.all([
          apiFetchCalendars(),
          apiFetchEvents(),
          apiFetchTodos(),
        ]);
        if (!active) return;
        if (cals.length > 0) setCalendars(cals);
        setEvents(evs);
        setTodos(tds);
        setSelectedEventId(evs[0]?.id ?? null);
      } catch {
        // 백엔드 미응답 시 로컬 초기 데이터 유지
      }
    })();
    return () => {
      active = false;
    };
  }, [hasServerAuth]);

  // 푸시 알림 클릭으로 /calendar?eventId=123 진입 시 해당 일정 자동 선택 & 상세 오픈
  useEffect(() => {
    const targetEventId = searchParams.get('eventId');
    if (!targetEventId || events.length === 0) return;
    const found = events.find((e) => e.id === targetEventId);
    if (!found) return;
    const [y, m, d] = found.startAt.slice(0, 10).split('-').map(Number);
    setCursor(new Date(y, m - 1, d));
    setSelectedDateKey(found.startAt.slice(0, 10));
    setSelectedEventId(found.id);
    setRightTab('details');
    setShowRightPanel(true);
    const next = new URLSearchParams(searchParams);
    next.delete('eventId');
    setSearchParams(next, { replace: true });
  }, [events, searchParams, setSearchParams]);

  const handleNotificationClick = (message: string) => {
    const match = message.match(/'([^']+)'/);
    if (match?.[1]) {
      const target = events.find((e) => e.title === match[1]);
      if (target) {
        const [y, m, d] = target.startAt.slice(0, 10).split('-').map(Number);
        handleSelectDate(new Date(y, m - 1, d));
        setSelectedEventId(target.id);
        setRightTab('details');
        setShowRightPanel(true);
      }
    }
    setShowNotifMenu(false);
  };

  const todayKey = toLocalDateKey(new Date());

  const calendarMap = useMemo(() => new Map(calendars.map((c) => [c.id, c])), [calendars]);
  const visibleEvents = useMemo(
    () => events.filter((e) => calendarMap.get(e.calendarId)?.visible),
    [events, calendarMap],
  );
  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? null,
    [events, selectedEventId],
  );
  const todayEvents = useMemo(
    () =>
      visibleEvents
        .filter((e) => eventOccursOnDate(e, todayKey))
        .sort((a, b) => a.startAt.localeCompare(b.startAt)),
    [visibleEvents, todayKey],
  );
  const eventDateKeys = useMemo(() => {
    const set = new Set<string>();
    for (const ev of visibleEvents) {
      set.add(ev.startAt.slice(0, 10));
    }
    return set;
  }, [visibleEvents]);

  const personalCalendars = calendars.filter((c) => c.type === 'PERSONAL');
  const sharedCalendars = calendars.filter((c) => c.type === 'SHARED');

  const handleSelectDate = (d: Date) => {
    setCursor(d);
    setSelectedDateKey(toLocalDateKey(d));
  };

  const handleAddEvent = async (draft: Omit<CalendarEvent, 'id' | 'comments'>) => {
    let created: CalendarEvent = {
      ...draft,
      id: `evt-${Date.now()}`,
      comments: [],
    };
    if (hasServerAuth) {
      try {
        created = await apiCreateEvent(draft);
      } catch {
        toast.success(`일정 '${draft.title}'이 등록되었습니다.`);
      }
    } else {
      toast.success(`일정 '${draft.title}'이 등록되었습니다.`);
    }
    setEvents((prev) => [...prev, created]);
    setSelectedEventId(created.id);
    const [y, m, d] = created.startAt.slice(0, 10).split('-').map(Number);
    handleSelectDate(new Date(y, m - 1, d));
  };

  const handleUpdateEvent = async (
    id: string,
    draft: Omit<CalendarEvent, 'id' | 'comments'>,
  ) => {
    setEvents((prev) =>
      prev.map((ev) => (ev.id === id ? { ...ev, ...draft } : ev)),
    );
    if (hasServerAuth && /^\d+$/.test(id)) {
      try {
        await apiUpdateEvent(id, draft);
      } catch {
        toast.success(`일정 '${draft.title}'이 수정되었습니다.`);
      }
    } else {
      toast.success(`일정 '${draft.title}'이 수정되었습니다.`);
    }
  };

  const handleMoveEventToDate = async (eventId: string, targetDateKey: string) => {
    const ev = events.find((item) => item.id === eventId);
    if (!ev) return;
    const origStartDate = ev.startAt.slice(0, 10);
    if (origStartDate === targetDateKey) return;

    const [sy, sm, sd] = origStartDate.split('-').map(Number);
    const [ey, em, ed] = ev.endAt.slice(0, 10).split('-').map(Number);
    const spanDays = Math.max(
      0,
      Math.round(
        (new Date(ey, em - 1, ed).getTime() - new Date(sy, sm - 1, sd).getTime()) /
          (1000 * 60 * 60 * 24),
      ),
    );
    const [ty, tm, td] = targetDateKey.split('-').map(Number);
    const nextEndDate = new Date(ty, tm - 1, td + spanDays);
    const nextEndDateKey = toLocalDateKey(nextEndDate);

    const nextStartAt = `${targetDateKey}${ev.startAt.slice(10)}`;
    const nextEndAt = `${nextEndDateKey}${ev.endAt.slice(10)}`;

    await handleUpdateEvent(ev.id, {
      calendarId: ev.calendarId,
      title: ev.title,
      description: ev.description,
      location: ev.location,
      lat: ev.lat,
      lng: ev.lng,
      startAt: nextStartAt,
      endAt: nextEndAt,
      allDay: ev.allDay,
      rrule: ev.rrule,
      source: ev.source,
      reminderMinutes: ev.reminderMinutes,
    });
    setSelectedDateKey(targetDateKey);
  };

  const handleDeleteEvent = async (id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
    if (selectedEventId === id) setSelectedEventId(null);
    if (hasServerAuth && /^\d+$/.test(id)) {
      try {
        await apiDeleteEvent(id);
      } catch {
        toast.info('일정이 삭제되었습니다.');
      }
    } else {
      toast.info('일정이 삭제되었습니다.');
    }
  };

  const handleAddCalendar = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCalName.trim()) return;
    let item: CalendarItem = {
      id: `cal-${Date.now()}`,
      name: newCalName.trim(),
      color: newCalColor,
      type: newCalType,
      visible: true,
      inviteCode:
        newCalType === 'SHARED'
          ? `CAL-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
          : undefined,
    };
    if (hasServerAuth) {
      try {
        item = await apiCreateCalendar({
          name: newCalName.trim(),
          color: newCalColor,
          type: newCalType,
        });
      } catch {
        // fallback
      }
    }
    setCalendars((prev) => [...prev, item]);
    setNewCalName('');
    setShowNewCal(false);
  };

  const handleToggleCalVisibility = async (calId: string) => {
    setCalendars((prev) =>
      prev.map((c) => (c.id === calId ? { ...c, visible: !c.visible } : c)),
    );
    if (hasServerAuth && /^\d+$/.test(calId)) {
      try {
        await apiToggleCalendarVisibility(calId);
      } catch {
        // ignore
      }
    }
  };

  const handleDeleteCalendar = async (cal: CalendarItem) => {
    if (cal.isDefault) {
      toast.info('기본 캘린더는 삭제할 수 없습니다.');
      return;
    }
    const isLeave = cal.type === 'SHARED' && cal.role && cal.role !== 'OWNER';
    const msg = isLeave
      ? `'${cal.name}' 공유 캘린더에서 나가시겠습니까?`
      : `'${cal.name}' 캘린더와 포함된 일정이 모두 삭제됩니다. 삭제하시겠습니까?`;
    if (!window.confirm(msg)) return;

    if (hasServerAuth && /^\d+$/.test(cal.id)) {
      try {
        await apiDeleteCalendar(cal.id);
      } catch {
        toast.error('캘린더 삭제에 실패했습니다.');
        return;
      }
    } else {
      toast.info(isLeave ? `'${cal.name}'에서 나갔습니다.` : `캘린더 '${cal.name}'이 삭제되었습니다.`);
    }
    setCalendars((prev) => prev.filter((c) => c.id !== cal.id));
    setEvents((prev) => prev.filter((ev) => ev.calendarId !== cal.id));
    if (selectedEvent?.calendarId === cal.id) setSelectedEventId(null);
  };

  const handleCopyInvite = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success(`초대 코드가 복사되었습니다 (${code})`);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const handleJoinByCode = async (e: FormEvent) => {
    e.preventDefault();
    const raw = joinCodeInput.trim();
    const code = raw.replace(/^.*\/invite\//i, '').replace(/\/+$/, '').trim();
    if (!code) return;
    if (!hasServerAuth) {
      toast.info('공유 캘린더 참여는 로그인 후 이용할 수 있습니다.');
      return;
    }
    try {
      const joined = await apiJoinCalendarByInviteCode(code);
      setCalendars((prev) =>
        prev.some((c) => c.id === joined.id) ? prev : [...prev, joined],
      );
      setEvents(await apiFetchEvents());
      toast.success(`'${joined.name}' 공유 캘린더에 참여했습니다!`);
      setJoinCodeInput('');
      setShowJoinCal(false);
    } catch {
      toast.error('유효하지 않은 초대 코드입니다.');
    }
  };

  const handleAddTodoItem = async (draft: Omit<TodoItem, 'id' | 'completed'>) => {
    let created: TodoItem = {
      ...draft,
      id: `td-${Date.now()}`,
      completed: false,
    };
    if (hasServerAuth) {
      try {
        created = await apiCreateTodo(draft);
      } catch {
        toast.success(`할 일 '${draft.title}'이 추가되었습니다.`);
      }
    } else {
      toast.success(`할 일 '${draft.title}'이 추가되었습니다.`);
    }
    setTodos((prev) => [created, ...prev]);
  };

  const handleAddTodo = (e: FormEvent) => {
    e.preventDefault();
    if (!todoInput.trim()) return;
    void handleAddTodoItem({
      title: todoInput.trim(),
      dueDate: todayKey,
      priority: 'MEDIUM',
    });
    setTodoInput('');
  };

  const handleToggleTodo = async (id: string) => {
    setTodos((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item)),
    );
    if (hasServerAuth && /^\d+$/.test(id)) {
      try {
        await apiToggleTodo(id);
      } catch {
        // ignore
      }
    }
  };

  const handleDeleteTodo = async (id: string) => {
    setTodos((prev) => prev.filter((item) => item.id !== id));
    if (hasServerAuth && /^\d+$/.test(id)) {
      try {
        await apiDeleteTodo(id);
      } catch {
        // ignore
      }
    }
  };

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEvent || !commentInput.trim()) return;
    const text = commentInput.trim();
    setCommentInput('');
    let newComment = {
      id: `cmt-${Date.now()}`,
      author: user?.name ?? '나',
      content: text,
      createdAt: new Date().toISOString().slice(0, 16),
    };
    if (hasServerAuth && /^\d+$/.test(selectedEvent.id)) {
      try {
        newComment = await apiAddEventComment(selectedEvent.id, text);
      } catch {
        // fallback
      }
    }
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === selectedEvent.id ? { ...ev, comments: [...ev.comments, newComment] } : ev,
      ),
    );
  };

  const navigate = (dir: -1 | 1) => {
    const next = new Date(cursor);
    if (view === 'month') next.setMonth(next.getMonth() + dir);
    else if (view === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setDate(next.getDate() + dir);
    setCursor(next);
  };

  const monthCells = useMemo(
    () => getMonthGrid(cursor.getFullYear(), cursor.getMonth()),
    [cursor],
  );
  const weekDays = useMemo(() => getWeekDays(cursor), [cursor]);

  const renderCalendarList = (title: string, items: CalendarItem[]) => (
    <div className="space-y-1">
      <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </p>
      {items.map((cal) => (
        <div
          key={cal.id}
          className="group rounded-lg px-2 py-1.5 text-xs transition hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
        >
          <div className="flex items-center justify-between gap-1">
            <label className="flex flex-1 min-w-0 items-center gap-2.5 cursor-pointer">
              <button
                type="button"
                onClick={() => void handleToggleCalVisibility(cal.id)}
                className="flex size-3.5 shrink-0 items-center justify-center rounded-[4px] border transition"
                style={{
                  backgroundColor: cal.visible ? cal.color : 'transparent',
                  borderColor: cal.color,
                }}
                aria-label={`${cal.name} 표시 토글`}
              >
                {cal.visible && <Check className="size-2.5 text-white stroke-[3]" />}
              </button>
              <span
                className={`truncate font-medium ${cal.visible ? '' : 'text-muted-foreground line-through'}`}
              >
                {cal.name}
              </span>
              {cal.type === 'SHARED' && (
                <Users className="size-3 shrink-0 text-muted-foreground/70" />
              )}
            </label>
            <div className="flex items-center gap-0.5 shrink-0">
              {cal.inviteCode && (
                <button
                  type="button"
                  onClick={() => void handleCopyInvite(cal.inviteCode!)}
                  title={`초대 코드 복사 (${cal.inviteCode})`}
                  className="rounded p-1 text-muted-foreground opacity-70 sm:opacity-0 transition group-hover:opacity-100 hover:bg-background hover:text-foreground"
                >
                  {copiedCode === cal.inviteCode ? (
                    <Check className="size-3 text-emerald-500" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                </button>
              )}
              {!cal.isDefault && calendars.length > 1 && (
                <button
                  type="button"
                  onClick={() => void handleDeleteCalendar(cal)}
                  title={
                    cal.type === 'SHARED' && cal.role && cal.role !== 'OWNER'
                      ? '공유 캘린더 나가기'
                      : '캘린더 삭제'
                  }
                  className="rounded p-1 text-muted-foreground opacity-70 sm:opacity-0 transition group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-3" />
                </button>
              )}
            </div>
          </div>
          {cal.type === 'SHARED' && cal.members && cal.members.length > 0 && (
            <div className="mt-1 ml-6 flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
              <span className="rounded bg-black/[0.05] dark:bg-white/[0.08] px-1.5 py-0.5 font-medium text-foreground/75">
                {cal.members.length}명
              </span>
              <span className="truncate">{cal.members.join(', ')}</span>
            </div>
          )}
        </div>
      ))}
    </div>
  );

  const sidebarContent = (
    <>
      <div className="flex md:hidden h-12 items-center justify-between border-b border-border/70 px-4">
        <span className="text-sm font-bold">메뉴</span>
        <button
          type="button"
          onClick={() => setShowLeftDrawer(false)}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
          aria-label="사이드바 닫기"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
        <div className="rounded-xl bg-background/80 p-3 border border-border/60 shadow-2xs">
          <MiniCalendar
            cursor={cursor}
            selectedDateKey={selectedDateKey}
            onSelectDate={(d) => {
              handleSelectDate(d);
              setShowLeftDrawer(false);
            }}
            eventDateKeys={eventDateKeys}
          />
        </div>

        <div className="space-y-4">
          <div className="relative flex items-center justify-between px-2">
            <span className="text-[11px] font-semibold text-foreground/80">캘린더 관리</span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setShowCalMoreMenu(false);
                  setShowNewCal((v) => !v);
                }}
                className="rounded-md p-1 text-muted-foreground hover:bg-black/[0.05] dark:hover:bg-white/[0.06] hover:text-foreground"
                aria-label="새 캘린더 추가"
                title="새 캘린더 추가"
              >
                <Plus className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowCalMoreMenu((v) => !v)}
                className="relative rounded-md p-1 text-muted-foreground hover:bg-black/[0.05] dark:hover:bg-white/[0.06] hover:text-foreground"
                aria-label="캘린더 더보기 메뉴"
                title="초대 · 외부 캘린더 연동"
              >
                <MoreHorizontal className="size-3.5" />
                {googleSyncStatus.connected && (
                  <span className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-emerald-500" />
                )}
              </button>
            </div>

            {showCalMoreMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowCalMoreMenu(false)}
                />
                <div className="absolute right-1 top-7 z-50 w-52 rounded-xl border border-border bg-card p-1.5 shadow-xl text-xs space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCalMoreMenu(false);
                      setShowJoinCal(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-foreground/90 transition hover:bg-secondary"
                  >
                    <Users className="size-3.5 text-muted-foreground shrink-0" />
                    <span>초대 코드로 참여하기</span>
                  </button>

                  {hasServerAuth && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowCalMoreMenu(false);
                        setIcsTargetCalId(calendars[0]?.id ?? '');
                        setIcsUrlInput('');
                        setShowIcsModal(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-foreground/90 transition hover:bg-secondary"
                    >
                      <Upload className="size-3.5 text-muted-foreground shrink-0" />
                      <span>.ics 일정 가져오기</span>
                    </button>
                  )}

                  {hasServerAuth && (
                    <>
                      <div className="my-1 border-t border-border/60" />
                      {!googleSyncStatus.connected ? (
                        <button
                          type="button"
                          onClick={() => {
                            setShowCalMoreMenu(false);
                            void handleConnectGoogleCalendar();
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-foreground/90 transition hover:bg-secondary"
                        >
                          <svg viewBox="0 0 24 24" className="size-3.5 shrink-0">
                            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                            <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                          </svg>
                          <span>Google 캘린더 연동</span>
                        </button>
                      ) : (
                        <>
                          <div className="px-2.5 pt-1 pb-0.5">
                            <p className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                              <span className="size-1.5 rounded-full bg-emerald-500" />
                              Google 캘린더 연동됨
                            </p>
                            {googleSyncStatus.googleEmail && (
                              <p className="truncate text-[10px] text-muted-foreground">
                                {googleSyncStatus.googleEmail}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={googleSyncing}
                            onClick={() => {
                              setShowCalMoreMenu(false);
                              void handleSyncGoogleCalendar();
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-foreground/90 transition hover:bg-secondary disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`size-3.5 text-muted-foreground shrink-0 ${googleSyncing ? 'animate-spin' : ''}`}
                            />
                            <span>{googleSyncing ? '동기화 중...' : 'Google 지금 동기화'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowCalMoreMenu(false);
                              void handleDisconnectGoogleCalendar();
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium text-rose-600 transition hover:bg-rose-500/10"
                          >
                            <X className="size-3.5 shrink-0" />
                            <span>Google 연동 해제</span>
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          {showNewCal && (
            <form
              onSubmit={(e) => void handleAddCalendar(e)}
              className="space-y-2.5 rounded-xl border border-border bg-background p-3 text-xs shadow-xs"
            >
              <Input
                placeholder="캘린더 이름"
                value={newCalName}
                onChange={(e) => setNewCalName(e.target.value)}
                className="h-8 text-xs"
              />
              <div className="grid grid-cols-2 gap-1">
                {(['PERSONAL', 'SHARED'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setNewCalType(t)}
                    className={`rounded-md py-1 text-[11px] font-medium ${
                      newCalType === t
                        ? 'bg-foreground text-background'
                        : 'bg-secondary text-muted-foreground'
                    }`}
                  >
                    {t === 'PERSONAL' ? '개인' : '공유'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                {PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewCalColor(c)}
                    className={`size-4 rounded-full ${newCalColor === c ? 'ring-2 ring-offset-2 ring-foreground' : ''}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <Button type="submit" size="sm" className="w-full h-7 text-xs">
                추가
              </Button>
            </form>
          )}

          {renderCalendarList('개인 캘린더', personalCalendars)}
          {renderCalendarList('공유 캘린더', sharedCalendars)}

          {/* 초대 코드로 공유 캘린더 참여 입력 폼 (더보기 메뉴에서 열림) */}
          {showJoinCal && (
            <form
              onSubmit={(e) => void handleJoinByCode(e)}
              className="space-y-2 rounded-xl border border-border bg-background p-2.5 text-xs shadow-xs"
            >
              <Input
                placeholder="초대 코드 입력 (예: SHARE-XXXX)"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value)}
                autoFocus
                className="h-8 text-xs"
              />
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowJoinCal(false)}
                  className="flex-1 h-7 text-xs"
                >
                  취소
                </Button>
                <Button type="submit" size="sm" className="flex-1 h-7 text-xs">
                  참여
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </>
  );

  return (
    <div className="flex h-screen w-screen flex-col overflow-clip bg-background p-0 sm:px-4 sm:py-2.5 lg:px-8 lg:py-3.5 text-foreground">
      {/* ── 최상단 글로벌 헤더 (로고 · 다크모드 · 로그인/로그아웃) ── */}
      <header className="mx-auto flex h-12 w-full max-w-[1640px] shrink-0 items-center justify-between border-b border-border/70 px-3 sm:px-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowLeftDrawer(true)}
            className="md:hidden rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label="메뉴 열기"
          >
            <Menu className="size-4" />
          </button>
          <img
            src="/icons/icon-192.png?v=2"
            alt="답내캘"
            className="size-7 rounded-lg ring-1 ring-black/10 dark:ring-white/10"
          />
          <span className="text-sm font-bold tracking-tight">답내캘</span>
          <span className="rounded-md bg-violet-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-violet-600 dark:text-violet-400">
            AI
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {hasServerAuth && sessionRemainingSec !== null && (
            <button
              type="button"
              onClick={() => void handleExtendSession()}
              disabled={extendingSession}
              title="클릭하여 로그인 시간 30분 연장"
              className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium tabular-nums transition ${
                sessionRemainingSec <= 300
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                  : 'border-border/80 bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground'
              }`}
            >
              <Clock className="size-3 shrink-0" />
              <span>{formatSessionTimer(sessionRemainingSec)}</span>
              <RefreshCw
                className={`size-3 shrink-0 opacity-75 ${extendingSession ? 'animate-spin' : ''}`}
              />
            </button>
          )}

          {user && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowUserMenu(false);
                  setShowNotifMenu((prev) => {
                    const next = !prev;
                    if (next) markAllRead();
                    return next;
                  });
                }}
                className="relative rounded-lg p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                aria-label="알림 목록"
                title="실시간 알림"
              >
                <Bell className="size-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex min-w-4 h-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-background">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {showNotifMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowNotifMenu(false)}
                  />
                  <div className="absolute right-0 top-10 z-50 w-72 sm:w-80 overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
                    <div className="flex items-center justify-between border-b border-border/70 px-3.5 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold">알림</span>
                        <span
                          className={`size-1.5 rounded-full ${
                            sseConnected ? 'bg-emerald-500' : 'bg-muted-foreground/40'
                          }`}
                          title={sseConnected ? '실시간 연결됨' : '연결 대기중'}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        {hasServerAuth && (
                          <button
                            type="button"
                            disabled={pushLoading}
                            onClick={() => void handleTogglePush()}
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                              pushSubscribed
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25'
                                : 'bg-violet-500/15 text-violet-700 dark:text-violet-300 hover:bg-violet-500/25'
                            }`}
                          >
                            {pushLoading ? '처리중...' : pushSubscribed ? '푸시 켜짐' : '푸시 켜기'}
                          </button>
                        )}
                        {hasServerAuth && pushSubscribed && (
                          <button
                            type="button"
                            onClick={() => void handleSendTestPush()}
                            className="text-[10px] font-medium text-muted-foreground transition hover:text-foreground"
                          >
                            테스트
                          </button>
                        )}
                        {notifications.length > 0 && (
                          <button
                            type="button"
                            onClick={clearNotifications}
                            className="text-[11px] font-medium text-muted-foreground transition hover:text-foreground"
                          >
                            비우기
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-border/50">
                      {notifications.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-8 text-center">
                          <Bell className="size-5 text-muted-foreground/40 mb-1.5" />
                          <p className="text-xs text-muted-foreground">새로운 알림이 없습니다.</p>
                        </div>
                      ) : (
                        notifications.map((n) => {
                          const d = new Date(n.timestamp);
                          const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                          const dotColor =
                            n.type === 'success'
                              ? 'bg-emerald-500'
                              : n.type === 'error'
                                ? 'bg-rose-500'
                                : 'bg-blue-500';
                          return (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => handleNotificationClick(n.message)}
                              className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left text-xs hover:bg-secondary/50 transition"
                            >
                              <span className={`mt-1.5 size-1.5 shrink-0 rounded-full ${dotColor}`} />
                              <div className="min-w-0 flex-1">
                                <p className="leading-snug text-foreground/90 break-words">
                                  {n.message}
                                </p>
                                <p className="mt-0.5 text-[10px] text-muted-foreground">{timeStr}</p>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            aria-label="다크모드 전환"
          >
            {darkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>

          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowUserMenu((v) => !v)}
                className="flex items-center gap-2 rounded-full p-1 pr-2.5 transition hover:bg-secondary"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="size-7 rounded-full object-cover ring-1 ring-border"
                  />
                ) : (
                  <span
                    className="flex size-7 items-center justify-center rounded-full text-[11px] font-bold ring-1 ring-black/10"
                    style={{
                      backgroundColor: PROVIDER_BADGE[user.provider].bg,
                      color: PROVIDER_BADGE[user.provider].text,
                    }}
                  >
                    {user.name.slice(0, 1)}
                  </span>
                )}
                <span className="hidden sm:inline text-xs font-semibold text-foreground">
                  {user.name}
                </span>
              </button>

              {showUserMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowUserMenu(false)}
                  />
                  <div className="absolute right-0 top-10 z-50 w-56 rounded-2xl border border-border bg-card p-2 shadow-xl">
                    <div className="flex items-center gap-2.5 px-2.5 py-2">
                      {user.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.name}
                          className="size-9 rounded-full object-cover ring-1 ring-border"
                        />
                      ) : (
                        <span
                          className="flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                          style={{
                            backgroundColor: PROVIDER_BADGE[user.provider].bg,
                            color: PROVIDER_BADGE[user.provider].text,
                          }}
                        >
                          {user.name.slice(0, 1)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold">{user.name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                      </div>
                    </div>
                    <div className="my-1 border-t border-border/70" />
                    {editingNickname ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const trimmed = nicknameInput.trim();
                          if (!trimmed) return;
                          void (async () => {
                            try {
                              if (hasServerAuth && user) {
                                const updated = await apiUpdateProfileName(trimmed);
                                const nextUser: AuthUser = {
                                  ...user,
                                  name: updated.name,
                                  email: updated.email,
                                  provider: updated.provider,
                                  avatarUrl: updated.avatarUrl,
                                };
                                setUser(nextUser);
                                setStoredAuthSession(nextUser, getStoredAccessToken());
                                const [cals, evs] = await Promise.all([
                                  apiFetchCalendars(),
                                  apiFetchEvents(),
                                ]);
                                if (cals.length > 0) setCalendars(cals);
                                setEvents(evs);
                              } else if (user) {
                                const nextUser: AuthUser = { ...user, name: trimmed };
                                setUser(nextUser);
                              }
                              toast.success(`닉네임이 '${trimmed}'(으)로 변경되었습니다.`);
                              setEditingNickname(false);
                            } catch {
                              toast.error('닉네임 변경에 실패했습니다.');
                            }
                          })();
                        }}
                        className="space-y-1.5 px-1.5 py-1.5"
                      >
                        <Input
                          value={nicknameInput}
                          onChange={(e) => setNicknameInput(e.target.value)}
                          placeholder="새 닉네임 입력"
                          maxLength={30}
                          autoFocus
                          className="h-7 text-xs"
                        />
                        <div className="flex gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingNickname(false)}
                            className="flex-1 h-6 text-[11px]"
                          >
                            취소
                          </Button>
                          <Button type="submit" size="sm" className="flex-1 h-6 text-[11px]">
                            저장
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setNicknameInput(user.name);
                          setEditingNickname(true);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-foreground transition hover:bg-secondary"
                      >
                        <Pencil className="size-3.5 text-muted-foreground" />
                        닉네임 변경
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        setEditingNickname(false);
                        setStoredAuthSession(null);
                        setUser(null);
                        toast.info('로그아웃되었습니다.');
                        void navigateRouter('/', { replace: true });
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-500/10"
                    >
                      <LogOut className="size-3.5" />
                      로그아웃
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-foreground px-3.5 text-xs font-semibold text-background transition hover:opacity-90"
            >
              <LogIn className="size-3.5" />
              <span>로그인</span>
            </Link>
          )}
        </div>
      </header>

      <div className="relative mx-auto flex flex-1 min-h-0 w-full max-w-[1640px] overflow-clip bg-background">
        {/* ── 데스크톱 좌측 사이드바 ── */}
        <aside className="hidden md:flex w-[252px] shrink-0 flex-col border-r border-border/70 bg-[#F7F8FA] dark:bg-[#111318]">
          {sidebarContent}
        </aside>

        {/* ── 모바일 좌측 슬라이드 드로어 ── */}
        {showLeftDrawer && (
          <div
            className="fixed inset-0 z-40 bg-black/40 md:hidden"
            onClick={() => setShowLeftDrawer(false)}
          />
        )}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col border-r border-border bg-[#F7F8FA] dark:bg-[#111318] shadow-2xl transition-transform duration-300 ease-out md:hidden ${
            showLeftDrawer ? 'translate-x-0 pointer-events-auto' : '-translate-x-full pointer-events-none'
          }`}
        >
          {sidebarContent}
        </aside>

        {/* ── 중앙 메인 영역 ── */}
        <div className="flex flex-1 flex-col min-w-0">
          {/* 캘린더 툴바 */}
          <div className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-border/70 px-3 sm:px-4">
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleSelectDate(new Date())}
                className="rounded-lg border border-border px-2 sm:px-2.5 py-1 text-xs font-medium transition hover:bg-secondary"
              >
                오늘
              </button>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate(1)}
                  className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
              <h2 className="text-sm sm:text-[15px] font-bold tracking-tight">
                {cursor.getFullYear()}년 {cursor.getMonth() + 1}월
                {view === 'day' && ` ${cursor.getDate()}일`}
              </h2>
            </div>

            {/* 중앙 일정 · 장소 검색 바 (태블릿 이상) */}
            <div className="hidden lg:flex flex-1 justify-center px-2">
              <EventSearchBar
                events={visibleEvents}
                calendars={calendars}
                onSelectEvent={(ev) => {
                  const [y, m, d] = ev.startAt.slice(0, 10).split('-').map(Number);
                  handleSelectDate(new Date(y, m - 1, d));
                  setSelectedEventId(ev.id);
                  setRightTab('details');
                  setShowRightPanel(true);
                }}
              />
            </div>

            {/* 우측 컨트롤 */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div className="hidden sm:flex rounded-lg bg-secondary/80 p-0.5 text-xs">
                {(
                  [
                    ['month', '월'],
                    ['week', '주'],
                    ['day', '일'],
                    ['agenda', '목록'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setView(k)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                      view === k
                        ? 'bg-background text-foreground shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingEvent(null);
                  setModalDateKey(selectedDateKey);
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-foreground px-2.5 sm:px-3 text-xs font-semibold text-background transition hover:opacity-90"
              >
                <Plus className="size-3.5" />
                <span className="hidden sm:inline">일정</span>
              </button>

              <button
                type="button"
                onClick={() => setShowRightPanel((v) => !v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2 sm:px-2.5 text-xs font-medium transition ${
                  showRightPanel
                    ? 'border-violet-500/40 bg-violet-500/12 text-violet-600 dark:text-violet-400'
                    : 'border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
                title="AI 채팅 / 상세 패널 열기·닫기"
              >
                <Sparkles className="size-3.5" />
                <span className="hidden sm:inline">AI 패널</span>
                <PanelRight className="size-3.5 hidden sm:inline" />
              </button>
            </div>
          </div>

          {/* 모바일 전용 뷰 전환 바 */}
          <div className="flex sm:hidden items-center justify-between gap-2 border-b border-border/60 bg-secondary/25 px-3 py-1.5">
            <div className="flex flex-1 rounded-lg bg-secondary/80 p-0.5 text-xs">
              {(
                [
                  ['month', '월'],
                  ['week', '주'],
                  ['day', '일'],
                  ['agenda', '목록'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setView(k)}
                  className={`flex-1 rounded-md py-1 text-[11px] font-medium transition ${
                    view === k ? 'bg-background text-foreground shadow-2xs' : 'text-muted-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* 캘린더 본문 */}
          <main
            className={`flex-1 min-h-0 flex flex-col ${
              view === 'month' ? 'overflow-hidden' : 'overflow-y-auto'
            }`}
          >
            {view === 'month' && (
              <div className="flex flex-1 min-h-0 flex-col">
                <div className="grid shrink-0 grid-cols-7 border-b border-border/60 text-center text-[11px] font-medium py-2">
                  {WEEKDAYS.map((w, idx) => (
                    <div
                      key={w}
                      className={
                        idx === 0
                          ? 'text-rose-500/80'
                          : idx === 6
                            ? 'text-blue-500/80'
                            : 'text-muted-foreground'
                      }
                    >
                      {w}
                    </div>
                  ))}
                </div>
                <div className="grid flex-1 min-h-0 grid-cols-7 grid-rows-6 divide-x divide-y divide-border/50">
                  {monthCells.map((day) => {
                    const key = toLocalDateKey(day);
                    const isCurrentMonth = day.getMonth() === cursor.getMonth();
                    const isToday = key === todayKey;
                    const isSelectedDay = key === selectedDateKey;
                    const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                    const dayEvents = visibleEvents
                      .filter((e) => eventOccursOnDate(e, key))
                      .sort((a, b) => {
                        const aMulti = a.startAt.slice(0, 10) !== a.endAt.slice(0, 10) ? 0 : 1;
                        const bMulti = b.startAt.slice(0, 10) !== b.endAt.slice(0, 10) ? 0 : 1;
                        if (aMulti !== bMulti) return aMulti - bMulti;
                        return a.startAt.localeCompare(b.startAt) || a.id.localeCompare(b.id);
                      });

                    return (
                      <div
                        key={key}
                        data-date-key={key}
                        onClick={() => handleSelectDate(day)}
                        onDoubleClick={() => {
                          setEditingEvent(null);
                          setModalDateKey(key);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (dragOverDateKey !== key) setDragOverDateKey(key);
                        }}
                        onDragLeave={() => {
                          if (dragOverDateKey === key) setDragOverDateKey(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const evId = e.dataTransfer.getData('text/plain') || draggingEventId;
                          setDraggingEventId(null);
                          setDragOverDateKey(null);
                          if (evId) void handleMoveEventToDate(evId, key);
                        }}
                        className={`group flex min-h-0 flex-col overflow-hidden p-1 sm:p-1.5 cursor-pointer transition hover:bg-secondary/35 ${
                          dragOverDateKey === key
                            ? 'bg-blue-500/[0.06] outline-2 -outline-offset-2 outline-dashed outline-blue-500/80 rounded-sm'
                            : isSelectedDay
                              ? 'bg-violet-500/[0.06] ring-2 ring-inset ring-violet-500/45'
                              : !isCurrentMonth
                                ? 'bg-secondary/20 opacity-45'
                                : isWeekend
                                  ? 'bg-secondary/10'
                                  : ''
                        }`}
                      >
                        <div className="flex items-center justify-center sm:justify-between mb-1">
                          <span
                            className={`flex size-6 items-center justify-center rounded-full text-[11px] font-semibold ${
                              isToday
                                ? 'bg-foreground text-background'
                                : isSelectedDay
                                  ? 'bg-violet-600 text-white'
                                  : day.getDay() === 0
                                    ? 'text-rose-500/85'
                                    : day.getDay() === 6
                                      ? 'text-blue-500/85'
                                      : 'text-foreground/80'
                            }`}
                          >
                            {day.getDate()}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingEvent(null);
                              setModalDateKey(key);
                            }}
                            title="이 날짜에 일정 추가"
                            className="hidden sm:block rounded p-0.5 text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:bg-background hover:text-foreground"
                          >
                            <Plus className="size-3" />
                          </button>
                        </div>

                        {/* 모바일: 깔끔한 컬러 도트 + 개수 (안 잘리고 여유로움) */}
                        <div className="flex sm:hidden flex-wrap items-center justify-center gap-1 pt-0.5">
                          {dayEvents.slice(0, 4).map((ev) => {
                            const color = calendarMap.get(ev.calendarId)?.color ?? '#3B82F6';
                            return (
                              <span
                                key={ev.id}
                                className="size-1.5 rounded-full"
                                style={{ backgroundColor: color }}
                              />
                            );
                          })}
                        </div>

                        {/* 데스크톱/태블릿: 파스텔 일정 바 (연속 다중 일정은 하나의 이어진 띠로 표시) */}
                        <div className="hidden sm:block space-y-1">
                          {dayEvents.slice(0, 3).map((ev) => {
                            const color = calendarMap.get(ev.calendarId)?.color ?? '#3B82F6';
                            const isSelected = ev.id === selectedEventId;
                            const startKey = ev.startAt.slice(0, 10);
                            const endKey = ev.endAt.slice(0, 10);
                            const isMultiDay = startKey !== endKey;
                            const isStart = key === startKey;
                            const isEnd = key === endKey;
                            const isWeekStart = day.getDay() === 0;
                            const showLabel = !isMultiDay || isStart || isWeekStart;

                            const spanShapeClass = !isMultiDay
                              ? 'w-full rounded-r-md rounded-l-[2px] px-1.5'
                              : isStart
                                ? 'w-[calc(100%+12px)] -mr-3 rounded-l-[3px] rounded-r-none pl-1.5 pr-2 relative z-10'
                                : isEnd
                                  ? 'w-[calc(100%+12px)] -ml-3 rounded-l-none rounded-r-md pl-2.5 pr-1.5'
                                  : 'w-[calc(100%+24px)] -mx-3 rounded-none px-2.5';

                            return (
                              <button
                                key={ev.id}
                                type="button"
                                draggable
                                onDragStart={(e) => {
                                  e.stopPropagation();
                                  e.dataTransfer.setData('text/plain', ev.id);
                                  e.dataTransfer.effectAllowed = 'move';
                                  setDraggingEventId(ev.id);
                                }}
                                onDragEnd={() => {
                                  setDraggingEventId(null);
                                  setDragOverDateKey(null);
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedEventId(ev.id);
                                  setRightTab('details');
                                  setShowRightPanel(true);
                                }}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedEventId(ev.id);
                                  setEditingEvent(ev);
                                  setModalDateKey(ev.startAt.slice(0, 10));
                                }}
                                className={`flex items-center gap-1 truncate py-[3px] text-left text-[11px] font-medium transition cursor-grab active:cursor-grabbing ${spanShapeClass} ${
                                  isSelected ? 'ring-1 ring-foreground/30' : ''
                                } ${draggingEventId === ev.id ? 'opacity-45' : ''}`}
                                style={{
                                  backgroundColor: isMultiDay ? `${color}28` : `${color}1C`,
                                  borderLeft: !isMultiDay || isStart ? `3px solid ${color}` : 'none',
                                  color: darkMode ? '#F4F4F5' : '#1F2937',
                                }}
                              >
                                {showLabel ? (
                                  <>
                                    {ev.source === 'AI' && (
                                      <Sparkles className="size-2.5 shrink-0" style={{ color }} />
                                    )}
                                    {!ev.allDay && isStart && (
                                      <span className="text-[10px] opacity-65 shrink-0">
                                        {ev.startAt.slice(11, 16)}
                                      </span>
                                    )}
                                    <span className="truncate">{ev.title}</span>
                                  </>
                                ) : (
                                  <span className="invisible select-none">{ev.title}</span>
                                )}
                              </button>
                            );
                          })}
                          {dayEvents.length > 3 && (
                            <p className="px-1 text-[10px] font-medium text-muted-foreground">
                              +{dayEvents.length - 3}
                            </p>
                          )}
                          {dragOverDateKey === key &&
                            draggingEventId &&
                            !dayEvents.some((ev) => ev.id === draggingEventId) && (
                              <div className="truncate rounded-md border border-dashed border-blue-500/75 bg-blue-500/10 px-1.5 py-[2px] text-[10px] font-medium text-blue-600 dark:text-blue-400">
                                {events.find((e) => e.id === draggingEventId)?.title ?? '여기로 이동'}
                              </div>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 모바일 전용: 선택한 날짜의 일정 리스트 시트 */}
                <div className="sm:hidden shrink-0 border-t border-border bg-secondary/20 px-4 pt-3 pb-18 max-h-[34vh] overflow-y-auto space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">{selectedDateKey} 일정</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEvent(null);
                        setModalDateKey(selectedDateKey);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-600"
                    >
                      <Plus className="size-3" /> 추가
                    </button>
                  </div>
                  {visibleEvents.filter((e) => eventOccursOnDate(e, selectedDateKey)).length ===
                  0 ? (
                    <p className="py-3 text-center text-xs text-muted-foreground">
                      이 날짜에 등록된 일정이 없습니다.
                    </p>
                  ) : (
                    visibleEvents
                      .filter((e) => eventOccursOnDate(e, selectedDateKey))
                      .map((ev) => {
                        const color = calendarMap.get(ev.calendarId)?.color ?? '#3B82F6';
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onTouchStart={(e) => {
                              const touch = e.touches[0];
                              if (!touch) return;
                              const state = touchDragRef.current;
                              if (state.timer) window.clearTimeout(state.timer);
                              state.startX = touch.clientX;
                              state.startY = touch.clientY;
                              state.event = ev;
                              state.color = color;
                              state.active = false;
                              state.overDateKey = null;
                              state.timer = window.setTimeout(() => {
                                state.active = true;
                                suppressTouchClickRef.current = true;
                                navigator.vibrate?.(20);
                                setDraggingEventId(ev.id);
                                setTouchGhost({
                                  title: ev.title,
                                  color,
                                  x: state.startX,
                                  y: state.startY,
                                });
                              }, 300);
                            }}
                            onTouchMove={(e) => {
                              const touch = e.touches[0];
                              if (!touch) return;
                              const state = touchDragRef.current;
                              if (!state.active) {
                                const dx = Math.abs(touch.clientX - state.startX);
                                const dy = Math.abs(touch.clientY - state.startY);
                                if (dx > 10 || dy > 10) {
                                  if (state.timer) {
                                    window.clearTimeout(state.timer);
                                    state.timer = null;
                                  }
                                }
                                return;
                              }
                              setTouchGhost((prev) =>
                                prev ? { ...prev, x: touch.clientX, y: touch.clientY } : null,
                              );
                              const el = document
                                .elementFromPoint(touch.clientX, touch.clientY)
                                ?.closest('[data-date-key]') as HTMLElement | null;
                              const targetKey = el?.dataset.dateKey ?? null;
                              state.overDateKey = targetKey;
                              setDragOverDateKey(targetKey);
                            }}
                            onTouchEnd={() => {
                              const state = touchDragRef.current;
                              if (state.timer) {
                                window.clearTimeout(state.timer);
                                state.timer = null;
                              }
                              if (state.active && state.event && state.overDateKey) {
                                void handleMoveEventToDate(state.event.id, state.overDateKey);
                              }
                              const wasActive = state.active;
                              state.active = false;
                              state.event = null;
                              state.overDateKey = null;
                              setTouchGhost(null);
                              setDraggingEventId(null);
                              setDragOverDateKey(null);
                              if (wasActive) {
                                window.setTimeout(() => {
                                  suppressTouchClickRef.current = false;
                                }, 150);
                              }
                            }}
                            onTouchCancel={() => {
                              const state = touchDragRef.current;
                              if (state.timer) {
                                window.clearTimeout(state.timer);
                                state.timer = null;
                              }
                              state.active = false;
                              state.event = null;
                              state.overDateKey = null;
                              setTouchGhost(null);
                              setDraggingEventId(null);
                              setDragOverDateKey(null);
                              suppressTouchClickRef.current = false;
                            }}
                            onClick={() => {
                              if (suppressTouchClickRef.current) return;
                              setSelectedEventId(ev.id);
                              setRightTab('details');
                              setShowRightPanel(true);
                            }}
                            className={`flex w-full items-center gap-2.5 rounded-xl border border-border/70 bg-background px-3 py-2.5 text-left text-xs shadow-2xs select-none transition ${
                              draggingEventId === ev.id ? 'opacity-45 scale-[0.98]' : ''
                            }`}
                          >
                            <span
                              className="h-7 w-1 rounded-full shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold">{ev.title}</p>
                              <p className="text-[11px] text-muted-foreground">
                                {ev.allDay
                                  ? '종일'
                                  : `${ev.startAt.slice(11, 16)} ~ ${ev.endAt.slice(11, 16)}`}
                                {ev.location ? ` · ${ev.location}` : ''}
                              </p>
                            </div>
                          </button>
                        );
                      })
                  )}
                </div>
              </div>
            )}

            {view === 'week' && (
              <div className="grid flex-1 grid-cols-7 divide-x divide-border/60 min-w-0">
                {weekDays.map((day) => {
                  const key = toLocalDateKey(day);
                  const isToday = key === todayKey;
                  const isSelectedDay = key === selectedDateKey;
                  const dayEvents = visibleEvents
                    .filter((e) => eventOccursOnDate(e, key))
                    .sort((a, b) => a.startAt.localeCompare(b.startAt));
                  return (
                    <div
                      key={key}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverDateKey !== key) setDragOverDateKey(key);
                      }}
                      onDragLeave={() => {
                        if (dragOverDateKey === key) setDragOverDateKey(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const evId = e.dataTransfer.getData('text/plain') || draggingEventId;
                        setDraggingEventId(null);
                        setDragOverDateKey(null);
                        if (evId) void handleMoveEventToDate(evId, key);
                      }}
                      className={`flex flex-col min-w-0 transition ${
                        dragOverDateKey === key
                          ? 'bg-blue-500/[0.06] outline-2 -outline-offset-2 outline-dashed outline-blue-500/80'
                          : ''
                      }`}
                    >
                      <div
                        onClick={() => handleSelectDate(day)}
                        onDoubleClick={() => setModalDateKey(key)}
                        className={`cursor-pointer border-b border-border/60 py-2.5 text-center transition hover:bg-secondary/40 ${
                          isSelectedDay ? 'bg-violet-500/[0.06]' : ''
                        }`}
                      >
                        <p className="text-[10px] sm:text-[11px] text-muted-foreground">
                          {WEEKDAYS[day.getDay()]}
                        </p>
                        <p
                          className={`mx-auto mt-1 flex size-6 sm:size-7 items-center justify-center rounded-full text-xs sm:text-sm font-bold ${
                            isToday
                              ? 'bg-foreground text-background'
                              : isSelectedDay
                                ? 'bg-violet-600 text-white'
                                : ''
                          }`}
                        >
                          {day.getDate()}
                        </p>
                      </div>
                      <div className="flex-1 p-1 sm:p-1.5 space-y-1.5 pb-20">
                        {dayEvents.map((ev) => {
                          const color = calendarMap.get(ev.calendarId)?.color ?? '#3B82F6';
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              draggable
                              onDragStart={(e) => {
                                e.stopPropagation();
                                e.dataTransfer.setData('text/plain', ev.id);
                                e.dataTransfer.effectAllowed = 'move';
                                setDraggingEventId(ev.id);
                              }}
                              onDragEnd={() => {
                                setDraggingEventId(null);
                                setDragOverDateKey(null);
                              }}
                              onClick={() => {
                                setSelectedEventId(ev.id);
                                setRightTab('details');
                                setShowRightPanel(true);
                              }}
                              className={`w-full rounded-r-lg rounded-l-[3px] p-1 sm:p-1.5 text-left text-[10px] sm:text-[11px] transition hover:brightness-95 cursor-grab active:cursor-grabbing ${
                                draggingEventId === ev.id ? 'opacity-45' : ''
                              }`}
                              style={{
                                backgroundColor: `${color}1C`,
                                borderLeft: `3px solid ${color}`,
                              }}
                            >
                              <p className="hidden sm:block text-[10px] opacity-70">
                                {ev.allDay
                                  ? '종일'
                                  : `${ev.startAt.slice(11, 16)} - ${ev.endAt.slice(11, 16)}`}
                              </p>
                              <p className="font-semibold truncate">{ev.title}</p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {(view === 'day' || view === 'agenda') && (
              <div className="mx-auto w-full max-w-3xl p-4 sm:p-6 pb-24 space-y-2.5">
                {(() => {
                  const list =
                    view === 'day'
                      ? visibleEvents.filter((e) => eventOccursOnDate(e, toLocalDateKey(cursor)))
                      : [...visibleEvents].sort((a, b) => a.startAt.localeCompare(b.startAt));

                  if (list.length === 0) {
                    return (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-16 px-4 text-center space-y-3">
                        <CalendarDays className="size-8 text-muted-foreground/50" />
                        <div className="space-y-1">
                          <p className="text-sm font-semibold">
                            {view === 'day'
                              ? `${toLocalDateKey(cursor)}에는 예정된 일정이 없습니다`
                              : '등록된 일정이 없습니다'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            새 일정을 추가하거나 AI 채팅으로 간편하게 등록해 보세요.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setModalDateKey(toLocalDateKey(cursor))}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-foreground px-4 py-2 text-xs font-semibold text-background"
                        >
                          <Plus className="size-3.5" /> 이 날짜에 일정 추가
                        </button>
                      </div>
                    );
                  }

                  return list.map((ev) => {
                    const cal = calendarMap.get(ev.calendarId);
                    const color = cal?.color ?? '#3B82F6';
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => {
                          setSelectedEventId(ev.id);
                          setRightTab('details');
                          setShowRightPanel(true);
                        }}
                        className="flex w-full items-center gap-3.5 rounded-xl border border-border/70 bg-card p-3.5 text-left transition hover:bg-secondary/40"
                      >
                        <div
                          className="h-10 w-1 rounded-full shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold truncate">{ev.title}</span>
                            {ev.source === 'AI' && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-violet-500/12 px-2 py-0.5 text-[10px] font-semibold text-violet-600 dark:text-violet-400">
                                <Sparkles className="size-2.5" /> AI
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {ev.startAt.slice(0, 10)}{' '}
                            {ev.allDay
                              ? '· 종일'
                              : `· ${ev.startAt.slice(11, 16)} ~ ${ev.endAt.slice(11, 16)}`}
                            {ev.location ? ` · ${ev.location}` : ''}
                          </p>
                        </div>
                        <span className="text-[11px] font-medium text-muted-foreground shrink-0">
                          {cal?.name}
                        </span>
                      </button>
                    );
                  });
                })()}
              </div>
            )}
          </main>
        </div>

        {/* ── 우측 슬라이드 드로어 백드롭 (열렸을 때 바깥 클릭으로도 닫힘) ── */}
        {showRightPanel && (
          <div
            className="absolute inset-0 z-30 bg-black/20 backdrop-blur-[1px] transition-opacity"
            onClick={() => setShowRightPanel(false)}
          />
        )}

        {/* ── 우측 슬라이드 드로어 패널 (AI 채팅 / 일정·할 일) ── */}
        <aside
          className={`absolute inset-y-0 right-0 z-40 flex w-[350px] max-w-[92vw] flex-col border-l border-border/80 bg-[#FAFAFB] dark:bg-[#111318] transition-transform duration-300 ease-out ${
            showRightPanel
              ? 'translate-x-0 pointer-events-auto shadow-2xl'
              : 'translate-x-full pointer-events-none shadow-none'
          }`}
        >
          <div className="flex h-12 shrink-0 items-center gap-1 border-b border-border/70 px-3">
            <button
              type="button"
              onClick={() => setRightTab('ai')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                rightTab === 'ai'
                  ? 'bg-background text-violet-600 dark:text-violet-400 shadow-2xs border border-border/60'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Sparkles className="size-3.5" />
              AI 채팅
            </button>
            <button
              type="button"
              onClick={() => setRightTab('details')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                rightTab === 'details'
                  ? 'bg-background text-foreground shadow-2xs border border-border/60'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              일정 · 할 일 ({todos.filter((t) => !t.completed).length})
            </button>
            <button
              type="button"
              onClick={() => setShowRightPanel(false)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label="패널 닫기"
            >
              <X className="size-4" />
            </button>
          </div>

          {rightTab === 'ai' ? (
            <AiChatPanel
              calendars={calendars}
              events={events}
              todos={todos}
              onAddEvent={(ev) => void handleAddEvent(ev)}
              onUpdateEvent={(id, ev) => void handleUpdateEvent(id, ev)}
              onDeleteEvent={(id) => void handleDeleteEvent(id)}
              onAddTodo={(td) => void handleAddTodoItem(td)}
              onToggleTodo={(id) => void handleToggleTodo(id)}
            />
          ) : (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
              {/* 오늘의 요약 카드 */}
              <div className="rounded-2xl border border-violet-500/20 bg-violet-500/[0.06] p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-violet-700 dark:text-violet-400">
                  <Sparkles className="size-3.5" />
                  오늘의 요약
                </div>
                <p className="text-[13px] leading-relaxed text-foreground/80">
                  오늘 예정된 일정은 <strong className="text-foreground">{todayEvents.length}개</strong>
                  입니다.
                  {todayEvents.length > 0 ? (
                    <>
                      {' '}
                      첫 일정은{' '}
                      <strong className="text-foreground">
                        {todayEvents[0].startAt.slice(11, 16)}
                      </strong>{' '}
                      &lsquo;{todayEvents[0].title}&rsquo;입니다.
                    </>
                  ) : (
                    ' 여유로운 하루네요!'
                  )}
                </p>
              </div>

              {/* 선택한 일정 상세 카드 */}
              {selectedEvent && (
                <div className="rounded-2xl border border-border/75 bg-background p-4 shadow-2xs space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: `${calendarMap.get(selectedEvent.calendarId)?.color ?? '#3B82F6'}18`,
                            color: calendarMap.get(selectedEvent.calendarId)?.color ?? '#3B82F6',
                          }}
                        >
                          <span
                            className="size-1.5 rounded-full"
                            style={{
                              backgroundColor:
                                calendarMap.get(selectedEvent.calendarId)?.color ?? '#3B82F6',
                            }}
                          />
                          {calendarMap.get(selectedEvent.calendarId)?.name}
                        </span>
                        {(() => {
                          const dday = formatDDay(selectedEvent.startAt);
                          if (!dday) return null;
                          const isTodayEvent = dday === 'D-Day';
                          const isPast = dday.startsWith('D+');
                          return (
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold tracking-tight ${
                                isTodayEvent
                                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                  : isPast
                                    ? 'bg-secondary text-muted-foreground'
                                    : 'bg-foreground/[0.07] text-foreground/80'
                              }`}
                            >
                              {dday}
                            </span>
                          );
                        })()}
                      </div>
                      <h3 className="text-[15px] font-bold leading-snug text-foreground">
                        {selectedEvent.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEvent(selectedEvent);
                          setModalDateKey(selectedEvent.startAt.slice(0, 10));
                        }}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                        aria-label="일정 수정"
                        title="일정 수정"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteEvent(selectedEvent.id)}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive"
                        aria-label="일정 삭제"
                        title="일정 삭제"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-[13px]">
                    <div className="flex items-center gap-2 text-foreground/85">
                      <Clock className="size-4 shrink-0 text-muted-foreground" />
                      <span className="font-medium">
                        {selectedEvent.startAt.slice(0, 10)}{' '}
                        <span className="text-muted-foreground font-normal">
                          {selectedEvent.allDay
                            ? '· 종일'
                            : `· ${selectedEvent.startAt.slice(11, 16)} ~ ${selectedEvent.endAt.slice(11, 16)}`}
                        </span>
                      </span>
                    </div>

                    {selectedEvent.location && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-foreground/85">
                          <MapPin className="size-4 shrink-0 text-muted-foreground" />
                          <span className="font-medium">{selectedEvent.location}</span>
                        </div>
                        {selectedEvent.lat && selectedEvent.lng && (
                          <div className="overflow-hidden rounded-xl border border-border/70">
                            <iframe
                              title="일정 장소 지도"
                              src={`https://www.openstreetmap.org/export/embed.html?bbox=${selectedEvent.lng - 0.008},${selectedEvent.lat - 0.005},${selectedEvent.lng + 0.008},${selectedEvent.lat + 0.005}&layer=mapnik&marker=${selectedEvent.lat},${selectedEvent.lng}`}
                              className="h-32 w-full border-0"
                            />
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <a
                            href={`https://map.kakao.com/link/search/${encodeURIComponent(selectedEvent.location)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/40 py-2 font-medium text-foreground transition hover:bg-secondary"
                          >
                            <Navigation className="size-3.5 text-muted-foreground" /> 카카오맵
                          </a>
                          <a
                            href={`https://map.naver.com/v5/search/${encodeURIComponent(selectedEvent.location)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/40 py-2 font-medium text-foreground transition hover:bg-secondary"
                          >
                            <Navigation className="size-3.5 text-muted-foreground" /> 네이버지도
                          </a>
                        </div>
                      </div>
                    )}

                    {selectedEvent.rrule && (
                      <p className="flex items-center gap-2 text-xs font-medium text-violet-600 dark:text-violet-400">
                        <Repeat className="size-3.5 shrink-0" />
                        {selectedEvent.rrule}
                      </p>
                    )}

                    {selectedEvent.description && (
                      <div className="rounded-xl bg-secondary/45 px-3.5 py-2.5 text-[13px] leading-relaxed text-foreground/90">
                        {selectedEvent.description}
                      </div>
                    )}
                  </div>

                  {/* 댓글 */}
                  <div className="border-t border-border/60 pt-3.5 space-y-2.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <MessageSquare className="size-3.5" />
                      댓글 ({selectedEvent.comments.length})
                    </p>
                    {selectedEvent.comments.length > 0 && (
                      <div className="space-y-1.5 max-h-32 overflow-y-auto">
                        {selectedEvent.comments.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-xl bg-secondary/50 px-3 py-2 text-xs leading-relaxed"
                          >
                            <span className="font-semibold mr-1.5 text-foreground">{c.author}</span>
                            <span className="text-foreground/85">{c.content}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <form onSubmit={(e) => void handleAddComment(e)} className="flex gap-1.5">
                      <Input
                        placeholder="댓글을 입력하세요..."
                        value={commentInput}
                        onChange={(e) => setCommentInput(e.target.value)}
                        className="h-9 text-xs bg-secondary/30"
                      />
                      <Button type="submit" size="sm" variant="secondary" className="h-9 px-3 text-xs font-semibold">
                        등록
                      </Button>
                    </form>
                  </div>
                </div>
              )}

              {/* 할 일 카드 */}
              <div className="rounded-2xl border border-border/75 bg-background p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-foreground">
                    할 일{' '}
                    <span className="ml-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {todos.filter((t) => !t.completed).length}
                    </span>
                  </h3>
                </div>
                <form onSubmit={handleAddTodo} className="flex gap-1.5">
                  <Input
                    placeholder="새로운 할 일 추가..."
                    value={todoInput}
                    onChange={(e) => setTodoInput(e.target.value)}
                    className="h-9 text-xs bg-secondary/30"
                  />
                  <Button type="submit" size="sm" variant="secondary" className="h-9 px-3 text-xs font-semibold">
                    추가
                  </Button>
                </form>
                <div className="space-y-1">
                  {todos.map((t) => (
                    <div
                      key={t.id}
                      className="group flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-[13px] transition hover:bg-secondary/60"
                    >
                      <button
                        type="button"
                        onClick={() => void handleToggleTodo(t.id)}
                        className="flex flex-1 min-w-0 items-center gap-2.5 text-left"
                      >
                        {t.completed ? (
                          <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
                        ) : (
                          <Circle className="size-4 shrink-0 text-muted-foreground/70" />
                        )}
                        <span
                          className={`truncate ${
                            t.completed ? 'line-through text-muted-foreground' : 'font-medium'
                          }`}
                        >
                          {t.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteTodo(t.id)}
                        className="rounded-md p-1 text-muted-foreground opacity-70 sm:opacity-0 group-hover:opacity-100 hover:bg-background hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* 모바일 롱프레스 터치 드래그 플로팅 고스트 카드 */}
        {touchGhost && (
          <div
            className="pointer-events-none fixed z-[70] -translate-x-1/2 -translate-y-full rounded-xl border border-blue-500/70 bg-card/95 px-3 py-2 text-xs font-semibold shadow-xl backdrop-blur-md flex items-center gap-2 max-w-[220px]"
            style={{ left: touchGhost.x, top: touchGhost.y - 24 }}
          >
            <span
              className="size-2.5 rounded-full shrink-0"
              style={{ backgroundColor: touchGhost.color }}
            />
            <span className="truncate">{touchGhost.title}</span>
          </div>
        )}

        {/* ── 하단 플로팅 오늘 일정 · 해야 할 일 도크 (SSE LIVE) ── */}
        <FloatingTodayDock
          todayEvents={todayEvents}
          todos={todos}
          calendars={calendars}
          sseConnected={sseConnected}
          onSelectEvent={(ev) => {
            setSelectedEventId(ev.id);
            setRightTab('details');
            setShowRightPanel(true);
          }}
          onToggleTodo={(id) => void handleToggleTodo(id)}
        />

        {showIcsModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4 backdrop-blur-[2px]"
            onClick={() => !icsImporting && setShowIcsModal(false)}
          >
            <div
              className="w-full max-w-[420px] rounded-2xl border border-border/80 bg-card p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Upload className="size-4 text-muted-foreground" />
                  <h3 className="text-sm font-bold">외부 캘린더 (.ics) 가져오기</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIcsModal(false)}
                  className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-muted-foreground">
                  저장할 답내캘 캘린더
                </label>
                <select
                  value={icsTargetCalId || calendars[0]?.id || ''}
                  onChange={(e) => setIcsTargetCalId(e.target.value)}
                  className="h-9 w-full rounded-xl border border-border bg-background px-2.5 text-xs font-medium outline-none"
                >
                  {calendars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.type === 'SHARED' ? '(공유)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 rounded-xl border border-dashed border-border bg-secondary/25 p-3.5 text-center">
                <p className="text-xs font-semibold">방법 1. .ics 파일 선택 (안드로이드·삼성·네이버·구글)</p>
                <p className="text-[11px] text-muted-foreground">
                  표준 .ics 파일이라면 OS 관계없이 동일하게 가져올 수 있어요.
                </p>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-foreground px-3.5 py-2 text-xs font-semibold text-background transition hover:opacity-90">
                  <Upload className="size-3.5" />
                  <span>{icsImporting ? '가져오는 중...' : '.ics 파일 선택'}</span>
                  <input
                    type="file"
                    accept=".ics,text/calendar"
                    disabled={icsImporting}
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const calId = icsTargetCalId || calendars[0]?.id;
                      if (!calId) return;
                      setIcsImporting(true);
                      void file
                        .text()
                        .then((icsContent) => apiImportIcs(calId, { icsContent }))
                        .then(async (res) => {
                          setEvents(await apiFetchEvents());
                          toast.success(
                            `일정 ${res.imported}건을 가져왔습니다!${res.skipped > 0 ? ` (중복 ${res.skipped}건 제외)` : ''}`,
                          );
                          setShowIcsModal(false);
                        })
                        .catch(() => {
                          toast.error('.ics 파일을 읽지 못했습니다. 올바른 캘린더 파일인지 확인해 주세요.');
                        })
                        .finally(() => {
                          setIcsImporting(false);
                          e.target.value = '';
                        });
                    }}
                  />
                </label>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const url = icsUrlInput.trim();
                  const calId = icsTargetCalId || calendars[0]?.id;
                  if (!url || !calId || icsImporting) return;
                  setIcsImporting(true);
                  void apiImportIcs(calId, { url })
                    .then(async (res) => {
                      setEvents(await apiFetchEvents());
                      toast.success(
                        `일정 ${res.imported}건을 가져왔습니다!${res.skipped > 0 ? ` (중복 ${res.skipped}건 제외)` : ''}`,
                      );
                      setShowIcsModal(false);
                    })
                    .catch(() => {
                      toast.error('URL에서 일정을 불러오지 못했습니다. 공개 링크인지 확인해 주세요.');
                    })
                    .finally(() => setIcsImporting(false));
                }}
                className="space-y-2"
              >
                <p className="text-xs font-semibold">방법 2. 아이폰(iCloud) 공개 캘린더 링크 붙여넣기</p>
                <div className="flex gap-1.5">
                  <Input
                    value={icsUrlInput}
                    onChange={(e) => setIcsUrlInput(e.target.value)}
                    placeholder="webcal://... 또는 https://...ics"
                    className="h-9 text-xs flex-1"
                  />
                  <Button type="submit" size="sm" disabled={icsImporting || !icsUrlInput.trim()} className="h-9 px-3 text-xs">
                    가져오기
                  </Button>
                </div>
                <p className="text-[10px] text-muted-foreground leading-relaxed">
                  아이폰 기본 캘린더 → 캘린더 ⓘ → 공개 캘린더 켜기 → 링크 복사 후 붙여넣으면 바로 들어옵니다.
                </p>
              </form>
            </div>
          </div>
        )}

        {modalDateKey && (
          <EventModal
            dateKey={modalDateKey}
            initialEvent={editingEvent}
            calendars={calendars}
            onClose={() => {
              setModalDateKey(null);
              setEditingEvent(null);
            }}
            onSave={(ev, existingId) => {
              if (existingId) {
                void handleUpdateEvent(existingId, ev);
              } else {
                void handleAddEvent(ev);
              }
            }}
          />
        )}
      </div>

      {/* 하단 Copyright 푸터 */}
      <footer className="mx-auto flex w-full max-w-[1640px] shrink-0 items-center justify-between border-t border-border/50 px-4 pt-2 pb-1 text-[11px] text-muted-foreground">
        <span>© 2026 Dapnaecal (답내캘). All rights reserved.</span>
        <div className="hidden sm:flex items-center gap-3">
          <span>이용약관</span>
          <span>·</span>
          <span>개인정보처리방침</span>
          <span>·</span>
          <span>문의하기</span>
        </div>
      </footer>
    </div>
  );
}
