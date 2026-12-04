import { z } from 'zod';
import { objectIdSchema } from './common.js';

export const markReadSchema = z
  .object({
    notificationIds: z.array(objectIdSchema).max(100).optional(),
    all: z.boolean().optional(),
  })
  .strict();

export const pushSubscribeSchema = z
  .object({
    endpoint: z.string().url().max(2000),
    keys: z
      .object({
        p256dh: z.string().min(1).max(500),
        auth: z.string().min(1).max(500),
      })
      .strict(),
  })
  .strict();

export type MarkReadInput = z.infer<typeof markReadSchema>;
export type PushSubscribeInput = z.infer<typeof pushSubscribeSchema>;
