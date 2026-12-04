import { useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useNavigate } from 'react-router-dom';
import { AVATAR_COLORS } from '@hackmate/shared';
import { X } from 'lucide-react';
import { Button } from '../../components/ui/Button.js';
import { Input } from '../../components/ui/Input.js';
import { ApiClientError } from '../../lib/api.js';
import { useCreateGroup, useJoinGroup } from './queries.js';

export function CreateGroupDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const navigate = useNavigate();
  const createGroup = useCreateGroup();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [emoji, setEmoji] = useState('🚀');
  const [color, setColor] = useState<string>(AVATAR_COLORS[0]);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const { group } = await createGroup.mutateAsync({
        name: name.trim(),
        description: description.trim(),
        emoji: emoji.trim() || '🚀',
        color,
      });
      onOpenChange(false);
      setName('');
      setDescription('');
      navigate(`/g/${group.id}`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create group');
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[92vw] max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-lg space-y-4">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-base font-semibold">Create a group</Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="p-1 rounded-md text-[var(--text-muted)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="flex gap-3">
              <div className="w-20">
                <Input
                  label="Emoji"
                  value={emoji}
                  onChange={(e) => setEmoji(e.target.value)}
                  maxLength={8}
                />
              </div>
              <div className="flex-1">
                <Input
                  label="Group name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Hackathon Crew"
                />
              </div>
            </div>
            <Input
              label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description"
            />
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--text-muted)]">
                Accent colour
              </span>
              <div className="flex flex-wrap gap-2">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-6 h-6 rounded-full cursor-pointer ${
                      color === c ? 'ring-2 ring-offset-2 ring-[var(--accent)]' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createGroup.isPending}>
                {createGroup.isPending ? 'Creating...' : 'Create group'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function JoinGroupDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const navigate = useNavigate();
  const joinGroup = useJoinGroup();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const { group } = await joinGroup.mutateAsync(code.trim());
      onOpenChange(false);
      setCode('');
      navigate(`/g/${group.id}`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Invalid invite code');
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[92vw] max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-lg space-y-4">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-base font-semibold">Join with invite code</Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="p-1 rounded-md text-[var(--text-muted)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>
          <form onSubmit={onSubmit} className="space-y-4">
            <Input
              label="Invite code"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABCD1234"
            />
            {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={joinGroup.isPending}>
                {joinGroup.isPending ? 'Joining...' : 'Join group'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
