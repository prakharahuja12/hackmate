import mongoose from 'mongoose';
import { PAGINATION } from '@hackmate/shared';
import { Activity, User } from '../../db/models/index.js';
import { scopedFilter, toObjectId } from '../../db/scoped.js';
import { emitToGroup } from '../../realtime/emit.js';

export async function recordActivity(input: {
  groupId: string;
  actorId: string;
  type: string;
  entityType: string;
  entityId: string;
  summary: string;
}) {
  const gid = toObjectId(input.groupId, 'groupId');
  const aid = toObjectId(input.actorId, 'actorId');
  const eid = toObjectId(input.entityId, 'entityId');

  const doc = await Activity.create({
    groupId: gid,
    actorId: aid,
    type: input.type,
    entityType: input.entityType,
    entityId: eid,
    summary: input.summary,
  });

  emitToGroup(input.groupId, {
    type: 'activity:new',
    groupId: input.groupId,
    entityId: doc._id.toString(),
    actorId: input.actorId,
  });

  return doc;
}

export async function listActivity(
  groupId: string,
  options: { entityType?: string; cursor?: string; limit?: number },
) {
  const gid = toObjectId(groupId, 'groupId');
  const query: Record<string, unknown> = scopedFilter(gid);
  if (options.entityType) query.entityType = options.entityType;
  if (options.cursor && mongoose.Types.ObjectId.isValid(options.cursor)) {
    query._id = { $lt: new mongoose.Types.ObjectId(options.cursor) };
  }

  const limit = Math.min(options.limit ?? PAGINATION.DEFAULT_LIMIT, PAGINATION.MAX_LIMIT);
  const docs = await Activity.find(query)
    .sort({ _id: -1 })
    .limit(limit + 1)
    .lean();

  const hasMore = docs.length > limit;
  const page = hasMore ? docs.slice(0, limit) : docs;
  const nextCursor = hasMore ? page[page.length - 1]!._id.toString() : null;

  const actorIds = Array.from(new Set(page.map((d) => d.actorId.toString())));
  const users = await User.find({ _id: { $in: actorIds } })
    .select('displayName avatarColor')
    .lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  return {
    items: page.map((d) => {
      const actor = userMap.get(d.actorId.toString());
      return {
        id: d._id.toString(),
        groupId: d.groupId.toString(),
        actorId: d.actorId.toString(),
        actorName: actor?.displayName ?? 'Former member',
        actorColor: actor?.avatarColor ?? '#64748b',
        type: d.type,
        entityType: d.entityType,
        entityId: d.entityId.toString(),
        summary: d.summary,
        createdAt: d.createdAt.toISOString(),
      };
    }),
    nextCursor,
  };
}
