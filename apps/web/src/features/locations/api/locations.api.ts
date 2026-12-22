import type { CreateLocationInput, LocationDto } from '@warehouse/shared';
import { apiRequest } from '@/lib/api-client';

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
