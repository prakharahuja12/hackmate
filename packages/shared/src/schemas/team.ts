import { z } from 'zod';
import { ARRAY_CAPS } from '../constants.js';
import { skillSchema } from './user.js';

export const createTeamSchema = z
  .object({
    name: z.string().trim().min(1, 'Team name is required').max(80),
    description: z.string().trim().max(400).default(''),
    maxSize: z.number().int().min(1).max(20).default(4),
    lookingForSkills: z
      .array(skillSchema)
      .max(ARRAY_CAPS.SKILLS)
      .transform((arr) => Array.from(new Set(arr)))
      .default([]),
  })
  .strict();

export const updateTeamSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(400).optional(),
    maxSize: z.number().int().min(1).max(20).optional(),
    lookingForSkills: z
      .array(skillSchema)
      .max(ARRAY_CAPS.SKILLS)
      .transform((arr) => Array.from(new Set(arr)))
      .optional(),
  })
  .strict();

export type CreateTeamInput = z.infer<typeof createTeamSchema>;
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>;
