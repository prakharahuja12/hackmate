export const GROUP_ROLES = ['owner', 'admin', 'member'] as const;
export type GroupRole = (typeof GROUP_ROLES)[number];

export type PermissionAction =
  | 'group:view'
  | 'content:write'
  | 'content:delete_own'
  | 'content:delete_any'
  | 'group:manage_settings'
  | 'group:manage_invites'
  | 'group:manage_statuses'
  | 'group:manage_members'
  | 'group:manage_admins'
  | 'group:transfer_ownership'
  | 'group:delete'
  | 'group:leave';

export const ROLE_PERMISSIONS: Record<GroupRole, readonly PermissionAction[]> = {
  member: ['group:view', 'content:write', 'content:delete_own', 'group:leave'],
  admin: [
    'group:view',
    'content:write',
    'content:delete_own',
    'content:delete_any',
    'group:manage_settings',
    'group:manage_invites',
    'group:manage_statuses',
    'group:manage_members',
    'group:leave',
  ],
  owner: [
    'group:view',
    'content:write',
    'content:delete_own',
    'content:delete_any',
    'group:manage_settings',
    'group:manage_invites',
    'group:manage_statuses',
    'group:manage_members',
    'group:manage_admins',
    'group:transfer_ownership',
    'group:delete',
  ],
};

export function hasPermission(role: GroupRole, action: PermissionAction): boolean {
  return ROLE_PERMISSIONS[role].includes(action);
}

export function canDeleteEntity(
  role: GroupRole,
  creatorId: string,
  currentUserId: string,
): boolean {
  if (hasPermission(role, 'content:delete_any')) return true;
  if (hasPermission(role, 'content:delete_own') && creatorId === currentUserId) return true;
  return false;
}
