import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { Button } from '../../components/ui/Button.js';
import { ApiClientError, apiFetch } from '../../lib/api.js';
import { useMe } from '../auth/queries.js';

interface TeamMemberItem {
  userId: string;
  displayName: string;
  avatarColor: string;
  skills: string[];
}

interface TeamSuggestion {
  userId: string;
  displayName: string;
  avatarColor: string;
  matchingSkills: string[];
}

interface TeamItem {
  id: string;
  name: string;
  description: string;
  maxSize: number;
  memberCount: number;
  lookingForSkills: string[];
  members: TeamMemberItem[];
  suggestions: TeamSuggestion[];
}

export function EventTeamsSection({
  groupId,
  eventId,
}: {
  groupId: string;
  eventId: string;
}) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [teamName, setTeamName] = useState('');
  const [maxSize, setMaxSize] = useState(4);
  const [skillsText, setSkillsText] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const { data: teams = [] } = useQuery({
    queryKey: ['group', groupId, 'teams', eventId],
    queryFn: async () => {
      const res = await apiFetch<{ teams: TeamItem[] }>(
        `/api/v1/groups/${groupId}/events/${eventId}/teams`,
      );
      return res.teams;
    },
  });

  const createTeam = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiFetch(`/api/v1/groups/${groupId}/events/${eventId}/teams`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['group', groupId, 'teams', eventId] }),
  });

  const joinTeam = useMutation({
    mutationFn: (teamId: string) =>
      apiFetch(`/api/v1/groups/${groupId}/events/${eventId}/teams/${teamId}/join`, {
        method: 'POST',
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['group', groupId, 'teams', eventId] }),
  });

  const leaveTeam = useMutation({
    mutationFn: (teamId: string) =>
      apiFetch(`/api/v1/groups/${groupId}/events/${eventId}/teams/${teamId}/leave`, {
        method: 'POST',
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['group', groupId, 'teams', eventId] }),
  });

  const myTeamId = teams.find((t) => t.members.some((m) => m.userId === me?.id))?.id;

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    const lookingForSkills = skillsText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    try {
      await createTeam.mutateAsync({ name: teamName, maxSize, lookingForSkills });
      setTeamName('');
      setSkillsText('');
    } catch (e2) {
      setErr(e2 instanceof ApiClientError ? e2.message : 'Failed to create team');
    }
  };

  return (
    <div className="space-y-3 pt-2 border-t border-[var(--border)]">
      <div className="flex items-center gap-2">
        <Users className="w-4 h-4 text-[var(--text-muted)]" />
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Teams ({teams.length})
        </h3>
      </div>

      <div className="space-y-2">
        {teams.map((t) => {
          const isMine = t.id === myTeamId;
          const isFull = t.memberCount >= t.maxSize;
          return (
            <div
              key={t.id}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm">{t.name}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[var(--text-muted)] tabular-nums">
                    {t.memberCount}/{t.maxSize}
                  </span>
                  {isMine ? (
                    <Button size="sm" variant="secondary" onClick={() => leaveTeam.mutate(t.id)}>
                      Leave
                    </Button>
                  ) : (
                    !myTeamId &&
                    !isFull && (
                      <Button size="sm" onClick={() => joinTeam.mutate(t.id)}>
                        Join
                      </Button>
                    )
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {t.members.map((m) => (
                  <span
                    key={m.userId}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border)]"
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: m.avatarColor }}
                    />
                    <span>{m.displayName}</span>
                  </span>
                ))}
              </div>

              {t.suggestions.length > 0 && (
                <div className="text-[11px] text-[var(--text-muted)]">
                  Suggested:{' '}
                  {t.suggestions
                    .map((s) => `${s.displayName} (${s.matchingSkills.join(', ')})`)
                    .join(' · ')}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!myTeamId && (
        <form onSubmit={onCreate} className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Team name..."
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
            />
            <input
              type="number"
              min={1}
              max={20}
              value={maxSize}
              onChange={(e) => setMaxSize(Number(e.target.value))}
              aria-label="Max team size"
              className="w-16 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="Looking for skills (react, ui...)"
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
            />
            <Button type="submit" size="sm" variant="secondary">
              Create team
            </Button>
          </div>
          {err && <p className="text-xs text-[var(--danger)]">{err}</p>}
        </form>
      )}
    </div>
  );
}
