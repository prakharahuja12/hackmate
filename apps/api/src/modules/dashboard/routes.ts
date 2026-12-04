import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import * as dashboardService from './service.js';

export const dashboardRouter: Router = Router();

dashboardRouter.use(authenticate);

dashboardRouter.get('/events', async (req, res, next) => {
  try {
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;
    const events = await dashboardService.getDashboardEvents(req.userId!, from, to);
    res.json({ events });
  } catch (err) {
    next(err);
  }
});

dashboardRouter.get('/deadlines', async (req, res, next) => {
  try {
    const deadlines = await dashboardService.getDashboardDeadlines(req.userId!);
    res.json({ deadlines });
  } catch (err) {
    next(err);
  }
});

dashboardRouter.get('/tasks', async (req, res, next) => {
  try {
    const tasks = await dashboardService.getDashboardTasks(req.userId!);
    res.json({ tasks });
  } catch (err) {
    next(err);
  }
});
