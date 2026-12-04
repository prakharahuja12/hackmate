import { z } from 'zod';

export const signupSchema = z
  .object({
    email: z.string().trim().email().max(254).transform((v) => v.toLowerCase()),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    displayName: z.string().trim().min(1, 'Display name is required').max(60),
    timezone: z.string().trim().max(100).optional(),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email().max(254).transform((v) => v.toLowerCase()),
    password: z.string().min(1).max(128),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8).max(128),
  })
  .strict();

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
