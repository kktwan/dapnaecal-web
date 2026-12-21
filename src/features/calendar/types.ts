export type CalendarView = 'month' | 'week' | 'day' | 'agenda';

export interface CalendarItem {
  id: string;
  name: string;
  color: string;
  type: 'PERSONAL' | 'SHARED';
  visible: boolean;
  inviteCode?: string;
  isDefault?: boolean;
  role?: string;
  members?: string[];
}

export interface EventComment {
  id: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  description?: string;
  location?: string;
  lat?: number;
  lng?: number;
  startAt: string; // ISO local datetime e.g. 2026-12-21T15:00
  endAt: string;
  allDay: boolean;
  rrule?: string | null;
  source: 'MANUAL' | 'AI';
  reminderMinutes?: number | null;
  comments: EventComment[];
}

export interface TodoItem {
  id: string;
  title: string;
  dueDate?: string; // YYYY-MM-DD
  completed: boolean;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface ParsedScheduleDraft {
  title: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  location?: string;
  rrule?: string | null;
  suggestedCalendarId: string;
  reminderMinutes?: number | null;
  provider: 'GEMINI' | 'LOCAL_AI';
}
