import axios from 'axios';
import type { AuthProvider } from '@/features/auth/AuthModal';
import { getStoredAccessToken } from '@/features/auth/auth-store';
import type { CalendarEvent, CalendarItem, TodoItem } from '@/features/calendar/types';

export const apiClient = axios.create({
  baseURL: '/api/v1',
  timeout: 10000,
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface Envelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface PlaceResult {
  name: string;
  displayName: string;
  lat: number;
  lng: number;
}

export interface AuthResponseData {
  accessToken: string;
  refreshToken: string;
  user: { id: number; email: string; name: string; provider: AuthProvider; avatarUrl?: string };
}

export async function apiSocialLogin(provider: AuthProvider, email: string, name: string) {
  const res = await apiClient.post<Envelope<AuthResponseData>>('/auth/social-login', {
    provider,
    email,
    name,
  });
  return res.data.data;
}

export async function apiGetOAuthAuthorizeUrl(provider: 'kakao' | 'google'): Promise<string> {
  const res = await apiClient.get<Envelope<{ url: string }>>(`/auth/oauth2/${provider}/authorize-url`);
  return res.data.data.url;
}

export async function apiExchangeOAuthCode(provider: 'kakao' | 'google', code: string) {
  const res = await apiClient.post<Envelope<AuthResponseData>>(`/auth/oauth2/${provider}/callback`, {
    code,
  });
  return res.data.data;
}

export async function apiEmailLogin(email: string, password: string) {
  const res = await apiClient.post<Envelope<AuthResponseData>>('/auth/login', {
    email,
    password,
  });
  return res.data.data;
}

export async function apiFetchMe() {
  const res = await apiClient.get<Envelope<AuthResponseData['user']>>('/auth/me');
  return res.data.data;
}

export async function apiUpdateProfileName(name: string) {
  const res = await apiClient.patch<Envelope<AuthResponseData['user']>>('/auth/me', { name });
  return res.data.data;
}

export async function apiExtendSession() {
  const res = await apiClient.post<Envelope<AuthResponseData>>('/auth/extend');
  return res.data.data;
}

export async function apiSearchPlaces(q: string): Promise<PlaceResult[]> {
  if (!q.trim()) return [];
  const res = await apiClient.get<Envelope<PlaceResult[]>>('/places/search', { params: { q } });
  return res.data.data ?? [];
}

interface CalendarApiDto {
  id: number;
  name: string;
  color: string;
  type: 'PERSONAL' | 'SHARED';
  visible: boolean;
  inviteCode?: string;
  defaultCalendar?: boolean;
  role?: string;
  members?: string[];
}

function mapCalendarDto(c: CalendarApiDto): CalendarItem {
  return {
    id: String(c.id),
    name: c.name,
    color: c.color,
    type: c.type,
    visible: c.visible,
    inviteCode: c.inviteCode ?? undefined,
    isDefault: c.defaultCalendar ?? false,
    role: c.role ?? undefined,
    members: c.members ?? undefined,
  };
}

export async function apiFetchCalendars(): Promise<CalendarItem[]> {
  const res = await apiClient.get<Envelope<CalendarApiDto[]>>('/calendars');
  return (res.data.data ?? []).map(mapCalendarDto);
}

export async function apiCreateCalendar(payload: { name: string; color: string; type: 'PERSONAL' | 'SHARED' }) {
  const res = await apiClient.post<Envelope<CalendarApiDto>>('/calendars', payload);
  return mapCalendarDto(res.data.data);
}

export async function apiToggleCalendarVisibility(id: string) {
  await apiClient.patch(`/calendars/${id}/visibility`);
}

export async function apiDeleteCalendar(id: string) {
  await apiClient.delete(`/calendars/${id}`);
}

export async function apiJoinCalendarByInviteCode(inviteCode: string): Promise<CalendarItem> {
  const res = await apiClient.post<Envelope<CalendarApiDto>>(
    `/calendars/join/${encodeURIComponent(inviteCode.trim())}`,
  );
  return mapCalendarDto(res.data.data);
}

/** ISO 타임스탬프(UTC Z 포함)를 브라우저 로컬 시간(YYYY-MM-DDTHH:mm)으로 안전하게 변환 */
function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${h}:${min}`;
}

export async function apiFetchEvents(): Promise<CalendarEvent[]> {
  const res = await apiClient.get<
    Envelope<
      Array<{
        id: number;
        calendarId: number;
        title: string;
        description?: string;
        location?: string;
        lat?: number;
        lng?: number;
        startAt: string;
        endAt: string;
        allDay: boolean;
        rrule?: string;
        source: 'MANUAL' | 'AI';
        reminderMinutes?: number | null;
        comments: Array<{ id: number; author: string; content: string; createdAt: string }>;
      }>
    >
  >('/events');
  return (res.data.data ?? []).map((e) => ({
    id: String(e.id),
    calendarId: String(e.calendarId),
    title: e.title,
    description: e.description ?? undefined,
    location: e.location ?? undefined,
    lat: e.lat ?? undefined,
    lng: e.lng ?? undefined,
    startAt: toLocalDateTimeInput(e.startAt),
    endAt: toLocalDateTimeInput(e.endAt),
    allDay: e.allDay,
    rrule: e.rrule ?? null,
    source: e.source === 'AI' ? 'AI' : 'MANUAL',
    reminderMinutes: e.reminderMinutes ?? null,
    comments: (e.comments ?? []).map((c) => ({
      id: String(c.id),
      author: c.author,
      content: c.content,
      createdAt: toLocalDateTimeInput(c.createdAt),
    })),
  }));
}

export async function apiCreateEvent(draft: Omit<CalendarEvent, 'id' | 'comments'>) {
  const toOffset = (s: string) => (s.length === 16 ? `${s}:00+09:00` : s);
  const res = await apiClient.post<
    Envelope<{
      id: number;
      calendarId: number;
      title: string;
      description?: string;
      location?: string;
      lat?: number;
      lng?: number;
      startAt: string;
      endAt: string;
      allDay: boolean;
      rrule?: string;
      source: 'MANUAL' | 'AI';
      reminderMinutes?: number | null;
    }>
  >('/events', {
    calendarId: Number(draft.calendarId),
    title: draft.title,
    description: draft.description,
    location: draft.location,
    lat: draft.lat,
    lng: draft.lng,
    startAt: toOffset(draft.startAt),
    endAt: toOffset(draft.endAt),
    allDay: draft.allDay,
    rrule: draft.rrule,
    source: draft.source,
    reminderMinutes: draft.reminderMinutes ?? null,
  });
  const e = res.data.data;
  return {
    id: String(e.id),
    calendarId: String(e.calendarId),
    title: e.title,
    description: e.description ?? undefined,
    location: e.location ?? undefined,
    lat: e.lat ?? undefined,
    lng: e.lng ?? undefined,
    startAt: toLocalDateTimeInput(e.startAt),
    endAt: toLocalDateTimeInput(e.endAt),
    allDay: e.allDay,
    rrule: e.rrule ?? null,
    source: e.source === 'AI' ? 'AI' : 'MANUAL',
    reminderMinutes: e.reminderMinutes ?? null,
    comments: [],
  } satisfies CalendarEvent;
}

export async function apiUpdateEvent(id: string, draft: Omit<CalendarEvent, 'id' | 'comments'>) {
  const toOffset = (s: string) => (s.length === 16 ? `${s}:00+09:00` : s);
  const res = await apiClient.put<
    Envelope<{
      id: number;
      calendarId: number;
      title: string;
      description?: string;
      location?: string;
      lat?: number;
      lng?: number;
      startAt: string;
      endAt: string;
      allDay: boolean;
      rrule?: string;
      source: 'MANUAL' | 'AI';
      reminderMinutes?: number | null;
    }>
  >(`/events/${id}`, {
    calendarId: Number(draft.calendarId),
    title: draft.title,
    description: draft.description,
    location: draft.location,
    lat: draft.lat,
    lng: draft.lng,
    startAt: toOffset(draft.startAt),
    endAt: toOffset(draft.endAt),
    allDay: draft.allDay,
    rrule: draft.rrule,
    source: draft.source,
    reminderMinutes: draft.reminderMinutes ?? null,
  });
  const e = res.data.data;
  return {
    id: String(e.id),
    calendarId: String(e.calendarId),
    title: e.title,
    description: e.description ?? undefined,
    location: e.location ?? undefined,
    lat: e.lat ?? undefined,
    lng: e.lng ?? undefined,
    startAt: toLocalDateTimeInput(e.startAt),
    endAt: toLocalDateTimeInput(e.endAt),
    allDay: e.allDay,
    rrule: e.rrule ?? null,
    source: e.source === 'AI' ? 'AI' : 'MANUAL',
    reminderMinutes: e.reminderMinutes ?? null,
  };
}

export async function apiDeleteEvent(id: string) {
  await apiClient.delete(`/events/${id}`);
}

export async function apiAddEventComment(eventId: string, content: string) {
  const res = await apiClient.post<
    Envelope<{ id: number; author: string; content: string; createdAt: string }>
  >(`/events/${eventId}/comments`, { content });
  const c = res.data.data;
  return {
    id: String(c.id),
    author: c.author,
    content: c.content,
    createdAt: c.createdAt.slice(0, 16),
  };
}

export async function apiFetchTodos(): Promise<TodoItem[]> {
  const res = await apiClient.get<
    Envelope<Array<{ id: number; title: string; dueDate?: string; completed: boolean; priority: 'LOW' | 'MEDIUM' | 'HIGH' }>>
  >('/todos');
  return (res.data.data ?? []).map((t) => ({
    id: String(t.id),
    title: t.title,
    dueDate: t.dueDate ?? undefined,
    completed: t.completed,
    priority: t.priority,
  }));
}

export async function apiCreateTodo(draft: Omit<TodoItem, 'id' | 'completed'>) {
  const res = await apiClient.post<
    Envelope<{ id: number; title: string; dueDate?: string; completed: boolean; priority: 'LOW' | 'MEDIUM' | 'HIGH' }>
  >('/todos', draft);
  const t = res.data.data;
  return {
    id: String(t.id),
    title: t.title,
    dueDate: t.dueDate ?? undefined,
    completed: t.completed,
    priority: t.priority,
  } satisfies TodoItem;
}

export async function apiToggleTodo(id: string) {
  await apiClient.patch(`/todos/${id}/toggle`);
}

export async function apiDeleteTodo(id: string) {
  await apiClient.delete(`/todos/${id}`);
}

export interface NotificationApiDto {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
  read: boolean;
  timestamp: number;
}

export async function apiFetchNotifications(): Promise<NotificationApiDto[]> {
  const res = await apiClient.get<Envelope<NotificationApiDto[]>>('/notifications');
  return res.data.data ?? [];
}

export async function apiMarkAllNotificationsRead() {
  await apiClient.patch('/notifications/read-all');
}

export async function apiClearNotifications() {
  await apiClient.delete('/notifications');
}

export interface AiChatHistoryDto {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  provider?: string;
  timestamp: number;
}

export async function apiFetchAiChatHistory(): Promise<AiChatHistoryDto[]> {
  const res = await apiClient.get<Envelope<AiChatHistoryDto[]>>('/ai/chat/history');
  return res.data.data ?? [];
}

export async function apiClearAiChatHistory() {
  await apiClient.delete('/ai/chat/history');
}

export async function apiGetVapidPublicKey(): Promise<{ enabled: boolean; publicKey: string }> {
  const res = await apiClient.get<Envelope<{ enabled: boolean; publicKey: string }>>(
    '/push/vapid-public-key',
  );
  return res.data.data ?? { enabled: false, publicKey: '' };
}

export async function apiSubscribePush(payload: {
  endpoint: string;
  p256dh: string;
  auth: string;
}) {
  await apiClient.post('/push/subscribe', payload);
}

export async function apiUnsubscribePush(endpoint: string) {
  await apiClient.delete('/push/subscribe', { data: { endpoint } });
}

export async function apiSendTestPush() {
  await apiClient.post('/push/test');
}

export interface GoogleSyncStatusDto {
  connected: boolean;
  googleEmail?: string | null;
  calendarId?: number | null;
  lastSyncedAt?: string | null;
}

export interface GoogleSyncResultDto {
  imported: number;
  updated: number;
  deleted: number;
  googleEmail?: string | null;
}

export async function apiGetGoogleSyncStatus(): Promise<GoogleSyncStatusDto> {
  const res = await apiClient.get<Envelope<GoogleSyncStatusDto>>('/integrations/google/status');
  return res.data.data ?? { connected: false };
}

export async function apiGetGoogleSyncAuthorizeUrl(): Promise<string> {
  const res = await apiClient.get<Envelope<{ url: string }>>('/integrations/google/authorize-url');
  return res.data.data.url;
}

export async function apiConnectGoogleCalendar(code: string): Promise<GoogleSyncResultDto> {
  const res = await apiClient.post<Envelope<GoogleSyncResultDto>>('/integrations/google/callback', {
    code,
  });
  return res.data.data;
}

export async function apiSyncGoogleCalendar(): Promise<GoogleSyncResultDto> {
  const res = await apiClient.post<Envelope<GoogleSyncResultDto>>('/integrations/google/sync');
  return res.data.data;
}

export async function apiDisconnectGoogleCalendar() {
  await apiClient.delete('/integrations/google/disconnect');
}

export async function apiImportIcs(
  calendarId: string,
  payload: { icsContent?: string; url?: string },
): Promise<{ imported: number; skipped: number }> {
  const res = await apiClient.post<Envelope<{ imported: number; skipped: number }>>(
    `/calendars/${calendarId}/import-ics`,
    payload,
    { timeout: 20000 },
  );
  return res.data.data ?? { imported: 0, skipped: 0 };
}
