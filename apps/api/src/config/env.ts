import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

// Load root .env if present (in monorepo, cwd may be apps/api or root)
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_ORIGIN: z.string().url().default('http://localhost:5173'),
  MONGODB_URI: z.string().min(1).default('mongodb://localhost:27017/hackmate'),
  MONGODB_URI_TEST: z.string().optional(),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('dev-only-jwt-secret-change-me-32chars'),
  REFRESH_TOKEN_PEPPER: z
    .string()
    .min(16)
    .default('dev-only-refresh-pepper-change-me-32'),
  COOKIE_SECURE: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  REMINDER_TICK_SECONDS: z.coerce.number().int().min(1).max(3600).default(30),
  REMINDER_GRACE_MINUTES: z.coerce.number().int().min(1).max(1440).default(60),
  VAPID_PUBLIC_KEY: z.string().optional().default(''),
  VAPID_PRIVATE_KEY: z.string().optional().default(''),
  VAPID_SUBJECT: z.string().optional().default('mailto:admin@hackmate.local'),
  SMTP_URL: z.string().optional().default(''),
  EMAIL_FROM: z.string().optional().default('HackMate <noreply@hackmate.local>'),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (!cachedEnv) {
    cachedEnv = envSchema.parse(process.env);
  }
  return cachedEnv;
}
