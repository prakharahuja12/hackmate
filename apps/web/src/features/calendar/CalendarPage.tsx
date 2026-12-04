import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  addDays,
  addMonths,
  format,
  startOfWeek,
  subMonths,
} from 'date-fns';
import {
  AlertTriangle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Flag,
  Pin,
  Plus,
} from 'lucide-react';
import { findConflicts } from '@hackmate/shared';
import { Button } from '../../components/ui/Button.js';
import {
  formatCountdown,
  formatTimeInTz,
  monthGrid,
  spanSegments,
  toDateKeyInTz,
} from '../../lib/calendarLayout.js';
import { useMe } from '../auth/queries.js';
import { EventDetailDrawer } from '../events/EventDetailDrawer.js';
import { EventFormDialog } from '../events/EventFormDialog.js';
import { useEvents, type EventItem } from '../events/queries.js';
import { useGroup } from '../groups/queries.js';

type ViewMode = 'month' | 'week' | 'upcoming';

export function CalendarPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const { data: me } = useMe();
  const { data: group } = useGroup(groupId);
  const viewerTz = me?.timezone || 'UTC';

  const [view, setView] = useState<ViewMode>('month');
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const { data: events = [], isLoading, isError, refetch } = useEvents(groupId, {
    q: searchQ || undefined,
    statusKey: statusFilter || undefined,
    categoryKey: categoryFilter || undefined,
    bookmarked: onlyBookmarked || undefined,
  });

  const weeks = useMemo(() => monthGrid(anchorDate, 1), [anchorDate]);

  const conflictIds = useMemo(() => {
    const ids = new Set<string>();
    const candidates = events.map((e) => ({
      id: e.id,
      title: e.title,
      startAt: e.startAt,
      endAt: e.endAt,
      allDay: e.allDay,
      timezone: e.timezone,
      deadlines: e.deadlines,
    }));
    for (const c of candidates) {
      if (findConflicts(candidates, c, { excludeId: c.id }).length > 0) {
        ids.add(c.id);
      }
    }
    return ids;
  }, [events]);

  if (!group) return null;

  const statusMap = new Map(group.statuses.map((s) => [s.key, s]));
  const weekDays = Array.from({ length: 7 }, (_, i) =>
    addDays(startOfWeek(anchorDate, { weekStartsOn: 1 }), i),
  );

  return (
    <div className="p-4 md:p-6 space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setAnchorDate(subMonths(anchorDate, 1))}
            aria-label="Previous"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <h2 className="text-base font-semibold min-w-[140px] text-center tabular-nums">
            {format(anchorDate, 'MMMM yyyy')}
          </h2>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setAnchorDate(addMonths(anchorDate, 1))}
            aria-label="Next"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setAnchorDate(new Date())}>
            Today
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5">
            {(['month', 'week', 'upcoming'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setView(m)}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  view === m
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <Button
            size="sm"
            onClick={() => {
              setEditingEvent(null);
              setFormOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            <span>Add event</span>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={searchQ}
          onChange={(e) => setSearchQ(e.target.value)}
          placeholder="Search events..."
          className="w-48 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs"
        />
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
        >
          <option value="">All statuses</option>
          {group.statuses.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
        >
          <option value="">All categories</option>
          {group.categories.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setOnlyBookmarked(!onlyBookmarked)}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
            onlyBookmarked
              ? 'border-[var(--warn)] text-[var(--warn)] bg-[var(--surface-2)]'
              : 'border-[var(--border)] text-[var(--text-muted)]'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          <span>Bookmarked</span>
        </button>
      </div>

      {isLoading && <p className="text-sm text-[var(--text-muted)]">Loading events...</p>}
      {isError && (
        <div className="rounded-lg border border-[var(--danger)] p-4 text-xs flex items-center justify-between">
          <span>Failed to load events</span>
          <Button size="sm" variant="secondary" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      )}

      {/* Month View */}
      {view === 'month' && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="grid grid-cols-7 border-b border-[var(--border)] bg-[var(--surface-2)] text-[11px] font-semibold text-[var(--text-muted)]">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="px-2 py-2 text-center">
                {d}
              </div>
            ))}
          </div>
          <div className="divide-y divide-[var(--border)]">
            {weeks.map((week, wIdx) => {
              const segs = spanSegments(events, week, viewerTz);
              return (
                <div key={wIdx} className="relative min-h-[110px]">
                  <div className="grid grid-cols-7 divide-x divide-[var(--border)] h-full min-h-[110px]">
                    {week.map((cell) => {
                      const dayDeadlines = events.flatMap((ev) =>
                        ev.deadlines
                          .filter((dl) => toDateKeyInTz(dl.at, viewerTz) === cell.dateKey)
                          .map((dl) => ({ ev, dl })),
                      );
                      return (
                        <div
                          key={cell.dateKey}
                          className={`p-1.5 space-y-1 ${
                            cell.inMonth ? '' : 'opacity-40 bg-[var(--surface-2)]'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-xs tabular-nums w-6 h-6 flex items-center justify-center rounded-full ${
                                cell.isToday
                                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {format(cell.date, 'd')}
                            </span>
                          </div>
                          {dayDeadlines.map(({ ev, dl }) => (
                            <button
                              key={dl.id}
                              type="button"
                              onClick={() => setSelectedEventId(ev.id)}
                              className="w-full flex items-center gap-1 px-1 py-0.5 rounded text-[10px] bg-[var(--surface-2)] text-[var(--danger)] truncate cursor-pointer"
                            >
                              <Flag className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{dl.label}</span>
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                  {/* Multi-day event bars */}
                  <div className="absolute inset-x-0 top-8 px-1 space-y-1 pointer-events-none">
                    {segs.slice(0, 3).map((seg) => {
                      const ev = events.find((e) => e.id === seg.eventId);
                      const status = ev ? statusMap.get(ev.statusKey) : undefined;
                      const hasConflict = conflictIds.has(seg.eventId);
                      return (
                        <div
                          key={`${seg.eventId}-${seg.startCol}`}
                          className="grid grid-cols-7 gap-1"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedEventId(seg.eventId)}
                            style={{
                              gridColumn: `${seg.startCol + 1} / span ${seg.span}`,
                              backgroundColor: status?.color ?? group.color,
                            }}
                            className="pointer-events-auto flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-white truncate cursor-pointer hover:opacity-90"
                          >
                            {hasConflict && <AlertTriangle className="w-3 h-3 shrink-0" />}
                            {ev?.pinned && <Pin className="w-3 h-3 shrink-0" />}
                            <span className="truncate">{seg.title}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Week View */}
      {view === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
          {weekDays.map((day) => {
            const key = format(day, 'yyyy-MM-dd');
            const dayEvents = events.filter((ev) => {
              const tz = ev.allDay ? ev.timezone : viewerTz;
              return (
                toDateKeyInTz(ev.startAt, tz) <= key && toDateKeyInTz(ev.endAt, tz) >= key
              );
            });
            return (
              <div
                key={key}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 space-y-2 min-h-[140px]"
              >
                <div className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                  {format(day, 'EEE d')}
                </div>
                {dayEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedEventId(ev.id)}
                    className="w-full text-left rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2 text-xs space-y-1 cursor-pointer hover:border-[var(--accent)]"
                  >
                    <div className="font-medium truncate flex items-center gap-1">
                      {conflictIds.has(ev.id) && (
                        <AlertTriangle className="w-3 h-3 text-[var(--warn)] shrink-0" />
                      )}
                      <span className="truncate">{ev.title}</span>
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {statusMap.get(ev.statusKey)?.label}
                    </div>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* Upcoming / Agenda View */}
      {view === 'upcoming' && (
        <div className="space-y-2">
          {events.length === 0 && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-3">
              <p className="text-sm text-[var(--text-muted)]">No events match your filters.</p>
              <Button size="sm" onClick={() => setFormOpen(true)}>
                Add your first event
              </Button>
            </div>
          )}
          {events.map((ev) => {
            const st = statusMap.get(ev.statusKey);
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedEventId(ev.id)}
                className="w-full text-left rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-wrap items-center justify-between gap-3 hover:border-[var(--accent)] cursor-pointer"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {ev.pinned && <Pin className="w-3.5 h-3.5 text-[var(--accent)]" />}
                    {conflictIds.has(ev.id) && (
                      <AlertTriangle className="w-3.5 h-3.5 text-[var(--warn)]" />
                    )}
                    <span className="font-semibold text-sm truncate">{ev.title}</span>
                    {st && (
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-medium text-white"
                        style={{ backgroundColor: st.color }}
                      >
                        {st.label}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)] tabular-nums">
                    {formatTimeInTz(ev.startAt, ev.timezone, viewerTz, ev.allDay)}
                  </p>
                </div>
                <div className="text-xs font-semibold text-[var(--accent)] tabular-nums">
                  {formatCountdown(ev.startAt)}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {formOpen && (
        <EventFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          groupId={groupId!}
          statuses={group.statuses}
          categories={group.categories}
          existingEvents={events}
          editingEvent={editingEvent}
          defaultTimezone={viewerTz}
        />
      )}

      {selectedEventId && (
        <EventDetailDrawer
          groupId={groupId!}
          eventId={selectedEventId}
          statuses={group.statuses}
          categories={group.categories}
          viewerTz={viewerTz}
          onClose={() => setSelectedEventId(null)}
          onEdit={(ev) => {
            setEditingEvent(ev);
            setFormOpen(true);
          }}
        />
      )}
    </div>
  );
}
