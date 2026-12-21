import { AlignLeft, Bell, Calendar, Clock, Loader2, MapPin, Search, Users, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { apiSearchPlaces, type PlaceResult } from '@/features/api/client';
import type { CalendarEvent, CalendarItem } from '@/features/calendar/types';

// 30분 단위 시간 옵션 (오전 12:00 ~ 오후 11:30)
const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2);
  const m = i % 2 === 0 ? 0 : 30;
  const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const period = h < 12 ? '오전' : '오후';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const label = `${period} ${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return { value, label };
});

function addMinutesToTime(hhmm: string, mins: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.min(23 * 60 + 30, (h || 0) * 60 + (m || 0) + mins);
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

function snapToNearest30(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return '10:00';
  const snappedM = m < 15 ? 0 : m < 45 ? 30 : 0;
  const snappedH = m >= 45 ? Math.min(23, h + 1) : h;
  return `${String(snappedH).padStart(2, '0')}:${String(snappedM).padStart(2, '0')}`;
}

export function EventModal({
  dateKey,
  initialEvent,
  calendars,
  onClose,
  onSave,
}: {
  dateKey: string;
  initialEvent?: CalendarEvent | null;
  calendars: CalendarItem[];
  onClose: () => void;
  onSave: (event: Omit<CalendarEvent, 'id' | 'comments'>, existingId?: string) => void;
}) {
  const isEdit = Boolean(initialEvent);
  const [title, setTitle] = useState(initialEvent?.title ?? '');
  const [calendarId, setCalendarId] = useState(
    initialEvent?.calendarId ?? calendars[0]?.id ?? 'cal-personal',
  );
  const [startDate, setStartDate] = useState(initialEvent?.startAt.slice(0, 10) ?? dateKey);
  const [startTime, setStartTime] = useState(
    initialEvent ? snapToNearest30(initialEvent.startAt.slice(11, 16)) : '10:00',
  );
  const [endDate, setEndDate] = useState(initialEvent?.endAt.slice(0, 10) ?? dateKey);
  const [endTime, setEndTime] = useState(
    initialEvent ? snapToNearest30(initialEvent.endAt.slice(11, 16)) : '11:00',
  );
  const [allDay, setAllDay] = useState(initialEvent?.allDay ?? false);
  const [location, setLocation] = useState(initialEvent?.location ?? '');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    initialEvent?.lat != null && initialEvent?.lng != null
      ? { lat: initialEvent.lat, lng: initialEvent.lng }
      : null,
  );
  const [placeResults, setPlaceResults] = useState<PlaceResult[]>([]);
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [description, setDescription] = useState(initialEvent?.description ?? '');
  const [reminderMinutes, setReminderMinutes] = useState<string>(
    initialEvent
      ? initialEvent.reminderMinutes != null
        ? String(initialEvent.reminderMinutes)
        : ''
      : '10',
  );

  const handlePlaceSearch = async () => {
    if (!location.trim()) return;
    setSearchingPlace(true);
    try {
      const list = await apiSearchPlaces(location.trim());
      setPlaceResults(list);
    } finally {
      setSearchingPlace(false);
    }
  };

  const handleStartTimeChange = (nextStart: string) => {
    setStartTime(nextStart);
    if (startDate === endDate && nextStart >= endTime) {
      setEndTime(addMinutesToTime(nextStart, 60));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave(
      {
        calendarId,
        title: title.trim(),
        startAt: allDay ? `${startDate}T00:00` : `${startDate}T${startTime}`,
        endAt: allDay ? `${endDate}T23:59` : `${endDate}T${endTime}`,
        allDay,
        location: location.trim() || undefined,
        lat: coords?.lat,
        lng: coords?.lng,
        description: description.trim() || undefined,
        rrule: initialEvent?.rrule,
        source: initialEvent?.source ?? 'MANUAL',
        reminderMinutes: reminderMinutes === '' ? null : Number(reminderMinutes),
      },
      initialEvent?.id,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[460px] max-h-[92vh] overflow-y-auto rounded-2xl border border-border/80 bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <input
              autoFocus
              required
              type="text"
              placeholder="일정 제목을 입력하세요"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="flex-1 bg-transparent text-lg font-bold tracking-tight outline-none placeholder:text-muted-foreground/50"
            />
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label="닫기"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Calendar className="size-3.5" />
              <span>캘린더</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {calendars.map((c) => {
                const active = c.id === calendarId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCalendarId(c.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? 'border-foreground/30 bg-foreground text-background shadow-2xs'
                        : 'border-border bg-secondary/40 text-foreground/80 hover:bg-secondary'
                    }`}
                  >
                    <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                    <span>{c.name}</span>
                    {c.type === 'SHARED' && <Users className="size-3 opacity-70" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 날짜 · 30분 단위 간편 시간 선택 */}
          <div className="rounded-xl border border-border/70 bg-secondary/35 p-3.5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground/85">
                <Clock className="size-3.5 text-muted-foreground" />
                일시 설정
              </span>
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <span className="text-[11px] text-muted-foreground">종일</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={allDay}
                  onClick={() => setAllDay((v) => !v)}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                    allDay ? 'bg-foreground' : 'bg-border'
                  }`}
                >
                  <span
                    className={`inline-block size-3.5 transform rounded-full bg-background transition-transform ${
                      allDay ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-8 shrink-0 text-[11px] font-medium text-muted-foreground">시작</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (e.target.value > endDate) setEndDate(e.target.value);
                  }}
                  className="h-9 flex-1 min-w-0 rounded-lg border border-border bg-background px-2.5 text-xs outline-none focus:border-foreground/40"
                />
                {!allDay && (
                  <select
                    value={startTime}
                    onChange={(e) => handleStartTimeChange(e.target.value)}
                    className="h-9 w-[124px] shrink-0 rounded-lg border border-border bg-background px-2 text-xs font-medium outline-none focus:border-foreground/40"
                  >
                    {TIME_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="w-8 shrink-0 text-[11px] font-medium text-muted-foreground">종료</span>
                <input
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-9 flex-1 min-w-0 rounded-lg border border-border bg-background px-2.5 text-xs outline-none focus:border-foreground/40"
                />
                {!allDay && (
                  <select
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="h-9 w-[124px] shrink-0 rounded-lg border border-border bg-background px-2 text-xs font-medium outline-none focus:border-foreground/40"
                  >
                    {TIME_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {!allDay && (
                <div className="flex items-center gap-1.5 pl-10 pt-0.5">
                  {[
                    [30, '+30분'],
                    [60, '+1시간'],
                    [120, '+2시간'],
                    [180, '+3시간'],
                  ].map(([mins, label]) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setEndDate(startDate);
                        setEndTime(addMinutesToTime(startTime, Number(mins)));
                      }}
                      className="rounded-md border border-border/80 bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition hover:border-foreground/30 hover:text-foreground"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 일정 시작 전 알림 (리마인더) */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background px-3 py-2">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-foreground/85">
              <Bell className="size-3.5 text-muted-foreground" />
              일정 알림
            </span>
            <select
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(e.target.value)}
              className="h-7 rounded-lg border border-border bg-secondary/40 px-2 text-xs font-medium outline-none focus:border-foreground/40"
            >
              <option value="">알림 없음</option>
              <option value="0">일정 시작 시</option>
              <option value="10">10분 전</option>
              <option value="30">30분 전</option>
              <option value="60">1시간 전</option>
              <option value="1440">하루 전</option>
            </select>
          </div>

          {/* 장소 검색 */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-background px-3 py-1.5 focus-within:border-foreground/40">
              <MapPin className="size-4 shrink-0 text-muted-foreground" />
              <input
                type="text"
                placeholder="장소 검색 (예: 강남역, 성수동)"
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  setCoords(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handlePlaceSearch();
                  }
                }}
                className="flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
              />
              <button
                type="button"
                onClick={() => void handlePlaceSearch()}
                className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 text-[11px] font-medium hover:bg-secondary/80"
              >
                {searchingPlace ? <Loader2 className="size-3 animate-spin" /> : <Search className="size-3" />}
                지도검색
              </button>
            </div>

            {placeResults.length > 0 && (
              <div className="max-h-36 overflow-y-auto rounded-xl border border-border bg-background p-1 text-xs space-y-0.5">
                {placeResults.map((p, idx) => (
                  <button
                    key={`${p.lat}-${p.lng}-${idx}`}
                    type="button"
                    onClick={() => {
                      setLocation(p.name);
                      setCoords({ lat: p.lat, lng: p.lng });
                      setPlaceResults([]);
                    }}
                    className="flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left hover:bg-secondary"
                  >
                    <span className="font-semibold">{p.name}</span>
                    <span className="truncate text-[10px] text-muted-foreground">{p.displayName}</span>
                  </button>
                ))}
              </div>
            )}

            {coords && (
              <div className="overflow-hidden rounded-xl border border-border">
                <iframe
                  title="선택한 장소 지도"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${coords.lng - 0.008},${coords.lat - 0.005},${coords.lng + 0.008},${coords.lat + 0.005}&layer=mapnik&marker=${coords.lat},${coords.lng}`}
                  className="h-32 w-full border-0"
                />
              </div>
            )}
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-background px-3 py-2.5 focus-within:border-foreground/40">
            <AlignLeft className="size-4 shrink-0 text-muted-foreground mt-0.5" />
            <textarea
              rows={2}
              placeholder="메모나 회의 링크를 남겨보세요"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="flex-1 resize-none bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg px-4 text-xs font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >
              취소
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-foreground px-5 text-xs font-semibold text-background transition hover:opacity-90"
            >
              {isEdit ? '수정 저장' : '일정 저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
