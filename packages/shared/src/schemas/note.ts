import { z } from 'zod';
import { PAGINATION } from '../constants.js';
import { objectIdSchema } from './common.js';

export const createNoteSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(160),
    content: z.record(z.unknown()).default({ type: 'doc', content: [] }),
    plainText: z.string().max(50000).default(''),
    eventId: objectIdSchema.nullable().optional(),
    pinned: z.boolean().default(false),
  })
  .strict();

export const updateNoteSchema = z
  .object({
    version: z.number().int().min(1),
    title: z.string().trim().min(1).max(160).optional(),
    content: z.record(z.unknown()).optional(),
    plainText: z.string().max(50000).optional(),
    eventId: objectIdSchema.nullable().optional(),
    pinned: z.boolean().optional(),
  })
  .strict();

export const noteFilterSchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    eventId: objectIdSchema.optional(),
    pinned: z.coerce.boolean().optional(),
    cursor: z.string().optional(),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(PAGINATION.MAX_LIMIT)
      .default(PAGINATION.DEFAULT_LIMIT),
  })
  .strict();

export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
export type NoteFilterInput = z.infer<typeof noteFilterSchema>;
