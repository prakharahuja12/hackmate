import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button.js';
import { ApiClientError } from '../../lib/api.js';
import { useMe } from '../auth/queries.js';
import { useInvitePreview, useJoinGroup } from './queries.js';

export function JoinInvitePage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { data: user, isLoading: userLoading } = useMe();
  const preview = useInvitePreview(code);
  const joinGroup = useJoinGroup();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userLoading && user && code && preview.isSuccess && !joinGroup.isPending) {
      // Auto-join when returning from login/signup or opening link while logged in
      joinGroup
        .mutateAsync(code)
        .then(({ group }) => navigate(`/g/${group.id}`, { replace: true }))
        .catch((err) => {
          setError(err instanceof ApiClientError ? err.message : 'Failed to join group');
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, userLoading, code, preview.isSuccess]);

  if (preview.isLoading || userLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--text-muted)] text-sm">
        Checking invite...
      </div>
    );
  }

  if (preview.isError || !preview.data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg)] text-[var(--text)]">
        <div className="w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center space-y-4">
          <h1 className="text-lg font-semibold">Invite not found</h1>
          <p className="text-sm text-[var(--text-muted)]">
            This invite link is invalid, expired, or has reached its maximum uses.
          </p>
          <Link to="/" className="inline-block text-sm text-[var(--accent)] hover:underline">
            Go to HackMate
          </Link>
        </div>
      </div>
    );
  }

  const { group } = preview.data;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg)] text-[var(--text)]">
      <div className="w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center space-y-5">
        <div
          className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center text-2xl"
          style={{ backgroundColor: `${group.color}20`, border: `1px solid ${group.color}` }}
        >
          {group.emoji}
        </div>
        <div>
          <h1 className="text-xl font-semibold">Join {group.name}</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
          </p>
        </div>

        {error && <p className="text-xs text-[var(--danger)]">{error}</p>}

        {!user ? (
          <div className="space-y-2.5">
            <Link to={`/signup?next=${encodeURIComponent(`/join/${code}`)}`} className="block">
              <Button className="w-full">Create account &amp; join</Button>
            </Link>
            <Link to={`/login?next=${encodeURIComponent(`/join/${code}`)}`} className="block">
              <Button variant="secondary" className="w-full">
                Sign in &amp; join
              </Button>
            </Link>
          </div>
        ) : (
          <Button
            className="w-full"
            disabled={joinGroup.isPending}
            onClick={() =>
              joinGroup
                .mutateAsync(code!)
                .then((r) => navigate(`/g/${r.group.id}`, { replace: true }))
            }
          >
            {joinGroup.isPending ? 'Joining...' : 'Join group'}
          </Button>
        )}
      </div>
    </div>
  );
}
