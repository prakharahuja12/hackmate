import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AlertTriangle, Calendar, CheckSquare, Flag } from 'lucide-react';
import type { ConflictItem } from '@hackmate/shared';
import { apiFetch } from '../../lib/api.js';
import { formatCountdown, formatTimeInTz } from '../../lib/calendarLayout.js';
import { useMe } from '../auth/queries.js';
import { useGroups } from '../groups/queries.js';

interface DashboardEvent {
  id: string;
  groupId: string;
  groupName: string;
  groupEmoji: string;
  groupColor: string;
  title: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  timezone: string;
  conflicts: ConflictItem[];
}

interface DashboardDeadline {
  eventId: string;
  eventTitle: string;
  groupId: string;
  groupName: string;
  groupColor: string;
  deadlineId: string;
  kind: string;
  label: string;
  at: string;
}

interface DashboardTask {
  id: string;
  groupId: string;
  groupName: string;
  groupColor: string;
  title: string;
  status: string;
  dueAt: string | null;
}

export function DashboardPage() {
  const { data: me } = useMe();
  const { data: groups = [] } = useGroups();
  const [hiddenGroupIds, setHiddenGroupIds] = useState<Set<string>>(new Set());
  const viewerTz = me?.timezone || 'UTC';

  const { data: events = [] } = useQuery({
    queryKey: ['dashboard', 'events'],
    queryFn: async () => {
      const res = await apiFetch<{ events: DashboardEvent[] }>('/api/v1/dashboard/events');
      return res.events;
    },
  });

  const { data: deadlines = [] } = useQuery({
    queryKey: ['dashboard', 'deadlines'],
    queryFn: async () => {
      const res = await apiFetch<{ deadlines: DashboardDeadline[] }>(
        '/api/v1/dashboard/deadlines',
      );
      return res.deadlines;
    },
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['dashboard', 'tasks'],
    queryFn: async () => {
      const res = await apiFetch<{ tasks: DashboardTask[] }>('/api/v1/dashboard/tasks');
      return res.tasks;
    },
  });

  const toggleGroup = (gid: string) => {
    setHiddenGroupIds((prev) => {
      const next = new Set(prev);
      if (next.has(gid)) next.delete(gid);
      else next.add(gid);
      return next;
    });
  };

  const visibleEvents = events.filter((e) => !hiddenGroupIds.has(e.groupId));
  const visibleDeadlines = deadlines.filter((d) => !hiddenGroupIds.has(d.groupId));
  const visibleTasks = tasks.filter((t) => !hiddenGroupIds.has(t.groupId));

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">All Groups Dashboard</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Merged upcoming events, deadlines, and tasks across your groups.
        </p>
      </div>

      {groups.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {groups.map((g) => {
            const active = !hiddenGroupIds.has(g.id);
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => toggleGroup(g.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium cursor-pointer transition-opacity ${
                  active
                    ? 'border-[var(--border)] bg-[var(--surface)]'
                    : 'border-[var(--border)] bg-[var(--surface-2)] opacity-45'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: g.color }}
                />
                <span>{g.emoji}</span>
                <span>{g.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {groups.length === 0 ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-2">
          <p className="text-sm font-medium">No groups yet</p>
          <p className="text-xs text-[var(--text-muted)]">
            Create a group or join with an invite code from the sidebar to get started.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Upcoming Events */}
          <div className="lg:col-span-2 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <Calendar className="w-4 h-4" />
              <span>Upcoming Events ({visibleEvents.length})</span>
            </div>
            {visibleEvents.length === 0 && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-xs text-[var(--text-muted)]">
                No upcoming events.
              </div>
            )}
            <div className="space-y-2">
              {visibleEvents.map((ev) => (
                <Link
                  key={ev.id}
                  to={`/g/${ev.groupId}`}
                  className="block rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--accent)] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: ev.groupColor }}
                      />
                      <span className="font-semibold text-sm truncate">{ev.title}</span>
                      {ev.conflicts.length > 0 && (
                        <span
                          title={ev.conflicts.map((c) => c.detail).join('\n')}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-2)] text-[10px] font-medium text-[var(--warn)] shrink-0"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          <span>Conflict</span>
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-[var(--accent)] tabular-nums shrink-0">
                      {formatCountdown(ev.startAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)] tabular-nums">
                    <span>
                      {ev.groupEmoji} {ev.groupName}
                    </span>
                    <span>{formatTimeInTz(ev.startAt, ev.timezone, viewerTz, ev.allDay)}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Deadlines + My Tasks */}
          <div className="space-y-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <Flag className="w-4 h-4" />
                <span>Next Deadlines ({visibleDeadlines.length})</span>
              </div>
              {visibleDeadlines.length === 0 ? (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs text-[var(--text-muted)]">
                  No upcoming deadlines.
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleDeadlines.slice(0, 8).map((dl) => (
                    <Link
                      key={`${dl.eventId}-${dl.deadlineId}`}
                      to={`/g/${dl.groupId}`}
                      className="block rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs space-y-1 hover:border-[var(--accent)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">
                          {dl.eventTitle} · {dl.label}
                        </span>
                        <span className="text-[var(--danger)] font-semibold tabular-nums shrink-0">
                          {formatCountdown(dl.at)}
                        </span>
                      </div>
                      <span className="text-[11px] text-[var(--text-muted)]">{dl.groupName}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <CheckSquare className="w-4 h-4" />
                <span>My Open Tasks ({visibleTasks.length})</span>
              </div>
              {visibleTasks.length === 0 ? (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs text-[var(--text-muted)]">
                  No open tasks assigned to you.
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleTasks.slice(0, 8).map((t) => (
                    <Link
                      key={t.id}
                      to={`/g/${t.groupId}/tasks`}
                      className="block rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs space-y-1 hover:border-[var(--accent)]"
                    >
                      <div className="font-medium truncate">{t.title}</div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                        <span>{t.groupName}</span>
                        <span className="uppercase">{t.status}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
