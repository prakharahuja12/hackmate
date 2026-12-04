import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Copy, Trash2 } from 'lucide-react';
import { hasPermission, type GroupRole } from '@hackmate/shared';
import { Button } from '../../components/ui/Button.js';
import { Input } from '../../components/ui/Input.js';
import { ApiClientError } from '../../lib/api.js';
import { useMe } from '../auth/queries.js';
import {
  useCreateInvite,
  useDeleteGroup,
  useGroup,
  useInvites,
  useLeaveGroup,
  useMembers,
  useRemoveMember,
  useRevokeInvite,
  useTransferOwnership,
  useUpdateGroup,
  useUpdateMemberRole,
} from './queries.js';

export function GroupSettingsPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const navigate = useNavigate();
  const { data: me } = useMe();
  const { data: group } = useGroup(groupId);
  const { data: members } = useMembers(groupId);

  const canManageInvites = group?.myRole ? hasPermission(group.myRole, 'group:manage_invites') : false;
  const canManageSettings = group?.myRole ? hasPermission(group.myRole, 'group:manage_settings') : false;
  const canManageMembers = group?.myRole ? hasPermission(group.myRole, 'group:manage_members') : false;
  const isOwner = group?.myRole === 'owner';

  const { data: invites } = useInvites(groupId, canManageInvites);
  const updateGroup = useUpdateGroup(groupId!);
  const deleteGroup = useDeleteGroup(groupId!);
  const leaveGroup = useLeaveGroup(groupId!);
  const createInvite = useCreateInvite(groupId!);
  const revokeInvite = useRevokeInvite(groupId!);
  const updateRole = useUpdateMemberRole(groupId!);
  const removeMember = useRemoveMember(groupId!);
  const transferOwnership = useTransferOwnership(groupId!);

  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  if (!group) return null;

  const onSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      await updateGroup.mutateAsync({ name, description });
      setMsg('Settings saved');
    } catch (e2) {
      setErr(e2 instanceof ApiClientError ? e2.message : 'Failed to save');
    }
  };

  const copyInviteLink = async (code: string) => {
    const url = `${window.location.origin}/join/${code}`;
    await navigator.clipboard.writeText(url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-6">
      <h2 className="text-lg font-semibold">Group Settings &amp; Members</h2>

      {canManageSettings && (
        <form
          onSubmit={onSaveSettings}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold">General</h3>
          <Input label="Group name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          {msg && <p className="text-xs text-[var(--success)]">{msg}</p>}
          {err && <p className="text-xs text-[var(--danger)]">{err}</p>}
          <Button type="submit" disabled={updateGroup.isPending}>
            Save changes
          </Button>
        </form>
      )}

      {canManageInvites && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Invites</h3>
            <Button
              size="sm"
              onClick={() => createInvite.mutate({ expiresInHours: 168 })}
              disabled={createInvite.isPending}
            >
              Generate invite link
            </Button>
          </div>

          {invites && invites.length === 0 && (
            <p className="text-xs text-[var(--text-muted)]">No active invites.</p>
          )}

          <div className="space-y-2">
            {invites?.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs"
              >
                <div className="space-y-0.5">
                  <span className="font-mono font-semibold">{inv.code}</span>
                  <span className="text-[var(--text-muted)] ml-2">
                    Uses: {inv.useCount}
                    {inv.maxUses ? ` / ${inv.maxUses}` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => copyInviteLink(inv.code)}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedCode === inv.code ? 'Copied' : 'Copy link'}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => revokeInvite.mutate(inv.id)}
                    aria-label="Revoke invite"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
        <h3 className="text-sm font-semibold">Members ({members?.length ?? group.memberCount})</h3>
        <div className="divide-y divide-[var(--border)]">
          {members?.map((m) => (
            <div key={m.userId} className="py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                  style={{ backgroundColor: m.avatarColor }}
                >
                  {m.displayName.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">
                    {m.displayName}
                    {m.userId === me?.id && (
                      <span className="text-xs text-[var(--text-muted)] ml-1.5">(you)</span>
                    )}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] capitalize">{m.role}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {canManageMembers && m.role !== 'owner' && m.userId !== me?.id && (
                  <>
                    <select
                      aria-label={`Role for ${m.displayName}`}
                      value={m.role}
                      onChange={(e) =>
                        updateRole.mutate({ userId: m.userId, role: e.target.value as GroupRole })
                      }
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-xs"
                    >
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                    </select>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeMember.mutate(m.userId)}
                    >
                      Remove
                    </Button>
                  </>
                )}
                {isOwner && m.userId !== me?.id && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => transferOwnership.mutate(m.userId)}
                  >
                    Make owner
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[var(--danger)]">Danger zone</h3>
          <p className="text-xs text-[var(--text-muted)]">
            {isOwner
              ? 'Transfer ownership before leaving, or delete this group.'
              : 'Leave this group at any time.'}
          </p>
        </div>
        <div className="flex gap-2">
          {!isOwner && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => leaveGroup.mutateAsync().then(() => navigate('/'))}
            >
              Leave group
            </Button>
          )}
          {isOwner && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => deleteGroup.mutateAsync().then(() => navigate('/'))}
            >
              Delete group
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
