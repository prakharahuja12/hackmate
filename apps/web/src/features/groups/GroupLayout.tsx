import { useEffect } from 'react';
import { Link, NavLink, Outlet, useParams } from 'react-router-dom';
import { Activity, Calendar, CheckSquare, FileText, Settings } from 'lucide-react';
import { useSocket } from '../sync/SocketProvider.js';
import { useGroup } from './queries.js';

export function GroupLayout() {
  const { groupId } = useParams<{ groupId: string }>();
  const { data: group, isLoading, isError } = useGroup(groupId);
  const { joinGroup, leaveGroup, onlineByGroup, connected } = useSocket();

  useEffect(() => {
    if (groupId && group && connected) {
      joinGroup(groupId);
      return () => leaveGroup(groupId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, Boolean(group), connected]);

  if (isLoading) {
    return (
      <div className="p-6 text-sm text-[var(--text-muted)]">Loading group...</div>
    );
  }

  if (isError || !group) {
    return (
      <div className="max-w-md mx-auto mt-16 p-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-center space-y-3">
        <h1 className="text-lg font-semibold">Group not found</h1>
        <p className="text-sm text-[var(--text-muted)]">
          This group does not exist or you are not a member.
        </p>
        <Link to="/" className="inline-block text-sm text-[var(--accent)] hover:underline">
          Back to All Groups
        </Link>
      </div>
    );
  }

  const tabs = [
    { to: `/g/${group.id}`, label: 'Calendar', icon: Calendar, end: true },
    { to: `/g/${group.id}/tasks`, label: 'Tasks', icon: CheckSquare },
    { to: `/g/${group.id}/notes`, label: 'Notes', icon: FileText },
    { to: `/g/${group.id}/activity`, label: 'Activity', icon: Activity },
    { to: `/g/${group.id}/settings`, label: 'Settings', icon: Settings },
  ];

  return (
    <div className="flex flex-col min-h-full">
      <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 md:px-6 pt-4">
        <div className="flex items-center gap-3 mb-3">
          <span
            className="w-9 h-9 rounded-lg flex items-center justify-center text-lg shrink-0"
            style={{ backgroundColor: `${group.color}20`, border: `1px solid ${group.color}` }}
          >
            {group.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold tracking-tight truncate">{group.name}</h1>
            {group.description && (
              <p className="text-xs text-[var(--text-muted)] truncate">{group.description}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] shrink-0">
            <span
              className={`w-2 h-2 rounded-full ${
                connected ? 'bg-[var(--success)]' : 'bg-[var(--text-muted)]'
              }`}
            />
            <span className="tabular-nums">
              {(onlineByGroup[group.id]?.length ?? 0) || 1} online
            </span>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto -mb-px">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-[var(--accent)] text-[var(--text)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
                }`
              }
            >
              <t.icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="flex-1">
        <Outlet />
      </div>
    </div>
  );
}
