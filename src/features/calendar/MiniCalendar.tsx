import { ChevronLeft, ChevronRight } from 'lucide-react';
import { toLocalDateKey } from '@/features/calendar/seed-data';

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function MiniCalendar({
  cursor,
  selectedDateKey,
  onSelectDate,
  eventDateKeys,
}: {
  cursor: Date;
  selectedDateKey: string;
  onSelectDate: (d: Date) => void;
  eventDateKeys: Set<string>;
}) {
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());

  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });

  const todayKey = toLocalDateKey(new Date());
  const selectedKey = selectedDateKey;

  const shiftMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    onSelectDate(next);
  };

  return (
    <div className="select-none">
      <div className="mb-2.5 flex items-center justify-between px-1">
        <span className="text-xs font-semibold tracking-tight">
          {year}년 {month + 1}월
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <ChevronRight className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 text-center text-[10px] font-medium text-muted-foreground mb-1">
        {DAYS.map((d, i) => (
          <div key={d} className={i === 0 ? 'text-rose-500/80' : i === 6 ? 'text-blue-500/80' : ''}>
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-0.5 text-center text-[11px]">
        {cells.map((day) => {
          const key = toLocalDateKey(day);
          const inMonth = day.getMonth() === month;
          const isToday = key === todayKey;
          const isSelected = key === selectedKey;
          const hasEvent = eventDateKeys.has(key);

          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDate(day)}
              className={`relative mx-auto flex size-7 flex-col items-center justify-center rounded-lg transition ${
                !inMonth ? 'text-muted-foreground/35' : ''
              } ${
                isToday
                  ? 'bg-foreground text-background font-semibold'
                  : isSelected
                    ? 'bg-primary/12 text-primary font-semibold'
                    : 'hover:bg-secondary'
              }`}
            >
              <span>{day.getDate()}</span>
              {hasEvent && !isToday && (
                <span className="absolute bottom-0.5 size-1 rounded-full bg-primary/70" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
