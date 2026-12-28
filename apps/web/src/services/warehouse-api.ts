import type {
  CreateItemInput,
  CreateLocationInput,
  CreateStockMoveInput,
  ItemsQueryInput,
  ItemWithRelationsDto,
  LocationDto,
  LoginInput,
  StockMoveWithRelationsDto,
  UserDto,
} from '@warehouse/shared';
import { ApiError, apiRequest } from '@/lib/api-client';

export async function fetchCurrentUser(): Promise<UserDto | null> {
  try {
    const data = await apiRequest<{ user: UserDto }>('/api/auth/me');
    return data.user;
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export async function loginUser(input: LoginInput): Promise<UserDto> {
  const data = await apiRequest<{ user: UserDto }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.user;
}

export async function fetchDemoAvailability(): Promise<boolean> {
  try {
    const data = await apiRequest<{ enabled: boolean }>('/api/demo/status');
    return data?.enabled === true;
  } catch {
    // Normal deployments do not expose the demo endpoint.
    return false;
  }
}

export async function loginDemo(): Promise<UserDto> {
  await apiRequest<{ ok: boolean }>('/api/demo/login', { method: 'POST' });
  const user = await fetchCurrentUser();
  if (!user) {
    throw new ApiError(401, 'Demo unavailable');
  }
  return user;
}

export async function logoutUser(): Promise<void> {
  await apiRequest<{ ok: boolean }>('/api/auth/logout', {
    method: 'POST',
  });
}

export async function fetchLocations(): Promise<LocationDto[]> {
  const data = await apiRequest<{ locations: LocationDto[] }>('/api/locations');
  return data.locations;
}

export async function createLocation(
  input: CreateLocationInput,
): Promise<LocationDto> {
  const data = await apiRequest<{ location: LocationDto }>('/api/locations', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.location;
}

export async function fetchItems(
  filters: ItemsQueryInput = {},
): Promise<ItemWithRelationsDto[]> {
  const params = new URLSearchParams();
  if (filters.locationId) {
    params.set('locationId', filters.locationId);
  }
  if (filters.search) {
    params.set('search', filters.search);
  }

  const query = params.toString();
  const path = query ? `/api/items?${query}` : '/api/items';
  const data = await apiRequest<{ items: ItemWithRelationsDto[] }>(path);
  return data.items;
}

export async function createItem(
  input: CreateItemInput,
): Promise<ItemWithRelationsDto> {
  const data = await apiRequest<{ item: ItemWithRelationsDto }>('/api/items', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.item;
}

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
