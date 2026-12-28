import { API_ERROR_CODE, createApiErrorResponse } from '@warehouse/shared';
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

export const requireAuth: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];

  if (!token) {
    res.status(401).json(createApiErrorResponse(API_ERROR_CODE.AUTH_REQUIRED));
    return;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    res.clearCookie(SESSION_COOKIE_NAME, getClearSessionCookieOptions());
    res.status(401).json(createApiErrorResponse(API_ERROR_CODE.INVALID_SESSION));
    return;
  }

  const user = await getActiveUserById(payload.sub);
  if (!user) {
    res.clearCookie(SESSION_COOKIE_NAME, getClearSessionCookieOptions());
    res.status(401).json(createApiErrorResponse(API_ERROR_CODE.INACTIVE_SESSION));
    return;
  }

  req.user = user;
  next();
};

export function requireRole(
  ...allowedRoles: readonly UserRole[]
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json(createApiErrorResponse(API_ERROR_CODE.AUTH_REQUIRED));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json(createApiErrorResponse(API_ERROR_CODE.INSUFFICIENT_PERMISSIONS));
      return;
    }

    next();
  };
}
