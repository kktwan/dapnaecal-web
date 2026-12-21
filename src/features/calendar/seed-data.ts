import type { CalendarEvent, CalendarItem, TodoItem } from '@/features/calendar/types';

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

const today = new Date();
const d0 = toLocalDateKey(today);
const d1 = toLocalDateKey(addDays(today, 1));
const d2 = toLocalDateKey(addDays(today, 2));
const d3 = toLocalDateKey(addDays(today, 3));
const d4 = toLocalDateKey(addDays(today, 4));
const d5 = toLocalDateKey(addDays(today, 5));

export const INITIAL_CALENDARS: CalendarItem[] = [
  {
    id: 'cal-personal',
    name: '내 일정',
    color: '#3182F6',
    type: 'PERSONAL',
    visible: true,
  },
  {
    id: 'cal-work',
    name: '업무 · 프로젝트',
    color: '#7C3AED',
    type: 'PERSONAL',
    visible: true,
  },
  {
    id: 'cal-shared-couple',
    name: '커플 공유 캘린더',
    color: '#F43F5E',
    type: 'SHARED',
    visible: true,
    inviteCode: 'LOVE-2026',
    members: ['나', '지영'],
  },
  {
    id: 'cal-fitness',
    name: '운동 · 루틴',
    color: '#10B981',
    type: 'PERSONAL',
    visible: true,
  },
];

export const INITIAL_EVENTS: CalendarEvent[] = [
  {
    id: 'evt-1',
    calendarId: 'cal-work',
    title: '답내캘 아키텍처 리뷰',
    description: 'JPA + QueryDSL 기간 조회 및 OpenFeign AI 파싱 스펙 점검',
    location: '본사 4층 회의실',
    startAt: `${d0}T10:30`,
    endAt: `${d0}T12:00`,
    allDay: false,
    source: 'MANUAL',
    comments: [],
  },
  {
    id: 'evt-2',
    calendarId: 'cal-personal',
    title: '민수랑 점심 식사',
    location: '강남역 11번 출구',
    startAt: `${d0}T12:30`,
    endAt: `${d0}T13:30`,
    allDay: false,
    source: 'AI',
    comments: [],
  },
  {
    id: 'evt-3',
    calendarId: 'cal-fitness',
    title: '저녁 헬스장 PT',
    location: '스포애니 역삼점',
    startAt: `${d0}T19:30`,
    endAt: `${d0}T20:30`,
    allDay: false,
    rrule: 'FREQ=WEEKLY;BYDAY=MO,WE,FR',
    source: 'AI',
    comments: [],
  },
  {
    id: 'evt-4',
    calendarId: 'cal-shared-couple',
    title: '크리스마스 저녁 데이트',
    description: '성수동 와인바 예약 확인 필요',
    location: '성수동 비스트로',
    startAt: `${d3}T18:30`,
    endAt: `${d3}T21:00`,
    allDay: false,
    source: 'MANUAL',
    comments: [
      {
        id: 'cmt-1',
        author: '지영',
        content: '7시 예약 확정했어! 케이크는 내가 픽업해 갈게 🎂',
        createdAt: `${d0}T09:15`,
      },
    ],
  },
  {
    id: 'evt-5',
    calendarId: 'cal-shared-couple',
    title: '겨울 제주도 여행',
    location: '제주 애월',
    startAt: `${d4}T00:00`,
    endAt: `${d5}T23:59`,
    allDay: true,
    source: 'AI',
    comments: [],
  },
  {
    id: 'evt-6',
    calendarId: 'cal-work',
    title: '주간 스프린트 회고',
    location: 'Google Meet',
    startAt: `${d1}T15:00`,
    endAt: `${d1}T16:00`,
    allDay: false,
    source: 'MANUAL',
    comments: [],
  },
  {
    id: 'evt-7',
    calendarId: 'cal-personal',
    title: '치과 정기검진',
    location: '선릉역 연세치과',
    startAt: `${d2}T14:00`,
    endAt: `${d2}T15:00`,
    allDay: false,
    source: 'AI',
    comments: [],
  },
];

export const INITIAL_TODOS: TodoItem[] = [
  { id: 'td-1', title: '답내캘 GitHub 레포 생성 & 푸시', dueDate: d0, completed: false, priority: 'HIGH' },
  { id: 'td-2', title: '성수동 레스토랑 주차 여부 확인', dueDate: d1, completed: false, priority: 'MEDIUM' },
  { id: 'td-3', title: '제주도 렌터카 예약', dueDate: d2, completed: true, priority: 'LOW' },
];
