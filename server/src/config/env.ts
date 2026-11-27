import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load server/.env first if present, then root .env as fallback
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const isProd = process.env.NODE_ENV === 'production';

function secretSchema(name: string) {
  return z
    .string()
    .optional()
    .transform((val, ctx) => {
      if (val && val.trim().length >= 32) {
        return val.trim();
      }
      if (isProd) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${name} must be set and at least 32 characters in production`,
        });
        return z.NEVER;
      }
      // Ephemeral per-process random fallback for local dev/test when env var is unset
      return crypto.randomBytes(32).toString('hex');
    });
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_URL: z.string().url().default('http://localhost:3000'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000,http://127.0.0.1:3000')
    .transform((val) =>
      val
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  MYSQL_HOST: z.string().min(1).default('127.0.0.1'),
  MYSQL_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  MYSQL_DATABASE: z.string().min(1).default('jobhunt'),
  MYSQL_USER: z.string().min(1).default('jobhunt_app'),
  MYSQL_PASSWORD: z.string().default('jobhunt_app_dev'),
  MYSQL_MIGRATOR_USER: z.string().min(1).default('jobhunt_migrator'),
  MYSQL_MIGRATOR_PASSWORD: z.string().default('jobhunt_migrator_dev'),
  MYSQL_CONNECTION_LIMIT: z.coerce.number().int().min(1).max(100).default(10),
  ELASTICSEARCH_NODE: z.string().url().default('http://127.0.0.1:9200'),
  ELASTICSEARCH_INDEX_PREFIX: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9_-]+$/, 'ELASTICSEARCH_INDEX_PREFIX must be alphanumeric/dash/underscore')
    .default('jobhunt'),
  ELASTICSEARCH_ENABLED: z
    .string()
    .optional()
    .transform((val) => val !== 'false' && val !== '0'),
  ELASTICSEARCH_API_KEY: z.string().trim().optional(),
  JWT_ACCESS_SECRET: secretSchema('JWT_ACCESS_SECRET'),
  JWT_REFRESH_SECRET: secretSchema('JWT_REFRESH_SECRET'),
  JWT_ACCESS_EXPIRES_IN: z.string().min(2).default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  COOKIE_SECRET: secretSchema('COOKIE_SECRET'),
  CSRF_SECRET: secretSchema('CSRF_SECRET'),
  LINKEDIN_CLIENT_ID: z.string().trim().optional(),
  LINKEDIN_CLIENT_SECRET: z.string().trim().optional(),
  LINKEDIN_REDIRECT_URI: z.string().url().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${formatted}`);
}

export const env = parsed.data;
