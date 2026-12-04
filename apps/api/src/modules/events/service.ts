import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  ARRAY_CAPS,
  canDeleteEntity,
  findConflicts,
  type CreateEventInput,
  type EventFilterInput,
  type GroupRole,
  type SubmissionLinkInput,
  type UpdateEventInput,
} from '@hackmate/shared';
import { Event, EventUserState, Group } from '../../db/models/index.js';
import { scopedFilter, toObjectId } from '../../db/scoped.js';
import { AppError } from '../../middleware/error.js';
import { emitToGroup } from '../../realtime/emit.js';
import { syncEventReminderJobs } from '../../jobs/reminders.js';
import { recordActivity } from '../activity/service.js';

export interface SerializedEvent {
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
  location: { mode: string; text: string; url?: string };
  registrationUrl: string;
  deadlines: Array<{ id: string; kind: string; at: string; label: string }>;
  prize: string;
  teamSizeMin: number | null;
  teamSizeMax: number | null;
  tags: string[];
  pinned: boolean;
  bookmarked: boolean;
  submission: {
    links: Array<{ id: string; kind: string; label: string; url: string }>;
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

export function serializeEvent(
  ev: Record<string, unknown>,
  bookmarked = false,
): SerializedEvent {
  const doc = ev as Record<string, unknown> & {
    _id: { toString(): string };
    groupId: { toString(): string };
    createdBy: { toString(): string };
    updatedBy: { toString(): string };
    startAt: Date;
    endAt: Date;
    createdAt: Date;
    updatedAt: Date;
    deadlines?: Array<{ id: string; kind: string; at: Date; label: string }>;
    submission?: {
      links?: Array<{ id: string; kind: string; label: string; url: string }>;
      checklist?: Array<{
        id: string;
        text: string;
        done: boolean;
        doneBy?: { toString(): string } | null;
        doneAt?: Date | null;
      }>;
      submittedAt?: Date | null;
    };
  };

  return {
    id: doc._id.toString(),
    groupId: doc.groupId.toString(),
    title: doc.title as string,
    description: (doc.description as string) ?? '',
    categoryKey: doc.categoryKey as string,
    statusKey: doc.statusKey as string,
    startAt: doc.startAt.toISOString(),
    endAt: doc.endAt.toISOString(),
    allDay: Boolean(doc.allDay),
    timezone: (doc.timezone as string) ?? 'UTC',
    location: (doc.location as { mode: string; text: string; url?: string }) ?? {
      mode: 'online',
      text: '',
    },
    registrationUrl: (doc.registrationUrl as string) ?? '',
    deadlines: (doc.deadlines ?? []).map((d) => ({
      id: d.id,
      kind: d.kind,
      at: d.at.toISOString(),
      label: d.label,
    })),
    prize: (doc.prize as string) ?? '',
    teamSizeMin: (doc.teamSizeMin as number | null) ?? null,
    teamSizeMax: (doc.teamSizeMax as number | null) ?? null,
    tags: (doc.tags as string[]) ?? [],
    pinned: Boolean(doc.pinned),
    bookmarked,
    submission: {
      links: (doc.submission?.links ?? []).map((l) => ({
        id: l.id,
        kind: l.kind,
        label: l.label,
        url: l.url,
      })),
      checklist: (doc.submission?.checklist ?? []).map((c) => ({
        id: c.id,
        text: c.text,
        done: Boolean(c.done),
        doneBy: c.doneBy ? c.doneBy.toString() : null,
        doneAt: c.doneAt ? c.doneAt.toISOString() : null,
      })),
      submittedAt: doc.submission?.submittedAt
        ? doc.submission.submittedAt.toISOString()
        : null,
    },
    createdBy: doc.createdBy.toString(),
    updatedBy: doc.updatedBy.toString(),
    version: doc.version as number,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function listEvents(
  groupId: string,
  userId: string,
  filters: EventFilterInput,
) {
  const gid = toObjectId(groupId, 'groupId');
  const uid = toObjectId(userId, 'userId');

  const query: Record<string, unknown> = scopedFilter(gid, { deletedAt: null });

  if (filters.from || filters.to) {
    if (filters.from) {
      query.endAt = { $gte: new Date(filters.from) };
    }
    if (filters.to) {
      query.startAt = { $lte: new Date(filters.to) };
    }
  }
  if (filters.statusKey) query.statusKey = filters.statusKey;
  if (filters.categoryKey) query.categoryKey = filters.categoryKey;
  if (filters.pinned !== undefined) query.pinned = filters.pinned;
  if (filters.q) {
    const escaped = filters.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { description: { $regex: escaped, $options: 'i' } },
      { tags: { $regex: escaped, $options: 'i' } },
    ];
  }
  if (filters.bookmarked) {
    const states = await EventUserState.find({
      userId: uid,
      groupId: gid,
      bookmarked: true,
    })
      .select('eventId')
      .lean();
    query._id = { $in: states.map((s) => s.eventId) };
  }
  if (filters.cursor && mongoose.Types.ObjectId.isValid(filters.cursor)) {
    query._id = {
      ...(typeof query._id === 'object' && query._id !== null ? query._id : {}),
      $gt: new mongoose.Types.ObjectId(filters.cursor),
    };
  }

  const limit = filters.limit ?? 50;
  const docs = await Event.find(query)
    .sort({ pinned: -1, startAt: 1, _id: 1 })
    .limit(limit + 1)
    .lean();

  const hasMore = docs.length > limit;
  const page = hasMore ? docs.slice(0, limit) : docs;
  const nextCursor = hasMore ? page[page.length - 1]!._id.toString() : null;

  const eventIds = page.map((d) => d._id);
  const states = await EventUserState.find({
    userId: uid,
    eventId: { $in: eventIds },
    bookmarked: true,
  })
    .select('eventId')
    .lean();
  const bookmarkedSet = new Set(states.map((s) => s.eventId.toString()));

  return {
    items: page.map((d) => serializeEvent(d, bookmarkedSet.has(d._id.toString()))),
    nextCursor,
  };
}

export async function getEvent(groupId: string, eventId: string, userId: string) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');
  const uid = toObjectId(userId, 'userId');

  const ev = await Event.findOne(scopedFilter(gid, { _id: eid, deletedAt: null })).lean();
  if (!ev) {
    throw new AppError(404, 'NOT_FOUND', 'Event not found');
  }
  const state = await EventUserState.findOne({ userId: uid, eventId: eid }).lean();
  return serializeEvent(ev, state?.bookmarked ?? false);
}

export async function checkConflicts(
  groupId: string,
  candidate: {
    startAt: string;
    endAt: string;
    allDay?: boolean;
    timezone?: string;
    excludeId?: string;
    deadlines?: Array<{ id?: string; label?: string; at: string }>;
  },
) {
  const gid = toObjectId(groupId, 'groupId');
  const existing = await Event.find(scopedFilter(gid, { deletedAt: null }))
    .select('title startAt endAt allDay timezone deadlines')
    .lean();

  const formatted = existing.map((e) => ({
    id: e._id.toString(),
    title: e.title,
    groupId,
    startAt: e.startAt,
    endAt: e.endAt,
    allDay: e.allDay,
    timezone: e.timezone,
    deadlines: e.deadlines.map((d) => ({ id: d.id, label: d.label, at: d.at })),
  }));

  return findConflicts(formatted, candidate, {
    deadlineGapMinutes: 120,
    excludeId: candidate.excludeId,
  });
}

export async function createEvent(groupId: string, userId: string, input: CreateEventInput) {
  const gid = toObjectId(groupId, 'groupId');
  const uid = toObjectId(userId, 'userId');

  const group = await Group.findById(gid).select('statuses categories').lean();
  if (!group) throw new AppError(404, 'NOT_FOUND', 'Group not found');

  if (!group.statuses.some((s) => s.key === input.statusKey)) {
    throw new AppError(400, 'INVALID_STATUS', 'Status key does not exist in this group');
  }
  if (!group.categories.some((c) => c.key === input.categoryKey)) {
    throw new AppError(400, 'INVALID_CATEGORY', 'Category key does not exist in this group');
  }

  const conflicts = await checkConflicts(groupId, {
    startAt: input.startAt,
    endAt: input.endAt,
    allDay: input.allDay,
    timezone: input.timezone,
    deadlines: input.deadlines,
  });

  const ev = await Event.create({
    groupId: gid,
    title: input.title,
    description: input.description,
    categoryKey: input.categoryKey,
    statusKey: input.statusKey,
    startAt: new Date(input.startAt),
    endAt: new Date(input.endAt),
    allDay: input.allDay,
    timezone: input.timezone,
    location: input.location,
    registrationUrl: input.registrationUrl ?? '',
    deadlines: input.deadlines.map((d) => ({
      id: d.id,
      kind: d.kind,
      at: new Date(d.at),
      label: d.label,
    })),
    prize: input.prize,
    teamSizeMin: input.teamSizeMin ?? null,
    teamSizeMax: input.teamSizeMax ?? null,
    tags: input.tags,
    pinned: input.pinned,
    createdBy: uid,
    updatedBy: uid,
    version: 1,
  });

  const serialized = serializeEvent(ev.toObject(), false);
  emitToGroup(groupId, {
    type: 'event:created',
    groupId,
    entityId: serialized.id,
    version: serialized.version,
    actorId: userId,
  });
  await recordActivity({
    groupId,
    actorId: userId,
    type: 'event:created',
    entityType: 'event',
    entityId: serialized.id,
    summary: `added event "${serialized.title}"`,
  });
  await syncEventReminderJobs(serialized.id);

  return {
    event: serialized,
    conflicts,
  };
}

export async function updateEvent(
  groupId: string,
  eventId: string,
  userId: string,
  input: UpdateEventInput,
) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');
  const uid = toObjectId(userId, 'userId');

  const updateFields: Record<string, unknown> = { updatedBy: uid };
  if (input.title !== undefined) updateFields.title = input.title;
  if (input.description !== undefined) updateFields.description = input.description;
  if (input.categoryKey !== undefined) updateFields.categoryKey = input.categoryKey;
  if (input.statusKey !== undefined) updateFields.statusKey = input.statusKey;
  if (input.startAt !== undefined) updateFields.startAt = new Date(input.startAt);
  if (input.endAt !== undefined) updateFields.endAt = new Date(input.endAt);
  if (input.allDay !== undefined) updateFields.allDay = input.allDay;
  if (input.timezone !== undefined) updateFields.timezone = input.timezone;
  if (input.location !== undefined) updateFields.location = input.location;
  if (input.registrationUrl !== undefined) updateFields.registrationUrl = input.registrationUrl ?? '';
  if (input.deadlines !== undefined) {
    updateFields.deadlines = input.deadlines.map((d) => ({
      id: d.id,
      kind: d.kind,
      at: new Date(d.at),
      label: d.label,
    }));
  }
  if (input.prize !== undefined) updateFields.prize = input.prize;
  if (input.teamSizeMin !== undefined) updateFields.teamSizeMin = input.teamSizeMin;
  if (input.teamSizeMax !== undefined) updateFields.teamSizeMax = input.teamSizeMax;
  if (input.tags !== undefined) updateFields.tags = input.tags;
  if (input.pinned !== undefined) updateFields.pinned = input.pinned;

  const updated = await Event.findOneAndUpdate(
    scopedFilter(gid, { _id: eid, deletedAt: null, version: input.version }),
    { $set: updateFields, $inc: { version: 1 } },
    { new: true },
  ).lean();

  if (!updated) {
    const current = await Event.findOne(scopedFilter(gid, { _id: eid, deletedAt: null })).lean();
    if (!current) {
      throw new AppError(404, 'NOT_FOUND', 'Event not found');
    }
    throw new AppError(409, 'VERSION_CONFLICT', 'Event was modified by another member', {
      current: serializeEvent(current),
    });
  }

  const state = await EventUserState.findOne({ userId: uid, eventId: eid }).lean();
  const event = serializeEvent(updated, state?.bookmarked ?? false);
  const conflicts = await checkConflicts(groupId, {
    startAt: event.startAt,
    endAt: event.endAt,
    allDay: event.allDay,
    timezone: event.timezone,
    excludeId: event.id,
    deadlines: event.deadlines,
  });

  emitToGroup(groupId, {
    type: 'event:updated',
    groupId,
    entityId: event.id,
    version: event.version,
    actorId: userId,
  });
  await recordActivity({
    groupId,
    actorId: userId,
    type: 'event:updated',
    entityType: 'event',
    entityId: event.id,
    summary: `updated event "${event.title}"`,
  });
  await syncEventReminderJobs(event.id);

  return { event, conflicts };
}

export async function deleteEvent(
  groupId: string,
  eventId: string,
  userId: string,
  role: GroupRole,
) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');
  const ev = await Event.findOne(scopedFilter(gid, { _id: eid, deletedAt: null }));
  if (!ev) {
    throw new AppError(404, 'NOT_FOUND', 'Event not found');
  }
  if (!canDeleteEntity(role, ev.createdBy.toString(), userId)) {
    throw new AppError(403, 'FORBIDDEN', 'Only the creator or an admin can delete this event');
  }
  ev.deletedAt = new Date();
  await ev.save();

