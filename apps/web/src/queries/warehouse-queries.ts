import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  CreateItemInput,
  CreateLocationInput,
  CreateStockMoveInput,
  ItemsQueryInput,
  LoginInput,
} from '@warehouse/shared';
import {
  createItem,
  createLocation,
  createStockMove,
  fetchCurrentUser,
  fetchDemoAvailability,
  loginDemo,
  fetchItems,
  fetchLocations,
  fetchStockMoves,
  loginUser,
  logoutUser,
} from '@/services/warehouse-api';

export const warehouseKeys = {
  all: ['warehouse'] as const,
  auth: () => [...warehouseKeys.all, 'auth'] as const,
  locations: () => [...warehouseKeys.all, 'locations'] as const,
  itemsRoot: () => [...warehouseKeys.all, 'items'] as const,
  items: (filters: ItemsQueryInput) =>
    [...warehouseKeys.itemsRoot(), filters] as const,
  stockMoves: () => [...warehouseKeys.all, 'stock-moves'] as const,
};

export function useSessionQuery() {
  return useQuery({
    queryKey: warehouseKeys.auth(),
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 60_000,
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: LoginInput) => loginUser(input),
    onSuccess: (user) => {
      queryClient.setQueryData(warehouseKeys.auth(), user);
    },
  });
}

export function useDemoAvailabilityQuery() {
  return useQuery({
    queryKey: ['stage-demo-availability'],
    queryFn: fetchDemoAvailability,
    retry: false,
    staleTime: 60_000,
  });
}

export function useDemoLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: loginDemo,
    onSuccess: (user) => queryClient.setQueryData(warehouseKeys.auth(), user),
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logoutUser,
    onSuccess: () => {
      queryClient.setQueryData(warehouseKeys.auth(), null);
      queryClient.removeQueries({
        queryKey: warehouseKeys.all,
        predicate: (query) => query.queryKey[1] !== 'auth',
      });
    },
  });
}

export function useLocationsQuery(enabled: boolean) {
  return useQuery({
    queryKey: warehouseKeys.locations(),
    queryFn: fetchLocations,
    enabled,
  });
}

export function useCreateLocationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateLocationInput) => createLocation(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: warehouseKeys.locations(),
      });
    },
  });
}

export function useItemsQuery(filters: ItemsQueryInput, enabled: boolean) {
  return useQuery({
    queryKey: warehouseKeys.items(filters),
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
        queryKey: warehouseKeys.itemsRoot(),
      });
    },
  });
}

export function useStockMovesQuery(enabled: boolean) {
  return useQuery({
    queryKey: warehouseKeys.stockMoves(),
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
          queryKey: warehouseKeys.stockMoves(),
        }),
        queryClient.invalidateQueries({
          queryKey: warehouseKeys.itemsRoot(),
        }),
      ]);
    },
  });
}
