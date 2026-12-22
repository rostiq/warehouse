import { useMemo, useState } from 'react';
import type { ItemWithRelationsDto, UserDto } from '@warehouse/shared';
import { ItemsPanel } from '@/features/items';
import { LocationTreePanel } from '@/features/locations';
import { StockMovesPanel } from '@/features/stock-moves';
import { WarehouseLayout } from '@/layouts/warehouse/WarehouseLayout';
import { ApiError } from '@/lib/api-client';
import { canManageCatalog } from '@/lib/hierarchy';
import {
  useItemsQuery,
  useLocationsQuery,
  useStockMovesQuery,
} from '@/queries/warehouse-queries';

interface WarehousePageProps {
  user: UserDto;
}

function getErrorMessage(error: unknown): string | null {
  if (!error) {
    return null;
  }
  if (error instanceof ApiError || error instanceof Error) {
    return error.message;
  }
  return 'Сталася невідома помилка';
}

export function WarehousePage({ user }: WarehousePageProps) {
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(
    null,
  );
  const [search, setSearch] = useState('');
  const [preselectedMoveItemId, setPreselectedMoveItemId] = useState<
    string | null
  >(null);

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
  const stockMovesQuery = useStockMovesQuery(true);

  const locations = locationsQuery.data ?? [];
  const allItems = allItemsQuery.data ?? [];
  const filteredItems = filteredItemsQuery.data ?? [];
  const stockMoves = stockMovesQuery.data ?? [];

  const selectedLocation = useMemo(
    () => locations.find((loc) => loc.id === selectedLocationId) ?? null,
    [locations, selectedLocationId],
  );

  const canManage = canManageCatalog(user.role);

  function handleSelectItemForMove(item: ItemWithRelationsDto): void {
    setPreselectedMoveItemId(item.id);
  }

  return (
    <WarehouseLayout user={user}>
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <LocationTreePanel
          locations={locations}
          isLoading={locationsQuery.isPending}
          isError={locationsQuery.isError}
          errorMessage={getErrorMessage(locationsQuery.error)}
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
          errorMessage={getErrorMessage(filteredItemsQuery.error)}
          canManage={canManage}
          onSearchChange={setSearch}
          onClearLocationFilter={() => setSelectedLocationId(null)}
          onSelectItemForMove={handleSelectItemForMove}
        />
      </div>

      <StockMovesPanel
        items={allItems}
        locations={locations}
        stockMoves={stockMoves}
        isLoading={stockMovesQuery.isPending}
        isError={stockMovesQuery.isError}
        errorMessage={getErrorMessage(stockMovesQuery.error)}
        preselectedItemId={preselectedMoveItemId}
      />
    </WarehouseLayout>
  );
}
