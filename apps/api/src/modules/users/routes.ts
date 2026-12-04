import { Router } from 'express';
import { changePasswordSchema, updateProfileSchema } from '@hackmate/shared';
import { authenticate } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import * as usersService from './service.js';

export const usersRouter: Router = Router();

usersRouter.use(authenticate);

usersRouter.get('/', async (req, res, next) => {
  try {
    const user = await usersService.getMe(req.userId!);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/', validateBody(updateProfileSchema), async (req, res, next) => {
  try {
    const user = await usersService.updateMe(req.userId!, req.body);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/password', validateBody(changePasswordSchema), async (req, res, next) => {
  try {
    await usersService.changePassword(req.userId!, req.body);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

usersRouter.delete('/', async (req, res, next) => {
  try {
    await usersService.deleteMe(req.userId!);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
