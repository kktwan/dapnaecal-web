import { toLocalDateKey } from '@/features/calendar/seed-data';
import type { CalendarItem, ParsedScheduleDraft } from '@/features/calendar/types';

const KOR_DAYS: Record<string, number> = {
  일: 0,
  월: 1,
  화: 2,
  수: 3,
  목: 4,
  금: 5,
  토: 6,
};

const RRULE_DAYS: Record<string, string> = {
  일: 'SU',
  월: 'MO',
  화: 'TU',
  수: 'WE',
  목: 'TH',
  금: 'FR',
  토: 'SA',
};

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function suggestCalendar(text: string, calendars: CalendarItem[]): string {
  const findByKeyword = (kw: string) => calendars.find((c) => c.name.includes(kw))?.id;
  if (/(회의|미팅|보고|출근|스프린트|배포|리뷰|업무|클라이언트)/.test(text)) {
    return findByKeyword('업무') ?? calendars[0]?.id ?? 'cal-personal';
  }
  if (/(데이트|여행|기념일|커플|가족|저녁약속|와인)/.test(text)) {
    return findByKeyword('커플') ?? calendars[0]?.id ?? 'cal-personal';
  }
  if (/(헬스|운동|PT|러닝|요가|필라테스|수영)/.test(text)) {
    return findByKeyword('운동') ?? calendars[0]?.id ?? 'cal-personal';
  }
  return calendars[0]?.id ?? 'cal-personal';
}

