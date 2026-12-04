import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { TASK_STATUSES, type TaskStatus } from '@hackmate/shared';
import { Button } from '../../components/ui/Button.js';
import { apiFetch } from '../../lib/api.js';
import { useEvents } from '../events/queries.js';
import { useMembers } from '../groups/queries.js';

interface TaskItem {
  id: string;
  groupId: string;
  eventId: string | null;
  title: string;
  description: string;
  assigneeIds: string[];
  dueAt: string | null;
  status: TaskStatus;
  checklist: Array<{ id: string; text: string; done: boolean }>;
  version: number;
}

export function TasksPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const qc = useQueryClient();
  const { data: members = [] } = useMembers(groupId);
  const { data: events = [] } = useEvents(groupId);

  const [onlyMine, setOnlyMine] = useState(false);
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [title, setTitle] = useState('');
  const [eventId, setEventId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueAt, setDueAt] = useState('');

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['group', groupId, 'tasks', { onlyMine, onlyOverdue }],
    enabled: Boolean(groupId),
    queryFn: async () => {
      const p = new URLSearchParams();
      if (onlyMine) p.set('mine', 'true');
      if (onlyOverdue) p.set('overdue', 'true');
      const qs = p.toString();
      const res = await apiFetch<{ items: TaskItem[] }>(
        `/api/v1/groups/${groupId}/tasks${qs ? `?${qs}` : ''}`,
      );
      return res.items;
    },
  });

  const createTask = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiFetch(`/api/v1/groups/${groupId}/tasks`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['group', groupId, 'tasks'] }),
  });

  const updateTask = useMutation({
    mutationFn: ({ id, ...body }: { id: string; version: number; status?: TaskStatus }) =>
      apiFetch(`/api/v1/groups/${groupId}/tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['group', groupId, 'tasks'] }),
  });

  const deleteTask = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/groups/${groupId}/tasks/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['group', groupId, 'tasks'] }),
  });

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await createTask.mutateAsync({
      title: title.trim(),
      eventId: eventId || null,
      assigneeIds: assigneeId ? [assigneeId] : [],
      dueAt: dueAt ? new Date(dueAt).toISOString() : null,
    });
    setTitle('');
    setDueAt('');
  };

  const memberMap = new Map(members.map((m) => [m.userId, m]));
  const eventMap = new Map(events.map((e) => [e.id, e]));

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Tasks</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyMine(!onlyMine)}
            className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
              onlyMine
                ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--surface-2)]'
                : 'border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            Assigned to me
          </button>
          <button
            type="button"
            onClick={() => setOnlyOverdue(!onlyOverdue)}
            className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
              onlyOverdue
                ? 'border-[var(--danger)] text-[var(--danger)] bg-[var(--surface-2)]'
                : 'border-[var(--border)] text-[var(--text-muted)]'
            }`}
          >
            Overdue
          </button>
        </div>
      </div>

      <form
        onSubmit={onCreate}
        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-wrap gap-2 items-center"
      >
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New task title..."
          className="flex-1 min-w-[180px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm"
        />
        <select
          aria-label="Link event"
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
        >
          <option value="">No event</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>
        <select
          aria-label="Assign member"
          value={assigneeId}
          onChange={(e) => setAssigneeId(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
        >
          <option value="">Unassigned</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.displayName}
            </option>
          ))}
        </select>
        <input
          type="datetime-local"
          aria-label="Due date"
          value={dueAt}
          onChange={(e) => setDueAt(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
        />
        <Button type="submit" size="sm" disabled={createTask.isPending}>
          <Plus className="w-4 h-4" />
          <span>Add</span>
        </Button>
      </form>

      {isLoading && <p className="text-sm text-[var(--text-muted)]">Loading tasks...</p>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {TASK_STATUSES.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col);
          return (
            <div
              key={col}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {col}
                </span>
                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                  {colTasks.length}
                </span>
              </div>
              <div className="space-y-2">
                {colTasks.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium text-sm">{t.title}</span>
                      <button
                        type="button"
                        onClick={() => deleteTask.mutate(t.id)}
                        aria-label="Delete task"
                        className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {t.eventId && eventMap.get(t.eventId) && (
                      <div className="text-[11px] text-[var(--accent)]">
                        {eventMap.get(t.eventId)!.title}
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {t.assigneeIds.map((aid) => {
                          const m = memberMap.get(aid);
                          if (!m) return null;
                          return (
                            <span
                              key={aid}
                              title={m.displayName}
                              className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-semibold text-white"
                              style={{ backgroundColor: m.avatarColor }}
                            >
                              {m.displayName.slice(0, 1).toUpperCase()}
                            </span>
                          );
                        })}
                      </div>
                      <select
                        aria-label={`Status for ${t.title}`}
                        value={t.status}
                        onChange={(e) =>
                          updateTask.mutate({
                            id: t.id,
                            version: t.version,
                            status: e.target.value as TaskStatus,
                          })
                        }
                        className="rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px]"
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
