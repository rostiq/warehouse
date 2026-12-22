import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateItemInput, ItemsQueryInput } from '@warehouse/shared';
import { warehouseRoot } from '@/lib/query-keys';
import { fetchItems, createItem } from './items.api';

export const itemKeys = {
  itemsRoot: () => [...warehouseRoot, 'items'] as const,
  items: (filters: ItemsQueryInput) =>
    [...itemKeys.itemsRoot(), filters] as const,
};

export function useItemsQuery(filters: ItemsQueryInput, enabled: boolean) {
  return useQuery({
    queryKey: itemKeys.items(filters),
    queryFn: () => fetchItems(filters),
    enabled,
  });
}

export function useCreateItemMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateItemInput) => createItem(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: itemKeys.itemsRoot(),
      });
    },
  });
}
