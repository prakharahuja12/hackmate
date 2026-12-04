import { Router } from 'express';
import { createTaskSchema, taskFilterSchema, updateTaskSchema } from '@hackmate/shared';
import { authenticate } from '../../middleware/auth.js';
import { requireGroupMember } from '../../middleware/groupAuth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import * as tasksService from './service.js';

export const tasksRouter: Router = Router({ mergeParams: true });

tasksRouter.use(authenticate, requireGroupMember);

tasksRouter.get('/', validateQuery(taskFilterSchema), async (req, res, next) => {
  try {
    const result = await tasksService.listTasks(req.groupId!, req.userId!, res.locals.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

tasksRouter.post('/', validateBody(createTaskSchema), async (req, res, next) => {
  try {
    const task = await tasksService.createTask(req.groupId!, req.userId!, req.body);
    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
});

tasksRouter.patch('/:taskId', validateBody(updateTaskSchema), async (req, res, next) => {
  try {
    const task = await tasksService.updateTask(
      req.groupId!,
      String(req.params.taskId),
      req.userId!,
      req.body,
    );
    res.json({ task });
  } catch (err) {
    next(err);
  }
});

tasksRouter.delete('/:taskId', async (req, res, next) => {
  try {
    await tasksService.deleteTask(
      req.groupId!,
      String(req.params.taskId),
      req.userId!,
      req.groupRole!,
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
