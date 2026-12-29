import { Router, type Request, type Response } from 'express';
import { CreateItemSchema, ItemsQuerySchema, ItemLevelQuerySchema, ItemParentOptionsPageQuerySchema, ItemMoveOptionsPageQuerySchema, ItemMoveOptionParamsSchema, API_ERROR_CODE, createApiErrorResponse, createValidationErrorResponse } from '@warehouse/shared';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { validateWithSchema } from '../middleware/validate.js';
import { createItem, listItems, listItemLevel, listItemParentOptions, listItemParentOptionsPage, listItemMoveOptionsPage, getItemMoveOption } from '../services/item.service.js';

export const itemsRouter = Router();

itemsRouter.use(requireAuth);

itemsRouter.get('/', async (req: Request, res: Response): Promise<void> => {
  const validation = validateWithSchema(ItemsQuerySchema, req.query);
  if (!validation.ok) {
    res.status(400).json(createValidationErrorResponse(validation.error));
    return;
  }

  const items = await listItems(validation.data);
  res.status(200).json({ items });
});

itemsRouter.get('/parent-options/page', requireRole('admin', 'manager'), async (req: Request, res: Response): Promise<void> => {
  const validation = validateWithSchema(ItemParentOptionsPageQuerySchema, req.query);
  if (!validation.ok) {
    res.status(400).json(createValidationErrorResponse(validation.error));
    return;
  }
  res.status(200).json(await listItemParentOptionsPage(validation.data));
});

itemsRouter.get('/parent-options', requireRole('admin', 'manager'), async (_req: Request, res: Response): Promise<void> => {
  const items = await listItemParentOptions();
  res.status(200).json({ items });
});

itemsRouter.get('/move-options/page', async (req: Request, res: Response): Promise<void> => {
  const validation = validateWithSchema(ItemMoveOptionsPageQuerySchema, req.query);
  if (!validation.ok) {
    res.status(400).json(createValidationErrorResponse(validation.error));
    return;
  }
  res.status(200).json(await listItemMoveOptionsPage(validation.data));
});

itemsRouter.get('/move-options/:id', async (req: Request, res: Response): Promise<void> => {
  const validation = validateWithSchema(ItemMoveOptionParamsSchema, req.params);
  if (!validation.ok) {
    res.status(400).json(createValidationErrorResponse(validation.error));
    return;
  }
  const item = await getItemMoveOption(validation.data.id);
  if (!item) {
    res.status(404).json(createApiErrorResponse(API_ERROR_CODE.ITEM_NOT_FOUND));
    return;
  }
  res.status(200).json({ item });
});

itemsRouter.get('/level', async (req: Request, res: Response): Promise<void> => {
  const validation = validateWithSchema(ItemLevelQuerySchema, req.query);
  if (!validation.ok) {
    res.status(400).json(createValidationErrorResponse(validation.error));
    return;
  }
  res.status(200).json(await listItemLevel(validation.data));
});

itemsRouter.post(
  '/',
  requireRole('admin', 'manager'),
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json(createApiErrorResponse(API_ERROR_CODE.AUTH_REQUIRED));
      return;
    }

    const validation = validateWithSchema(CreateItemSchema, req.body);
    if (!validation.ok) {
      res.status(400).json(createValidationErrorResponse(validation.error));
      return;
    }

    const result = await createItem(validation.data, req.user.id);
    if (!result.ok) {
      switch (result.reason) {
        case 'sku_taken':
          res.status(409).json(createApiErrorResponse(API_ERROR_CODE.SKU_TAKEN));
          return;
        case 'location_not_found':
          res.status(404).json(createApiErrorResponse(API_ERROR_CODE.LOCATION_NOT_FOUND));
          return;
        case 'parent_item_not_found':
          res.status(404).json(createApiErrorResponse(API_ERROR_CODE.PARENT_ITEM_NOT_FOUND));
          return;
        case 'cyclic_parent':
          res.status(400).json(createApiErrorResponse(API_ERROR_CODE.CYCLIC_PARENT));
          return;
      }
    }

    res.status(201).json({ item: result.item });
  },
);
