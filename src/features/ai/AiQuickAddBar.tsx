import axios from 'axios';
import { Calendar, Clock, CornerDownLeft, Loader2, MapPin, Repeat, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/core/ui';
import { parseKoreanScheduleLocal } from '@/features/ai/parseKoreanSchedule';
import type { CalendarEvent, CalendarItem, ParsedScheduleDraft } from '@/features/calendar/types';

const EXAMPLE_PROMPTS = [
  '내일 오후 3시에 강남역 스타벅스에서 민수랑 커피 미팅 1시간',
  '매주 월수금 오전 7시 헬스장 운동',
  '12월 24일부터 26일까지 제주도 커플 여행',
  '다음주 화요일 오후 2시 선릉역 치과 예약',
];

interface ApiParseResponse {
  success: boolean;
  data?: {
    title: string;
    startAt: string;
    endAt: string;
    allDay: boolean;
    location?: string | null;
    rrule?: string | null;
    reminderMinutes?: number | null;
    provider?: string;
  };
}

export function AiQuickAddBar({
  calendars,
  onAddEvent,
}: {
  calendars: CalendarItem[];
  onAddEvent: (event: Omit<CalendarEvent, 'id' | 'comments'>) => void;
}) {
  const [input, setInput] = useState('');
  const [focused, setFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState<ParsedScheduleDraft | null>(null);
  const [selectedCalId, setSelectedCalId] = useState<string>('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setFocused(false);
        setDraft(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleAnalyze = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setFocused(true);
    setLoading(true);

    const localFallback = parseKoreanScheduleLocal(trimmed, calendars);
    try {
      const res = await axios.post<ApiParseResponse>(
        '/api/v1/ai/parse-schedule',
        { text: trimmed, timezone: 'Asia/Seoul' },
        { timeout: 6000 },
      );
      const d = res.data?.data;
      if (res.data?.success && d) {
        const parsed: ParsedScheduleDraft = {
          title: d.title,
          startAt: d.startAt.slice(0, 16),
          endAt: d.endAt.slice(0, 16),
          allDay: d.allDay,
          location: d.location ?? undefined,
          rrule: d.rrule ?? null,
          suggestedCalendarId: localFallback.suggestedCalendarId,
          reminderMinutes: d.reminderMinutes ?? null,
          provider: d.provider === 'GEMINI' ? 'GEMINI' : 'LOCAL_AI',
        };
        setDraft(parsed);
        setSelectedCalId(parsed.suggestedCalendarId);
        return;
      }
    } catch {
      // 백엔드 미실행 또는 오프라인 시 로컬 파서로 자연스럽게 fallback
    } finally {
      setLoading(false);
    }

    setDraft(localFallback);
    setSelectedCalId(localFallback.suggestedCalendarId);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (draft) handleConfirm();
    else void handleAnalyze(input);
  };

  const handleConfirm = () => {
    if (!draft) return;
    onAddEvent({
      calendarId: selectedCalId || draft.suggestedCalendarId,
      title: draft.title,
      startAt: draft.startAt,
      endAt: draft.endAt,
      allDay: draft.allDay,
      location: draft.location,
      rrule: draft.rrule,
      source: 'AI',
    });
    setInput('');
    setDraft(null);
    setFocused(false);
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-xl">
      <form
        onSubmit={handleSubmit}
        className={`flex h-9 items-center gap-2 rounded-xl border px-3 transition-all ${
          focused || draft
            ? 'border-foreground/30 bg-background shadow-md ring-4 ring-foreground/5'
            : 'border-border/80 bg-secondary/55 hover:bg-secondary/80'
        }`}
      >
        {loading ? (
          <Loader2 className="size-3.5 shrink-0 animate-spin text-violet-500" />
        ) : (
          <Sparkles className="size-3.5 shrink-0 text-violet-500" />
        )}
        <input
          ref={inputRef}
          type="text"
          value={input}
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            setInput(e.target.value);
            if (!e.target.value.trim()) setDraft(null);
          }}
          placeholder='AI로 일정 추가 — "내일 오후 3시 강남역 미팅"'
          className="flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
        />
        {input ? (
          <button
            type="button"
            onClick={() => {
              setInput('');
              setDraft(null);
            }}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            Ctrl K
          </kbd>
        )}
      </form>

      {(focused || draft) && (
        <div className="absolute left-0 right-0 top-11 z-50 rounded-2xl border border-border bg-card p-3.5 shadow-2xl">
          {!draft ? (
            <div className="space-y-2">
              <p className="px-1 text-[11px] font-medium text-muted-foreground">
                자연어로 입력하고 Enter를 누르면 AI(Gemini / 로컬 Fallback)가 일정을 분석합니다
              </p>
              <div className="space-y-1">
                {EXAMPLE_PROMPTS.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setInput(ex);
                      void handleAnalyze(ex);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-foreground/85 transition hover:bg-secondary"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Sparkles className="size-3 shrink-0 text-violet-500/80" />
                      <span className="truncate">{ex}</span>
                    </span>
                    <CornerDownLeft className="size-3 shrink-0 text-muted-foreground" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold text-violet-600 dark:text-violet-400">
                  <Sparkles className="size-3.5" />
                  AI 일정 분석 완료
                  <span className="rounded-full bg-violet-500/12 px-2 py-0.5 text-[10px] font-medium">
                    {draft.provider === 'GEMINI' ? 'Gemini AI' : '로컬 파서'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="text-[11px] text-muted-foreground hover:text-foreground"
                >
                  다시 입력
                </button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-foreground/40"
                />
                <select
                  value={selectedCalId}
                  onChange={(e) => setSelectedCalId(e.target.value)}
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs outline-none"
                >
                  {calendars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.type === 'SHARED' ? '(공유)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1">
                  <Calendar className="size-3 text-muted-foreground" />
                  {draft.startAt.slice(0, 10)}
                  {draft.endAt.slice(0, 10) !== draft.startAt.slice(0, 10) &&
                    ` ~ ${draft.endAt.slice(0, 10)}`}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1">
                  <Clock className="size-3 text-muted-foreground" />
                  {draft.allDay
                    ? '종일'
                    : `${draft.startAt.slice(11, 16)} ~ ${draft.endAt.slice(11, 16)}`}
                </span>
                {draft.location && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1">
                    <MapPin className="size-3 text-muted-foreground" />
                    {draft.location}
                  </span>
                )}
                {draft.rrule && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/12 px-2 py-1 text-violet-600 dark:text-violet-400 font-medium">
                    <Repeat className="size-3" />
                    반복
                  </span>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="ghost" size="sm" onClick={() => setDraft(null)}>
                  취소
                </Button>
                <Button type="button" size="sm" onClick={handleConfirm}>
                  캘린더에 등록
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
