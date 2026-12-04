import mongoose from 'mongoose';
import {
  canDeleteEntity,
  PAGINATION,
  type CreateTaskInput,
  type GroupRole,
  type TaskFilterInput,
  type UpdateTaskInput,
} from '@hackmate/shared';
import { Event, Membership, Task } from '../../db/models/index.js';
import { scopedFilter, toObjectId } from '../../db/scoped.js';
import { AppError } from '../../middleware/error.js';
import { emitToGroup } from '../../realtime/emit.js';
import { recordActivity } from '../activity/service.js';

export function serializeTask(doc: Record<string, unknown>) {
  const t = doc as Record<string, unknown> & {
    _id: { toString(): string };
    groupId: { toString(): string };
    eventId?: { toString(): string } | null;
    assigneeIds?: Array<{ toString(): string }>;
    dueAt?: Date | null;
    createdBy: { toString(): string };
    createdAt: Date;
    updatedAt: Date;
  };
  return {
    id: t._id.toString(),
    groupId: t.groupId.toString(),
    eventId: t.eventId ? t.eventId.toString() : null,
    title: t.title as string,
    description: (t.description as string) ?? '',
    assigneeIds: (t.assigneeIds ?? []).map((id) => id.toString()),
    dueAt: t.dueAt ? t.dueAt.toISOString() : null,
    status: t.status as 'todo' | 'doing' | 'done',
    checklist: (t.checklist as Array<{ id: string; text: string; done: boolean }>) ?? [],
    createdBy: t.createdBy.toString(),
    version: t.version as number,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

async function validateAssigneesAndEvent(
  groupId: mongoose.Types.ObjectId,
  assigneeIds?: string[],
  eventId?: string | null,
) {
  if (assigneeIds && assigneeIds.length > 0) {
    const objIds = assigneeIds.map((id) => toObjectId(id, 'assigneeId'));
    const count = await Membership.countDocuments({
      groupId,
      userId: { $in: objIds },
    });
    if (count !== new Set(assigneeIds).size) {
      throw new AppError(400, 'INVALID_ASSIGNEE', 'All assignees must be members of this group');
    }
  }
  if (eventId) {
    const eid = toObjectId(eventId, 'eventId');
    const exists = await Event.exists(scopedFilter(groupId, { _id: eid, deletedAt: null }));
    if (!exists) {
      throw new AppError(400, 'INVALID_EVENT', 'Linked event does not exist in this group');
    }
  }
}

export async function listTasks(groupId: string, userId: string, filters: TaskFilterInput) {
  const gid = toObjectId(groupId, 'groupId');
  const uid = toObjectId(userId, 'userId');
  const query: Record<string, unknown> = scopedFilter(gid);

  if (filters.status) query.status = filters.status;
  if (filters.eventId) query.eventId = toObjectId(filters.eventId, 'eventId');
  if (filters.mine) query.assigneeIds = uid;
  if (filters.overdue) {
    query.dueAt = { $lt: new Date() };
    query.status = { $ne: 'done' };
  }
  if (filters.cursor && mongoose.Types.ObjectId.isValid(filters.cursor)) {
    query._id = { $gt: new mongoose.Types.ObjectId(filters.cursor) };
  }

  const limit = Math.min(filters.limit ?? PAGINATION.DEFAULT_LIMIT, PAGINATION.MAX_LIMIT);
  const docs = await Task.find(query)
    .sort({ status: 1, dueAt: 1, _id: 1 })
    .limit(limit + 1)
    .lean();

  const hasMore = docs.length > limit;
  const page = hasMore ? docs.slice(0, limit) : docs;
  const nextCursor = hasMore ? page[page.length - 1]!._id.toString() : null;

  return {
    items: page.map((d) => serializeTask(d)),
    nextCursor,
  };
}

export async function createTask(groupId: string, userId: string, input: CreateTaskInput) {
  const gid = toObjectId(groupId, 'groupId');
  const uid = toObjectId(userId, 'userId');
  await validateAssigneesAndEvent(gid, input.assigneeIds, input.eventId);

  const doc = await Task.create({
    groupId: gid,
    eventId: input.eventId ? toObjectId(input.eventId, 'eventId') : null,
    title: input.title,
    description: input.description,
    assigneeIds: input.assigneeIds.map((id) => toObjectId(id, 'assigneeId')),
    dueAt: input.dueAt ? new Date(input.dueAt) : null,
    status: input.status,
    checklist: input.checklist,
    createdBy: uid,
    version: 1,
  });

  const task = serializeTask(doc.toObject());
  emitToGroup(groupId, {
    type: 'task:created',
    groupId,
    entityId: task.id,
    version: task.version,
    actorId: userId,
  });
  await recordActivity({
    groupId,
    actorId: userId,
    type: 'task:created',
    entityType: 'task',
    entityId: task.id,
    summary: `created task "${task.title}"`,
  });

  return task;
}

export async function updateTask(
  groupId: string,
  taskId: string,
  userId: string,
  input: UpdateTaskInput,
) {
  const gid = toObjectId(groupId, 'groupId');
  const tid = toObjectId(taskId, 'taskId');
  await validateAssigneesAndEvent(gid, input.assigneeIds, input.eventId);

  const updateFields: Record<string, unknown> = {};
  if (input.title !== undefined) updateFields.title = input.title;
  if (input.description !== undefined) updateFields.description = input.description;
  if (input.eventId !== undefined) {
    updateFields.eventId = input.eventId ? toObjectId(input.eventId, 'eventId') : null;
  }
  if (input.assigneeIds !== undefined) {
    updateFields.assigneeIds = input.assigneeIds.map((id) => toObjectId(id, 'assigneeId'));
  }
  if (input.dueAt !== undefined) {
    updateFields.dueAt = input.dueAt ? new Date(input.dueAt) : null;
  }
  if (input.status !== undefined) updateFields.status = input.status;
  if (input.checklist !== undefined) updateFields.checklist = input.checklist;

  const updated = await Task.findOneAndUpdate(
    scopedFilter(gid, { _id: tid, version: input.version }),
    { $set: updateFields, $inc: { version: 1 } },
    { new: true },
  ).lean();

  if (!updated) {
    const current = await Task.findOne(scopedFilter(gid, { _id: tid })).lean();
    if (!current) throw new AppError(404, 'NOT_FOUND', 'Task not found');
    throw new AppError(409, 'VERSION_CONFLICT', 'Task was modified by another member', {
      current: serializeTask(current),
    });
  }

  const task = serializeTask(updated);
  emitToGroup(groupId, {
    type: 'task:updated',
    groupId,
    entityId: task.id,
    version: task.version,
    actorId: userId,
  });
  await recordActivity({
    groupId,
    actorId: userId,
    type: 'task:updated',
    entityType: 'task',
    entityId: task.id,
    summary: `updated task "${task.title}"`,
  });

  return task;
}

export async function deleteTask(
  groupId: string,
  taskId: string,
  userId: string,
  role: GroupRole,
) {
  const gid = toObjectId(groupId, 'groupId');
  const tid = toObjectId(taskId, 'taskId');
  const doc = await Task.findOne(scopedFilter(gid, { _id: tid }));
  if (!doc) throw new AppError(404, 'NOT_FOUND', 'Task not found');
  if (!canDeleteEntity(role, doc.createdBy.toString(), userId)) {
    throw new AppError(403, 'FORBIDDEN', 'Only the creator or an admin can delete this task');
  }

  await Task.deleteOne(scopedFilter(gid, { _id: tid }));
  emitToGroup(groupId, {
    type: 'task:deleted',
    groupId,
    entityId: taskId,
    actorId: userId,
  });
  await recordActivity({
    groupId,
    actorId: userId,
    type: 'task:deleted',
    entityType: 'task',
    entityId: taskId,
    summary: `deleted task "${doc.title}"`,
  });
}
