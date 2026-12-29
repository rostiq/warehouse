import {
  API_ERROR_CODE,
  API_ERROR_MESSAGE,
  DemoStatusResponseSchema,
  ItemResponseSchema,
  ItemLevelResponseSchema,
  ItemParentOptionsPageResponseSchema,
  ItemMoveOptionsPageResponseSchema,
  ItemMoveOptionResponseSchema,
  type ItemMoveOptionsPageResponse,
  type ItemMoveOptionDto,
  type ItemParentOptionsPageResponse,
  type ItemLevelCursor,
  type ItemLevelResponse,
  LocationResponseSchema,
  LocationsResponseSchema,
  OkResponseSchema,
  StockMoveResponseSchema,
  StockMovesPageResponseSchema,
  type StockMovesPageResponse,
  type CreatedAtCursor,
  UserResponseSchema,
  type CreateItemInput,
  type CreateLocationInput,
  type CreateStockMoveInput,
  type ItemsQueryInput,
  type ItemWithRelationsDto,
  type LocationDto,
  type LoginInput,
  type StockMoveWithRelationsDto,
  type UserDto,
} from '@warehouse/shared';
import { ApiError, apiRequest } from '@/lib/api-client';
import { API_PATH, HTTP_STATUS } from '@/lib/api.constants';

export async function fetchCurrentUser(signal?: AbortSignal): Promise<UserDto | null> {
  try {
    const data = await apiRequest(API_PATH.CURRENT_USER, UserResponseSchema, { signal });
    return data.user;
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === HTTP_STATUS.UNAUTHORIZED) {
      return null;
    }
    throw error;
  }
}

export async function loginUser(input: LoginInput): Promise<UserDto> {
  const data = await apiRequest(API_PATH.LOGIN, UserResponseSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.user;
}

export async function fetchDemoAvailability(): Promise<boolean> {
  try {
    const data = await apiRequest(API_PATH.DEMO_STATUS, DemoStatusResponseSchema);
    return data.enabled;
  } catch {
    // Normal deployments do not expose the demo endpoint.
    return false;
  }
}

export async function loginDemo(): Promise<UserDto> {
  await apiRequest(API_PATH.DEMO_LOGIN, OkResponseSchema, { method: 'POST' });
  const user = await fetchCurrentUser();
  if (!user) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, API_ERROR_MESSAGE[API_ERROR_CODE.DEMO_UNAVAILABLE], {}, API_ERROR_CODE.DEMO_UNAVAILABLE);
  }
  return user;
}

export async function logoutUser(): Promise<void> {
  await apiRequest(API_PATH.LOGOUT, OkResponseSchema, {
    method: 'POST',
  });
}

export async function fetchLocations(signal?: AbortSignal): Promise<LocationDto[]> {
  const data = await apiRequest(API_PATH.LOCATIONS, LocationsResponseSchema, { signal });
  return data.locations;
}

export async function createLocation(
  input: CreateLocationInput,
): Promise<LocationDto> {
  const data = await apiRequest(API_PATH.LOCATIONS, LocationResponseSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.location;
}

function appendCreatedAtCursor(params: URLSearchParams, cursor: CreatedAtCursor | null) {
  if (cursor) {
    params.set('afterCreatedAt', cursor.createdAt);
    params.set('afterId', cursor.id);
  }
}

export async function fetchItemParentOptionsPage(
  search: string,
  cursor: ItemLevelCursor | null,
  signal: AbortSignal,
): Promise<ItemParentOptionsPageResponse> {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  appendCreatedAtCursor(params, cursor);
  const query = params.toString();
  return apiRequest(
    query ? `${API_PATH.ITEM_PARENT_OPTIONS_PAGE}?${query}` : API_PATH.ITEM_PARENT_OPTIONS_PAGE,
    ItemParentOptionsPageResponseSchema,
    { signal },
  );
}

export async function fetchItemMoveOptionsPage(
  search: string,
  cursor: CreatedAtCursor | null,
  signal: AbortSignal,
): Promise<ItemMoveOptionsPageResponse> {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  appendCreatedAtCursor(params, cursor);
  const query = params.toString();
  return apiRequest(
    query ? `${API_PATH.ITEM_MOVE_OPTIONS_PAGE}?${query}` : API_PATH.ITEM_MOVE_OPTIONS_PAGE,
    ItemMoveOptionsPageResponseSchema,
    { signal },
  );
}

export async function fetchItemMoveOption(
  id: string,
  signal: AbortSignal,
): Promise<ItemMoveOptionDto> {
  const data = await apiRequest(
    `${API_PATH.ITEM_MOVE_OPTIONS}/${encodeURIComponent(id)}`,
    ItemMoveOptionResponseSchema,
    { signal },
  );
  return data.item;
}

export async function fetchItemLevel(
  parentItemId: string | undefined,
  filters: ItemsQueryInput,
  cursor: ItemLevelCursor | null,
  signal: AbortSignal,
): Promise<ItemLevelResponse> {
  const params = new URLSearchParams();
  if (parentItemId) params.set('parentItemId', parentItemId);
  if (filters.locationId) params.set('locationId', filters.locationId);
  if (filters.search) params.set('search', filters.search);
  appendCreatedAtCursor(params, cursor);
  const query = params.toString();
  return apiRequest(
    query ? `${API_PATH.ITEM_LEVEL}?${query}` : API_PATH.ITEM_LEVEL,
    ItemLevelResponseSchema,
    { signal },
  );
}

export async function createItem(
  input: CreateItemInput,
): Promise<ItemWithRelationsDto> {
  const data = await apiRequest(API_PATH.ITEMS, ItemResponseSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.item;
}

export async function fetchStockMovesPage(
  cursor: CreatedAtCursor | null,
  signal: AbortSignal,
): Promise<StockMovesPageResponse> {
  const params = new URLSearchParams();
  appendCreatedAtCursor(params, cursor);
  const query = params.toString();
  return apiRequest(
    query ? `${API_PATH.STOCK_MOVES_PAGE}?${query}` : API_PATH.STOCK_MOVES_PAGE,
    StockMovesPageResponseSchema, { signal },
  );
}

export async function createStockMove(
  input: CreateStockMoveInput,
): Promise<StockMoveWithRelationsDto> {
  const data = await apiRequest(
    API_PATH.STOCK_MOVES,
    StockMoveResponseSchema,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
  return data.stockMove;
}
