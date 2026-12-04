import { describe, expect, it } from 'vitest';
import { findConflicts } from './conflicts.js';

describe('findConflicts', () => {
  it('detects timed event overlap and respects excludeId', () => {
    const existing = [
      {
        id: 'e1',
        title: 'HackA',
        startAt: '2026-06-10T10:00:00.000Z',
        endAt: '2026-06-10T14:00:00.000Z',
      },
    ];
    const overlapping = findConflicts(existing, {
      startAt: '2026-06-10T13:00:00.000Z',
      endAt: '2026-06-10T15:00:00.000Z',
    });
    expect(overlapping).toHaveLength(1);
    expect(overlapping[0]?.kind).toBe('time_overlap');

    const excluded = findConflicts(
      existing,
      {
        startAt: '2026-06-10T13:00:00.000Z',
        endAt: '2026-06-10T15:00:00.000Z',
      },
      { excludeId: 'e1' },
    );
    expect(excluded).toHaveLength(0);
  });

  it('detects overlap between all-day event and timed event on same local day', () => {
    const existing = [
      {
        id: 'e1',
        title: 'All Day Conf',
        startAt: '2026-03-08T05:00:00.000Z',
        endAt: '2026-03-08T05:00:00.000Z',
        allDay: true,
        timezone: 'America/New_York',
      },
    ];
    const conflicts = findConflicts(existing, {
      startAt: '2026-03-08T20:00:00.000Z',
      endAt: '2026-03-08T22:00:00.000Z',
    });
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]?.kind).toBe('time_overlap');
  });

  it('flags deadlines within 120 min and ignores deadlines 3h apart', () => {
    const existing = [
      {
        id: 'e1',
        title: 'HackA',
        startAt: '2026-06-01T10:00:00.000Z',
        endAt: '2026-06-01T12:00:00.000Z',
        deadlines: [{ id: 'd1', label: 'Submit', at: '2026-06-02T12:00:00.000Z' }],
      },
    ];
    const close = findConflicts(existing, {
      startAt: '2026-06-05T10:00:00.000Z',
      endAt: '2026-06-05T12:00:00.000Z',
      deadlines: [{ id: 'd2', label: 'Submit B', at: '2026-06-02T13:30:00.000Z' }],
    });
    expect(close).toHaveLength(1);
    expect(close[0]?.kind).toBe('deadline_proximity');

    const far = findConflicts(existing, {
      startAt: '2026-06-05T10:00:00.000Z',
      endAt: '2026-06-05T12:00:00.000Z',
      deadlines: [{ id: 'd2', label: 'Submit B', at: '2026-06-02T15:01:00.000Z' }],
    });
    expect(far).toHaveLength(0);
  });
});
