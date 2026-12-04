import type { CreateInviteInput } from '@hackmate/shared';
import { Group, Invite } from '../../db/models/index.js';
import { scopedFilter, toObjectId } from '../../db/scoped.js';
import { AppError } from '../../middleware/error.js';
import { generateInviteCode } from '../groups/service.js';

export async function previewInvite(rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  const now = new Date();
  const invite = await Invite.findOne({
    code,
    revokedAt: null,
    $and: [
      { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
      { $or: [{ maxUses: null }, { $expr: { $lt: ['$useCount', '$maxUses'] } }] },
    ],
  }).lean();

  if (!invite) {
    throw new AppError(404, 'INVITE_INVALID', 'Invite is invalid or expired');
  }

  const group = await Group.findById(invite.groupId)
    .select('name emoji color memberCount')
    .lean();
  if (!group) {
    throw new AppError(404, 'NOT_FOUND', 'Group not found');
  }

  return {
    code: invite.code,
    group: {
      name: group.name,
      emoji: group.emoji,
      color: group.color,
      memberCount: group.memberCount,
    },
  };
}

export async function listInvites(groupId: string) {
  const invites = await Invite.find(scopedFilter(groupId, { revokedAt: null }))
    .sort({ createdAt: -1 })
    .lean();

  return invites.map((inv) => ({
    id: inv._id.toString(),
    code: inv.code,
    expiresAt: inv.expiresAt ? inv.expiresAt.toISOString() : null,
    maxUses: inv.maxUses,
    useCount: inv.useCount,
    createdAt: inv.createdAt.toISOString(),
  }));
}

export async function createInvite(groupId: string, userId: string, input: CreateInviteInput) {
  const gid = toObjectId(groupId, 'groupId');
  const uid = toObjectId(userId, 'userId');
  const code = generateInviteCode();
  const expiresAt = input.expiresInHours
    ? new Date(Date.now() + input.expiresInHours * 3600 * 1000)
    : null;

  const inv = await Invite.create({
    groupId: gid,
    code,
    expiresAt,
    maxUses: input.maxUses ?? null,
    createdBy: uid,
  });

  return {
    id: inv._id.toString(),
    code: inv.code,
    expiresAt: inv.expiresAt ? inv.expiresAt.toISOString() : null,
    maxUses: inv.maxUses,
    useCount: inv.useCount,
    createdAt: inv.createdAt.toISOString(),
  };
}

export async function revokeInvite(groupId: string, inviteId: string) {
  const iid = toObjectId(inviteId, 'inviteId');
  const updated = await Invite.findOneAndUpdate(
    scopedFilter(groupId, { _id: iid, revokedAt: null }),
    { $set: { revokedAt: new Date() } },
    { new: true },
  );
  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Invite not found');
  }
}
