import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { UserDto, UserRole } from '@warehouse/shared';
import {
  getClearSessionCookieOptions,
  parseCookies,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '../lib/crypto.js';
import { getActiveUserById } from '../services/user.service.js';

declare global {
  namespace Express {
    interface Request {
      user?: UserDto;
    }
  }
}

/**
 * Verifies the `warehouse_session` httpOnly cookie and loads the active user.
 * Responds with 401 if the session is missing, invalid, expired, or the user is inactive.
 */
export const requireAuth: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];

  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    res.clearCookie(SESSION_COOKIE_NAME, getClearSessionCookieOptions());
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }

  const user = await getActiveUserById(payload.sub);
  if (!user) {
    res.clearCookie(SESSION_COOKIE_NAME, getClearSessionCookieOptions());
    res.status(401).json({ error: 'Invalid or inactive user session' });
    return;
  }

  req.user = user;
  next();
};

/**
 * Enforces role-based access control on top of `requireAuth`.
 */
export function requireRole(
  ...allowedRoles: readonly UserRole[]
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }

    next();
  };
}
