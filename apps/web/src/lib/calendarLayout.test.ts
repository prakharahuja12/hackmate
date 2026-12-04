import { describe, expect, it } from 'vitest';
import { formatCountdown, monthGrid, spanSegments } from './calendarLayout.js';

describe('calendarLayout', () => {
  it('splits a 3-day event crossing DST change into exact 3 cells (T3.3)', () => {
    const weeks = monthGrid(new Date('2026-03-01T12:00:00Z'), 1);
    const dstWeek = weeks.find((w) => w.some((c) => c.dateKey === '2026-03-08'))!;
    const segs = spanSegments(
      [
        {
          id: 'e1',
          title: 'DST Hack',
          startAt: '2026-03-06T14:00:00.000Z',
          endAt: '2026-03-08T18:00:00.000Z',
          allDay: false,
          timezone: 'America/New_York',
          statusKey: 'to_register',
          categoryKey: 'hackathon',
        },
      ],
      dstWeek,
      'America/New_York',
    );
    expect(segs).toHaveLength(1);
    expect(segs[0]?.span).toBe(3);
  });

  it('keeps all-day event on same calendar date regardless of viewer timezone (T3.4)', () => {
    const weeks = monthGrid(new Date('2026-05-01T12:00:00Z'), 1);
    const targetWeek = weeks.find((w) => w.some((c) => c.dateKey === '2026-05-15'))!;
    const segs = spanSegments(
      [
        {
          id: 'e2',
          title: 'All Day',
          startAt: '2026-05-15T00:00:00.000Z',
          endAt: '2026-05-15T00:00:00.000Z',
          allDay: true,
          timezone: 'UTC',
          statusKey: 'to_register',
          categoryKey: 'hackathon',
        },
      ],
      targetWeek,
      'Pacific/Kiritimati', // UTC+14
    );
    expect(segs).toHaveLength(1);
    expect(segs[0]?.span).toBe(1);
    expect(targetWeek[segs[0]!.startCol]?.dateKey).toBe('2026-05-15');
  });

  it('formats countdown deterministically with fixed clock (R15)', () => {
    const now = new Date('2026-06-01T10:00:00.000Z');
    expect(formatCountdown('2026-06-03T15:30:00.000Z', now)).toBe('2d 5h');
    expect(formatCountdown('2026-06-01T12:15:00.000Z', now)).toBe('2h 15m');
    expect(formatCountdown('2026-06-01T09:00:00.000Z', now)).toBe('Passed');
  });
});
