import { Router } from 'express';
import { createNoteSchema, noteFilterSchema, updateNoteSchema } from '@hackmate/shared';
import { authenticate } from '../../middleware/auth.js';
import { requireGroupMember } from '../../middleware/groupAuth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import * as notesService from './service.js';

export const notesRouter: Router = Router({ mergeParams: true });

notesRouter.use(authenticate, requireGroupMember);

notesRouter.get('/', validateQuery(noteFilterSchema), async (req, res, next) => {
  try {
    const result = await notesService.listNotes(req.groupId!, res.locals.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

notesRouter.post('/', validateBody(createNoteSchema), async (req, res, next) => {
  try {
    const note = await notesService.createNote(req.groupId!, req.userId!, req.body);
    res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});

notesRouter.patch('/:noteId', validateBody(updateNoteSchema), async (req, res, next) => {
  try {
    const note = await notesService.updateNote(
      req.groupId!,
      String(req.params.noteId),
      req.userId!,
      req.body,
    );
    res.json({ note });
  } catch (err) {
    next(err);
  }
});

notesRouter.delete('/:noteId', async (req, res, next) => {
  try {
    await notesService.deleteNote(
      req.groupId!,
      String(req.params.noteId),
      req.userId!,
      req.groupRole!,
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
