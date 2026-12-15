import { Router, type Request, type Response } from 'express';
import { CreateItemSchema, ItemsQuerySchema } from '@warehouse/shared';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { validateWithSchema } from '../middleware/validate.js';
import { createItem, listItems } from '../services/item.service.js';

export const itemsRouter = Router();

itemsRouter.use(requireAuth);

itemsRouter.get('/', async (req: Request, res: Response): Promise<void> => {
  const validation = validateWithSchema(ItemsQuerySchema, req.query);
  if (!validation.ok) {
    res.status(400).json({ error: validation.error });
    return;
  }

  const items = await listItems(validation.data);
  res.status(200).json({ items });
});

itemsRouter.post(
  '/',
  requireRole('admin', 'manager'),
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const validation = validateWithSchema(CreateItemSchema, req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const result = await createItem(validation.data, req.user.id);
    if (!result.ok) {
      switch (result.reason) {
        case 'sku_taken':
          res.status(409).json({ error: 'Item SKU already exists' });
          return;
        case 'location_not_found':
          res.status(404).json({ error: 'Location not found' });
          return;
        case 'parent_item_not_found':
          res.status(404).json({ error: 'Parent item not found' });
          return;
        case 'cyclic_parent':
          res.status(400).json({ error: 'Cyclic parent item nesting detected' });
          return;
      }
    }

    res.status(201).json({ item: result.item });
  },
);
