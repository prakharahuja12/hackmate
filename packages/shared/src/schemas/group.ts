import { z } from 'zod';
import { ARRAY_CAPS } from '../constants.js';
import { hexColorSchema, objectIdSchema } from './common.js';
import { GROUP_ROLES } from '../permissions.js';

export const groupStatusSchema = z
  .object({
    key: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[a-z0-9_]+$/),
    label: z.string().trim().min(1).max(40),
    color: hexColorSchema,
    order: z.number().int().min(0).max(100),
  })
  .strict();

export const groupCategorySchema = z
  .object({
    key: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[a-z0-9_]+$/),
    label: z.string().trim().min(1).max(40),
    color: hexColorSchema,
  })
  .strict();

export const createGroupSchema = z
  .object({
    name: z.string().trim().min(1, 'Group name is required').max(80),
    description: z.string().trim().max(400).default(''),
    emoji: z
      .string()
      .trim()
      .max(32)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : '🚀')),
    color: hexColorSchema.default('#6366f1'),
  })
  .strict();

export const updateGroupSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(400).optional(),
    emoji: z.string().trim().min(1).max(8).optional(),
    color: hexColorSchema.optional(),
    reminderOffsets: z
      .array(z.number().int().min(1).max(43200))
      .max(ARRAY_CAPS.REMINDER_OFFSETS)
      .optional(),
  })
  .strict();

export const updateGroupStatusesSchema = z
  .object({
    statuses: z.array(groupStatusSchema).min(1).max(ARRAY_CAPS.STATUSES),
    reassignMap: z.record(z.string(), z.string()).optional(),
  })
  .strict();

export const updateGroupCategoriesSchema = z
  .object({
    categories: z.array(groupCategorySchema).min(1).max(ARRAY_CAPS.CATEGORIES),
    reassignMap: z.record(z.string(), z.string()).optional(),
  })
  .strict();

export const updateMemberRoleSchema = z
  .object({
    role: z.enum(GROUP_ROLES),
  })
  .strict();

export const transferOwnershipSchema = z
  .object({
    newOwnerId: objectIdSchema,
  })
  .strict();

export const updateGroupMuteSchema = z
  .object({
    muted: z.boolean(),
  })
  .strict();

export type GroupStatus = z.infer<typeof groupStatusSchema>;
export type GroupCategory = z.infer<typeof groupCategorySchema>;
export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;
export type UpdateGroupStatusesInput = z.infer<typeof updateGroupStatusesSchema>;
export type UpdateGroupCategoriesInput = z.infer<typeof updateGroupCategoriesSchema>;
