import { TZDate } from '@date-fns/tz';

export interface ConflictCandidate {
  id?: string;
  title?: string;
  groupId?: string;
  startAt: Date | string;
  endAt: Date | string;
  allDay?: boolean;
  timezone?: string;
  deadlines?: Array<{ id?: string; label?: string; at: Date | string }>;
}

export interface ConflictItem {
  eventId: string;
  title: string;
  groupId?: string;
  kind: 'time_overlap' | 'deadline_proximity';
  detail: string;
}

export interface FindConflictsOptions {
  deadlineGapMinutes?: number;
  excludeId?: string;
}

function toUtcMs(d: Date | string): number {
  return typeof d === 'string' ? new Date(d).getTime() : d.getTime();
}

/**
 * Expands an event's [start, end] to UTC epoch milliseconds.
 * For all-day events, expands from 00:00:00.000 of the start local date
 * to 23:59:59.999 of the end local date in the event's IANA timezone.
 */
export function getEffectiveRangeMs(ev: ConflictCandidate): [number, number] {
  const start = new Date(ev.startAt);
  const end = new Date(ev.endAt);
  if (!ev.allDay) {
    return [start.getTime(), end.getTime()];
  }
  const tz = ev.timezone || 'UTC';
  const startTz = new TZDate(start, tz);
  const endTz = new TZDate(end, tz);
  const localStart = new TZDate(
    startTz.getFullYear(),
    startTz.getMonth(),
    startTz.getDate(),
    0,
    0,
    0,
    0,
    tz,
  );
  const localEnd = new TZDate(
    endTz.getFullYear(),
    endTz.getMonth(),
    endTz.getDate(),
    23,
    59,
    59,
    999,
    tz,
  );
  return [localStart.getTime(), localEnd.getTime()];
}

export function findConflicts(
  existingEvents: ConflictCandidate[],
  candidate: ConflictCandidate,
  options: FindConflictsOptions = {},
): ConflictItem[] {
  const deadlineGapMs = (options.deadlineGapMinutes ?? 120) * 60 * 1000;
  const excludeId = options.excludeId ?? candidate.id;
  const [candStart, candEnd] = getEffectiveRangeMs(candidate);
  const candDeadlines = (candidate.deadlines ?? []).map((d) => ({
    label: d.label ?? 'Deadline',
    ms: toUtcMs(d.at),
  }));

  const conflicts: ConflictItem[] = [];

  for (const ev of existingEvents) {
    if (excludeId && ev.id === excludeId) continue;
    const evId = ev.id ?? '';
    const evTitle = ev.title ?? 'Untitled event';

    const [evStart, evEnd] = getEffectiveRangeMs(ev);
    // Two intervals [a, b] and [c, d] overlap if a <= d && c <= b (strictly a < d && c < b for timed, <= for point/all-day)
    const overlaps =
      candStart === candEnd || evStart === evEnd
        ? candStart <= evEnd && evStart <= candEnd
        : candStart < evEnd && evStart < candEnd;

    if (overlaps) {
      conflicts.push({
        eventId: evId,
        title: evTitle,
        groupId: ev.groupId,
        kind: 'time_overlap',
        detail: `Overlaps with "${evTitle}"`,
      });
    }

    if (candDeadlines.length > 0 && ev.deadlines && ev.deadlines.length > 0) {
      let addedDeadlineConflict = false;
      for (const cd of candDeadlines) {
        if (addedDeadlineConflict) break;
        for (const ed of ev.deadlines) {
          const diff = Math.abs(cd.ms - toUtcMs(ed.at));
          if (diff <= deadlineGapMs) {
            const mins = Math.round(diff / 60000);
            conflicts.push({
              eventId: evId,
              title: evTitle,
              groupId: ev.groupId,
              kind: 'deadline_proximity',
              detail: `Deadline "${cd.label}" is ${mins}m from "${evTitle}" (${ed.label ?? 'Deadline'})`,
            });
            addedDeadlineConflict = true;
            break;
          }
        }
      }
    }
  }

  return conflicts;
}
