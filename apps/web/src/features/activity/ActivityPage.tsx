import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { apiFetch } from '../../lib/api.js';

interface ActivityItem {
  id: string;
  actorId: string;
  actorName: string;
  actorColor: string;
  type: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export function ActivityPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const [entityType, setEntityType] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['group', groupId, 'activity', entityType],
    enabled: Boolean(groupId),
    queryFn: async () => {
      const qs = entityType ? `?entityType=${entityType}` : '';
      return apiFetch<{ items: ActivityItem[]; nextCursor: string | null }>(
        `/api/v1/groups/${groupId}/activity${qs}`,
      );
    },
  });

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Activity Feed</h2>
        <select
          aria-label="Filter activity"
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs"
        >
          <option value="">All activity</option>
          <option value="event">Events</option>
          <option value="task">Tasks</option>
          <option value="note">Notes</option>
          <option value="team">Teams</option>
          <option value="member">Members</option>
        </select>
      </div>

      {isLoading && <p className="text-sm text-[var(--text-muted)]">Loading activity...</p>}
      {isError && <p className="text-sm text-[var(--danger)]">Failed to load activity.</p>}

      {data && data.items.length === 0 && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--text-muted)]">
          No activity yet.
        </div>
      )}

      <div className="space-y-2">
        {data?.items.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-sm"
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
              style={{ backgroundColor: item.actorColor }}
            >
              {item.actorName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm">
                <span className="font-semibold">{item.actorName}</span>{' '}
                <span className="text-[var(--text-muted)]">{item.summary}</span>
              </p>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap tabular-nums">
              {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
