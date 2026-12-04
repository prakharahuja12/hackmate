import { Router } from 'express';
import { z } from 'zod';
import { PAGINATION } from '@hackmate/shared';
import { authenticate } from '../../middleware/auth.js';
import { requireGroupMember } from '../../middleware/groupAuth.js';
import { validateQuery } from '../../middleware/validate.js';
import * as activityService from './service.js';

const activityQuerySchema = z
  .object({
    entityType: z.string().trim().max(40).optional(),
    cursor: z.string().optional(),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(PAGINATION.MAX_LIMIT)
      .default(PAGINATION.DEFAULT_LIMIT),
  })
  .strict();

export const activityRouter: Router = Router({ mergeParams: true });

activityRouter.use(authenticate, requireGroupMember);

activityRouter.get('/', validateQuery(activityQuerySchema), async (req, res, next) => {
  try {
    const result = await activityService.listActivity(req.groupId!, res.locals.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
