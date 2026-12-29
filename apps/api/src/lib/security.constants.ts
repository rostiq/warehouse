export const LOGIN_LIMIT = {
  global: { attempts: 120, windowMs: 60_000 },
  account: { attempts: 10, windowMs: 15 * 60_000 },
  concurrent: { maxActive: 2, retryAfterSeconds: 1 },
} as const;

export const API_JSON_BODY_LIMIT_BYTES = 100 * 1024;

export const SAFE_HTTP_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
export const DEFAULT_WEB_ORIGIN = 'http://localhost:5173';
