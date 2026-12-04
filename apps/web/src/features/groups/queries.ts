import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateGroupInput,
  CreateInviteInput,
  GroupCategory,
  GroupRole,
  GroupStatus,
  UpdateGroupInput,
} from '@hackmate/shared';
import { apiFetch } from '../../lib/api.js';

export interface GroupSummary {
  id: string;
  name: string;
  description: string;
  emoji: string;
  color: string;
  ownerId: string;
  statuses: GroupStatus[];
  categories: GroupCategory[];
  reminderOffsets: number[];
  memberCount: number;
  myRole?: GroupRole;
  muted?: boolean;
}

export interface GroupMember {
  userId: string;
  displayName: string;
  avatarColor: string;
  bio: string;
  skills: string[];
  timezone: string;
  role: GroupRole;
  joinedAt: string;
}

export interface GroupInvite {
  id: string;
  code: string;
  expiresAt: string | null;
  maxUses: number | null;
  useCount: number;
  createdAt: string;
}

export function useGroups() {
  return useQuery({
    queryKey: ['groups'],
    queryFn: async () => {
      const data = await apiFetch<{ groups: GroupSummary[] }>('/api/v1/groups');
      return data.groups;
    },
  });
}

export function useGroup(groupId: string | undefined) {
  return useQuery({
    queryKey: ['group', groupId],
    enabled: Boolean(groupId),
    queryFn: async () => {
      const data = await apiFetch<{ group: GroupSummary }>(`/api/v1/groups/${groupId}`);
      return data.group;
    },
    retry: false,
  });
}

export function useCreateGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateGroupInput) =>
      apiFetch<{ group: GroupSummary }>('/api/v1/groups', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export function useJoinGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      apiFetch<{ group: GroupSummary; alreadyMember: boolean }>('/api/v1/groups/join', {
        method: 'POST',
        body: JSON.stringify({ code }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export function useUpdateGroup(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateGroupInput) =>
      apiFetch<{ group: GroupSummary }>(`/api/v1/groups/${groupId}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['groups'] });
      qc.invalidateQueries({ queryKey: ['group', groupId] });
    },
  });
}

export function useDeleteGroup(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<void>(`/api/v1/groups/${groupId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export function useMembers(groupId: string | undefined) {
  return useQuery({
    queryKey: ['group', groupId, 'members'],
    enabled: Boolean(groupId),
    queryFn: async () => {
      const data = await apiFetch<{ members: GroupMember[] }>(
        `/api/v1/groups/${groupId}/members`,
      );
      return data.members;
    },
  });
}

export function useUpdateMemberRole(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: GroupRole }) =>
      apiFetch<{ userId: string; role: GroupRole }>(
        `/api/v1/groups/${groupId}/members/${userId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ role }),
        },
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'members'] });
    },
  });
}

export function useRemoveMember(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      apiFetch<void>(`/api/v1/groups/${groupId}/members/${userId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'members'] });
      qc.invalidateQueries({ queryKey: ['group', groupId] });
    },
  });
}

export function useLeaveGroup(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<void>(`/api/v1/groups/${groupId}/leave`, {
        method: 'POST',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export function useTransferOwnership(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (newOwnerId: string) =>
      apiFetch<{ ownerId: string }>(`/api/v1/groups/${groupId}/transfer-ownership`, {
        method: 'POST',
        body: JSON.stringify({ newOwnerId }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId] });
      qc.invalidateQueries({ queryKey: ['group', groupId, 'members'] });
    },
  });
}

export function useInvites(groupId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['group', groupId, 'invites'],
    enabled: Boolean(groupId) && enabled,
    queryFn: async () => {
      const data = await apiFetch<{ invites: GroupInvite[] }>(
        `/api/v1/groups/${groupId}/invites`,
      );
      return data.invites;
    },
  });
}

export function useCreateInvite(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateInviteInput) =>
      apiFetch<{ invite: GroupInvite }>(`/api/v1/groups/${groupId}/invites`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'invites'] });
    },
  });
}

export function useRevokeInvite(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: string) =>
      apiFetch<void>(`/api/v1/groups/${groupId}/invites/${inviteId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'invites'] });
    },
  });
}

export function useInvitePreview(code: string | undefined) {
  return useQuery({
    queryKey: ['invite', code],
    enabled: Boolean(code),
    queryFn: () =>
      apiFetch<{
        code: string;
        group: { name: string; emoji: string; color: string; memberCount: number };
      }>(`/api/v1/invites/${code}`),
    retry: false,
  });
}
