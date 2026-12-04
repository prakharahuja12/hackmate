---
name: calendar-time-handling
description: Date, timezone, DST, all-day and multi-day event handling for the HackMate calendar, including calendar grid layout, deadline markers and countdowns. Use whenever code touches event dates, deadlines, calendar views, reminders offsets, ICS export or countdown logic, even for 'simple' date formatting.
---
# Calendar and time handling
Use date-fns (and its timezone helpers; verify the package for the installed major). No Moment/Dayjs.

## Storage
- Timed events/deadlines: UTC `Date` + IANA `timezone` string on the event.
- All-day events: store local date range (`YYYY-MM-DD` start/end inclusive) plus `timezone`; do NOT convert to UTC midnight.
- Validate `endAt >= startAt`; max duration cap (e.g. 60 days) to prevent runaway layouts.

## Rendering
- Show in viewer's profile timezone; when it differs from the event timezone show both ("10:00 PM IST · 12:30 PM EDT").
- Pure functions in `lib/calendarLayout.ts`: `monthGrid(date, weekStart)`, `spanSegments(event, gridWeeks)` (multi-day bars split per week), `weekColumns`, `layoutOverlaps`. No React inside; table-driven tests.
- Deadlines render as point markers, not bars. Today highlight and week start (Mon/Sun) configurable per user later; default Monday.
- Countdown: `formatCountdown(target, now)` takes `now` as a parameter so tests use a fixed clock.

## Conflict detection
`findConflicts(events, candidate, { deadlineGapMinutes: 120 })` in `packages/shared` (pure, tz-aware). Overlap = ranges intersect (`aStart < bEnd && bStart < aEnd`); all-day events expand to local day bounds in their timezone; back-to-back (end == start) is NOT an overlap; deadlines flagged when within the gap of another deadline. Never run it over groups outside the viewer's memberships.

## Required test cases
DST forward/back inside a multi-day event; event crossing month and year end; all-day event viewed from UTC-12 and UTC+14; deadline at 23:59 local; leap day; zero-length event; back-to-back events; all-day vs timed overlap; deadlines exactly 120 min apart; week starting Sunday vs Monday.

## Fallback
If custom week time-grid exceeds the task budget, ship a 7-column day-list week view first and record it in DECISIONS.md; do not add FullCalendar without approval.
