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
import { API_PATH, HTTP_STATUS } from '@/lib/api.constants';

export async function fetchCurrentUser(): Promise<UserDto | null> {
  try {
    const data = await apiRequest<{ user: UserDto }>(API_PATH.CURRENT_USER);
    return data.user;
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === HTTP_STATUS.UNAUTHORIZED) {
      return null;
    }
    throw error;
  }
}

export async function loginUser(input: LoginInput): Promise<UserDto> {
  const data = await apiRequest<{ user: UserDto }>(API_PATH.LOGIN, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.user;
}

export async function fetchDemoAvailability(): Promise<boolean> {
  try {
    const data = await apiRequest<{ enabled: boolean }>(API_PATH.DEMO_STATUS);
    return data?.enabled === true;
  } catch {
    // Normal deployments do not expose the demo endpoint.
    return false;
  }
}

export async function loginDemo(): Promise<UserDto> {
  await apiRequest<{ ok: boolean }>(API_PATH.DEMO_LOGIN, { method: 'POST' });
  const user = await fetchCurrentUser();
  if (!user) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Demo unavailable');
  }
  return user;
}

export async function logoutUser(): Promise<void> {
  await apiRequest<{ ok: boolean }>(API_PATH.LOGOUT, {
    method: 'POST',
  });
}

export async function fetchLocations(): Promise<LocationDto[]> {
  const data = await apiRequest<{ locations: LocationDto[] }>(API_PATH.LOCATIONS);
  return data.locations;
}

export async function createLocation(
  input: CreateLocationInput,
): Promise<LocationDto> {
  const data = await apiRequest<{ location: LocationDto }>(API_PATH.LOCATIONS, {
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
  const path = query ? `${API_PATH.ITEMS}?${query}` : API_PATH.ITEMS;
  const data = await apiRequest<{ items: ItemWithRelationsDto[] }>(path);
  return data.items;
}

export async function createItem(
  input: CreateItemInput,
): Promise<ItemWithRelationsDto> {
  const data = await apiRequest<{ item: ItemWithRelationsDto }>(API_PATH.ITEMS, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.item;
}

export async function fetchStockMoves(): Promise<StockMoveWithRelationsDto[]> {
  const data = await apiRequest<{ stockMoves: StockMoveWithRelationsDto[] }>(
    API_PATH.STOCK_MOVES,
  );
  return data.stockMoves;
}

export async function createStockMove(
  input: CreateStockMoveInput,
): Promise<StockMoveWithRelationsDto> {
  const data = await apiRequest<{ stockMove: StockMoveWithRelationsDto }>(
    API_PATH.STOCK_MOVES,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
  return data.stockMove;
}
