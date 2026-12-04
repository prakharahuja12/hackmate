export const REALTIME_EVENTS = [
  'event:created',
  'event:updated',
  'event:deleted',
  'event:submission',
  'task:created',
  'task:updated',
  'task:deleted',
  'note:created',
  'note:updated',
  'note:deleted',
  'team:created',
  'team:updated',
  'team:deleted',
  'member:joined',
  'member:left',
  'member:role',
  'group:updated',
  'activity:new',
  'presence:update',
  'note:editing',
  'notification:new',
] as const;

export type RealtimeEventName = (typeof REALTIME_EVENTS)[number];

export interface RealtimePayload {
  type: RealtimeEventName;
  groupId?: string;
  entityId?: string;
  version?: number;
  actorId?: string;
  meta?: Record<string, unknown>;
}
