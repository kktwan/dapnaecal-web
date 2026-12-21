import {
  Bell,
  Calendar,
  Check,
  CheckSquare,
  Clock,
  Loader2,
  MapPin,
  Pencil,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { parseKoreanScheduleLocal } from '@/features/ai/parseKoreanSchedule';
import {
  apiClearAiChatHistory,
  apiClient,
  apiFetchAiChatHistory,
} from '@/features/api/client';
import { getStoredAccessToken } from '@/features/auth/auth-store';
import type {
  CalendarEvent,
  CalendarItem,
  TodoItem,
} from '@/features/calendar/types';

interface ChatEventAction {
  mode: 'CREATE' | 'UPDATE';
  targetId?: string;
  title: string;
  description?: string | null;
  startAt: string;
  endAt: string;
  allDay: boolean;
  location?: string | null;
  rrule?: string | null;
  calendarId: string;
  reminderMinutes?: number | null;
  applied?: boolean;
}

interface ChatDeleteAction {
  targets: Array<{ id: string; title: string }>;
  applied?: boolean;
}

interface ChatTodoAction {
  mode: 'CREATE' | 'COMPLETE';
  targetId?: string;
  title: string;
  dueDate?: string | null;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  applied?: boolean;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  provider?: string;
  eventAction?: ChatEventAction;
  deleteAction?: ChatDeleteAction;
  todoAction?: ChatTodoAction;
}

interface AiChatApiResponse {
  success: boolean;
  data?: {
    reply: string;
    actionType:
      | 'ANSWER'
      | 'CREATE_EVENT'
      | 'UPDATE_EVENT'
      | 'DELETE_EVENT'
      | 'CREATE_TODO'
      | 'COMPLETE_TODO';
    targetId?: string | null;
    targetTitle?: string | null;
    deleteTargets?: Array<{ id: string; title: string }> | null;
    calendarId?: string | null;
    description?: string | null;
    parsedEvent?: {
      title: string;
      startAt: string;
      endAt: string;
      allDay: boolean;
      location?: string | null;
      rrule?: string | null;
      reminderMinutes?: number | null;
    } | null;
    parsedTodo?: {
      title: string;
      dueDate?: string | null;
      priority: 'LOW' | 'MEDIUM' | 'HIGH';
    } | null;
    provider?: string;
  };
}

const QUICK_CHIPS = [
  '오늘 일정 브리핑해줘',
  '내일 오후 3시 강남역에서 민수랑 커피 미팅 잡아줘',
  '오늘 점심 식사 오후 1시로 옮겨줘',
  '저녁 헬스장 PT 삭제해줘',
];

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: '안녕하세요! 답내캘 AI 비서예요 ✨\n일정 추가 · 시간 변경 · 삭제 · 할 일 완료까지 말로 편하게 시켜주세요!',
  provider: 'GEMINI',
};

