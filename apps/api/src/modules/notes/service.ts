import mongoose from 'mongoose';
import {
  canDeleteEntity,
  PAGINATION,
  type CreateNoteInput,
  type GroupRole,
  type NoteFilterInput,
  type UpdateNoteInput,
} from '@hackmate/shared';
import { Event, Note } from '../../db/models/index.js';
import { scopedFilter, toObjectId } from '../../db/scoped.js';
import { AppError } from '../../middleware/error.js';
import { emitToGroup } from '../../realtime/emit.js';
import { recordActivity } from '../activity/service.js';

export function serializeNote(doc: Record<string, unknown>) {
  const n = doc as Record<string, unknown> & {
    _id: { toString(): string };
    groupId: { toString(): string };
    eventId?: { toString(): string } | null;
    createdBy: { toString(): string };
    updatedBy: { toString(): string };
    createdAt: Date;
    updatedAt: Date;
  };
  return {
    id: n._id.toString(),
    groupId: n.groupId.toString(),
    eventId: n.eventId ? n.eventId.toString() : null,
    title: n.title as string,
    content: (n.content as Record<string, unknown>) ?? { type: 'doc', content: [] },
    plainText: (n.plainText as string) ?? '',
    pinned: Boolean(n.pinned),
    createdBy: n.createdBy.toString(),
    updatedBy: n.updatedBy.toString(),
    version: n.version as number,
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
  };
}

export async function listNotes(groupId: string, filters: NoteFilterInput) {
  const gid = toObjectId(groupId, 'groupId');
  const query: Record<string, unknown> = scopedFilter(gid);

  if (filters.eventId) query.eventId = toObjectId(filters.eventId, 'eventId');
  if (filters.pinned !== undefined) query.pinned = filters.pinned;
  if (filters.q) {
    const escaped = filters.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { plainText: { $regex: escaped, $options: 'i' } },
    ];
  }
  if (filters.cursor && mongoose.Types.ObjectId.isValid(filters.cursor)) {
    query._id = { $lt: new mongoose.Types.ObjectId(filters.cursor) };
  }

  const limit = Math.min(filters.limit ?? PAGINATION.DEFAULT_LIMIT, PAGINATION.MAX_LIMIT);
  const docs = await Note.find(query)
    .sort({ pinned: -1, updatedAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();

  const hasMore = docs.length > limit;
  const page = hasMore ? docs.slice(0, limit) : docs;
  const nextCursor = hasMore ? page[page.length - 1]!._id.toString() : null;

  return {
    items: page.map((d) => serializeNote(d)),
    nextCursor,
  };
}

export async function createNote(groupId: string, userId: string, input: CreateNoteInput) {
  const gid = toObjectId(groupId, 'groupId');
  const uid = toObjectId(userId, 'userId');

  if (input.eventId) {
    const eid = toObjectId(input.eventId, 'eventId');
    const exists = await Event.exists(scopedFilter(gid, { _id: eid, deletedAt: null }));
    if (!exists) {
      throw new AppError(400, 'INVALID_EVENT', 'Linked event does not exist in this group');
    }
  }

  const doc = await Note.create({
    groupId: gid,
    eventId: input.eventId ? toObjectId(input.eventId, 'eventId') : null,
    title: input.title,
    content: input.content,
    plainText: input.plainText,
    pinned: input.pinned,
    createdBy: uid,
    updatedBy: uid,
    version: 1,
  });

  const note = serializeNote(doc.toObject());
  emitToGroup(groupId, {
    type: 'note:created',
    groupId,
    entityId: note.id,
    version: note.version,
    actorId: userId,
  });
  await recordActivity({
    groupId,
    actorId: userId,
    type: 'note:created',
    entityType: 'note',
    entityId: note.id,
    summary: `created note "${note.title}"`,
  });

  return note;
}

export async function updateNote(
  groupId: string,
  noteId: string,
  userId: string,
  input: UpdateNoteInput,
) {
  const gid = toObjectId(groupId, 'groupId');
  const nid = toObjectId(noteId, 'noteId');
  const uid = toObjectId(userId, 'userId');

  if (input.eventId) {
    const eid = toObjectId(input.eventId, 'eventId');
    const exists = await Event.exists(scopedFilter(gid, { _id: eid, deletedAt: null }));
    if (!exists) {
      throw new AppError(400, 'INVALID_EVENT', 'Linked event does not exist in this group');
    }
  }

  const updateFields: Record<string, unknown> = { updatedBy: uid };
  if (input.title !== undefined) updateFields.title = input.title;
  if (input.content !== undefined) updateFields.content = input.content;
  if (input.plainText !== undefined) updateFields.plainText = input.plainText;
  if (input.pinned !== undefined) updateFields.pinned = input.pinned;
  if (input.eventId !== undefined) {
    updateFields.eventId = input.eventId ? toObjectId(input.eventId, 'eventId') : null;
  }

  const updated = await Note.findOneAndUpdate(
    scopedFilter(gid, { _id: nid, version: input.version }),
    { $set: updateFields, $inc: { version: 1 } },
    { new: true },
  ).lean();

  if (!updated) {
    const current = await Note.findOne(scopedFilter(gid, { _id: nid })).lean();
    if (!current) throw new AppError(404, 'NOT_FOUND', 'Note not found');
    throw new AppError(409, 'VERSION_CONFLICT', 'Note was modified by another member', {
      current: serializeNote(current),
    });
  }

  const note = serializeNote(updated);
  emitToGroup(groupId, {
    type: 'note:updated',
    groupId,
    entityId: note.id,
    version: note.version,
    actorId: userId,
  });
  await recordActivity({
    groupId,
    actorId: userId,
    type: 'note:updated',
    entityType: 'note',
    entityId: note.id,
    summary: `updated note "${note.title}"`,
  });

  return note;
}

export async function deleteNote(
  groupId: string,
  noteId: string,
  userId: string,
  role: GroupRole,
) {
  const gid = toObjectId(groupId, 'groupId');
  const nid = toObjectId(noteId, 'noteId');
  const doc = await Note.findOne(scopedFilter(gid, { _id: nid }));
  if (!doc) throw new AppError(404, 'NOT_FOUND', 'Note not found');
  if (!canDeleteEntity(role, doc.createdBy.toString(), userId)) {
    throw new AppError(403, 'FORBIDDEN', 'Only the creator or an admin can delete this note');
  }

  await Note.deleteOne(scopedFilter(gid, { _id: nid }));
  emitToGroup(groupId, {
    type: 'note:deleted',
    groupId,
    entityId: noteId,
    actorId: userId,
  });
  await recordActivity({
    groupId,
    actorId: userId,
    type: 'note:deleted',
    entityType: 'note',
    entityId: noteId,
    summary: `deleted note "${doc.title}"`,
  });
}
