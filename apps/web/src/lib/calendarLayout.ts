import { TZDate } from '@date-fns/tz';
import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from 'date-fns';

export interface CalendarCell {
  date: Date;
  dateKey: string; // YYYY-MM-DD
  inMonth: boolean;
  isToday: boolean;
}

export function toDateKeyInTz(isoOrDate: string | Date, tz: string): string {
  const d = new TZDate(new Date(isoOrDate), tz || 'UTC');
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function monthGrid(anchorDate: Date, weekStartsOn: 0 | 1 = 1, today = new Date()): CalendarCell[][] {
  const start = startOfWeek(startOfMonth(anchorDate), { weekStartsOn });
  const end = endOfWeek(endOfMonth(anchorDate), { weekStartsOn });
  const weeks: CalendarCell[][] = [];
  let cursor = start;

  while (cursor <= end) {
    const week: CalendarCell[] = [];
    for (let i = 0; i < 7; i++) {
      const cellDate = addDays(cursor, i);
      week.push({
        date: cellDate,
        dateKey: format(cellDate, 'yyyy-MM-dd'),
        inMonth: isSameMonth(cellDate, anchorDate),
        isToday: isSameDay(cellDate, today),
      });
    }
    weeks.push(week);
    cursor = addDays(cursor, 7);
  }
  return weeks;
}

export interface CalendarEventLike {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  timezone: string;
  statusKey: string;
  categoryKey: string;
  pinned?: boolean;
}

export interface WeekSegment {
  eventId: string;
  title: string;
  startCol: number; // 0..6
  span: number; // 1..7
  isStart: boolean;
  isEnd: boolean;
}

/**
 * Splits multi-day events into per-week horizontal segments for month grid rendering.
 * Preserves local calendar dates for all-day events in their own timezone (D2).
 */
export function spanSegments(
  events: CalendarEventLike[],
  week: CalendarCell[],
  viewerTz: string,
): WeekSegment[] {
  const weekStartKey = week[0]!.dateKey;
  const weekEndKey = week[6]!.dateKey;
  const segments: WeekSegment[] = [];

  for (const ev of events) {
    const tz = ev.allDay ? ev.timezone || 'UTC' : viewerTz || 'UTC';
    const evStartKey = toDateKeyInTz(ev.startAt, tz);
    const evEndKey = toDateKeyInTz(ev.endAt, tz);

    if (evEndKey < weekStartKey || evStartKey > weekEndKey) {
      continue;
    }

    const startCol = Math.max(
      0,
      week.findIndex((c) => c.dateKey >= evStartKey),
    );
    let endCol = 6;
    for (let i = 6; i >= 0; i--) {
      if (week[i]!.dateKey <= evEndKey) {
        endCol = i;
        break;
      }
    }

    if (endCol >= startCol) {
      segments.push({
        eventId: ev.id,
        title: ev.title,
        startCol,
        span: endCol - startCol + 1,
        isStart: evStartKey >= weekStartKey,
        isEnd: evEndKey <= weekEndKey,
      });
    }
  }

  return segments;
}

export function formatCountdown(targetIso: string | Date, now = new Date()): string {
  const targetMs = new Date(targetIso).getTime();
  const diffMs = targetMs - now.getTime();
  if (diffMs <= 0) return 'Passed';

  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function formatTimeInTz(
  iso: string,
  eventTz: string,
  viewerTz: string,
  allDay: boolean,
): string {
  if (allDay) {
    const d = new TZDate(new Date(iso), eventTz || 'UTC');
    return `${format(d, 'MMM d, yyyy')} (All day)`;
  }
  const viewerDate = new TZDate(new Date(iso), viewerTz || 'UTC');
  const viewerStr = format(viewerDate, 'MMM d, h:mm a');
  if (eventTz && viewerTz && eventTz !== viewerTz) {
    const evDate = new TZDate(new Date(iso), eventTz);
    return `${viewerStr} · ${format(evDate, 'h:mm a')} (${eventTz})`;
  }
  return viewerStr;
}
