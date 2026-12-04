import { Router } from 'express';
import { createInviteSchema } from '@hackmate/shared';
import { authenticate } from '../../middleware/auth.js';
import { requireGroupMember, requirePermission } from '../../middleware/groupAuth.js';
import { validateBody } from '../../middleware/validate.js';
import * as invitesService from './service.js';

export const publicInvitesRouter: Router = Router();

publicInvitesRouter.get('/:code', async (req, res, next) => {
  try {
    const preview = await invitesService.previewInvite(String(req.params.code));
    res.json(preview);
  } catch (err) {
    next(err);
  }
});

export const groupInvitesRouter: Router = Router({ mergeParams: true });

groupInvitesRouter.use(authenticate, requireGroupMember, requirePermission('group:manage_invites'));

groupInvitesRouter.get('/', async (req, res, next) => {
  try {
    const invites = await invitesService.listInvites(req.groupId!);
    res.json({ invites });
  } catch (err) {
    next(err);
  }
});

groupInvitesRouter.post('/', validateBody(createInviteSchema), async (req, res, next) => {
  try {
    const invite = await invitesService.createInvite(req.groupId!, req.userId!, req.body);
    res.status(201).json({ invite });
  } catch (err) {
    next(err);
  }
});

groupInvitesRouter.delete('/:inviteId', async (req, res, next) => {
  try {
    await invitesService.revokeInvite(req.groupId!, String(req.params.inviteId));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
