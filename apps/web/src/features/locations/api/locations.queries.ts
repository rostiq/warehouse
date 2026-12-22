import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateLocationInput } from '@warehouse/shared';
import { warehouseRoot } from '@/lib/query-keys';
import { fetchLocations, createLocation } from './locations.api';

const locationKeys = {
  locations: () => [...warehouseRoot, 'locations'] as const,
};

export function useLocationsQuery(enabled: boolean) {
  return useQuery({
    queryKey: locationKeys.locations(),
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
        queryKey: locationKeys.locations(),
      });
    },
  });
}
