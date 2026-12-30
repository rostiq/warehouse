import { API_ERROR_CODE, createApiErrorResponse } from '@warehouse/shared';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { UserDto, UserRole } from '@warehouse/shared';
import {
  getClearSessionCookieOptions,
  readSessionCookie,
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
  const cookie = readSessionCookie(req.headers.cookie);
  if (cookie.kind === 'missing') {
    res.status(401).json(createApiErrorResponse(API_ERROR_CODE.AUTH_REQUIRED));
    return;
  }
  if (cookie.kind === 'invalid') {
    res.status(401).json(createApiErrorResponse(API_ERROR_CODE.INVALID_SESSION));
    return;
  }

  const payload = verifySessionToken(cookie.token);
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
