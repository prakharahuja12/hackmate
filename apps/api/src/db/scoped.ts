import mongoose from 'mongoose';
import { AppError } from '../middleware/error.js';

export function toObjectId(id: string, label = 'ID'): mongoose.Types.ObjectId {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', `Invalid ${label}`);
  }
  return new mongoose.Types.ObjectId(id);
}

export function scopedFilter(
  groupId: string | mongoose.Types.ObjectId,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  const gid = typeof groupId === 'string' ? toObjectId(groupId, 'groupId') : groupId;
  return { ...extra, groupId: gid };
}