  emitToGroup(groupId, {
    type: 'event:deleted',
    groupId,
    entityId: eventId,
    actorId: userId,
  });
  await recordActivity({
    groupId,
    actorId: userId,
    type: 'event:deleted',
    entityType: 'event',
    entityId: eventId,
    summary: `deleted event "${ev.title}"`,
  });
  await syncEventReminderJobs(eventId);
}

export async function togglePin(groupId: string, eventId: string) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');
  const ev = await Event.findOne(scopedFilter(gid, { _id: eid, deletedAt: null }));
  if (!ev) throw new AppError(404, 'NOT_FOUND', 'Event not found');
  ev.pinned = !ev.pinned;
  ev.version += 1;
  await ev.save();
  return serializeEvent(ev.toObject());
}

export async function toggleBookmark(groupId: string, eventId: string, userId: string) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');
  const uid = toObjectId(userId, 'userId');

  const ev = await Event.findOne(scopedFilter(gid, { _id: eid, deletedAt: null }))
    .select('_id')
    .lean();
  if (!ev) throw new AppError(404, 'NOT_FOUND', 'Event not found');

  const existing = await EventUserState.findOne({ userId: uid, eventId: eid });
  if (existing) {
    existing.bookmarked = !existing.bookmarked;
    await existing.save();
    return { bookmarked: existing.bookmarked };
  }
  await EventUserState.create({ userId: uid, eventId: eid, groupId: gid, bookmarked: true });
  return { bookmarked: true };
}

