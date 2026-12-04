import type { Server } from 'socket.io';
import type { RealtimePayload } from '@hackmate/shared';

let ioInstance: Server | null = null;

export function setSocketServer(io: Server | null) {
  ioInstance = io;
}

export function getSocketServer(): Server | null {
  return ioInstance;
}

export function emitToGroup(groupId: string, payload: RealtimePayload): void {
  if (!ioInstance) return;
  ioInstance.to(`group:${groupId}`).emit(payload.type, payload);
}

export function emitToUser(userId: string, payload: RealtimePayload): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${userId}`).emit(payload.type, payload);
}

export function evictUserFromGroupRoom(userId: string, groupId: string): void {
  if (!ioInstance) return;
  const room = `group:${groupId}`;
  const sockets = ioInstance.sockets.sockets;
  for (const s of sockets.values()) {
    if (s.data.userId === userId) {
      s.leave(room);
    }
  }
}
