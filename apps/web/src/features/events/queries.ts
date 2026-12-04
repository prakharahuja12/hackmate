import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ConflictItem,
  CreateEventInput,
  SubmissionLinkKind,
  UpdateEventInput,
} from '@hackmate/shared';
import { apiFetch } from '../../lib/api.js';

export interface EventItem {
  id: string;
  groupId: string;
  title: string;
  description: string;
  categoryKey: string;
  statusKey: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  timezone: string;
  location: { mode: 'online' | 'offline' | 'hybrid'; text: string; url?: string };
  registrationUrl: string;
  deadlines: Array<{
    id: string;
    kind: 'registration' | 'submission' | 'results' | 'custom';
    at: string;
    label: string;
  }>;
  prize: string;
  teamSizeMin: number | null;
  teamSizeMax: number | null;
  tags: string[];
  pinned: boolean;
  bookmarked: boolean;
  submission: {
    links: Array<{ id: string; kind: SubmissionLinkKind; label: string; url: string }>;
    checklist: Array<{
      id: string;
      text: string;
      done: boolean;
      doneBy: string | null;
      doneAt: string | null;
    }>;
    submittedAt: string | null;
  };
  createdBy: string;
  updatedBy: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface EventFilters {
  from?: string;
  to?: string;
  statusKey?: string;
  categoryKey?: string;
  q?: string;
  bookmarked?: boolean;
  pinned?: boolean;
}

export function useEvents(groupId: string | undefined, filters: EventFilters = {}) {
  const params = new URLSearchParams();
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.statusKey) params.set('statusKey', filters.statusKey);
  if (filters.categoryKey) params.set('categoryKey', filters.categoryKey);
  if (filters.q) params.set('q', filters.q);
  if (filters.bookmarked) params.set('bookmarked', 'true');
  if (filters.pinned) params.set('pinned', 'true');

  const qs = params.toString();
  return useQuery({
    queryKey: ['group', groupId, 'events', filters],
    enabled: Boolean(groupId),
    queryFn: async () => {
      const data = await apiFetch<{ items: EventItem[]; nextCursor: string | null }>(
        `/api/v1/groups/${groupId}/events${qs ? `?${qs}` : ''}`,
      );
      return data.items;
    },
  });
}

export function useEvent(groupId: string | undefined, eventId: string | undefined) {
  return useQuery({
    queryKey: ['group', groupId, 'event', eventId],
    enabled: Boolean(groupId && eventId),
    queryFn: async () => {
      const data = await apiFetch<{ event: EventItem }>(
        `/api/v1/groups/${groupId}/events/${eventId}`,
      );
      return data.event;
    },
  });
}

export function useCreateEvent(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateEventInput) =>
      apiFetch<{ event: EventItem; conflicts: ConflictItem[] }>(
        `/api/v1/groups/${groupId}/events`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'events'] });
    },
  });
}

export function useUpdateEvent(groupId: string, eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateEventInput) =>
      apiFetch<{ event: EventItem; conflicts: ConflictItem[] }>(
        `/api/v1/groups/${groupId}/events/${eventId}`,
        {
          method: 'PATCH',
          body: JSON.stringify(input),
        },
      ),
    onSuccess: (data) => {
      qc.setQueryData(['group', groupId, 'event', eventId], data.event);
      qc.invalidateQueries({ queryKey: ['group', groupId, 'events'] });
    },
  });
}

export function useDeleteEvent(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) =>
      apiFetch<void>(`/api/v1/groups/${groupId}/events/${eventId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'events'] });
    },
  });
}

export function useTogglePin(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) =>
      apiFetch<{ event: EventItem }>(`/api/v1/groups/${groupId}/events/${eventId}/pin`, {
        method: 'POST',
      }),
    onSuccess: (data) => {
      qc.setQueryData(['group', groupId, 'event', data.event.id], data.event);
      qc.invalidateQueries({ queryKey: ['group', groupId, 'events'] });
    },
  });
}

export function useToggleBookmark(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) =>
      apiFetch<{ bookmarked: boolean }>(
        `/api/v1/groups/${groupId}/events/${eventId}/bookmark`,
        { method: 'POST' },
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', groupId, 'events'] });
      qc.invalidateQueries({ queryKey: ['group', groupId, 'event'] });
    },
  });
}

export function useAddSubmissionLink(groupId: string, eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { kind: SubmissionLinkKind; label: string; url: string }) =>
      apiFetch<{ event: EventItem }>(
        `/api/v1/groups/${groupId}/events/${eventId}/submission/links`,
        { method: 'POST', body: JSON.stringify(input) },
      ),
    onSuccess: (data) => {
      qc.setQueryData(['group', groupId, 'event', eventId], data.event);
      qc.invalidateQueries({ queryKey: ['group', groupId, 'events'] });
    },
  });
}

export function useRemoveSubmissionLink(groupId: string, eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (linkId: string) =>
      apiFetch<{ event: EventItem }>(
        `/api/v1/groups/${groupId}/events/${eventId}/submission/links/${linkId}`,
        { method: 'DELETE' },
      ),
    onSuccess: (data) => {
      qc.setQueryData(['group', groupId, 'event', eventId], data.event);
      qc.invalidateQueries({ queryKey: ['group', groupId, 'events'] });
    },
  });
}

export function useToggleChecklistItem(groupId: string, eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, done }: { itemId: string; done: boolean }) =>
      apiFetch<{ event: EventItem }>(
        `/api/v1/groups/${groupId}/events/${eventId}/submission/checklist/${itemId}`,
        { method: 'PATCH', body: JSON.stringify({ done }) },
      ),
    onSuccess: (data) => {
      qc.setQueryData(['group', groupId, 'event', eventId], data.event);
      qc.invalidateQueries({ queryKey: ['group', groupId, 'events'] });
    },
  });
}

export function useAddChecklistItem(groupId: string, eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (text: string) =>
      apiFetch<{ event: EventItem }>(
        `/api/v1/groups/${groupId}/events/${eventId}/submission/checklist`,
        { method: 'POST', body: JSON.stringify({ text }) },
      ),
    onSuccess: (data) => {
      qc.setQueryData(['group', groupId, 'event', eventId], data.event);
      qc.invalidateQueries({ queryKey: ['group', groupId, 'events'] });
    },
  });
}
