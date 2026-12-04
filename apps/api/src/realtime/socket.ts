import type http from 'node:http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { getEnv } from '../config/env.js';

function parseCookieHeader(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}
import { Membership } from '../db/models/index.js';
import { ACCESS_COOKIE_NAME, type AccessTokenPayload } from '../middleware/auth.js';
import { registerEvictHook } from '../modules/groups/service.js';
import { evictUserFromGroupRoom, setSocketServer } from './emit.js';

const groupPresence = new Map<string, Map<string, Set<string>>>();

function addPresence(groupId: string, userId: string, socketId: string) {
  let gMap = groupPresence.get(groupId);
  if (!gMap) {
    gMap = new Map();
    groupPresence.set(groupId, gMap);
  }
  let sSet = gMap.get(userId);
  if (!sSet) {
    sSet = new Set();
    gMap.set(userId, sSet);
  }
  sSet.add(socketId);
}

function removePresence(groupId: string, userId: string, socketId: string) {
  const gMap = groupPresence.get(groupId);
  if (!gMap) return;
  const sSet = gMap.get(userId);
  if (!sSet) return;
  sSet.delete(socketId);
  if (sSet.size === 0) gMap.delete(userId);
  if (gMap.size === 0) groupPresence.delete(groupId);
}

export function getOnlineUserIds(groupId: string): string[] {
  const gMap = groupPresence.get(groupId);
  return gMap ? Array.from(gMap.keys()) : [];
}

export function initSocketServer(httpServer: http.Server): Server {
  const env = getEnv();
  const io = new Server(httpServer, {
    cors:
      env.NODE_ENV === 'development'
        ? { origin: env.APP_ORIGIN, credentials: true }
        : undefined,
  });

  io.use((socket, next) => {
    const rawCookie = socket.handshake.headers.cookie;
    if (!rawCookie) {
      next(new Error('UNAUTHENTICATED'));
      return;
    }
    const parsed = parseCookieHeader(rawCookie);
    const token = parsed[ACCESS_COOKIE_NAME];
    if (!token) {
      next(new Error('UNAUTHENTICATED'));
      return;
    }
    try {
      const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
      if (!payload.sub) {
        next(new Error('UNAUTHENTICATED'));
        return;
      }
      socket.data.userId = payload.sub;
      next();
    } catch {
      next(new Error('UNAUTHENTICATED'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    const joinedGroups = new Set<string>();
    socket.join(`user:${userId}`);

    socket.on(
      'group:join',
      async (groupId: string, ack?: (res: { ok: boolean; onlineUserIds?: string[] }) => void) => {
        if (!groupId || !mongoose.Types.ObjectId.isValid(groupId)) {
          ack?.({ ok: false });
          return;
        }
        const membership = await Membership.findOne({
          groupId: new mongoose.Types.ObjectId(groupId),
          userId: new mongoose.Types.ObjectId(userId),
        }).lean();

        if (!membership) {
          ack?.({ ok: false });
          return;
        }

        const room = `group:${groupId}`;
        socket.join(room);
        joinedGroups.add(groupId);
        addPresence(groupId, userId, socket.id);

        const onlineUserIds = getOnlineUserIds(groupId);
        io.to(room).emit('presence:update', {
          type: 'presence:update',
          groupId,
          meta: { onlineUserIds },
        });
        ack?.({ ok: true, onlineUserIds });
      },
    );

    socket.on('group:leave', (groupId: string) => {
      const room = `group:${groupId}`;
      socket.leave(room);
      joinedGroups.delete(groupId);
      removePresence(groupId, userId, socket.id);
      io.to(room).emit('presence:update', {
        type: 'presence:update',
        groupId,
        meta: { onlineUserIds: getOnlineUserIds(groupId) },
      });
    });

    socket.on(
      'note:editing',
      (payload: { groupId: string; noteId: string; editing: boolean }) => {
        if (!payload?.groupId || !joinedGroups.has(payload.groupId)) return;
        socket.to(`group:${payload.groupId}`).emit('note:editing', {
          type: 'note:editing',
          groupId: payload.groupId,
          entityId: payload.noteId,
          actorId: userId,
          meta: { editing: payload.editing },
        });
      },
    );

    socket.on('disconnect', () => {
      for (const gid of joinedGroups) {
        removePresence(gid, userId, socket.id);
        io.to(`group:${gid}`).emit('presence:update', {
          type: 'presence:update',
          groupId: gid,
          meta: { onlineUserIds: getOnlineUserIds(gid) },
        });
      }
      joinedGroups.clear();
    });
  });

  setSocketServer(io);
  registerEvictHook(evictUserFromGroupRoom);
  return io;
}
