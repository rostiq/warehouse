import type {
  CreateItemInput,
  ItemWithRelationsDto,
  ItemsQueryInput,
} from '@warehouse/shared';
import { apiRequest } from '@/lib/api-client';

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
