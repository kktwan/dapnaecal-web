import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CalendarEvent, CalendarItem } from '@/features/calendar/types';

export function EventSearchBar({
  events,
  calendars,
  onSelectEvent,
}: {
  events: CalendarEvent[];
  calendars: CalendarItem[];
  onSelectEvent: (event: CalendarEvent) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const calMap = useMemo(() => new Map(calendars.map((c) => [c.id, c])), [calendars]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return events
      .filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          (e.location?.toLowerCase().includes(q) ?? false) ||
          (e.description?.toLowerCase().includes(q) ?? false),
      )
      .sort((a, b) => a.startAt.localeCompare(b.startAt))
      .slice(0, 8);
  }, [events, query]);

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div
        className={`flex h-9 items-center gap-2 rounded-xl border px-3 transition-all ${
          open
            ? 'border-foreground/30 bg-background shadow-sm ring-4 ring-foreground/5'
            : 'border-border/80 bg-secondary/55 hover:bg-secondary/80'
        }`}
      >
        <Search className="size-3.5 shrink-0 text-muted-foreground" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="일정 · 장소 검색..."
          className="flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            Ctrl K
          </kbd>
        )}
      </div>

      {open && query.trim().length > 0 && (
        <div className="absolute left-0 right-0 top-11 z-50 rounded-xl border border-border bg-card p-1.5 shadow-xl">
          {results.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-muted-foreground">
              &lsquo;{query}&rsquo;와 일치하는 일정이 없습니다.
            </p>
          ) : (
            <div className="space-y-0.5">
              {results.map((ev) => {
                const cal = calMap.get(ev.calendarId);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      onSelectEvent(ev);
                      setOpen(false);
                      setQuery('');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-secondary"
                  >
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: cal?.color ?? '#3B82F6' }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="truncate font-medium">{ev.title}</p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {ev.startAt.slice(0, 10)}
                        {!ev.allDay && ` · ${ev.startAt.slice(11, 16)}`}
                        {ev.location ? ` · ${ev.location}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{cal?.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
