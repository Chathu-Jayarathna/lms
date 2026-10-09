import dotenv from 'dotenv';
import { z } from 'zod';

// Load environment variables from .env file
dotenv.config();

const envSchema = z.object({
  PORT: z
    .string()
    .default('5000')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().positive().max(65535)),
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(8, 'JWT_SECRET must be at least 8 characters'),
  JWT_EXPIRES_IN: z.string().default('24h'),
  OPENAI_API_KEY: z.string().default('placeholder-key'),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
});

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
