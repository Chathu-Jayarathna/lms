import { Request, Response, NextFunction } from 'express';
import { URL } from 'url';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const extractOrigin = (headerValue: string | undefined): string | null => {
  if (!headerValue || typeof headerValue !== 'string') {
    return null;
  }
  const trimmed = headerValue.trim();
  if (!trimmed || trimmed === 'null') {
    return 'null';
  }
  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
};

/**
 * Creates a server-side CSRF origin validation middleware for cookie-authenticated
 * state-changing requests.
 *
 * When a browser sends an HttpOnly session cookie (`access_token` / `token`) without
 * an explicit `Authorization: Bearer` header, mutating requests (`POST`, `PUT`, `PATCH`,
 * `DELETE`) must not originate from untrusted third-party sites (`Origin`, `Referer`,
 * or `Sec-Fetch-Site: cross-site`). Signed webhook endpoints are excluded.
 */
export function createCsrfOriginProtection(allowedOrigins: string[]) {
  const normalizedAllowed = new Set(allowedOrigins.map((o) => o.trim().replace(/\/+$/, '')));

  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (!MUTATING_METHODS.has(req.method.toUpperCase())) {
        return next();
      }

      // Signed webhook receivers authenticate via HMAC signatures, not browser cookies
      if (req.path.startsWith('/api/v1/webhooks') || req.path.startsWith('/api/webhooks')) {
        return next();
      }

      const authHeader = req.headers.authorization;
      const hasBearerToken = Boolean(authHeader && authHeader.startsWith('Bearer '));
      const hasSessionCookie = Boolean(
        req.cookies && (req.cookies.access_token || req.cookies.token)
      );

      // Only enforce browser-origin CSRF checks when session cookies authorize the mutation
      if (!hasSessionCookie || hasBearerToken) {
        return next();
      }

      const secFetchSite = req.headers['sec-fetch-site'];
      if (typeof secFetchSite === 'string' && secFetchSite.toLowerCase() === 'cross-site') {
        logger.warn('Blocked cross-site cookie mutation via Sec-Fetch-Site', {
          method: req.method,
          path: req.path,
          secFetchSite,
        });
        return next(
          ApiError.forbidden(
            'Cross-site state-changing requests with session cookies are not permitted.',
            'CSRF_ORIGIN_MISMATCH'
          )
        );
      }

      const rawOrigin = req.headers.origin;
      const rawReferer = req.headers.referer;
      const requestOrigin = extractOrigin(typeof rawOrigin === 'string' ? rawOrigin : undefined)
        ?? extractOrigin(typeof rawReferer === 'string' ? rawReferer : undefined);

      if (!requestOrigin) {
        return next();
      }

      if (requestOrigin === 'null') {
        logger.warn('Blocked cookie mutation with opaque/null Origin', {
          method: req.method,
          path: req.path,
        });
        return next(
          ApiError.forbidden(
            'Cross-site state-changing requests from null origin are not permitted.',
            'CSRF_ORIGIN_MISMATCH'
          )
        );
      }

      // Trust explicitly configured origins as well as the server's own Host / Forwarded Host
      const trustedHostOrigins = new Set<string>(normalizedAllowed);
      const hostHeader = req.get('x-forwarded-host') || req.get('host');
      if (hostHeader) {
        const cleanHost = (hostHeader.split(',')[0] ?? '').trim();
        if (cleanHost) {
          trustedHostOrigins.add(`http://${cleanHost}`);
          trustedHostOrigins.add(`https://${cleanHost}`);
        }
      }

      if (!trustedHostOrigins.has(requestOrigin)) {
        logger.warn('Blocked cookie mutation from untrusted Origin/Referer', {
          method: req.method,
          path: req.path,
          requestOrigin,
        });
        return next(
          ApiError.forbidden(
            'Untrusted request origin blocked by CSRF protection policy.',
            'CSRF_ORIGIN_MISMATCH'
          )
        );
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
