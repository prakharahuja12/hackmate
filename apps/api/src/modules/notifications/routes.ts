import { Router } from 'express';
import {
  markReadSchema,
  notificationPrefsSchema,
  pushSubscribeSchema,
} from '@hackmate/shared';
import { authenticate } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import * as notifService from './service.js';

export const notificationsRouter: Router = Router();

notificationsRouter.get('/notifications', authenticate, async (req, res, next) => {
  try {
    const result = await notifService.listNotifications(req.userId!);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/notifications/read', authenticate, validateBody(markReadSchema), async (req, res, next) => {
  try {
    await notifService.markRead(req.userId!, req.body);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

notificationsRouter.put(
  '/me/notification-prefs',
  authenticate,
  validateBody(notificationPrefsSchema),
  async (req, res, next) => {
    try {
      const prefs = await notifService.updateNotificationPrefs(req.userId!, req.body);
      res.json({ notificationPrefs: prefs });
    } catch (err) {
      next(err);
    }
  },
);

notificationsRouter.post(
  '/push/subscribe',
  authenticate,
  validateBody(pushSubscribeSchema),
  async (req, res, next) => {
    try {
      await notifService.savePushSubscription(req.userId!, req.body);
      res.status(201).json({ ok: true });
    } catch (err) {
      next(err);
    }
  },
);
