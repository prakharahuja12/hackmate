import { useMemo, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle, Plus, Trash2, X } from 'lucide-react';
import {
  DEADLINE_KINDS,
  findConflicts,
  LOCATION_MODES,
  type DeadlineKind,
  type GroupCategory,
  type GroupStatus,
  type LocationMode,
} from '@hackmate/shared';
import { Button } from '../../components/ui/Button.js';
import { Input } from '../../components/ui/Input.js';
import { ApiClientError } from '../../lib/api.js';
import { useCreateEvent, useUpdateEvent, type EventItem } from './queries.js';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  groupId: string;
  statuses: GroupStatus[];
  categories: GroupCategory[];
  existingEvents: EventItem[];
  editingEvent?: EventItem | null;
  defaultTimezone?: string;
}

function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}

export function EventFormDialog({
  open,
  onOpenChange,
  groupId,
  statuses,
  categories,
  existingEvents,
  editingEvent,
  defaultTimezone = 'UTC',
}: Props) {
  const createEvent = useCreateEvent(groupId);
  const updateEvent = useUpdateEvent(groupId, editingEvent?.id ?? '');

  const nowIso = new Date().toISOString();
  const laterIso = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

  const [title, setTitle] = useState(editingEvent?.title ?? '');
  const [description, setDescription] = useState(editingEvent?.description ?? '');
  const [categoryKey, setCategoryKey] = useState(
    editingEvent?.categoryKey ?? categories[0]?.key ?? 'hackathon',
  );
  const [statusKey, setStatusKey] = useState(
    editingEvent?.statusKey ?? statuses[0]?.key ?? 'to_register',
  );
  const [allDay, setAllDay] = useState(editingEvent?.allDay ?? false);
  const [startLocal, setStartLocal] = useState(
    toLocalInputValue(editingEvent?.startAt ?? nowIso),
  );
  const [endLocal, setEndLocal] = useState(
    toLocalInputValue(editingEvent?.endAt ?? laterIso),
  );
  const [timezone, setTimezone] = useState(editingEvent?.timezone ?? defaultTimezone);
  const [locationMode, setLocationMode] = useState<LocationMode>(
    editingEvent?.location.mode ?? 'online',
  );
  const [locationText, setLocationText] = useState(editingEvent?.location.text ?? '');
  const [registrationUrl, setRegistrationUrl] = useState(
    editingEvent?.registrationUrl ?? '',
  );
  const [prize, setPrize] = useState(editingEvent?.prize ?? '');
  const [deadlines, setDeadlines] = useState<
    Array<{ id: string; kind: DeadlineKind; label: string; localAt: string }>
  >(
    editingEvent?.deadlines.map((d) => ({
      id: d.id,
      kind: d.kind,
      label: d.label,
      localAt: toLocalInputValue(d.at),
    })) ?? [],
  );
  const [error, setError] = useState<string | null>(null);

  const conflicts = useMemo(() => {
    if (!startLocal || !endLocal) return [];
    const startAt = new Date(startLocal);
    const endAt = new Date(endLocal);
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) return [];

    return findConflicts(
      existingEvents.map((e) => ({
        id: e.id,
        title: e.title,
        startAt: e.startAt,
        endAt: e.endAt,
        allDay: e.allDay,
        timezone: e.timezone,
        deadlines: e.deadlines,
      })),
      {
        id: editingEvent?.id,
        startAt,
        endAt,
        allDay,
        timezone,
        deadlines: deadlines
          .filter((d) => d.localAt)
          .map((d) => ({ id: d.id, label: d.label, at: new Date(d.localAt) })),
      },
      { deadlineGapMinutes: 120, excludeId: editingEvent?.id },
    );
  }, [existingEvents, editingEvent?.id, startLocal, endLocal, allDay, timezone, deadlines]);

  const addDeadline = () => {
    if (deadlines.length >= 10) return;
    setDeadlines([
      ...deadlines,
      {
        id: `dl_${Date.now()}`,
        kind: 'submission',
        label: 'Submission deadline',
        localAt: startLocal,
      },
    ]);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const payload = {
      title,
      description,
      categoryKey,
      statusKey,
      allDay,
      startAt: new Date(startLocal).toISOString(),
      endAt: new Date(endLocal).toISOString(),
      timezone,
      location: { mode: locationMode, text: locationText },
      registrationUrl: registrationUrl || undefined,
      prize,
      tags: editingEvent?.tags ?? [],
      pinned: editingEvent?.pinned ?? false,
      deadlines: deadlines
        .filter((d) => d.localAt && d.label.trim())
        .map((d) => ({
          id: d.id,
          kind: d.kind,
          label: d.label.trim(),
          at: new Date(d.localAt).toISOString(),
        })),
    };

    try {
      if (editingEvent) {
        await updateEvent.mutateAsync({ ...payload, version: editingEvent.version });
      } else {
        await createEvent.mutateAsync(payload);
      }
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save event');
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[94vw] max-w-xl max-h-[90vh] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-lg space-y-4">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-base font-semibold">
              {editingEvent ? 'Edit event' : 'Add event'}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="p-1 rounded-md text-[var(--text-muted)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {conflicts.length > 0 && (
            <div
              role="status"
              className="rounded-lg border border-[var(--warn)] bg-[var(--surface-2)] p-3 text-xs space-y-1"
            >
              <div className="flex items-center gap-1.5 font-semibold text-[var(--warn)]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Overlap / deadline warning (non-blocking)</span>
              </div>
              <ul className="list-disc pl-5 text-[var(--text-muted)] space-y-0.5">
                {conflicts.map((c, idx) => (
                  <li key={`${c.eventId}-${idx}`}>{c.detail}</li>
                ))}
              </ul>
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <Input
              label="Title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="ETHGlobal / HackMIT"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-muted)]">
                  Category
                </label>
                <select
                  value={categoryKey}
                  onChange={(e) => setCategoryKey(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-muted)]">
                  Status
                </label>
                <select
                  value={statusKey}
                  onChange={(e) => setStatusKey(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                >
                  {statuses.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={allDay}
                onChange={(e) => setAllDay(e.target.checked)}
              />
              <span>All-day event</span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Starts"
                type="datetime-local"
                required
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
              />
              <Input
                label="Ends"
                type="datetime-local"
                required
                value={endLocal}
                onChange={(e) => setEndLocal(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Timezone (IANA)"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-muted)]">
                  Location mode
                </label>
                <select
                  value={locationMode}
                  onChange={(e) => setLocationMode(e.target.value as LocationMode)}
                  className="w-full min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                >
                  {LOCATION_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Location / Venue"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="Discord / Boston, MA"
              />
              <Input
                label="Prize pool"
                value={prize}
                onChange={(e) => setPrize(e.target.value)}
                placeholder="$10,000"
              />
            </div>

            <Input
              label="Registration / Event URL"
              type="url"
              value={registrationUrl}
              onChange={(e) => setRegistrationUrl(e.target.value)}
              placeholder="https://devpost.com/..."
            />

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-muted)]">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                placeholder="Theme, tracks, notes..."
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Deadlines ({deadlines.length}/10)
                </span>
                <Button type="button" size="sm" variant="secondary" onClick={addDeadline}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add deadline</span>
                </Button>
              </div>
              {deadlines.map((dl, idx) => (
                <div key={dl.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <select
                    value={dl.kind}
                    onChange={(e) => {
                      const next = [...deadlines];
                      next[idx] = { ...dl, kind: e.target.value as DeadlineKind };
                      setDeadlines(next);
                    }}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs"
                  >
                    {DEADLINE_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={dl.label}
                    onChange={(e) => {
                      const next = [...deadlines];
                      next[idx] = { ...dl, label: e.target.value };
                      setDeadlines(next);
                    }}
                    placeholder="Label"
                    className="flex-1 min-w-[100px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs"
                  />
                  <input
                    type="datetime-local"
                    value={dl.localAt}
                    onChange={(e) => {
                      const next = [...deadlines];
                      next[idx] = { ...dl, localAt: e.target.value };
                      setDeadlines(next);
                    }}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    aria-label="Remove deadline"
                    onClick={() => setDeadlines(deadlines.filter((_, i) => i !== idx))}
                    className="p-1.5 text-[var(--danger)] hover:bg-[var(--surface-2)] rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {error && <p className="text-xs text-[var(--danger)]">{error}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createEvent.isPending || updateEvent.isPending}
              >
                {editingEvent ? 'Save changes' : 'Create event'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
