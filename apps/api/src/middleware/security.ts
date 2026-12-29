import { API_ERROR_CODE, createApiErrorResponse, HTTP_SECURITY_HEADERS, JSON_MEDIA_TYPE } from '@warehouse/shared';
import type { Request, RequestHandler } from 'express';
import { SAFE_HTTP_METHODS } from '../lib/security.constants.js';

export const securityHeaders: RequestHandler = (_req, res, next) => {
  res.set(HTTP_SECURITY_HEADERS);
  next();
};

export const privateApiHeaders: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

function isTrustedMutation(req: Request, allowedOrigins: ReadonlySet<string>): boolean {
  const fetchSite = req.get('sec-fetch-site');
  if (fetchSite !== undefined && fetchSite !== 'same-origin') return false;

  const origin = req.get('origin');
  if (origin !== undefined) return allowedOrigins.has(origin);

  const referer = req.get('referer');
  if (referer !== undefined) {
    try {
      return allowedOrigins.has(new URL(referer).origin);
    } catch {
      return false;
    }
  }

  if (fetchSite === 'same-origin') return true;
  return req.get('content-type')?.split(';')[0].trim().toLowerCase() === JSON_MEDIA_TYPE;
}

export function createCsrfGuard(allowedOrigins: ReadonlySet<string>): RequestHandler {
  return (req, res, next) => {
    if (SAFE_HTTP_METHODS.has(req.method) || isTrustedMutation(req, allowedOrigins)) {
      next();
      return;
    }
    res.status(403).json(createApiErrorResponse(API_ERROR_CODE.CSRF_REJECTED));
  };
}
