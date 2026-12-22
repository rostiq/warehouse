import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { ErrorState } from '@/components/common/ErrorState';
import { useMemo, useState } from 'react';
import type { ItemWithRelationsDto, LocationDto } from '@warehouse/shared';
import { Package, Plus, Search, X } from 'lucide-react';
import { CreateItemModal } from '../modals/CreateItemModal';
import { ItemsTable } from './ItemsTable';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { buildItemTree, flattenItemTree } from '../lib/item-tree';

interface ItemsPanelProps {
  items: readonly ItemWithRelationsDto[];
  allItemsForParentPicker: readonly ItemWithRelationsDto[];
  locations: readonly LocationDto[];
  selectedLocation: LocationDto | null;
  search: string;
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  canManage: boolean;
  onSearchChange: (value: string) => void;
  onClearLocationFilter: () => void;
  onSelectItemForMove: (item: ItemWithRelationsDto) => void;
}

export function ItemsPanel({
  items,
  allItemsForParentPicker,
  locations,
  selectedLocation,
  search,
  isLoading,
  isError,
  errorMessage,
  canManage,
  onSearchChange,
  onClearLocationFilter,
  onSelectItemForMove,
}: ItemsPanelProps) {
  const [showModal, setShowModal] = useState(false);

  const nestedRows = useMemo(
    () => flattenItemTree(buildItemTree(items)),
    [items],
  );

  return (
    <Card>
      <CardHeader className="border-b">
        <div className="flex items-center gap-2">
          <Package className="size-4 text-muted-foreground" />
          <CardTitle>Айтеми та вкладеність</CardTitle>
        </div>
        <CardDescription>
          {selectedLocation
            ? `Локація: ${selectedLocation.code} — ${selectedLocation.name}`
            : 'Усі локації складу (палети → коробки → одиниці)'}
        </CardDescription>
        {canManage ? (
          <CardAction>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setShowModal(true)}
            >
              <Plus className="size-3" />
              Нова позиція
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-52 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Пошук за SKU або назвою..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-8"
            />
          </div>

          {selectedLocation ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onClearLocationFilter}
            >
              {selectedLocation.code}
              <X className="size-3" />
            </Button>
          ) : null}
        </div>

        {isLoading ? (
          <LoadingState>Завантаження айтемів...</LoadingState>
        ) : isError ? (
          <ErrorState>
            {errorMessage ?? 'Не вдалося завантажити айтеми'}
          </ErrorState>
        ) : nestedRows.length === 0 ? (
          <EmptyState>Айтемів за обраним фільтром не знайдено</EmptyState>
        ) : (
          <ItemsTable
            nestedRows={nestedRows}
            onSelectItemForMove={onSelectItemForMove}
          />
        )}
      </CardContent>

      {canManage ? (
        <CreateItemModal
          open={showModal}
          onClose={() => setShowModal(false)}
          locations={locations}
          allItemsForParentPicker={allItemsForParentPicker}
          defaultLocationId={selectedLocation?.id ?? null}
        />
      ) : null}
    </Card>
  );
}
