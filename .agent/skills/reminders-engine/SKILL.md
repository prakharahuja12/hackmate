---
name: reminders-engine
description: Design and rules for HackMate's smart reminder and notification engine: job generation per event deadline and offset, scheduler tick, atomic claim, grace-window catch-up, status-based suppression, per-user preferences, digesting, and push/email channels. Use whenever you touch reminders, notifications, scheduler code, notification preferences or event date/status changes that affect reminders.
---
# Reminders engine
## Model
`reminderJobs`: one job per (eventId, deadlineId|'start', offsetMinutes). `dedupeKey = eventId:deadlineId:offset`. Fan-out to members happens at fire time, so user prefs and event status are evaluated when it matters.

## Lifecycle
1. On event create/update (dates, deadlines, status, delete): regenerate jobs: cancel jobs that no longer apply, upsert new ones with `fireAt = target - offset`. Skip offsets already in the past beyond the grace window.
2. Scheduler tick every ~30 s (`REMINDER_TICK_SECONDS`): atomically claim due jobs with `findOneAndUpdate({ status:'pending', fireAt:{$lte:now} }, { $set:{ status:'claimed', claimedAt:now, claimedBy:instanceId } })`, loop until none. Claimed-but-stale jobs (older than a few minutes) return to pending.
3. Fire: reload event; if deleted or no longer relevant → status `skipped`. Otherwise for each member apply suppression and prefs, insert notification with unique `(userId, dedupeKey)` (ignore duplicate-key errors), emit `notification:new`, send push/email if enabled. Mark `sent`.
4. Catch-up: on boot, due jobs within `REMINDER_GRACE_MINUTES` still fire; older ones become `skipped`.

## Smart suppression
- Registration reminders skipped when event status is Registered or any later status.
- Submission reminders only for statuses Participating / Team Formation / Registered (configurable keys).
- Nothing for Completed. Muted group → in-app silent, no push/email.
- If several reminders for one user fire in the same tick → single digest notification.

## Testing
Inject a fake clock and `instanceId`. Tests: two scheduler instances, one job → one notification per member; restart mid-claim; event date moved → old job cancelled; status changed before fire → suppressed; SMTP/VAPID unset → in-app only, no crash.
Defaults: offsets 7d, 1d, 3h, 1h (group-configurable; users can disable offsets).
