import crypto from 'node:crypto';
import type {
  CreateGroupInput,
  GroupRole,
  UpdateGroupCategoriesInput,
  UpdateGroupInput,
  UpdateGroupStatusesInput,
} from '@hackmate/shared';
import {
  Event,
  Group,
  Invite,
  Membership,
  Task,
  Team,
  TeamMember,
  User,
} from '../../db/models/index.js';
import { scopedFilter, toObjectId } from '../../db/scoped.js';
import { AppError } from '../../middleware/error.js';

export type EvictHook = (userId: string, groupId: string) => void;
let evictFromGroupRoomsHook: EvictHook = () => {};

export function registerEvictHook(hook: EvictHook) {
  evictFromGroupRoomsHook = hook;
}

export function serializeGroup(
  g: InstanceType<typeof Group> | Record<string, unknown>,
  role?: GroupRole,
  muted?: boolean,
) {
  const doc = g as Record<string, unknown> & { _id: { toString(): string }; ownerId: { toString(): string } };
  return {
    id: doc._id.toString(),
    name: doc.name as string,
    description: (doc.description as string) ?? '',
    emoji: (doc.emoji as string) ?? '🚀',
    color: (doc.color as string) ?? '#6366f1',
    ownerId: doc.ownerId.toString(),
    statuses: doc.statuses,
    categories: doc.categories,
    reminderOffsets: doc.reminderOffsets,
    memberCount: (doc.memberCount as number) ?? 1,
    ...(role !== undefined ? { myRole: role } : {}),
    ...(muted !== undefined ? { muted } : {}),
  };
}

export async function listMyGroups(userId: string) {
  const uid = toObjectId(userId, 'userId');
  const memberships = await Membership.find({ userId: uid }).lean();
  if (memberships.length === 0) return [];

  const groupIds = memberships.map((m) => m.groupId);
  const groups = await Group.find({ _id: { $in: groupIds } }).lean();
  const memMap = new Map(memberships.map((m) => [m.groupId.toString(), m]));

  return groups.map((g) => {
    const m = memMap.get(g._id.toString());
    return serializeGroup(g, m?.role as GroupRole, m?.muted ?? false);
  });
}

export async function createGroup(userId: string, input: CreateGroupInput) {
  const uid = toObjectId(userId, 'userId');
  const group = await Group.create({
    name: input.name,
    description: input.description,
    emoji: input.emoji,
    color: input.color,
    ownerId: uid,
    memberCount: 1,
  });

  await Membership.create({
    groupId: group._id,
    userId: uid,
    role: 'owner',
  });

  await User.updateOne({ _id: uid }, { $set: { lastActiveGroupId: group._id } });

  return serializeGroup(group, 'owner', false);
}

export async function getGroup(groupId: string, role: GroupRole, userId: string) {
  const gid = toObjectId(groupId, 'groupId');
  const uid = toObjectId(userId, 'userId');
  const [group, membership] = await Promise.all([
    Group.findById(gid).lean(),
    Membership.findOne({ groupId: gid, userId: uid }).lean(),
  ]);
  if (!group) {
    throw new AppError(404, 'NOT_FOUND', 'Group not found');
  }
  await User.updateOne({ _id: uid }, { $set: { lastActiveGroupId: gid } });
  return serializeGroup(group, role, membership?.muted ?? false);
}

export async function updateGroup(groupId: string, input: UpdateGroupInput) {
  const gid = toObjectId(groupId, 'groupId');
  const updateFields: Record<string, unknown> = {};
  if (input.name !== undefined) updateFields.name = input.name;
  if (input.description !== undefined) updateFields.description = input.description;
  if (input.emoji !== undefined) updateFields.emoji = input.emoji;
  if (input.color !== undefined) updateFields.color = input.color;
  if (input.reminderOffsets !== undefined) updateFields.reminderOffsets = input.reminderOffsets;

  const group = await Group.findByIdAndUpdate(
    gid,
    { $set: updateFields },
    { new: true },
  ).lean();
  if (!group) {
    throw new AppError(404, 'NOT_FOUND', 'Group not found');
  }
  return serializeGroup(group);
}

export async function deleteGroup(groupId: string) {
  const gid = toObjectId(groupId, 'groupId');
  const memberships = await Membership.find({ groupId: gid }).lean();
  await Promise.all([
    Group.deleteOne({ _id: gid }),
    Membership.deleteMany({ groupId: gid }),
    Invite.deleteMany({ groupId: gid }),
    Task.deleteMany({ groupId: gid }),
    Team.deleteMany({ groupId: gid }),
    TeamMember.deleteMany({ groupId: gid }),
  ]);
  for (const m of memberships) {
    evictFromGroupRoomsHook(m.userId.toString(), groupId);
  }
}

