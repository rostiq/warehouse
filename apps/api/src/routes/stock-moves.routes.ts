import { Router, type Request, type Response } from 'express';
import { CreateStockMoveSchema, StockMovesPageQuerySchema, API_ERROR_CODE, createApiErrorResponse, createValidationErrorResponse } from '@warehouse/shared';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { validateWithSchema } from '../middleware/validate.js';
import {
  createStockMove,
  listStockMoves,
  listStockMovesPage,
} from '../services/stock-move.service.js';

export const stockMovesRouter = Router();

stockMovesRouter.use(requireAuth);

stockMovesRouter.get('/', async (_req: Request, res: Response): Promise<void> => {
  const stockMoves = await listStockMoves();
  res.status(200).json({ stockMoves });
});

stockMovesRouter.get('/page', async (req: Request, res: Response): Promise<void> => {
  const validation = validateWithSchema(StockMovesPageQuerySchema, req.query);
  if (!validation.ok) {
    res.status(400).json(createValidationErrorResponse(validation.error));
    return;
  }
  res.status(200).json(await listStockMovesPage(validation.data));
});

stockMovesRouter.post(
  '/',
  requireRole('admin', 'manager', 'staff'),
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json(createApiErrorResponse(API_ERROR_CODE.AUTH_REQUIRED));
      return;
    }

    const validation = validateWithSchema(CreateStockMoveSchema, req.body);
    if (!validation.ok) {
      res.status(400).json(createValidationErrorResponse(validation.error));
      return;
    }

    const result = await createStockMove(validation.data, req.user.id);
    if (!result.ok) {
      switch (result.reason) {
        case 'operation_conflict':
          res.status(409).json(createApiErrorResponse(API_ERROR_CODE.STOCK_MOVE_OPERATION_CONFLICT));
          return;
        case 'item_not_found':
          res.status(404).json(createApiErrorResponse(API_ERROR_CODE.ITEM_NOT_FOUND));
          return;
        case 'from_location_not_found':
          res.status(404).json(createApiErrorResponse(API_ERROR_CODE.SOURCE_LOCATION_NOT_FOUND));
          return;
        case 'to_location_not_found':
          res.status(404).json(createApiErrorResponse(API_ERROR_CODE.DESTINATION_LOCATION_NOT_FOUND));
          return;
        case 'user_not_found':
          res.status(401).json(createApiErrorResponse(API_ERROR_CODE.PERFORMER_NOT_FOUND));
          return;
        case 'source_location_mismatch':
          res.status(400).json(createApiErrorResponse(API_ERROR_CODE.SOURCE_LOCATION_MISMATCH));
          return;
        case 'full_transfer_required':
          res.status(400).json(createApiErrorResponse(API_ERROR_CODE.FULL_TRANSFER_REQUIRED));
          return;
        case 'receipt_location_mismatch':
          res.status(400).json(createApiErrorResponse(API_ERROR_CODE.RECEIPT_LOCATION_MISMATCH));
          return;
        case 'insufficient_stock':
          res.status(400).json(createApiErrorResponse(API_ERROR_CODE.INSUFFICIENT_STOCK));
          return;
        case 'stock_quantity_out_of_range':
          res.status(400).json(createApiErrorResponse(API_ERROR_CODE.STOCK_QUANTITY_OUT_OF_RANGE));
          return;
      }
    }

    res.status(201).json({ stockMove: result.stockMove });
  },
);
