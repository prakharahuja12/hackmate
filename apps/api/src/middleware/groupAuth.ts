import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { hasPermission, type GroupRole, type PermissionAction } from '@hackmate/shared';
import { Membership } from '../db/models/index.js';
import { AppError } from './error.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      groupId?: string;
      groupRole?: GroupRole;
    }
  }
}

export async function requireGroupMember(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const rawGroupId = req.params.groupId;
  const groupId = Array.isArray(rawGroupId) ? rawGroupId[0] : rawGroupId;
  if (!req.userId || !groupId || !mongoose.Types.ObjectId.isValid(groupId)) {
    next(new AppError(404, 'NOT_FOUND', 'Group not found'));
    return;
  }

  const membership = await Membership.findOne({
    groupId: new mongoose.Types.ObjectId(groupId),
    userId: new mongoose.Types.ObjectId(req.userId),
  }).lean();

  if (!membership) {
    // Non-members always receive 404 to prevent group enumeration
    next(new AppError(404, 'NOT_FOUND', 'Group not found'));
    return;
  }

  req.groupId = groupId;
  req.groupRole = membership.role as GroupRole;
  next();
}

export function requirePermission(action: PermissionAction) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.groupRole || !hasPermission(req.groupRole, action)) {
      next(new AppError(403, 'FORBIDDEN', 'Insufficient permissions'));
      return;
    }
    next();
  };
}
