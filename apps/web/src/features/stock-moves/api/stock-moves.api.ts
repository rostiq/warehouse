import type {
  CreateStockMoveInput,
  StockMoveWithRelationsDto,
} from '@warehouse/shared';
import { apiRequest } from '@/lib/api-client';

export async function fetchStockMoves(): Promise<StockMoveWithRelationsDto[]> {
  const data = await apiRequest<{ stockMoves: StockMoveWithRelationsDto[] }>(
    '/api/stock-moves',
  );
  return data.stockMoves;
}

export async function createStockMove(
  input: CreateStockMoveInput,
): Promise<StockMoveWithRelationsDto> {
  const data = await apiRequest<{ stockMove: StockMoveWithRelationsDto }>(
    '/api/stock-moves',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
  return data.stockMove;
}
