import { useState, type FormEvent } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Link as LinkIcon,
  Pin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  SUBMISSION_LINK_KINDS,
  type GroupCategory,
  type GroupStatus,
  type SubmissionLinkKind,
} from '@hackmate/shared';
import { Button } from '../../components/ui/Button.js';
import { ApiClientError } from '../../lib/api.js';
import { formatCountdown, formatTimeInTz } from '../../lib/calendarLayout.js';
import { EventTeamsSection } from '../teams/EventTeamsSection.js';
import {
  useAddChecklistItem,
  useAddSubmissionLink,
  useDeleteEvent,
  useEvent,
  useRemoveSubmissionLink,
  useToggleBookmark,
  useToggleChecklistItem,
  useTogglePin,
  useUpdateEvent,
  type EventItem,
} from './queries.js';

interface Props {
  groupId: string;
  eventId: string;
  statuses: GroupStatus[];
  categories: GroupCategory[];
  viewerTz: string;
  onClose: () => void;
  onEdit: (ev: EventItem) => void;
}

export function EventDetailDrawer({
  groupId,
  eventId,
  statuses,
  categories,
  viewerTz,
  onClose,
  onEdit,
}: Props) {
  const { data: ev, isLoading } = useEvent(groupId, eventId);
  const togglePin = useTogglePin(groupId);
  const toggleBookmark = useToggleBookmark(groupId);
  const deleteEvent = useDeleteEvent(groupId);
  const updateEvent = useUpdateEvent(groupId, eventId);
  const addLink = useAddSubmissionLink(groupId, eventId);
  const removeLink = useRemoveSubmissionLink(groupId, eventId);
  const toggleChecklist = useToggleChecklistItem(groupId, eventId);
  const addChecklist = useAddChecklistItem(groupId, eventId);

  const [linkKind, setLinkKind] = useState<SubmissionLinkKind>('repo');
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [newChecklistText, setNewChecklistText] = useState('');

  if (isLoading || !ev) {
    return (
      <div className="fixed inset-y-0 right-0 w-full max-w-lg bg-[var(--surface)] border-l border-[var(--border)] p-6 z-30 shadow-xl">
        <p className="text-sm text-[var(--text-muted)]">Loading event...</p>
      </div>
    );
  }

  const cat = categories.find((c) => c.key === ev.categoryKey);
  const checklist = ev.submission.checklist;
  const doneCount = checklist.filter((c) => c.done).length;
  const progressPct = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;
  const showSubmittedPrompt =
    checklist.length > 0 && progressPct === 100 && ev.statusKey !== 'submitted';

  const nextDeadline = ev.deadlines
    .filter((d) => new Date(d.at).getTime() > Date.now())
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())[0];

  const handleAddLink = async (e: FormEvent) => {
    e.preventDefault();
    setLinkError(null);
    try {
      await addLink.mutateAsync({ kind: linkKind, label: linkLabel, url: linkUrl });
      setLinkLabel('');
      setLinkUrl('');
    } catch (err) {
      setLinkError(err instanceof ApiClientError ? err.message : 'Invalid URL');
    }
  };

  const handleAddChecklist = async (e: FormEvent) => {
    e.preventDefault();
    if (!newChecklistText.trim()) return;
    await addChecklist.mutateAsync(newChecklistText.trim());
    setNewChecklistText('');
  };

  return (
    <div className="fixed inset-y-0 right-0 w-full max-w-lg bg-[var(--surface)] border-l border-[var(--border)] z-30 shadow-xl flex flex-col">
      <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
        <div className="flex items-center gap-2 min-w-0">
          {cat && (
            <span
              className="px-2 py-0.5 rounded text-[11px] font-medium text-white shrink-0"
              style={{ backgroundColor: cat.color }}
            >
              {cat.label}
            </span>
          )}
          <h2 className="text-base font-semibold truncate">{ev.title}</h2>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => togglePin.mutate(ev.id)}
            aria-label={ev.pinned ? 'Unpin' : 'Pin'}
          >
            <Pin className={`w-4 h-4 ${ev.pinned ? 'text-[var(--accent)] fill-current' : ''}`} />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => toggleBookmark.mutate(ev.id)}
            aria-label={ev.bookmarked ? 'Remove bookmark' : 'Bookmark'}
          >
            <Bookmark
              className={`w-4 h-4 ${ev.bookmarked ? 'text-[var(--warn)] fill-current' : ''}`}
            />
          </Button>
          <Button size="sm" variant="secondary" onClick={() => onEdit(ev)}>
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onClose}
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[var(--text-muted)]">
              Status
            </label>
            <select
              value={ev.statusKey}
              onChange={(e) =>
                updateEvent.mutate({ version: ev.version, statusKey: e.target.value })
              }
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-medium"
            >
              {statuses.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="text-right tabular-nums">
            <span className="block text-[11px] font-medium text-[var(--text-muted)]">
              {nextDeadline ? `Next: ${nextDeadline.label}` : 'Starts in'}
            </span>
            <span className="text-sm font-semibold text-[var(--accent)]">
              {formatCountdown(nextDeadline ? nextDeadline.at : ev.startAt)}
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-xs space-y-1.5 tabular-nums">
          <div>
            <span className="text-[var(--text-muted)]">Start: </span>
            <span>{formatTimeInTz(ev.startAt, ev.timezone, viewerTz, ev.allDay)}</span>
          </div>
          <div>
            <span className="text-[var(--text-muted)]">End: </span>
            <span>{formatTimeInTz(ev.endAt, ev.timezone, viewerTz, ev.allDay)}</span>
          </div>
          {ev.location.text && (
            <div>
              <span className="text-[var(--text-muted)]">Location ({ev.location.mode}): </span>
              <span>{ev.location.text}</span>
            </div>
          )}
          {ev.prize && (
            <div>
              <span className="text-[var(--text-muted)]">Prize: </span>
              <span>{ev.prize}</span>
            </div>
          )}
          {ev.registrationUrl && (
            <div>
              <a
                href={ev.registrationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
              >
                <span>Registration link</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        {ev.description && (
          <p className="text-sm text-[var(--text)] whitespace-pre-wrap">{ev.description}</p>
        )}

        {ev.deadlines.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Deadlines
            </h3>
            <div className="space-y-1.5">
              {ev.deadlines.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-lg border border-[var(--border)] px-3 py-2 text-xs tabular-nums"
                >
                  <div>
                    <span className="font-medium">{d.label}</span>
                    <span className="text-[var(--text-muted)] ml-2 capitalize">({d.kind})</span>
                  </div>
                  <span className="text-[var(--text-muted)]">
                    {formatTimeInTz(d.at, ev.timezone, viewerTz, false)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Submission Tracker (R42) */}
        <div className="space-y-4 pt-2 border-t border-[var(--border)]">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Submission Tracker
            </h3>
            <span className="text-xs font-semibold tabular-nums">{progressPct}%</span>
          </div>

          <div className="h-2 rounded-full bg-[var(--surface-2)] overflow-hidden">
            <div
              className="h-full bg-[var(--success)] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {showSubmittedPrompt && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--success)] bg-[var(--surface-2)] p-3 text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />
                <span>All checklist items done! Mark event as Submitted?</span>
              </div>
              <Button
                size="sm"
                onClick={() => updateEvent.mutate({ version: ev.version, statusKey: 'submitted' })}
              >
                Mark Submitted
              </Button>
            </div>
          )}

          <div className="space-y-1.5">
            {checklist.map((item) => (
              <label
                key={item.id}
                className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] px-3 py-2 text-xs cursor-pointer hover:bg-[var(--surface-2)]"
              >
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={(e) =>
                    toggleChecklist.mutate({ itemId: item.id, done: e.target.checked })
                  }
                />
                <span className={item.done ? 'line-through text-[var(--text-muted)]' : ''}>
                  {item.text}
                </span>
              </label>
            ))}

            <form onSubmit={handleAddChecklist} className="flex gap-2 pt-1">
              <input
                type="text"
                value={newChecklistText}
                onChange={(e) => setNewChecklistText(e.target.value)}
                placeholder="Add checklist item..."
                className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
              />
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </form>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-medium text-[var(--text-muted)]">Submission Links</h4>
            {ev.submission.links.map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-xs"
              >
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-[var(--accent)] hover:underline truncate"
                >
                  <LinkIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="uppercase text-[10px] font-semibold text-[var(--text-muted)]">
                    [{l.kind}]
                  </span>
                  <span className="truncate">{l.label}</span>
                </a>
                <button
                  type="button"
                  onClick={() => removeLink.mutate(l.id)}
                  aria-label="Remove link"
                  className="text-[var(--danger)] hover:opacity-80 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            <form onSubmit={handleAddLink} className="flex flex-wrap gap-2">
              <select
                value={linkKind}
                onChange={(e) => setLinkKind(e.target.value as SubmissionLinkKind)}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs"
              >
                {SUBMISSION_LINK_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
                placeholder="Label (e.g. GitHub)"
                className="w-28 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs"
              />
              <input
                type="text"
                required
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1 min-w-[140px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs"
              />
              <Button type="submit" size="sm" variant="secondary">
                Add
              </Button>
            </form>
            {linkError && <p className="text-xs text-[var(--danger)]">{linkError}</p>}
          </div>
        </div>

        <EventTeamsSection groupId={groupId} eventId={ev.id} />

        <div className="pt-4 border-t border-[var(--border)] flex justify-end">
          <Button
            size="sm"
            variant="danger"
            onClick={() => deleteEvent.mutateAsync(ev.id).then(onClose)}
          >
            Delete event
          </Button>
        </div>
      </div>
    </div>
  );
}
