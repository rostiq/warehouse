import { Router, type Request, type Response } from 'express';
import { CreateUserSchema, API_ERROR_CODE, createApiErrorResponse, createValidationErrorResponse } from '@warehouse/shared';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { validateWithSchema } from '../middleware/validate.js';
import { createUser, listUsers } from '../services/user.service.js';

export const usersRouter = Router();

usersRouter.use(requireAuth, requireRole('admin'));

usersRouter.get('/', async (_req: Request, res: Response): Promise<void> => {
  const users = await listUsers();
  res.status(200).json({ users });
});

usersRouter.post('/', async (req: Request, res: Response): Promise<void> => {
  const validation = validateWithSchema(CreateUserSchema, req.body);
  if (!validation.ok) {
    res.status(400).json(createValidationErrorResponse(validation.error));
    return;
  }

  const result = await createUser(validation.data);
  if (!result.ok) {
    res.status(409).json(createApiErrorResponse(API_ERROR_CODE.EMAIL_TAKEN));
    return;
  }

  res.status(201).json({ user: result.user });
});
