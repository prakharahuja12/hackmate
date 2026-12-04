---
name: realtime-sync
description: Socket.IO realtime collaboration rules for HackMate: rooms, authorization, emit-after-commit, event payloads, client cache patching, reconnect recovery, presence and note-editing indicators, and optimistic-concurrency conflicts. Use whenever you add or change a mutation, socket event, presence feature, or anything that should update other users live.
---
# Realtime sync
Verify Socket.IO server and client are the same major and read the docs for rooms/auth middleware before coding.

## Server
- Rooms: `group:{groupId}` and `user:{userId}`. Join happens after membership lookup, never from client-claimed ids.
- Emit helper `emitToGroup(groupId, type, payload)` is called by the service AFTER the DB write resolves. Never emit inside a failed or uncommitted path.
- Payload is small and typed from `packages/shared/realtime.ts`: `{ type, groupId, entityId, version, actorId, patch? }`. No sensitive fields (no emails, hashes).
- The mutating client's own socket is excluded or deduped by `version`.
- Membership change → evict from room; role change → emit `member:role`.
- Single instance at launch. Document (do not build) the Mongo adapter path in DECISIONS.md.

## Client
- One socket provider after auth; join the active group room on switch, leave the previous one.
- Event → query-cache update through the single `eventKeyMap` table. Prefer `setQueryData` for events with `patch`; otherwise invalidate.
- Ignore incoming payload with `version <= cached.version`.
- On `reconnect`: refetch active queries (never assume no events were missed).
- Presence: ephemeral, in memory on server, heartbeat 25 s, expires on disconnect.

## Conflicts
Edits send `version`; server updates with filter `{ _id, groupId, version }` and `$inc: { version: 1 }`. Zero matched → 409 with current doc. UI shows who changed it and offers "reload theirs" or "apply mine on top" (re-send with the new version).

## Required tests
Two-context Playwright (A edits, B sees ≤ 1 s); offline/online reconciliation; removed member stops receiving events; non-member join rejected; stale version → 409.