export function AiChatPanel({
  calendars,
  events,
  todos,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
  onAddTodo,
  onToggleTodo,
}: {
  calendars: CalendarItem[];
  events: CalendarEvent[];
  todos: TodoItem[];
  onAddEvent: (event: Omit<CalendarEvent, 'id' | 'comments'>) => void;
  onUpdateEvent: (id: string, event: Omit<CalendarEvent, 'id' | 'comments'>) => void;
  onDeleteEvent: (id: string) => void;
  onAddTodo: (todo: Omit<TodoItem, 'id' | 'completed'>) => void;
  onToggleTodo: (id: string) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!getStoredAccessToken()) return;
    let active = true;
    void apiFetchAiChatHistory()
      .then((history) => {
        if (!active || history.length === 0) return;
        setMessages([
          WELCOME_MESSAGE,
          ...history.map((h) => ({
            id: `db-${h.id}`,
            role: h.role,
            text: h.content,
            provider: h.provider ?? undefined,
          })),
        ]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleClearChat = async () => {
    setMessages([WELCOME_MESSAGE]);
    if (getStoredAccessToken()) {
      try {
        await apiClearAiChatHistory();
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    const calMap = new Map(calendars.map((c) => [c.id, c.name]));

    try {
      const recentHistory = messages.slice(-8).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const res = await apiClient.post<AiChatApiResponse>(
        '/ai/chat',
        {
          message: text,
          timezone: 'Asia/Seoul',
          history: recentHistory,
          calendars: calendars.map((c) => ({
            id: c.id,
            name: c.name,
            type: c.type,
          })),
          events: events.map((e) => ({
            id: e.id,
            title: e.title,
            startAt: e.startAt,
            endAt: e.endAt,
            allDay: e.allDay,
            location: e.location ?? null,
            calendarName: calMap.get(e.calendarId) ?? '내 일정',
          })),
          todos: todos.map((t) => ({
            id: t.id,
            title: t.title,
            dueDate: t.dueDate ?? null,
            completed: t.completed,
          })),
        },
        { timeout: 12000 },
      );

      const d = res.data?.data;
      if (res.data?.success && d) {
        const localGuess = parseKoreanScheduleLocal(text, calendars);
        const existingEvent = d.targetId ? events.find((e) => e.id === d.targetId) : undefined;

        const matchedCalendarId =
          d.calendarId && calendars.some((c) => c.id === String(d.calendarId))
            ? String(d.calendarId)
            : existingEvent?.calendarId ?? localGuess.suggestedCalendarId;

        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: d.reply,
          provider: d.provider,
          eventAction:
            (d.actionType === 'CREATE_EVENT' || d.actionType === 'UPDATE_EVENT') && d.parsedEvent
              ? {
                  mode: d.actionType === 'UPDATE_EVENT' ? 'UPDATE' : 'CREATE',
                  targetId: d.targetId ?? undefined,
                  title: d.parsedEvent.title,
                  description: d.description ?? existingEvent?.description ?? null,
                  startAt: d.parsedEvent.startAt.slice(0, 16),
                  endAt: d.parsedEvent.endAt.slice(0, 16),
                  allDay: d.parsedEvent.allDay,
                  location: d.parsedEvent.location,
                  rrule: d.parsedEvent.rrule,
                  calendarId: matchedCalendarId,
                  reminderMinutes:
                    d.parsedEvent.reminderMinutes !== undefined
                      ? d.parsedEvent.reminderMinutes
                      : 10,
                }
              : undefined,
          deleteAction:
            d.actionType === 'DELETE_EVENT' &&
            ((d.deleteTargets && d.deleteTargets.length > 0) || d.targetId)
              ? {
                  targets:
                    d.deleteTargets && d.deleteTargets.length > 0
                      ? d.deleteTargets
                      : [
                          {
                            id: d.targetId!,
                            title: d.targetTitle || existingEvent?.title || '선택한 일정',
                          },
                        ],
                }
              : undefined,
          todoAction:
            d.actionType === 'CREATE_TODO' && d.parsedTodo
              ? {
                  mode: 'CREATE',
                  title: d.parsedTodo.title,
                  dueDate: d.parsedTodo.dueDate,
                  priority: d.parsedTodo.priority || 'MEDIUM',
                }
              : d.actionType === 'COMPLETE_TODO' && d.targetId
                ? {
                    mode: 'COMPLETE',
                    targetId: d.targetId,
                    title:
                      d.targetTitle ||
                      todos.find((t) => t.id === d.targetId)?.title ||
                      '할 일',
                    priority: 'MEDIUM',
                  }
                : undefined,
        };
        setMessages((prev) => [...prev, assistantMsg]);
        setSending(false);
        return;
      }
    } catch {
      // fallback
    }

    const fallback = parseKoreanScheduleLocal(text, calendars);
    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: `'${fallback.title}' 일정을 정리해 봤어요. 아래 버튼으로 바로 등록할 수 있어요!`,
        provider: 'LOCAL_AI',
        eventAction: {
          mode: 'CREATE',
          title: fallback.title,
          startAt: fallback.startAt,
          endAt: fallback.endAt,
          allDay: fallback.allDay,
          location: fallback.location,
          rrule: fallback.rrule,
          calendarId: fallback.suggestedCalendarId,
          reminderMinutes: fallback.reminderMinutes ?? 10,
        },
      },
    ]);
    setSending(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const applyEventAction = (msgId: string, act: ChatEventAction) => {
    if (act.applied) return;
    const payload: Omit<CalendarEvent, 'id' | 'comments'> = {
      calendarId: act.calendarId,
      title: act.title,
      description: act.description ?? undefined,
      startAt: act.startAt,
      endAt: act.endAt,
      allDay: act.allDay,
      location: act.location ?? undefined,
      rrule: act.rrule,
      source: 'AI',
      reminderMinutes: act.reminderMinutes ?? null,
    };
    if (act.mode === 'UPDATE' && act.targetId) {
      onUpdateEvent(act.targetId, payload);
    } else {
      onAddEvent(payload);
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.eventAction
          ? { ...m, eventAction: { ...m.eventAction, applied: true } }
          : m,
      ),
    );
  };

  const applyDeleteAction = (msgId: string, act: ChatDeleteAction) => {
    if (act.applied) return;
    for (const target of act.targets) {
      onDeleteEvent(target.id);
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.deleteAction
          ? { ...m, deleteAction: { ...m.deleteAction, applied: true } }
          : m,
      ),
    );
  };

  const applyTodoAction = (msgId: string, act: ChatTodoAction) => {
    if (act.applied) return;
    if (act.mode === 'COMPLETE' && act.targetId) {
      onToggleTodo(act.targetId);
    } else {
      onAddTodo({
        title: act.title,
        dueDate: act.dueDate ?? undefined,
        priority: act.priority,
      });
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.todoAction
          ? { ...m, todoAction: { ...m.todoAction, applied: true } }
          : m,
      ),
    );
  };

  return (
    <div className="flex flex-1 flex-col min-h-0">
      {messages.length > 1 && (
        <div className="flex items-center justify-end border-b border-border/50 px-3 py-1.5">
          <button
            type="button"
            onClick={() => void handleClearChat()}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          >
            <Trash2 className="size-2.5" />
            대화 비우기
          </button>
        </div>
      )}
      <div ref={listRef} className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col gap-1.5 ${
              msg.role === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            {msg.role === 'assistant' && (
              <div className="flex items-center gap-1 text-[10px] font-semibold text-violet-600 dark:text-violet-400">
                <Sparkles className="size-3" />
                <span>답내캘 AI</span>
                {msg.provider === 'GEMINI' && (
                  <span className="rounded bg-violet-500/12 px-1 py-0.5 text-[9px]">Gemini</span>
                )}
              </div>
            )}

            <div
              className={`max-w-[92%] whitespace-pre-line rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-foreground text-background rounded-br-sm'
                  : 'bg-background border border-border/70 text-foreground rounded-bl-sm shadow-2xs'
              }`}
            >
              {msg.text}
            </div>

            {/* 일정 등록 / 수정 카드 */}
            {msg.eventAction && (
              <div
                className={`w-full rounded-xl border bg-background p-3 text-xs space-y-2 shadow-xs ${
                  msg.eventAction.mode === 'UPDATE'
                    ? 'border-blue-500/35'
                    : 'border-violet-500/30'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {msg.eventAction.mode === 'UPDATE' ? (
                    <span className="inline-flex items-center gap-1 rounded bg-blue-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                      <Pencil className="size-2.5" /> 수정
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded bg-violet-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-violet-600 dark:text-violet-400">
                      <Sparkles className="size-2.5" /> 새 일정
                    </span>
                  )}
                  <p className="font-semibold text-foreground truncate">{msg.eventAction.title}</p>
                </div>

                <div className="space-y-1 text-[11px] text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="size-2 rounded-full shrink-0"
                      style={{
                        backgroundColor:
                          calendars.find((c) => c.id === msg.eventAction?.calendarId)?.color ??
                          '#3B82F6',
                      }}
                    />
                    <select
                      disabled={msg.eventAction.applied}
                      value={msg.eventAction.calendarId}
                      onChange={(e) => {
                        const nextCalId = e.target.value;
                        setMessages((prev) =>
                          prev.map((m) =>
                            m.id === msg.id && m.eventAction
                              ? { ...m, eventAction: { ...m.eventAction, calendarId: nextCalId } }
                              : m,
                          ),
                        );
                      }}
                      className="rounded border border-border/70 bg-secondary/40 px-1.5 py-0.5 text-[10px] font-medium text-foreground outline-none disabled:opacity-70"
                    >
                      {calendars.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.type === 'SHARED' ? '(공유)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="flex items-center gap-1.5">
                    <Calendar className="size-3 shrink-0" />
                    {msg.eventAction.startAt.slice(0, 10)}
                    {msg.eventAction.endAt.slice(0, 10) !== msg.eventAction.startAt.slice(0, 10) &&
                      ` ~ ${msg.eventAction.endAt.slice(0, 10)}`}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Clock className="size-3 shrink-0" />
                    {msg.eventAction.allDay
                      ? '종일'
                      : `${msg.eventAction.startAt.slice(11, 16)} ~ ${msg.eventAction.endAt.slice(11, 16)}`}
                  </p>
                  {msg.eventAction.location && (
                    <p className="flex items-center gap-1.5">
                      <MapPin className="size-3 shrink-0" />
                      {msg.eventAction.location}
                    </p>
                  )}
                  {msg.eventAction.rrule && (
                    <p className="flex items-center gap-1.5 text-violet-600 dark:text-violet-400">
                      <span>🔁 반복: {msg.eventAction.rrule}</span>
                    </p>
                  )}
                  {msg.eventAction.description && (
                    <p className="truncate text-[10px] text-muted-foreground/90">
                      📝 {msg.eventAction.description}
                    </p>
                  )}
                  {msg.eventAction.reminderMinutes != null && (
                    <p className="flex items-center gap-1.5">
                      <Bell className="size-3 shrink-0" />
                      {msg.eventAction.reminderMinutes === 0
                        ? '일정 시작 시 알림'
                        : msg.eventAction.reminderMinutes < 60
                          ? `${msg.eventAction.reminderMinutes}분 전 알림`
                          : msg.eventAction.reminderMinutes < 1440
                            ? `${Math.floor(msg.eventAction.reminderMinutes / 60)}시간 전 알림`
                            : `${Math.floor(msg.eventAction.reminderMinutes / 1440)}일 전 알림`}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={msg.eventAction.applied}
                  onClick={() => applyEventAction(msg.id, msg.eventAction!)}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    msg.eventAction.applied
                      ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                      : 'bg-foreground text-background hover:opacity-90'
                  }`}
                >
                  {msg.eventAction.applied ? (
                    <>
                      <Check className="size-3.5" />
                      {msg.eventAction.mode === 'UPDATE' ? '일정 수정 완료' : '캘린더에 등록됨'}
                    </>
                  ) : msg.eventAction.mode === 'UPDATE' ? (
                    '일정 수정 적용'
                  ) : (
                    '캘린더에 바로 등록'
                  )}
                </button>
              </div>
            )}

            {/* 일정 삭제 카드 (단건 · 다건 일괄 삭제 지원) */}
            {msg.deleteAction && (
              <div className="w-full rounded-xl border border-rose-500/30 bg-background p-3 text-xs space-y-2 shadow-xs">
                <div className="space-y-1">
                  {msg.deleteAction.targets.map((t) => (
                    <p
                      key={t.id}
                      className="flex items-center gap-1.5 font-semibold text-rose-600 dark:text-rose-400"
                    >
                      <Trash2 className="size-3.5 shrink-0" />
                      <span className="truncate">{t.title}</span>
                    </p>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={msg.deleteAction.applied}
                  onClick={() => applyDeleteAction(msg.id, msg.deleteAction!)}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    msg.deleteAction.applied
                      ? 'bg-secondary text-muted-foreground'
                      : 'bg-rose-600 text-white hover:bg-rose-700'
                  }`}
                >
                  {msg.deleteAction.applied ? (
                    <>
                      <Check className="size-3.5" />
                      {msg.deleteAction.targets.length > 1
                        ? `${msg.deleteAction.targets.length}개 일정 삭제됨`
                        : '일정 삭제됨'}
                    </>
                  ) : msg.deleteAction.targets.length > 1 ? (
                    `${msg.deleteAction.targets.length}개 일정 모두 삭제하기`
                  ) : (
                    '일정 삭제하기'
                  )}
                </button>
              </div>
            )}

            {/* 할 일 추가 / 완료 카드 */}
            {msg.todoAction && (
              <div className="w-full rounded-xl border border-emerald-500/30 bg-background p-3 text-xs space-y-2 shadow-xs">
                <p className="flex items-center gap-1.5 font-semibold">
                  <CheckSquare className="size-3.5 text-emerald-500" />
                  {msg.todoAction.title}
                </p>
                <button
                  type="button"
                  disabled={msg.todoAction.applied}
                  onClick={() => applyTodoAction(msg.id, msg.todoAction!)}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    msg.todoAction.applied
                      ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                      : 'bg-foreground text-background hover:opacity-90'
                  }`}
                >
                  {msg.todoAction.applied ? (
                    <>
                      <Check className="size-3.5" />
                      {msg.todoAction.mode === 'COMPLETE' ? '할 일 완료됨' : '할 일에 추가됨'}
                    </>
                  ) : msg.todoAction.mode === 'COMPLETE' ? (
                    '할 일 완료 처리'
                  ) : (
                    '할 일 목록에 추가'
                  )}
                </button>
              </div>
            )}
          </div>
        ))}

        {sending && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin text-violet-500" />
            <span>답내캘 AI가 생각 중...</span>
          </div>
        )}
      </div>

      <div className="border-t border-border/60 px-3 pt-2.5 pb-1.5 flex flex-wrap gap-1.5">
        {QUICK_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={sending}
            onClick={() => void sendMessage(chip)}
            className="rounded-full border border-border/80 bg-background px-2.5 py-1 text-[10px] text-muted-foreground transition hover:border-violet-400 hover:text-foreground"
          >
            {chip}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="p-3 pt-1.5">
        <div className="flex items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-1.5 focus-within:border-foreground/40">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="일정 추가 · 수정 · 삭제 물어보기..."
            className="flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="flex size-7 items-center justify-center rounded-lg bg-foreground text-background transition hover:opacity-90 disabled:opacity-35"
            aria-label="전송"
          >
            <Send className="size-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
}
