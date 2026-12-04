import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../lib/api.js';

interface NotificationItem {
  id: string;
  groupId: string;
  type: string;
  title: string;
  body: string;
  link: string;
  readAt: string | null;
  createdAt: string;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      apiFetch<{ items: NotificationItem[]; unreadCount: number }>('/api/v1/notifications'),
  });

  const markAllRead = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/notifications/read', {
        method: 'POST',
        body: JSON.stringify({ all: true }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const unread = data?.unreadCount ?? 0;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label="Notifications"
        className="relative p-2 rounded-lg hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--danger)] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-0 md:left-auto md:right-0 bottom-full md:bottom-auto md:top-full mb-2 md:mt-2 w-72 max-h-80 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl z-50 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Notifications</span>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markAllRead.mutate()}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3 h-3" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          {(!data || data.items.length === 0) && (
            <p className="text-xs text-[var(--text-muted)] py-4 text-center">
              No notifications yet.
            </p>
          )}

          {data?.items.map((n) => (
            <Link
              key={n.id}
              to={n.link || '/'}
              onClick={() => setOpen(false)}
              className={`block rounded-lg border p-2.5 text-xs space-y-0.5 ${
                n.readAt
                  ? 'border-[var(--border)] opacity-70'
                  : 'border-[var(--accent)] bg-[var(--surface-2)]'
              }`}
            >
              <p className="font-medium">{n.title}</p>
              <p className="text-[var(--text-muted)]">{n.body}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
