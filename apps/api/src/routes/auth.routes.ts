import { Router, type Request, type Response } from 'express';
import { LoginSchema } from '@warehouse/shared';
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
    res.status(400).json({ error: validation.error });
    return;
  }

  const result = await authenticateUser(
    validation.data.email,
    validation.data.password,
  );

  if (!result.ok) {
    if (result.reason === 'inactive_user') {
      res.status(403).json({ error: 'Account is deactivated' });
      return;
    }

    res.status(401).json({ error: 'Invalid email or password' });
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
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  res.status(200).json({ user: req.user });
});