export async function listMembers(groupId: string) {
  const gid = toObjectId(groupId, 'groupId');
  const memberships = await Membership.find({ groupId: gid }).sort({ joinedAt: 1 }).lean();
  const userIds = memberships.map((m) => m.userId);
  const users = await User.find({ _id: { $in: userIds }, deletedAt: null })
    .select('displayName avatarColor bio skills timezone')
    .lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  return memberships
    .map((m) => {
      const u = userMap.get(m.userId.toString());
      if (!u) return null;
      return {
        userId: m.userId.toString(),
        displayName: u.displayName,
        avatarColor: u.avatarColor,
        bio: u.bio,
        skills: u.skills,
        timezone: u.timezone,
        role: m.role as GroupRole,
        joinedAt: m.joinedAt.toISOString(),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

async function cleanupRemovedMember(groupId: string, targetUserId: string) {
  const gid = toObjectId(groupId, 'groupId');
  const uid = toObjectId(targetUserId, 'userId');

  // Remove from task assignees
  await Task.updateMany(
    scopedFilter(gid, { assigneeIds: uid }),
    { $pull: { assigneeIds: uid } },
  );

  // Remove from teams and decrement team memberCount
  const teamMemberships = await TeamMember.find(scopedFilter(gid, { userId: uid })).lean();
  if (teamMemberships.length > 0) {
    const teamIds = teamMemberships.map((tm) => tm.teamId);
    await TeamMember.deleteMany(scopedFilter(gid, { userId: uid }));
    await Team.updateMany(
      scopedFilter(gid, { _id: { $in: teamIds } }),
      { $inc: { memberCount: -1 } },
    );
  }

  evictFromGroupRoomsHook(targetUserId, groupId);
}

export async function updateMemberRole(
  groupId: string,
  actorId: string,
  actorRole: GroupRole,
  targetUserId: string,
  newRole: GroupRole,
) {
  if (newRole === 'owner') {
    throw new AppError(400, 'INVALID_ROLE', 'Use transfer-ownership to assign owner');
  }
  if (actorId === targetUserId) {
    throw new AppError(400, 'CANNOT_CHANGE_OWN_ROLE', 'Cannot change your own role');
  }

  const gid = toObjectId(groupId, 'groupId');
  const tid = toObjectId(targetUserId, 'userId');

  const target = await Membership.findOne({ groupId: gid, userId: tid });
  if (!target) {
    throw new AppError(404, 'NOT_FOUND', 'Member not found');
  }
  if (target.role === 'owner') {
    throw new AppError(403, 'FORBIDDEN', 'Cannot change the owner role');
  }
  if (actorRole === 'admin' && target.role === 'admin') {
    throw new AppError(403, 'FORBIDDEN', 'Admins cannot change another admin role');
  }

  target.role = newRole;
  await target.save();
  return { userId: targetUserId, role: newRole };
}

export async function removeMember(
  groupId: string,
  actorId: string,
  actorRole: GroupRole,
  targetUserId: string,
) {
  if (actorId === targetUserId) {
    throw new AppError(400, 'USE_LEAVE', 'Use /leave to leave the group');
  }

  const gid = toObjectId(groupId, 'groupId');
  const tid = toObjectId(targetUserId, 'userId');

  const target = await Membership.findOne({ groupId: gid, userId: tid });
  if (!target) {
    throw new AppError(404, 'NOT_FOUND', 'Member not found');
  }
  if (target.role === 'owner') {
    throw new AppError(403, 'FORBIDDEN', 'Cannot remove the group owner');
  }
  if (actorRole === 'admin' && target.role === 'admin') {
    throw new AppError(403, 'FORBIDDEN', 'Admins cannot remove other admins');
  }

  await Membership.deleteOne({ _id: target._id });
  await Group.updateOne({ _id: gid }, { $inc: { memberCount: -1 } });
  await cleanupRemovedMember(groupId, targetUserId);
}

export async function leaveGroup(groupId: string, userId: string, role: GroupRole) {
  if (role === 'owner') {
    throw new AppError(
      409,
      'OWNER_CANNOT_LEAVE',
      'Transfer ownership to another member before leaving',
    );
  }

  const gid = toObjectId(groupId, 'groupId');
  const uid = toObjectId(userId, 'userId');

  await Membership.deleteOne({ groupId: gid, userId: uid });
  await Group.updateOne({ _id: gid }, { $inc: { memberCount: -1 } });
  await cleanupRemovedMember(groupId, userId);
}

export async function transferOwnership(
  groupId: string,
  currentOwnerId: string,
  newOwnerId: string,
) {
  if (currentOwnerId === newOwnerId) {
    throw new AppError(400, 'INVALID_TRANSFER', 'You are already the owner');
  }
  const gid = toObjectId(groupId, 'groupId');
  const oid = toObjectId(currentOwnerId, 'userId');
  const nid = toObjectId(newOwnerId, 'newOwnerId');

  const target = await Membership.findOne({ groupId: gid, userId: nid });
  if (!target) {
    throw new AppError(404, 'NOT_FOUND', 'Target user is not a member of this group');
  }

  await Promise.all([
    Membership.updateOne({ groupId: gid, userId: oid }, { $set: { role: 'admin' } }),
    Membership.updateOne({ groupId: gid, userId: nid }, { $set: { role: 'owner' } }),
    Group.updateOne({ _id: gid }, { $set: { ownerId: nid } }),
  ]);

  return { ownerId: newOwnerId };
}

export async function updateMute(groupId: string, userId: string, muted: boolean) {
  const gid = toObjectId(groupId, 'groupId');
  const uid = toObjectId(userId, 'userId');
  await Membership.updateOne({ groupId: gid, userId: uid }, { $set: { muted } });
  return { muted };
}

export async function joinByCode(userId: string, rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  const uid = toObjectId(userId, 'userId');
  const now = new Date();

  const invite = await Invite.findOne({ code }).lean();
  if (!invite) {
    throw new AppError(404, 'INVITE_INVALID', 'Invite code is invalid or expired');
  }

  // Idempotent if already a member
  const existingMem = await Membership.findOne({
    groupId: invite.groupId,
    userId: uid,
  }).lean();
  if (existingMem) {
    const group = await Group.findById(invite.groupId).lean();
    if (!group) throw new AppError(404, 'NOT_FOUND', 'Group not found');
    return {
      group: serializeGroup(group, existingMem.role as GroupRole, existingMem.muted),
      alreadyMember: true,
    };
  }

  // Atomic increment with all validity checks
  const claimed = await Invite.findOneAndUpdate(
    {
      _id: invite._id,
      revokedAt: null,
      $and: [
        { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
        { $or: [{ maxUses: null }, { $expr: { $lt: ['$useCount', '$maxUses'] } }] },
      ],
    },
    { $inc: { useCount: 1 } },
    { new: true },
  );

  if (!claimed) {
    throw new AppError(400, 'INVITE_INVALID', 'Invite code is invalid, expired, or full');
  }

  try {
    await Membership.create({
      groupId: claimed.groupId,
      userId: uid,
      role: 'member',
    });
    await Group.updateOne({ _id: claimed.groupId }, { $inc: { memberCount: 1 } });
  } catch (err: unknown) {
    // Handle concurrent join by the exact same user
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code: number }).code === 11000
    ) {
      await Invite.updateOne({ _id: claimed._id }, { $inc: { useCount: -1 } });
    } else {
      throw err;
    }
  }

  const group = await Group.findById(claimed.groupId).lean();
  if (!group) throw new AppError(404, 'NOT_FOUND', 'Group not found');
  await User.updateOne({ _id: uid }, { $set: { lastActiveGroupId: group._id } });

  return {
    group: serializeGroup(group, 'member', false),
    alreadyMember: false,
  };
}

export function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += alphabet[bytes[i]! % alphabet.length];
  }
  return code;
}

