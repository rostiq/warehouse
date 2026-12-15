import { Router, type Request, type Response } from 'express';
import { CreateLocationSchema } from '@warehouse/shared';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { validateWithSchema } from '../middleware/validate.js';
import { createLocation, listLocations } from '../services/location.service.js';

export const locationsRouter = Router();

locationsRouter.use(requireAuth);

locationsRouter.get('/', async (_req: Request, res: Response): Promise<void> => {
  const locations = await listLocations();
  res.status(200).json({ locations });
});

locationsRouter.post(
  '/',
  requireRole('admin', 'manager'),
  async (req: Request, res: Response): Promise<void> => {
    const validation = validateWithSchema(CreateLocationSchema, req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const result = await createLocation(validation.data);
    if (!result.ok) {
      if (result.reason === 'code_taken') {
        res.status(409).json({ error: 'Location code already exists' });
        return;
      }

      res.status(404).json({ error: 'Parent location not found' });
      return;
    }

    res.status(201).json({ location: result.location });
  },
);
