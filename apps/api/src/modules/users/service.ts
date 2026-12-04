import argon2 from 'argon2';
import type { ChangePasswordInput, UpdateProfileInput } from '@hackmate/shared';
import {
  Group,
  Membership,
  PushSubscription,
  RefreshToken,
  Task,
  TeamMember,
  User,
} from '../../db/models/index.js';
import { toObjectId } from '../../db/scoped.js';
import { AppError } from '../../middleware/error.js';
import { serializeUser } from '../auth/service.js';

export async function getMe(userId: string) {
  const user = await User.findOne({ _id: userId, deletedAt: null });
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }
  return serializeUser(user);
}

export async function updateMe(userId: string, input: UpdateProfileInput) {
  const updateFields: Record<string, unknown> = {};
  if (input.displayName !== undefined) updateFields.displayName = input.displayName;
  if (input.avatarColor !== undefined) updateFields.avatarColor = input.avatarColor;
  if (input.bio !== undefined) updateFields.bio = input.bio;
  if (input.timezone !== undefined) updateFields.timezone = input.timezone;
  if (input.skills !== undefined) updateFields.skills = input.skills;
  if (input.themePref !== undefined) updateFields.themePref = input.themePref;
  if (input.lastActiveGroupId !== undefined) {
    updateFields.lastActiveGroupId = input.lastActiveGroupId;
  }

  const user = await User.findOneAndUpdate(
    { _id: userId, deletedAt: null },
    { $set: updateFields },
    { new: true },
  );
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }
  return serializeUser(user);
}

export async function changePassword(userId: string, input: ChangePasswordInput) {
  const user = await User.findOne({ _id: userId, deletedAt: null });
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }
  const valid = await argon2.verify(user.passwordHash, input.currentPassword);
  if (!valid) {
    throw new AppError(400, 'INVALID_PASSWORD', 'Current password is incorrect');
  }
  user.passwordHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });
  await user.save();
}

export async function deleteMe(userId: string) {
  const uid = toObjectId(userId, 'userId');
  const ownedGroups = await Membership.countDocuments({ userId: uid, role: 'owner' });
  if (ownedGroups > 0) {
    throw new AppError(
      409,
      'OWNER_MUST_TRANSFER',
      'Transfer ownership of your groups before deleting your account',
    );
  }

  const memberships = await Membership.find({ userId: uid }).select('groupId').lean();
  const groupIds = memberships.map((m) => m.groupId);

  await Promise.all([
    Membership.deleteMany({ userId: uid }),
    Group.updateMany({ _id: { $in: groupIds } }, { $inc: { memberCount: -1 } }),
    Task.updateMany({ assigneeIds: uid }, { $pull: { assigneeIds: uid } }),
    TeamMember.deleteMany({ userId: uid }),
    PushSubscription.deleteMany({ userId: uid }),
    RefreshToken.updateMany({ userId: uid, revokedAt: null }, { $set: { revokedAt: new Date() } }),
    User.updateOne(
      { _id: uid },
      {
        $set: {
          email: `deleted_${userId}@deleted.local`,
          displayName: 'Deleted User',
          bio: '',
          skills: [],
          passwordHash: 'deleted',
          deletedAt: new Date(),
        },
      },
    ),
  ]);
}
