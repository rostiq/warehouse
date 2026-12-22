import type { StockMoveWithRelationsDto } from '@warehouse/shared';
import type { useStockMoveForm } from '../hooks/useStockMoveForm';
import { StockMoveForm } from '../forms/StockMoveForm';
import { StockMoveHistory } from './StockMoveHistory';

interface StockMovesPanelProps {
  form: ReturnType<typeof useStockMoveForm>;
  stockMoves: readonly StockMoveWithRelationsDto[];
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
}

export function StockMovesPanel({
  form,
  stockMoves,
  isLoading,
  isError,
  errorMessage,
}: StockMovesPanelProps) {
  return (
    <div className="space-y-6">
      <StockMoveForm form={form} />
      <StockMoveHistory
        stockMoves={stockMoves}
        isLoading={isLoading}
        isError={isError}
        errorMessage={errorMessage}
      />
    </div>
  );
}
