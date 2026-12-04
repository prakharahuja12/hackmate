import { z } from 'zod';
import { ARRAY_CAPS, PAGINATION, TASK_STATUSES } from '../constants.js';
import { objectIdSchema } from './common.js';

export const taskChecklistItemSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    text: z.string().trim().min(1).max(160),
    done: z.boolean().default(false),
  })
  .strict();

export const createTaskSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(140),
    description: z.string().trim().max(2000).default(''),
    eventId: objectIdSchema.nullable().optional(),
    assigneeIds: z.array(objectIdSchema).max(20).default([]),
    dueAt: z.string().datetime().nullable().optional(),
    status: z.enum(TASK_STATUSES).default('todo'),
    checklist: z.array(taskChecklistItemSchema).max(ARRAY_CAPS.TASK_CHECKLIST).default([]),
  })
  .strict();

export const updateTaskSchema = z
  .object({
    version: z.number().int().min(1),
    title: z.string().trim().min(1).max(140).optional(),
    description: z.string().trim().max(2000).optional(),
    eventId: objectIdSchema.nullable().optional(),
    assigneeIds: z.array(objectIdSchema).max(20).optional(),
    dueAt: z.string().datetime().nullable().optional(),
    status: z.enum(TASK_STATUSES).optional(),
    checklist: z.array(taskChecklistItemSchema).max(ARRAY_CAPS.TASK_CHECKLIST).optional(),
  })
  .strict();

export const taskFilterSchema = z
  .object({
    status: z.enum(TASK_STATUSES).optional(),
    eventId: objectIdSchema.optional(),
    mine: z.coerce.boolean().optional(),
    overdue: z.coerce.boolean().optional(),
    cursor: z.string().optional(),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(PAGINATION.MAX_LIMIT)
      .default(PAGINATION.DEFAULT_LIMIT),
  })
  .strict();

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type TaskFilterInput = z.infer<typeof taskFilterSchema>;
