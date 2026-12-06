import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

// Load environment variables from .env file (supports root or backend workspace execution)
dotenv.config();
if (!process.env.DATABASE_URL) {
  dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });
}

const envSchema = z
  .object({
    PORT: z
      .string()
      .default('5000')
      .transform((val) => parseInt(val, 10))
      .pipe(z.number().positive().max(65535)),
    HOST: z.string().default('0.0.0.0'),
    NODE_ENV: z
      .enum(['development', 'production', 'test', 'staging'])
      .default('development'),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    JWT_SECRET: z.string().min(8, 'JWT_SECRET must be at least 8 characters'),
    JWT_EXPIRES_IN: z.string().default('24h'),
    AI_PROVIDER: z.enum(['ollama', 'openai']).default('ollama'),
    OLLAMA_BASE_URL: z.string().default('http://127.0.0.1:11434'),
    OLLAMA_MODEL: z.string().default('qwen2.5:7b'),
    OLLAMA_TIMEOUT_MS: z
      .string()
      .default('180000')
      .transform((val) => parseInt(val, 10))
      .pipe(z.number().int().positive()),
    OPENAI_API_KEY: z.string().optional().default(''),
    OPENAI_MODEL: z.string().default('gpt-4o-mini'),
    DB_SLOW_QUERY_MS: z
      .string()
      .default('250')
      .transform((val) => parseInt(val, 10))
      .pipe(z.number().int().positive()),
    MAINTENANCE_INTERVAL_MINUTES: z
      .string()
      .default('60')
      .transform((val) => parseInt(val, 10))
      .pipe(z.number().int().positive()),
    EMAIL_PROVIDER: z.enum(['smtp', 'resend', 'test']).default('test'),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z
      .string()
      .default('587')
      .transform((val) => parseInt(val, 10))
      .pipe(z.number().positive()),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_SECURE: z
      .string()
      .default('false')
      .transform((val) => val === 'true'),
    EMAIL_FROM: z.string().default('Thakral Global Learning <no-reply@tgl.local>'),
    UPLOAD_DIR: z.string().optional(),
    STORAGE_MAX_FILE_BYTES: z
      .string()
      .default(String(25 * 1024 * 1024))
      .transform((val) => parseInt(val, 10))
      .pipe(z.number().positive()),
    STORAGE_AVATAR_MAX_BYTES: z
      .string()
      .default(String(5 * 1024 * 1024))
      .transform((val) => parseInt(val, 10))
      .pipe(z.number().positive()),
    STORAGE_DEFAULT_RETENTION_DAYS: z
      .string()
      .optional()
      .transform((val) => (val ? parseInt(val, 10) : undefined))
      .pipe(z.number().int().positive().optional()),
    ENABLE_CLAMAV_SCAN: z
      .string()
      .default('false')
      .transform((val) => val === 'true'),
    CLAMAV_PATH: z.string().default('clamscan'),
    SERVE_FRONTEND: z
      .string()
      .default('true')
      .transform((val) => val !== 'false'),
    ALLOW_DEMO_LOGIN_SHORTCUT: z
      .string()
      .default('false')
      .transform((val) => val === 'true'),
    WEBHOOK_SECRET: z.string().default('dev-webhook-secret-key-12345'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (data.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'In production, JWT_SECRET must be at least 32 characters long.',
        });
      }

      if (
        data.JWT_SECRET.includes('placeholder') ||
        data.JWT_SECRET.includes('replace_with') ||
        data.JWT_SECRET === 'dev-secret-key-12345'
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'In production, JWT_SECRET must not use a default or placeholder secret.',
        });
      }

      if (data.CORS_ORIGIN === '*') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CORS_ORIGIN'],
          message: 'In production with credentials:true, CORS_ORIGIN cannot be wildcard (*). Specify exact frontend origin (e.g. https://lms.tgl.edu).',
        });
      }

      if (!data.DATABASE_URL.startsWith('postgresql://') && !data.DATABASE_URL.startsWith('postgres://')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['DATABASE_URL'],
          message: 'In production, DATABASE_URL must be a valid PostgreSQL connection string starting with postgresql:// or postgres://',
        });
      }

      if (data.WEBHOOK_SECRET === 'dev-webhook-secret-key-12345' || data.WEBHOOK_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['WEBHOOK_SECRET'],
          message: 'In production, WEBHOOK_SECRET must be at least 32 characters long and cannot use the development default.',
        });
      }

      if (data.EMAIL_PROVIDER === 'test') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['EMAIL_PROVIDER'],
          message: 'In production, EMAIL_PROVIDER cannot be "test". Configure a real provider ("smtp" or "resend").',
        });
      }

      if (data.EMAIL_PROVIDER === 'smtp' && (!data.SMTP_HOST || data.SMTP_HOST.trim() === '')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SMTP_HOST'],
          message: 'In production with EMAIL_PROVIDER="smtp", SMTP_HOST must be provided.',
        });
      }
    }
  });

export { envSchema };
export type EnvConfig = z.infer<typeof envSchema>;

function validateEnv(): EnvConfig {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const errorDetails = result.error.errors
      .map((err) => `  - ${err.path.join('.')}: ${err.message}`)
      .join('\n');
    const message = `[FATAL] Configuration validation error:\n${errorDetails}`;
    // In production or development startup, stop process with a clean error message
    if (process.env.NODE_ENV !== 'test') {
      console.error(message);
      process.exit(1);
    } else {
      throw new Error(message);
    }
  }

  return result.data;
}

export const env = validateEnv();
