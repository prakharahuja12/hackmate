import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import type { RealtimeEventName, RealtimePayload } from '@hackmate/shared';
import { useMe } from '../auth/queries.js';

interface SocketContextValue {
  socket: Socket | null;
  connected: boolean;
  onlineByGroup: Record<string, string[]>;
  noteEditing: Record<string, string[]>; // noteId -> userIds
  joinGroup: (groupId: string) => void;
  leaveGroup: (groupId: string) => void;
  emitNoteEditing: (groupId: string, noteId: string, editing: boolean) => void;
}

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  connected: false,
  onlineByGroup: {},
  noteEditing: {},
  joinGroup: () => {},
  leaveGroup: () => {},
  emitNoteEditing: () => {},
});

export function useSocket() {
  return useContext(SocketContext);
}

const EVENT_QUERY_PREFIXES: Partial<
  Record<RealtimeEventName, (p: RealtimePayload) => unknown[][]>
> = {
  'event:created': (p) => [['group', p.groupId, 'events'], ['dashboard']],
  'event:updated': (p) => [
    ['group', p.groupId, 'events'],
    ['group', p.groupId, 'event', p.entityId],
    ['dashboard'],
  ],
  'event:deleted': (p) => [['group', p.groupId, 'events'], ['dashboard']],
  'event:submission': (p) => [
    ['group', p.groupId, 'events'],
    ['group', p.groupId, 'event', p.entityId],
  ],
  'task:created': (p) => [['group', p.groupId, 'tasks'], ['dashboard']],
  'task:updated': (p) => [['group', p.groupId, 'tasks'], ['dashboard']],
  'task:deleted': (p) => [['group', p.groupId, 'tasks'], ['dashboard']],
  'note:created': (p) => [['group', p.groupId, 'notes']],
  'note:updated': (p) => [['group', p.groupId, 'notes']],
  'note:deleted': (p) => [['group', p.groupId, 'notes']],
  'team:created': (p) => [['group', p.groupId, 'teams']],
  'team:updated': (p) => [['group', p.groupId, 'teams']],
  'team:deleted': (p) => [['group', p.groupId, 'teams']],
  'member:joined': (p) => [['group', p.groupId, 'members'], ['group', p.groupId]],
  'member:left': (p) => [['group', p.groupId, 'members'], ['group', p.groupId]],
  'member:role': (p) => [['group', p.groupId, 'members'], ['group', p.groupId]],
  'group:updated': (p) => [['group', p.groupId], ['groups']],
  'activity:new': (p) => [['group', p.groupId, 'activity']],
  'notification:new': () => [['notifications']],
};

export function SocketProvider({ children }: { children: ReactNode }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [onlineByGroup, setOnlineByGroup] = useState<Record<string, string[]>>({});
  const [noteEditing, setNoteEditing] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!me) {
      return;
    }

    const s = io({
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });
    setSocket(s);

    s.on('connect', () => {
      setConnected(true);
      // Refetch active queries on reconnect
      qc.invalidateQueries({ type: 'active' });
    });

    s.on('disconnect', () => {
      setConnected(false);
    });

    s.on('presence:update', (payload: RealtimePayload) => {
      if (payload.groupId && Array.isArray(payload.meta?.onlineUserIds)) {
        setOnlineByGroup((prev) => ({
          ...prev,
          [payload.groupId!]: payload.meta!.onlineUserIds as string[],
        }));
      }
    });

    s.on('note:editing', (payload: RealtimePayload) => {
      if (!payload.entityId || !payload.actorId) return;
      const noteId = payload.entityId;
      const actorId = payload.actorId;
      const editing = Boolean(payload.meta?.editing);
      setNoteEditing((prev) => {
        const cur = prev[noteId] ?? [];
        const next = editing
          ? Array.from(new Set([...cur, actorId]))
          : cur.filter((id) => id !== actorId);
        return { ...prev, [noteId]: next };
      });
    });

    for (const [eventName, getKeys] of Object.entries(EVENT_QUERY_PREFIXES)) {
      if (!getKeys) continue;
      s.on(eventName, (payload: RealtimePayload) => {
        for (const key of getKeys(payload)) {
          qc.invalidateQueries({ queryKey: key });
        }
      });
    }

    return () => {
      s.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [me, qc]);

  const joinGroup = (groupId: string) => {
    if (!socket) return;
    socket.emit(
      'group:join',
      groupId,
      (res: { ok: boolean; onlineUserIds?: string[] }) => {
        if (res?.ok && res.onlineUserIds) {
          setOnlineByGroup((prev) => ({ ...prev, [groupId]: res.onlineUserIds! }));
        }
      },
    );
  };

  const leaveGroup = (groupId: string) => {
    if (!socket) return;
    socket.emit('group:leave', groupId);
  };

  const emitNoteEditing = (groupId: string, noteId: string, editing: boolean) => {
    if (!socket) return;
    socket.emit('note:editing', { groupId, noteId, editing });
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        onlineByGroup,
        noteEditing,
        joinGroup,
        leaveGroup,
        emitNoteEditing,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}
