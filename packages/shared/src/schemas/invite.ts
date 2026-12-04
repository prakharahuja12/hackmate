import { z } from 'zod';

export const createInviteSchema = z
  .object({
    expiresInHours: z.number().int().min(1).max(720).nullable().optional(),
    maxUses: z.number().int().min(1).max(500).nullable().optional(),
  })
  .strict();

export const joinGroupSchema = z
  .object({
    code: z.string().trim().min(4).max(32),
  })
  .strict();

export type CreateInviteInput = z.infer<typeof createInviteSchema>;
export type JoinGroupInput = z.infer<typeof joinGroupSchema>;