export function parseKoreanScheduleLocal(
  rawText: string,
  calendars: CalendarItem[],
): ParsedScheduleDraft {
  const now = new Date();
  let startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let endDate = new Date(startDate);
  let allDay = true;
  let startHour = 9;
  let startMinute = 0;
  let durationMinutes = 60;
  let rrule: string | null = null;
  let location: string | undefined;

  // 1. 날짜 범위 ("12월 24일부터 26일까지" / "24~26일")
  const rangeMatch = rawText.match(/(?:(\d{1,2})월\s*)?(\d{1,2})일?\s*(?:부터|~|-)\s*(?:(\d{1,2})월\s*)?(\d{1,2})일(?:까지)?/);
  if (rangeMatch) {
    const startM = rangeMatch[1] ? Number(rangeMatch[1]) - 1 : now.getMonth();
    const startD = Number(rangeMatch[2]);
    const endM = rangeMatch[3] ? Number(rangeMatch[3]) - 1 : startM;
    const endD = Number(rangeMatch[4]);
    startDate = new Date(now.getFullYear(), startM, startD);
    endDate = new Date(now.getFullYear(), endM, endD);
  } else if (rawText.includes('모레')) {
    startDate.setDate(startDate.getDate() + 2);
    endDate = new Date(startDate);
  } else if (rawText.includes('내일')) {
    startDate.setDate(startDate.getDate() + 1);
    endDate = new Date(startDate);
  } else if (rawText.includes('오늘')) {
    endDate = new Date(startDate);
  } else {
    const mdMatch = rawText.match(/(\d{1,2})월\s*(\d{1,2})일/);
    if (mdMatch) {
      startDate = new Date(now.getFullYear(), Number(mdMatch[1]) - 1, Number(mdMatch[2]));
      endDate = new Date(startDate);
    } else {
      const dayMatch = rawText.match(/(이번\s?주|다음\s?주)?\s*([월화수목금토일])요일/);
      if (dayMatch) {
        const targetDow = KOR_DAYS[dayMatch[2]];
        let diff = targetDow - startDate.getDay();
        if (dayMatch[1]?.includes('다음')) {
          diff += 7;
        } else if (diff <= 0) {
          diff += 7;
        }
        startDate.setDate(startDate.getDate() + diff);
        endDate = new Date(startDate);
      }
    }
  }

  // 2. 시간 파싱 ("오후 3시 반", "저녁 7시", "14시 30분")
  const timeMatch = rawText.match(/(오전|오후|저녁|아침|낮|밤)?\s*(\d{1,2})시(?:\s*(\d{1,2})분|\s*(반))?/);
  if (timeMatch) {
    allDay = false;
    const meridiem = timeMatch[1];
    let h = Number(timeMatch[2]);
    const m = timeMatch[3] ? Number(timeMatch[3]) : timeMatch[4] ? 30 : 0;
    if ((meridiem === '오후' || meridiem === '저녁' || meridiem === '밤') && h < 12) {
      h += 12;
    }
    startHour = Math.min(23, h);
    startMinute = Math.min(59, m);
  }

  // 3. 소요 시간 ("2시간", "30분")
  const durHourMatch = rawText.match(/(\d{1,2})시간/);
  const durMinMatch = rawText.match(/(\d{1,2})분\s*동안/);
  if (durHourMatch) durationMinutes = Number(durHourMatch[1]) * 60;
  else if (durMinMatch) durationMinutes = Number(durMinMatch[1]);

  // 4. 반복 규칙 ("매주 월수금", "매주", "매일", "매월")
  const weeklyDaysMatch = rawText.match(/매주\s*([월화수목금토일]{1,7})/);
  if (weeklyDaysMatch) {
    const codes = weeklyDaysMatch[1]
      .split('')
      .map((c) => RRULE_DAYS[c])
      .filter(Boolean);
    rrule = codes.length ? `FREQ=WEEKLY;BYDAY=${codes.join(',')}` : 'FREQ=WEEKLY';
  } else if (rawText.includes('매주')) {
    rrule = 'FREQ=WEEKLY';
  } else if (rawText.includes('매일')) {
    rrule = 'FREQ=DAILY';
  } else if (rawText.includes('매월') || rawText.includes('매달')) {
    rrule = 'FREQ=MONTHLY';
  }

  // 5. 장소 ("강남역 스타벅스에서", "@을지로")
  const locMatch = rawText.match(/(?:@|([가-힣A-Za-z0-9]+(?:\s+[가-힣A-Za-z0-9]+)?))에서|@([가-힣A-Za-z0-9]+)/);
  if (locMatch) {
    location = (locMatch[1] || locMatch[2] || '').trim();
  }

  // 6. 제목 정제
  const cleanedTitle = rawText
    .replace(/(오늘|내일|모레|이번\s?주|다음\s?주|매주\s*[월화수목금토일]*|매일|매월|매달)/g, '')
    .replace(/(?:(\d{1,2})월\s*)?(\d{1,2})일?\s*(?:부터|~|-)\s*(?:(\d{1,2})월\s*)?(\d{1,2})일(?:까지)?/g, '')
    .replace(/\d{1,2}월\s*\d{1,2}일/g, '')
    .replace(/[월화수목금토일]요일/g, '')
    .replace(/(오전|오후|저녁|아침|낮|밤)?\s*\d{1,2}시(?:\s*\d{1,2}분|\s*반)?(에)?/g, '')
    .replace(/\d{1,2}시간/g, '')
    .replace(/\d{1,2}분\s*동안/g, '')
    .replace(/([가-힣A-Za-z0-9]+(?:\s+[가-힣A-Za-z0-9]+)?)에서/g, '')
    .replace(/@[가-힣A-Za-z0-9]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const startDateKey = toLocalDateKey(startDate);
  const endDateKey = toLocalDateKey(endDate);

  let startAt = `${startDateKey}T00:00`;
  let endAt = `${endDateKey}T23:59`;

  if (!allDay) {
    const startDt = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate(),
      startHour,
      startMinute,
    );
    const endDt = new Date(startDt.getTime() + durationMinutes * 60_000);
    startAt = `${toLocalDateKey(startDt)}T${pad(startDt.getHours())}:${pad(startDt.getMinutes())}`;
    endAt = `${toLocalDateKey(endDt)}T${pad(endDt.getHours())}:${pad(endDt.getMinutes())}`;
  }

  return {
    title: cleanedTitle || rawText.trim(),
    startAt,
    endAt,
    allDay,
    location,
    rrule,
    suggestedCalendarId: suggestCalendar(rawText, calendars),
    reminderMinutes: allDay ? null : 30,
    provider: 'LOCAL_AI',
  };
}
