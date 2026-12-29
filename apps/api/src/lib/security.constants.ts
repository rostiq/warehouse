export const LOGIN_LIMIT = {
  global: { attempts: 120, windowMs: 60_000 },
  account: { attempts: 10, windowMs: 15 * 60_000 },
} as const;

export const SAFE_HTTP_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
export const DEFAULT_WEB_ORIGIN = 'http://localhost:5173';
