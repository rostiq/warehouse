import {
  useMutation,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import type {
  CreateItemInput,
  CreateLocationInput,
  CreateStockMoveInput,
  ItemsQueryInput,
  ItemLevelCursor,
  CreatedAtCursor,
  LoginInput,
  UserDto,
} from '@warehouse/shared';
import {
  createItem,
  createLocation,
  createStockMove,
  fetchCurrentUser,
  fetchDemoAvailability,
  loginDemo,
  fetchItems,
  fetchItemLevel,
  fetchItemParentOptionsPage,
  fetchItemMoveOptionsPage,
  fetchItemMoveOption,
  fetchLocations,
  fetchStockMovesPage,
  loginUser,
  logoutUser,
} from '@/services/warehouse-api';

const AUTH_QUERY_SEGMENT = 'auth';
const SESSION_QUERY_OPTIONS = { retry: false, staleTime: 60_000 } as const;

export const warehouseKeys = {
  all: ['warehouse'] as const,
  auth: () => [...warehouseKeys.all, AUTH_QUERY_SEGMENT] as const,
  demoAvailability: () => ['stage-demo-availability'] as const,
  locations: () => [...warehouseKeys.all, 'locations'] as const,
  itemsRoot: () => [...warehouseKeys.all, 'items'] as const,
  items: (filters: ItemsQueryInput) =>
    [...warehouseKeys.itemsRoot(), filters] as const,
  itemMoveOptions: (search: string) => [...warehouseKeys.itemsRoot(), 'move-options', 'page', search] as const,
  itemMoveOption: (id: string | undefined) => [...warehouseKeys.itemsRoot(), 'move-options', 'item', id ?? null] as const,
  itemParentOptions: (search: string) => [...warehouseKeys.itemsRoot(), 'parent-options', search] as const,
  itemLevel: (parentItemId?: string) =>
    [...warehouseKeys.itemsRoot(), 'level', parentItemId ?? null] as const,
  stockMoves: () => [...warehouseKeys.all, 'stock-moves'] as const,
};

function cacheAuthenticatedUser(queryClient: QueryClient, user: UserDto) {
  queryClient.setQueryData(warehouseKeys.auth(), user);
}

export function useSessionQuery() {
  return useQuery({
    queryKey: warehouseKeys.auth(),
    queryFn: fetchCurrentUser,
    ...SESSION_QUERY_OPTIONS,
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: LoginInput) => loginUser(input),
    onSuccess: (user) => cacheAuthenticatedUser(queryClient, user),
  });
}

export function useDemoAvailabilityQuery() {
  return useQuery({
    queryKey: warehouseKeys.demoAvailability(),
    queryFn: fetchDemoAvailability,
    ...SESSION_QUERY_OPTIONS,
  });
}

export function useDemoLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: loginDemo,
    onSuccess: (user) => cacheAuthenticatedUser(queryClient, user),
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
        predicate: (query) => query.queryKey[1] !== AUTH_QUERY_SEGMENT,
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
    queryFn: ({ signal }) => fetchItems(filters, signal),
    enabled,
  });
}

export function useItemParentOptionsPageQuery(search: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: warehouseKeys.itemParentOptions(search),
    queryFn: ({ pageParam, signal }) => fetchItemParentOptionsPage(search, pageParam, signal),
    initialPageParam: null as ItemLevelCursor | null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled,
  });
}

export function useItemMoveOptionsPageQuery(search: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: warehouseKeys.itemMoveOptions(search),
    queryFn: ({ pageParam, signal }) => fetchItemMoveOptionsPage(search, pageParam, signal),
    initialPageParam: null as CreatedAtCursor | null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled,
  });
}

export function useItemMoveOptionQuery(id: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: warehouseKeys.itemMoveOption(id),
    queryFn: ({ signal }) => {
      if (!id) throw new Error('Missing stock move item ID');
      return fetchItemMoveOption(id, signal);
    },
    enabled: enabled && id !== undefined,
  });
}

export function useItemLevelQuery(parentItemId?: string) {
  return useInfiniteQuery({
    queryKey: warehouseKeys.itemLevel(parentItemId),
    queryFn: ({ pageParam, signal }) => fetchItemLevel(parentItemId, pageParam, signal),
    initialPageParam: null as ItemLevelCursor | null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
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
  return useInfiniteQuery({
    queryKey: warehouseKeys.stockMoves(),
    queryFn: ({ pageParam, signal }) => fetchStockMovesPage(pageParam, signal),
    initialPageParam: null as CreatedAtCursor | null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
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
