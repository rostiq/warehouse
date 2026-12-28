import { Router, type Request, type Response } from 'express';
import { CreateStockMoveSchema, STOCK_MOVE_ERROR } from '@warehouse/shared';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { validateWithSchema } from '../middleware/validate.js';
import {
  createStockMove,
  listStockMoves,
} from '../services/stock-move.service.js';

export const stockMovesRouter = Router();

stockMovesRouter.use(requireAuth);

stockMovesRouter.get('/', async (_req: Request, res: Response): Promise<void> => {
  const stockMoves = await listStockMoves();
  res.status(200).json({ stockMoves });
});

stockMovesRouter.post(
  '/',
  requireRole('admin', 'manager', 'staff'),
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const validation = validateWithSchema(CreateStockMoveSchema, req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const result = await createStockMove(validation.data, req.user.id);
    if (!result.ok) {
      switch (result.reason) {
        case 'item_not_found':
          res.status(404).json({ error: 'Item not found' });
          return;
        case 'from_location_not_found':
          res.status(404).json({ error: 'Source location not found' });
          return;
        case 'to_location_not_found':
          res.status(404).json({ error: 'Destination location not found' });
          return;
        case 'user_not_found':
          res.status(401).json({ error: 'Performing user not found' });
          return;
        case 'source_location_mismatch':
          res.status(400).json({
            error: 'Item is not currently stored at the specified source location',
          });
          return;
        case 'full_transfer_required':
          res.status(400).json({ error: STOCK_MOVE_ERROR.FULL_TRANSFER_REQUIRED });
          return;
        case 'receipt_location_mismatch':
          res.status(400).json({ error: STOCK_MOVE_ERROR.RECEIPT_LOCATION_MISMATCH });
          return;
        case 'insufficient_stock':
          res.status(400).json({
            error: 'Insufficient stock: negative item quantity is not allowed',
          });
          return;
      }
    }

    res.status(201).json({ stockMove: result.stockMove });
  },
);
