import { Router } from 'express';
import {
  createGroupSchema,
  joinGroupSchema,
  transferOwnershipSchema,
  updateGroupCategoriesSchema,
  updateGroupMuteSchema,
  updateGroupSchema,
  updateGroupStatusesSchema,
  updateMemberRoleSchema,
} from '@hackmate/shared';
import { authenticate } from '../../middleware/auth.js';
import { requireGroupMember, requirePermission } from '../../middleware/groupAuth.js';
import { authRateLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import * as groupsService from './service.js';

export const groupsRouter: Router = Router();

groupsRouter.use(authenticate);

groupsRouter.get('/', async (req, res, next) => {
  try {
    const groups = await groupsService.listMyGroups(req.userId!);
    res.json({ groups });
  } catch (err) {
    next(err);
  }
});

groupsRouter.post('/', validateBody(createGroupSchema), async (req, res, next) => {
  try {
    const group = await groupsService.createGroup(req.userId!, req.body);
    res.status(201).json({ group });
  } catch (err) {
    next(err);
  }
});

groupsRouter.post(
  '/join',
  authRateLimiter,
  validateBody(joinGroupSchema),
  async (req, res, next) => {
    try {
      const result = await groupsService.joinByCode(req.userId!, req.body.code);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },
);

// Group-scoped routes
groupsRouter.get('/:groupId', requireGroupMember, async (req, res, next) => {
  try {
    const group = await groupsService.getGroup(req.groupId!, req.groupRole!, req.userId!);
    res.json({ group });
  } catch (err) {
    next(err);
  }
});

groupsRouter.patch(
  '/:groupId',
  requireGroupMember,
  requirePermission('group:manage_settings'),
  validateBody(updateGroupSchema),
  async (req, res, next) => {
    try {
      const group = await groupsService.updateGroup(req.groupId!, req.body);
      res.json({ group });
    } catch (err) {
      next(err);
    }
  },
);

groupsRouter.delete(
  '/:groupId',
  requireGroupMember,
  requirePermission('group:delete'),
  async (req, res, next) => {
    try {
      await groupsService.deleteGroup(req.groupId!);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);

groupsRouter.get('/:groupId/members', requireGroupMember, async (req, res, next) => {
  try {
    const members = await groupsService.listMembers(req.groupId!);
    res.json({ members });
  } catch (err) {
    next(err);
  }
});

groupsRouter.patch(
  '/:groupId/members/:memberUserId',
  requireGroupMember,
  requirePermission('group:manage_members'),
  validateBody(updateMemberRoleSchema),
  async (req, res, next) => {
    try {
      const result = await groupsService.updateMemberRole(
        req.groupId!,
        req.userId!,
        req.groupRole!,
        String(req.params.memberUserId),
        req.body.role,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

groupsRouter.delete(
  '/:groupId/members/:memberUserId',
  requireGroupMember,
  requirePermission('group:manage_members'),
  async (req, res, next) => {
    try {
      await groupsService.removeMember(
        req.groupId!,
        req.userId!,
        req.groupRole!,
        String(req.params.memberUserId),
      );
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);

groupsRouter.post('/:groupId/leave', requireGroupMember, async (req, res, next) => {
  try {
    await groupsService.leaveGroup(req.groupId!, req.userId!, req.groupRole!);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

groupsRouter.post(
  '/:groupId/transfer-ownership',
  requireGroupMember,
  requirePermission('group:transfer_ownership'),
  validateBody(transferOwnershipSchema),
  async (req, res, next) => {
    try {
      const result = await groupsService.transferOwnership(
        req.groupId!,
        req.userId!,
        req.body.newOwnerId,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

groupsRouter.patch(
  '/:groupId/mute',
  requireGroupMember,
  validateBody(updateGroupMuteSchema),
  async (req, res, next) => {
    try {
      const result = await groupsService.updateMute(
        req.groupId!,
        req.userId!,
        req.body.muted,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

groupsRouter.put(
  '/:groupId/statuses',
  requireGroupMember,
  requirePermission('group:manage_statuses'),
  validateBody(updateGroupStatusesSchema),
  async (req, res, next) => {
    try {
      const group = await groupsService.updateGroupStatuses(req.groupId!, req.body);
      res.json({ group });
    } catch (err) {
      next(err);
    }
  },
);

groupsRouter.put(
  '/:groupId/categories',
  requireGroupMember,
  requirePermission('group:manage_statuses'),
  validateBody(updateGroupCategoriesSchema),
  async (req, res, next) => {
    try {
      const group = await groupsService.updateGroupCategories(req.groupId!, req.body);
      res.json({ group });
    } catch (err) {
      next(err);
    }
  },
);
