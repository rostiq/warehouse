import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { ErrorState } from '@/components/common/ErrorState';
import type { StockMoveWithRelationsDto } from '@warehouse/shared';
import { History } from 'lucide-react';
import { StockMoveTable } from './StockMoveTable';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

interface StockMoveHistoryProps {
  stockMoves: readonly StockMoveWithRelationsDto[];
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
}

export function StockMoveHistory({
  stockMoves,
  isLoading,
  isError,
  errorMessage,
}: StockMoveHistoryProps) {
  return (
    <Card>
      <CardHeader className="border-b">
        <div className="flex items-center gap-2">
          <History className="size-4 text-muted-foreground" />
          <CardTitle>Журнал рухів запасів</CardTitle>
        </div>
        <CardDescription>
          Останні операції у зворотному хронологічному порядку
        </CardDescription>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <LoadingState>Завантаження журналу рухів...</LoadingState>
        ) : isError ? (
          <ErrorState>
            {errorMessage ?? 'Не вдалося завантажити журнал рухів'}
          </ErrorState>
        ) : stockMoves.length === 0 ? (
          <EmptyState>Рухів товару ще немає</EmptyState>
        ) : (
          <StockMoveTable stockMoves={stockMoves} />
        )}
      </CardContent>
    </Card>
  );
}
