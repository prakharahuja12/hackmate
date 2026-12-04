import { Router } from 'express';
import {
  addChecklistItemSchema,
  addSubmissionLinkSchema,
  conflictQuerySchema,
  createEventSchema,
  eventFilterSchema,
  toggleChecklistSchema,
  updateEventSchema,
} from '@hackmate/shared';
import { authenticate } from '../../middleware/auth.js';
import { requireGroupMember } from '../../middleware/groupAuth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import * as eventsService from './service.js';

export const eventsRouter: Router = Router({ mergeParams: true });

eventsRouter.use(authenticate, requireGroupMember);

eventsRouter.get('/', validateQuery(eventFilterSchema), async (req, res, next) => {
  try {
    const result = await eventsService.listEvents(
      req.groupId!,
      req.userId!,
      res.locals.query,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

eventsRouter.get('/conflicts', validateQuery(conflictQuerySchema), async (req, res, next) => {
  try {
    const q = res.locals.query as {
      startAt: string;
      endAt: string;
      allDay: boolean;
      timezone: string;
      excludeId?: string;
      deadlines?: string;
    };
    let parsedDeadlines: Array<{ id?: string; label?: string; at: string }> = [];
    if (q.deadlines) {
      try {
        parsedDeadlines = JSON.parse(q.deadlines);
      } catch {
        parsedDeadlines = [];
      }
    }
    const conflicts = await eventsService.checkConflicts(req.groupId!, {
      startAt: q.startAt,
      endAt: q.endAt,
      allDay: q.allDay,
      timezone: q.timezone,
      excludeId: q.excludeId,
      deadlines: parsedDeadlines,
    });
    res.json({ conflicts });
  } catch (err) {
    next(err);
  }
});

eventsRouter.post('/', validateBody(createEventSchema), async (req, res, next) => {
  try {
    const result = await eventsService.createEvent(req.groupId!, req.userId!, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

eventsRouter.get('/:eventId', async (req, res, next) => {
  try {
    const event = await eventsService.getEvent(
      req.groupId!,
      String(req.params.eventId),
      req.userId!,
    );
    res.json({ event });
  } catch (err) {
    next(err);
  }
});

eventsRouter.patch('/:eventId', validateBody(updateEventSchema), async (req, res, next) => {
  try {
    const result = await eventsService.updateEvent(
      req.groupId!,
      String(req.params.eventId),
      req.userId!,
      req.body,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

eventsRouter.delete('/:eventId', async (req, res, next) => {
  try {
    await eventsService.deleteEvent(
      req.groupId!,
      String(req.params.eventId),
      req.userId!,
      req.groupRole!,
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

eventsRouter.post('/:eventId/pin', async (req, res, next) => {
  try {
    const event = await eventsService.togglePin(req.groupId!, String(req.params.eventId));
    res.json({ event });
  } catch (err) {
    next(err);
  }
});

eventsRouter.post('/:eventId/bookmark', async (req, res, next) => {
  try {
    const result = await eventsService.toggleBookmark(
      req.groupId!,
      String(req.params.eventId),
      req.userId!,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

eventsRouter.post(
  '/:eventId/submission/links',
  validateBody(addSubmissionLinkSchema),
  async (req, res, next) => {
    try {
      const event = await eventsService.addSubmissionLink(
        req.groupId!,
        String(req.params.eventId),
        req.body,
      );
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  },
);

eventsRouter.delete('/:eventId/submission/links/:linkId', async (req, res, next) => {
  try {
    const event = await eventsService.removeSubmissionLink(
      req.groupId!,
      String(req.params.eventId),
      String(req.params.linkId),
    );
    res.json({ event });
  } catch (err) {
    next(err);
  }
});

eventsRouter.post(
  '/:eventId/submission/checklist',
  validateBody(addChecklistItemSchema),
  async (req, res, next) => {
    try {
      const event = await eventsService.addChecklistItem(
        req.groupId!,
        String(req.params.eventId),
        req.body.text,
      );
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  },
);

eventsRouter.patch(
  '/:eventId/submission/checklist/:itemId',
  validateBody(toggleChecklistSchema),
  async (req, res, next) => {
    try {
      const event = await eventsService.toggleChecklistItem(
        req.groupId!,
        String(req.params.eventId),
        String(req.params.itemId),
        req.userId!,
        req.body.done,
      );
      res.json({ event });
    } catch (err) {
      next(err);
    }
  },
);
