import { Router, type Request, type Response } from 'express';
import { LoginSchema, API_ERROR_CODE, createApiErrorResponse, createValidationErrorResponse } from '@warehouse/shared';
import {
  getClearSessionCookieOptions,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '../lib/crypto.js';
import { createLoginAttemptLimiter } from '../lib/login-attempt-limiter.js';
import { LOGIN_LIMIT } from '../lib/security.constants.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateWithSchema } from '../middleware/validate.js';
import { authenticateUser } from '../services/user.service.js';

function rateLimited(res: Response, retryAfter: number): void {
  res.set('Retry-After', String(retryAfter));
  res.status(429).json(createApiErrorResponse(API_ERROR_CODE.LOGIN_RATE_LIMITED));
}

export function createAuthRouter(authenticate = authenticateUser): Router {
  const router = Router();
  const limiter = createLoginAttemptLimiter();

  router.post('/login', async (req: Request, res: Response): Promise<void> => {
    const globalRetryAfter = limiter.reserveGlobal();
    if (globalRetryAfter !== null) {
      rateLimited(res, globalRetryAfter);
      return;
    }
    const validation = validateWithSchema(LoginSchema, req.body);
    if (!validation.ok) {
      res.status(400).json(createValidationErrorResponse(validation.error));
      return;
    }

    const release = limiter.reserveInFlight();
    if (release === null) {
      rateLimited(res, LOGIN_LIMIT.concurrent.retryAfterSeconds);
      return;
    }

    try {
      const accountRetryAfter = limiter.reserveAccount(validation.data.email);
      if (accountRetryAfter !== null) {
        rateLimited(res, accountRetryAfter);
        return;
      }

      const result = await authenticate(
        validation.data.email,
        validation.data.password,
      );

      if (!result.ok) {
        if (result.reason === 'inactive_user') {
          res.status(403).json(createApiErrorResponse(API_ERROR_CODE.ACCOUNT_DEACTIVATED));
          return;
        }

        res.status(401).json(createApiErrorResponse(API_ERROR_CODE.INVALID_CREDENTIALS));
        return;
      }

      limiter.resetAccount(validation.data.email);
      const token = signSessionToken(result.user.id, result.user.role);
      res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
      res.status(200).json({ user: result.user });
    } finally {
      release();
    }
  });

  router.post('/logout', (_req: Request, res: Response): void => {
    res.clearCookie(SESSION_COOKIE_NAME, getClearSessionCookieOptions());
    res.status(200).json({ ok: true });
  });

  router.get('/me', requireAuth, (req: Request, res: Response): void => {
    if (!req.user) {
      res.status(401).json(createApiErrorResponse(API_ERROR_CODE.AUTH_REQUIRED));
      return;
    }

    res.status(200).json({ user: req.user });
  });

  return router;
}