export async function addSubmissionLink(
  groupId: string,
  eventId: string,
  input: Omit<SubmissionLinkInput, 'id'>,
) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');
  const ev = await Event.findOne(scopedFilter(gid, { _id: eid, deletedAt: null }));
  if (!ev) throw new AppError(404, 'NOT_FOUND', 'Event not found');

  const links = ev.submission?.links ?? [];
  if (links.length >= ARRAY_CAPS.SUBMISSION_LINKS) {
    throw new AppError(400, 'VALIDATION', 'Maximum 10 submission links allowed');
  }

  const link = {
    id: `lnk_${crypto.randomBytes(4).toString('hex')}`,
    kind: input.kind,
    label: input.label,
    url: input.url,
  };

  const updated = await Event.findOneAndUpdate(
    scopedFilter(gid, { _id: eid, deletedAt: null }),
    { $push: { 'submission.links': link } },
    { new: true },
  ).lean();

  if (!updated) throw new AppError(404, 'NOT_FOUND', 'Event not found');
  return serializeEvent(updated);
}

export async function removeSubmissionLink(
  groupId: string,
  eventId: string,
  linkId: string,
) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');
  const updated = await Event.findOneAndUpdate(
    scopedFilter(gid, { _id: eid, deletedAt: null }),
    { $pull: { 'submission.links': { id: linkId } } },
    { new: true },
  ).lean();

  if (!updated) throw new AppError(404, 'NOT_FOUND', 'Event not found');
  return serializeEvent(updated);
}

