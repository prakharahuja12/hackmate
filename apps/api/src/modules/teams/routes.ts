import { Router } from 'express';
import { createTeamSchema } from '@hackmate/shared';
import { authenticate } from '../../middleware/auth.js';
import { requireGroupMember } from '../../middleware/groupAuth.js';
import { validateBody } from '../../middleware/validate.js';
import * as teamsService from './service.js';

export const teamsRouter: Router = Router({ mergeParams: true });

teamsRouter.use(authenticate, requireGroupMember);

teamsRouter.get('/', async (req, res, next) => {
  try {
    const eventId = String((req.params as Record<string, string>).eventId);
    const teams = await teamsService.listTeams(req.groupId!, eventId);
    res.json({ teams });
  } catch (err) {
    next(err);
  }
});

teamsRouter.post('/', validateBody(createTeamSchema), async (req, res, next) => {
  try {
    const eventId = String((req.params as Record<string, string>).eventId);
    const team = await teamsService.createTeam(
      req.groupId!,
      eventId,
      req.userId!,
      req.body,
    );
    res.status(201).json({ team });
  } catch (err) {
    next(err);
  }
});

teamsRouter.post('/:teamId/join', async (req, res, next) => {
  try {
    const eventId = String((req.params as Record<string, string>).eventId);
    await teamsService.joinTeam(
      req.groupId!,
      eventId,
      String(req.params.teamId),
      req.userId!,
    );
    res.status(200).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

teamsRouter.post('/:teamId/leave', async (req, res, next) => {
  try {
    const eventId = String((req.params as Record<string, string>).eventId);
    await teamsService.leaveTeam(
      req.groupId!,
      eventId,
      String(req.params.teamId),
      req.userId!,
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

teamsRouter.delete('/:teamId', async (req, res, next) => {
  try {
    const eventId = String((req.params as Record<string, string>).eventId);
    await teamsService.deleteTeam(
      req.groupId!,
      eventId,
      String(req.params.teamId),
      req.userId!,
      req.groupRole!,
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
