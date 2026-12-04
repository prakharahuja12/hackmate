import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ChangePasswordInput,
  LoginInput,
  NotificationPrefs,
  SignupInput,
  ThemePref,
  UpdateProfileInput,
} from '@hackmate/shared';
import { apiFetch } from '../../lib/api.js';
import { applyThemePref } from '../../lib/theme.js';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  avatarColor: string;
  bio: string;
  timezone: string;
  skills: string[];
  themePref: ThemePref;
  notificationPrefs: NotificationPrefs;
  lastActiveGroupId: string | null;
}

export const ME_QUERY_KEY = ['me'] as const;

export function useMe() {
  return useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: async () => {
      const data = await apiFetch<{ user: AuthUser }>('/api/v1/me');
      applyThemePref(data.user.themePref);
      return data.user;
    },
    retry: false,
    staleTime: 60_000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) =>
      apiFetch<{ user: AuthUser }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      applyThemePref(data.user.themePref);
      qc.setQueryData(ME_QUERY_KEY, data.user);
    },
  });
}

export function useSignup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SignupInput) =>
      apiFetch<{ user: AuthUser }>('/api/v1/auth/signup', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      applyThemePref(data.user.themePref);
      qc.setQueryData(ME_QUERY_KEY, data.user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<void>('/api/v1/auth/logout', {
        method: 'POST',
      }),
    onSuccess: () => {
      qc.clear();
    },
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProfileInput) =>
      apiFetch<{ user: AuthUser }>('/api/v1/me', {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      applyThemePref(data.user.themePref);
      qc.setQueryData(ME_QUERY_KEY, data.user);
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: ChangePasswordInput) =>
      apiFetch<void>('/api/v1/me/password', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
  });
}
