import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  ListTodo,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import type { CalendarEvent, CalendarItem, TodoItem } from '@/features/calendar/types';

export function FloatingTodayDock({
  todayEvents,
  todos,
  calendars,
  sseConnected,
  onSelectEvent,
  onToggleTodo,
}: {
  todayEvents: CalendarEvent[];
  todos: TodoItem[];
  calendars: CalendarItem[];
  sseConnected: boolean;
  onSelectEvent: (ev: CalendarEvent) => void;
  onToggleTodo: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const pendingTodos = todos.filter((t) => !t.completed);
  const nextEvent = todayEvents[0] ?? null;
  const calMap = new Map(calendars.map((c) => [c.id, c]));

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center px-3">
      {/* 펼쳐졌을 때 뜨는 라이트 글래스 플로팅 카드 */}
      {expanded && (
        <div className="pointer-events-auto mb-2.5 w-full max-w-[560px] overflow-hidden rounded-2xl border border-border/90 bg-white/95 text-foreground shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18),0_4px_12px_rgba(15,23,42,0.06)] backdrop-blur-xl dark:bg-neutral-900/95">
          <div className="flex items-center justify-between border-b border-border/70 bg-secondary/40 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Sparkles className="size-3.5 text-violet-500" />
              <span>오늘의 일정 &amp; 할 일</span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              <span className="relative flex size-2">
                {sseConnected && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                )}
                <span
                  className={`relative inline-flex size-2 rounded-full ${
                    sseConnected ? 'bg-emerald-500' : 'bg-violet-500'
                  }`}
                />
              </span>
              {sseConnected ? 'SSE 실시간 연결됨' : 'TODAY'}
            </span>
          </div>

          <div className="grid gap-4 p-4 sm:grid-cols-2">
            {/* 오늘 일정 */}
            <div className="space-y-2">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                <CalendarClock className="size-3.5 text-blue-500" />
                오늘 일정 ({todayEvents.length})
              </p>
              {todayEvents.length === 0 ? (
                <p className="py-2 text-xs text-muted-foreground">오늘 예정된 일정이 없습니다.</p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {todayEvents.map((ev) => {
                    const color = calMap.get(ev.calendarId)?.color ?? '#3B82F6';
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => {
                          onSelectEvent(ev);
                          setExpanded(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl border border-border/60 bg-secondary/35 px-2.5 py-2 text-left text-xs transition hover:bg-secondary/80"
                      >
                        <span
                          className="h-4 w-1 shrink-0 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        <span className="shrink-0 text-[10px] font-semibold text-muted-foreground">
                          {ev.allDay ? '종일' : ev.startAt.slice(11, 16)}
                        </span>
                        <span className="truncate font-medium">{ev.title}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 해야 할 일 */}
            <div className="space-y-2 sm:border-l sm:border-border/70 sm:pl-4">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                <ListTodo className="size-3.5 text-emerald-500" />
                해야 할 일 ({pendingTodos.length})
              </p>
              {todos.length === 0 ? (
                <p className="py-2 text-xs text-muted-foreground">등록된 할 일이 없습니다.</p>
              ) : (
                <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                  {todos.slice(0, 6).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onToggleTodo(t.id)}
                      className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-xs transition hover:bg-secondary/70"
                    >
                      {t.completed ? (
                        <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />
                      ) : (
                        <Circle className="size-3.5 shrink-0 text-muted-foreground" />
                      )}
                      <span
                        className={`truncate ${
                          t.completed ? 'line-through text-muted-foreground' : 'font-medium'
                        }`}
                      >
                        {t.title}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 하단 라이트 글래스 플로팅 도크 */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="pointer-events-auto group inline-flex max-w-full items-center gap-3 rounded-full border border-border/90 bg-white/92 px-4 py-2 text-xs text-foreground shadow-[0_12px_32px_-6px_rgba(15,23,42,0.14),0_2px_6px_rgba(15,23,42,0.06)] ring-1 ring-black/[0.03] backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_38px_-6px_rgba(15,23,42,0.18)] dark:bg-neutral-900/92"
      >
        <span className="inline-flex items-center gap-1.5 shrink-0">
          <span className="relative flex size-2">
            {sseConnected && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            )}
            <span
              className={`relative inline-flex size-2 rounded-full ${
                sseConnected ? 'bg-emerald-500' : 'bg-violet-500'
              }`}
            />
          </span>
          <span className="hidden sm:inline text-[10px] font-bold tracking-wider text-muted-foreground">
            {sseConnected ? 'LIVE' : 'TODAY'}
          </span>
        </span>

        <span className="h-3.5 w-px bg-border shrink-0" />

        <span className="inline-flex items-center gap-2 truncate max-w-[190px] sm:max-w-[260px]">
          {nextEvent ? (
            <>
              <span className="rounded-md bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                {nextEvent.allDay ? '종일' : nextEvent.startAt.slice(11, 16)}
              </span>
              <span className="truncate font-semibold">{nextEvent.title}</span>
            </>
          ) : (
            <span className="text-muted-foreground">오늘 일정 없음</span>
          )}
        </span>

        <span className="h-3.5 w-px bg-border shrink-0" />

        <span className="inline-flex items-center gap-1.5 shrink-0 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
          <ListTodo className="size-3" />
          <span>할 일 {pendingTodos.length}</span>
        </span>

        {expanded ? (
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground transition group-hover:translate-y-0.5" />
        ) : (
          <ChevronUp className="size-3.5 shrink-0 text-muted-foreground transition group-hover:-translate-y-0.5" />
        )}
      </button>
    </div>
  );
}
