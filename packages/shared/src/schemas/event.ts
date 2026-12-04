import { z } from 'zod';
import {
  ARRAY_CAPS,
  DEADLINE_KINDS,
  LOCATION_MODES,
  PAGINATION,
  SUBMISSION_LINK_KINDS,
} from '../constants.js';
import { httpUrlSchema, ianaTimezoneSchema } from './common.js';

export const deadlineSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    kind: z.enum(DEADLINE_KINDS),
    at: z.string().datetime(),
    label: z.string().trim().min(1).max(80),
  })
  .strict();

export const locationSchema = z
  .object({
    mode: z.enum(LOCATION_MODES).default('online'),
    text: z.string().trim().max(200).default(''),
    url: httpUrlSchema.or(z.literal('')).optional(),
  })
  .strict();

export const submissionLinkSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    kind: z.enum(SUBMISSION_LINK_KINDS),
    label: z.string().trim().min(1).max(80),
    url: httpUrlSchema,
  })
  .strict();

export const submissionChecklistItemSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    text: z.string().trim().min(1).max(160),
    done: z.boolean().default(false),
    doneBy: z.string().nullable().optional(),
    doneAt: z.string().datetime().nullable().optional(),
  })
  .strict();

export const createEventSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(140),
    description: z.string().trim().max(5000).default(''),
    categoryKey: z.string().trim().min(1).max(40).default('hackathon'),
    statusKey: z.string().trim().min(1).max(40).default('to_register'),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
    allDay: z.boolean().default(false),
    timezone: ianaTimezoneSchema.default('UTC'),
    location: locationSchema.default({ mode: 'online', text: '' }),
    registrationUrl: httpUrlSchema.or(z.literal('')).optional(),
    deadlines: z.array(deadlineSchema).max(ARRAY_CAPS.DEADLINES).default([]),
    prize: z.string().trim().max(200).default(''),
    teamSizeMin: z.number().int().min(1).max(50).nullable().optional(),
    teamSizeMax: z.number().int().min(1).max(50).nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(30)).max(ARRAY_CAPS.TAGS).default([]),
    pinned: z.boolean().default(false),
  })
  .strict()
  .refine((data) => new Date(data.endAt) >= new Date(data.startAt), {
    message: 'endAt must be on or after startAt',
    path: ['endAt'],
  });

export const updateEventSchema = z
  .object({
    version: z.number().int().min(1),
    title: z.string().trim().min(1).max(140).optional(),
    description: z.string().trim().max(5000).optional(),
    categoryKey: z.string().trim().min(1).max(40).optional(),
    statusKey: z.string().trim().min(1).max(40).optional(),
    startAt: z.string().datetime().optional(),
    endAt: z.string().datetime().optional(),
    allDay: z.boolean().optional(),
    timezone: ianaTimezoneSchema.optional(),
    location: locationSchema.optional(),
    registrationUrl: httpUrlSchema.or(z.literal('')).nullable().optional(),
    deadlines: z.array(deadlineSchema).max(ARRAY_CAPS.DEADLINES).optional(),
    prize: z.string().trim().max(200).optional(),
    teamSizeMin: z.number().int().min(1).max(50).nullable().optional(),
    teamSizeMax: z.number().int().min(1).max(50).nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(30)).max(ARRAY_CAPS.TAGS).optional(),
    pinned: z.boolean().optional(),
  })
  .strict();

export const eventFilterSchema = z
  .object({
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    statusKey: z.string().trim().max(40).optional(),
    categoryKey: z.string().trim().max(40).optional(),
    q: z.string().trim().max(100).optional(),
    bookmarked: z.coerce.boolean().optional(),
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

export const addSubmissionLinkSchema = z
  .object({
    kind: z.enum(SUBMISSION_LINK_KINDS),
    label: z.string().trim().min(1).max(80),
    url: httpUrlSchema,
  })
  .strict();

export const toggleChecklistSchema = z
  .object({
    done: z.boolean(),
  })
  .strict();

export const addChecklistItemSchema = z
  .object({
    text: z.string().trim().min(1).max(160),
  })
  .strict();

export const conflictQuerySchema = z
  .object({
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
    allDay: z.coerce.boolean().default(false),
    timezone: ianaTimezoneSchema.default('UTC'),
    excludeId: z.string().optional(),
    deadlines: z.string().optional(), // JSON-encoded array of ISO strings
  })
  .strict();

export type DeadlineInput = z.infer<typeof deadlineSchema>;
export type SubmissionLinkInput = z.infer<typeof submissionLinkSchema>;
export type SubmissionChecklistItem = z.infer<typeof submissionChecklistItemSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type EventFilterInput = z.infer<typeof eventFilterSchema>;
