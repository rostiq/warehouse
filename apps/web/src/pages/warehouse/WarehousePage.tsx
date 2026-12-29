import { useLanguage } from '@/i18n/useLanguage';
import { useState } from 'react';
import type { UserDto } from '@warehouse/shared';
import { ItemsPanel } from '@/features/items';
import { LocationTreePanel } from '@/features/locations';
import { getErrorMessage } from '@/i18n/errors';
import { canManageCatalog } from '@/lib/hierarchy';
import { useItemsQuery, useLocationsQuery } from '@/queries/warehouse-queries';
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
  const isFiltered = Boolean(trimmedSearch || selectedLocationId);
  const debouncedSearch = useDebouncedSearch(trimmedSearch);
  const isSearchReady = trimmedSearch === '' || trimmedSearch === debouncedSearch;
  const filteredItemsQuery = useItemsQuery(
    {
      locationId: selectedLocationId ?? undefined,
      search: trimmedSearch.length > 0 ? trimmedSearch : undefined,
    },
    isFiltered && isSearchReady,
  );

  const locations = locationsQuery.data ?? [];
  const filteredItems = filteredItemsQuery.data ?? [];

  const selectedLocation = locations.find((loc) => loc.id === selectedLocationId) ?? null;

  const canManage = canManageCatalog(user.role);

  return (
    <div className="grid min-w-0 gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[320px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
      <LocationTreePanel
        locations={locations}
        isLoading={locationsQuery.isPending}
        isError={locationsQuery.isError}
        errorMessage={getErrorMessage(locationsQuery.error, language)}
        selectedLocationId={selectedLocationId}
        canManage={canManage}
        onSelectLocation={setSelectedLocationId}
      />

      <ItemsPanel
        items={filteredItems}
        isFiltered={isFiltered}
        locations={locations}
        selectedLocation={selectedLocation}
        search={search}
        isLoading={!isSearchReady || filteredItemsQuery.isPending}
        isError={isSearchReady && filteredItemsQuery.isError}
        errorMessage={getErrorMessage(filteredItemsQuery.error, language)}
        canManage={canManage}
        onSearchChange={setSearch}
        onClearLocationFilter={() => setSelectedLocationId(null)}
      />
    </div>
  );
}
