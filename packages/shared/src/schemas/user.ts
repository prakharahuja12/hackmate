import { z } from 'zod';
import { ARRAY_CAPS } from '../constants.js';
import { hexColorSchema, ianaTimezoneSchema } from './common.js';

export const skillSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .transform((v) => v.toLowerCase());

export const themePrefSchema = z.enum(['light', 'dark', 'system']);

export const notificationPrefsSchema = z
  .object({
    inApp: z.boolean().default(true),
    email: z.boolean().default(false),
    push: z.boolean().default(false),
    offsets: z
      .array(z.number().int().min(1).max(43200))
      .max(ARRAY_CAPS.REMINDER_OFFSETS)
      .default([10080, 1440, 60]),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(60).optional(),
    avatarColor: hexColorSchema.optional(),
    bio: z.string().trim().max(300).optional(),
    timezone: ianaTimezoneSchema.optional(),
    skills: z
      .array(skillSchema)
      .max(ARRAY_CAPS.SKILLS)
      .transform((arr) => Array.from(new Set(arr)))
      .optional(),
    themePref: themePrefSchema.optional(),
    lastActiveGroupId: z.string().nullable().optional(),
  })
  .strict();

export type ThemePref = z.infer<typeof themePrefSchema>;
export type NotificationPrefs = z.infer<typeof notificationPrefsSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
