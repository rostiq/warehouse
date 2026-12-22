import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateStockMoveInput } from '@warehouse/shared';
import { warehouseRoot } from '@/lib/query-keys';
import { itemKeys } from '@/features/items';
import { fetchStockMoves, createStockMove } from './stock-moves.api';

const stockMoveKeys = {
  stockMoves: () => [...warehouseRoot, 'stock-moves'] as const,
};

export function useStockMovesQuery(enabled: boolean) {
  return useQuery({
    queryKey: stockMoveKeys.stockMoves(),
    queryFn: fetchStockMoves,
    enabled,
  });
}

export function useCreateStockMoveMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateStockMoveInput) => createStockMove(input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: stockMoveKeys.stockMoves(),
        }),
        queryClient.invalidateQueries({
          queryKey: itemKeys.itemsRoot(),
        }),
      ]);
    },
  });
}
