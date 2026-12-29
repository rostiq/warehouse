import { useLanguage } from '@/i18n/useLanguage';
import { useCallback, useMemo, useState } from 'react';
import type { ItemWithRelationsDto, LocationDto } from '@warehouse/shared';
import {
  ArrowRightLeft,
  History,
  Package,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { StockMoveModal, StockMoveHistoryModal } from '@/features/stock-moves';
import { CreateItemModal } from '../modals/CreateItemModal';
import { ItemsTable } from './ItemsTable';
import { PaginatedItemsTable } from './PaginatedItemsTable';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { TableState } from '@/components/common/Table';
import { buildItemTree, flattenItemTree } from '@/lib/hierarchy';

type ActiveModal =
  { kind: 'item' } | { kind: 'move'; itemId?: string } | { kind: 'history' };

interface ItemsPanelProps {
  items: readonly ItemWithRelationsDto[];
  isFiltered: boolean;
  locations: readonly LocationDto[];
  selectedLocation: LocationDto | null;
  search: string;
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  canManage: boolean;
  onSearchChange: (value: string) => void;
  onClearLocationFilter: () => void;
}

export function ItemsPanel({
  items,
  isFiltered,
  locations,
  selectedLocation,
  search,
  isLoading,
  isError,
  errorMessage,
  canManage,
  onSearchChange,
  onClearLocationFilter,
}: ItemsPanelProps) {
  const { t } = useLanguage();
  const [modal, setModal] = useState<ActiveModal | null>(null);

  const openMove = useCallback((itemId: string) => {
    setModal({ kind: 'move', itemId });
  }, []);

  function closeModal() {
    setModal(null);
  }

  const nestedRows = useMemo(
    () => flattenItemTree(buildItemTree(items)),
    [items],
  );

  const state: TableState | undefined = isLoading
    ? { kind: 'loading', message: t.loadingItems }
    : isError
      ? { kind: 'error', message: errorMessage ?? t.itemsFailed }
      : undefined;

  return (
    <Card className="min-w-0 lg:min-h-0">
      <CardHeader className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b">
        <div className="min-w-0 flex-1 basis-60 space-y-1 wrap-anywhere">
          <div className="flex items-center gap-2">
            <Package className="size-4 text-muted-foreground" />
            <CardTitle>{t.items}</CardTitle>
          </div>
          <CardDescription>
            {selectedLocation
              ? `${t.location}: ${selectedLocation.code} — ${selectedLocation.name}`
              : t.itemHierarchy}
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={t.stockMove}
            aria-haspopup="dialog"
            onClick={() => setModal({ kind: 'move' })}
          >
            <ArrowRightLeft aria-hidden="true" />
            {t.stockMove}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={t.history}
            aria-haspopup="dialog"
            onClick={() => setModal({ kind: 'history' })}
          >
            <History aria-hidden="true" />
            {t.history}
          </Button>
          {canManage ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-haspopup="dialog"
              onClick={() => setModal({ kind: 'item' })}
            >
              <Plus className="size-3" />
              {t.newItem}
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-hidden">
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="relative min-w-52 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={t.search}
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

        <div className="min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {isFiltered ? (
            <ItemsTable rows={nestedRows} state={state} onMove={openMove} />
          ) : (
            <PaginatedItemsTable onMove={openMove} />
          )}
        </div>
      </CardContent>

      {canManage ? (
        <CreateItemModal
          open={modal?.kind === 'item'}
          onClose={closeModal}
          locations={locations}
          defaultLocationId={selectedLocation?.id ?? null}
        />
      ) : null}
      <StockMoveModal
        open={modal?.kind === 'move'}
        initialItemId={modal?.kind === 'move' ? modal.itemId : undefined}
        onClose={closeModal}
      />
      <StockMoveHistoryModal
        open={modal?.kind === 'history'}
        onClose={closeModal}
      />
    </Card>
  );
}
