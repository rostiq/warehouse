import { Router, type Request, type Response } from 'express';
import { LoginSchema, API_ERROR_CODE, createApiErrorResponse, createValidationErrorResponse } from '@warehouse/shared';
import {
  getClearSessionCookieOptions,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '../lib/crypto.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateWithSchema } from '../middleware/validate.js';
import { authenticateUser } from '../services/user.service.js';

export const authRouter = Router();

authRouter.post('/login', async (req: Request, res: Response): Promise<void> => {
  const validation = validateWithSchema(LoginSchema, req.body);
  if (!validation.ok) {
    res.status(400).json(createValidationErrorResponse(validation.error));
    return;
  }

  const result = await authenticateUser(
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

  const token = signSessionToken(result.user.id, result.user.role);
  res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  res.status(200).json({ user: result.user });
});

authRouter.post('/logout', (_req: Request, res: Response): void => {
  res.clearCookie(SESSION_COOKIE_NAME, getClearSessionCookieOptions());
  res.status(200).json({ ok: true });
});

authRouter.get('/me', requireAuth, (req: Request, res: Response): void => {
  if (!req.user) {
    res.status(401).json(createApiErrorResponse(API_ERROR_CODE.AUTH_REQUIRED));
    return;
  }

  res.status(200).json({ user: req.user });
});
