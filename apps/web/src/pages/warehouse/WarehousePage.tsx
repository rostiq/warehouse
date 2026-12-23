import { useLanguage } from '@/i18n/useLanguage';
import { useMemo, useState } from 'react';
import type { UserDto } from '@warehouse/shared';
import { ItemsPanel } from '@/features/items';
import { LocationTreePanel } from '@/features/locations';
import { WarehouseLayout } from '@/layouts/warehouse/WarehouseLayout';
import { getErrorMessage } from '@/i18n/errors';
import { canManageCatalog } from '@/lib/hierarchy';
import { useItemsQuery, useLocationsQuery } from '@/queries/warehouse-queries';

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
  const allItemsQuery = useItemsQuery({}, true);

  const trimmedSearch = search.trim();
  const filteredItemsQuery = useItemsQuery(
    {
      locationId: selectedLocationId ?? undefined,
      search: trimmedSearch.length > 0 ? trimmedSearch : undefined,
    },
    true,
  );

  const locations = locationsQuery.data ?? [];
  const allItems = allItemsQuery.data ?? [];
  const filteredItems = filteredItemsQuery.data ?? [];

  const selectedLocation = useMemo(
    () => locations.find((loc) => loc.id === selectedLocationId) ?? null,
    [locations, selectedLocationId],
  );

  const canManage = canManageCatalog(user.role);

  return (
    <WarehouseLayout user={user}>
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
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
          allItemsForParentPicker={allItems}
          locations={locations}
          selectedLocation={selectedLocation}
          search={search}
          isLoading={filteredItemsQuery.isPending}
          isError={filteredItemsQuery.isError}
          errorMessage={getErrorMessage(filteredItemsQuery.error, language)}
          canManage={canManage}
          onSearchChange={setSearch}
          onClearLocationFilter={() => setSelectedLocationId(null)}
        />
      </div>
    </WarehouseLayout>
  );
}
