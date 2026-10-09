import { env } from '../config/env.js';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'refreshtoken',
  'resettoken',
  'authorization',
  'cookie',
  'secret',
  'jwtsecret',
  'apikey',
  'openaikey',
  'openai_api_key',
  'database_url',
]);

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[MAX_DEPTH_REACHED]';

  if (typeof value === 'string') {
    // Redact Bearer tokens or obvious JWT patterns
    if (value.startsWith('Bearer ') || value.split('.').length === 3) {
      return '[REDACTED_TOKEN]';
    }
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }

  if (value !== null && typeof value === 'object') {
    const sanitizedObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        sanitizedObj[k] = '[REDACTED]';
      } else {
        sanitizedObj[k] = sanitizeValue(v, depth + 1);
      }
    }
    return sanitizedObj;
  }

  return value;
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>): void {
    if (env.NODE_ENV === 'test') return;
    const sanitized = meta ? sanitizeValue(meta) : undefined;
    console.log(
      JSON.stringify({
        level: 'INFO',
        timestamp: new Date().toISOString(),
        message,
        ...(sanitized ? { meta: sanitized } : {}),
      })
    );
  },

  warn(message: string, meta?: Record<string, unknown>): void {
    if (env.NODE_ENV === 'test') return;
    const sanitized = meta ? sanitizeValue(meta) : undefined;
    console.warn(
      JSON.stringify({
        level: 'WARN',
        timestamp: new Date().toISOString(),
        message,
        ...(sanitized ? { meta: sanitized } : {}),
      })
    );
  },

  error(message: string, error?: unknown, meta?: Record<string, unknown>): void {
    if (env.NODE_ENV === 'test') return;
    const errDetails =
      error instanceof Error
        ? { name: error.name, message: error.message, stack: env.NODE_ENV === 'development' ? error.stack : undefined }
        : error;

    console.error(
      JSON.stringify({
        level: 'ERROR',
        timestamp: new Date().toISOString(),
        message,
        error: errDetails,
        meta: meta ? sanitizeValue(meta) : undefined,
      })
    );
  },

  audit(action: string, actorId: string | null, details: Record<string, unknown>): void {
    if (env.NODE_ENV === 'test') return;
    console.log(
      JSON.stringify({
        level: 'AUDIT',
        timestamp: new Date().toISOString(),
        action,
        actorId,
        details: sanitizeValue(details),
      })
    );
  },
};
