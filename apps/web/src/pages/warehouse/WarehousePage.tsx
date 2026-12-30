import { useLanguage } from '@/i18n/useLanguage';
import { useState } from 'react';
import type { ItemsQueryInput, UserDto } from '@warehouse/shared';
import { ItemsPanel } from '@/features/items';
import { LocationsNavigation } from '@/features/locations';
import { getErrorMessage } from '@/i18n/errors';
import { canManageCatalog } from '@/lib/hierarchy';
import { useLocationsQuery } from '@/queries/warehouse-queries';
import { useDebouncedSearch } from '@/lib/useDebouncedSearch';

interface WarehousePageProps {
  user: UserDto;
}

export function WarehousePage({ user }: WarehousePageProps) {
  const { language } = useLanguage();
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(
    null,
  );
  const [search, setSearch] = useState('');

  const locationsQuery = useLocationsQuery(true);

  const trimmedSearch = search.trim();
  const debouncedSearch = useDebouncedSearch(trimmedSearch);
  const isSearchReady = trimmedSearch === '' || trimmedSearch === debouncedSearch;
  const filters: ItemsQueryInput = {
    locationId: selectedLocationId ?? undefined,
    search: trimmedSearch || undefined,
  };
  const locations = locationsQuery.data ?? [];

  const selectedLocation = locations.find((loc) => loc.id === selectedLocationId) ?? null;

  const canManage = canManageCatalog(user.role);

  return (
    <div className="grid min-w-0 gap-6 lg:min-h-0 lg:flex-1 lg:grid-rows-[auto_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
      <LocationsNavigation
        locations={locations}
        isLoading={locationsQuery.isPending}
        isError={locationsQuery.isError}
        errorMessage={getErrorMessage(locationsQuery.error, language)}
        selectedLocationId={selectedLocationId}
        canManage={canManage}
        onSelectLocation={setSelectedLocationId}
      />

      <ItemsPanel
        filters={filters}
        isSearchReady={isSearchReady}
        locations={locations}
        selectedLocation={selectedLocation}
        search={search}
        canManage={canManage}
        onSearchChange={setSearch}
        onClearLocationFilter={() => setSelectedLocationId(null)}
      />
    </div>
  );
}