export async function addChecklistItem(groupId: string, eventId: string, text: string) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');
  const ev = await Event.findOne(scopedFilter(gid, { _id: eid, deletedAt: null }))
    .select('submission.checklist')
    .lean();
  if (!ev) throw new AppError(404, 'NOT_FOUND', 'Event not found');
  if ((ev.submission?.checklist?.length ?? 0) >= ARRAY_CAPS.CHECKLIST) {
    throw new AppError(400, 'VALIDATION', 'Maximum 30 checklist items allowed');
  }

  const item = {
    id: `chk_${crypto.randomBytes(4).toString('hex')}`,
    text,
    done: false,
    doneBy: null,
    doneAt: null,
  };

  const updated = await Event.findOneAndUpdate(
    scopedFilter(gid, { _id: eid, deletedAt: null }),
    { $push: { 'submission.checklist': item } },
    { new: true },
  ).lean();

  if (!updated) throw new AppError(404, 'NOT_FOUND', 'Event not found');
  return serializeEvent(updated);
}

export async function toggleChecklistItem(
  groupId: string,
  eventId: string,
  itemId: string,
  userId: string,
  done: boolean,
) {
  const gid = toObjectId(groupId, 'groupId');
  const eid = toObjectId(eventId, 'eventId');
  const uid = toObjectId(userId, 'userId');

  // Targeted atomic update via arrayFilters — never requires event version (D13)
  const updated = await Event.findOneAndUpdate(
    scopedFilter(gid, { _id: eid, deletedAt: null, 'submission.checklist.id': itemId }),
    {
      $set: {
        'submission.checklist.$[elem].done': done,
        'submission.checklist.$[elem].doneBy': done ? uid : null,
        'submission.checklist.$[elem].doneAt': done ? new Date() : null,
      },
    },
    {
      arrayFilters: [{ 'elem.id': itemId }],
      new: true,
    },
  ).lean();

  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Event or checklist item not found');
  }
  return serializeEvent(updated);
}