export async function updateGroupStatuses(
  groupId: string,
  input: UpdateGroupStatusesInput,
) {
  const gid = toObjectId(groupId, 'groupId');
  const group = await Group.findById(gid);
  if (!group) throw new AppError(404, 'NOT_FOUND', 'Group not found');

  const newKeys = new Set(input.statuses.map((s) => s.key));
  const removedKeys = group.statuses
    .map((s) => s.key)
    .filter((k) => !newKeys.has(k));

  for (const oldKey of removedKeys) {
    const inUse = await Event.countDocuments(
      scopedFilter(gid, { deletedAt: null, statusKey: oldKey }),
    );
    if (inUse > 0) {
      const targetKey = input.reassignMap?.[oldKey];
      if (!targetKey || !newKeys.has(targetKey)) {
        throw new AppError(
          409,
          'STATUS_IN_USE',
          `Status "${oldKey}" is in use by ${inUse} event(s); provide reassignMap`,
        );
      }
      await Event.updateMany(
        scopedFilter(gid, { deletedAt: null, statusKey: oldKey }),
        { $set: { statusKey: targetKey } },
      );
    }
  }

  group.set('statuses', input.statuses);
  await group.save();
  return serializeGroup(group);
}

export async function updateGroupCategories(
  groupId: string,
  input: UpdateGroupCategoriesInput,
) {
  const gid = toObjectId(groupId, 'groupId');
  const group = await Group.findById(gid);
  if (!group) throw new AppError(404, 'NOT_FOUND', 'Group not found');

  const newKeys = new Set(input.categories.map((c) => c.key));
  const removedKeys = group.categories
    .map((c) => c.key)
    .filter((k) => !newKeys.has(k));

  for (const oldKey of removedKeys) {
    const inUse = await Event.countDocuments(
      scopedFilter(gid, { deletedAt: null, categoryKey: oldKey }),
    );
    if (inUse > 0) {
      const targetKey = input.reassignMap?.[oldKey];
      if (!targetKey || !newKeys.has(targetKey)) {
        throw new AppError(
          409,
          'CATEGORY_IN_USE',
          `Category "${oldKey}" is in use by ${inUse} event(s); provide reassignMap`,
        );
      }
      await Event.updateMany(
        scopedFilter(gid, { deletedAt: null, categoryKey: oldKey }),
        { $set: { categoryKey: targetKey } },
      );
    }
  }

  group.set('categories', input.categories);
  await group.save();
  return serializeGroup(group);
}
