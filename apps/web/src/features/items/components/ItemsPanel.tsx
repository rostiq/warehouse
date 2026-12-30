import { useLanguage } from '@/i18n/useLanguage';
import { useCallback, useState } from 'react';
import { ITEM_SEARCH_MAX_LENGTH, type ItemWithRelationsDto, type ItemsQueryInput, type LocationDto } from '@warehouse/shared';
import {
  ArrowRightLeft,
  History,
  Package,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { StockMoveModal, StockMoveHistoryModal } from '@/features/stock-moves';
import { ItemDetailsModal } from '../modals/ItemDetailsModal';
import { CreateItemModal } from '../modals/CreateItemModal';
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

type ActiveModal =
  { kind: 'item' } | { kind: 'move'; itemId?: string } | { kind: 'history' } |
  { kind: 'details'; item: ItemWithRelationsDto };

interface ItemsPanelProps {
  filters: ItemsQueryInput;
  isSearchReady: boolean;
  locations: readonly LocationDto[];
  selectedLocation: LocationDto | null;
  search: string;
  canManage: boolean;
  onSearchChange: (value: string) => void;
  onClearLocationFilter: () => void;
}

export function ItemsPanel({
  filters,
  isSearchReady,
  locations,
  selectedLocation,
  search,
  canManage,
  onSearchChange,
  onClearLocationFilter,
}: ItemsPanelProps) {
  const { t } = useLanguage();
  const [modal, setModal] = useState<ActiveModal | null>(null);

  const openMove = useCallback((itemId: string) => {
    setModal({ kind: 'move', itemId });
  }, []);

  const openDetails = useCallback((item: ItemWithRelationsDto) => {
    setModal({ kind: 'details', item });
  }, []);

  function closeModal() {
    setModal(null);
  }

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
              maxLength={ITEM_SEARCH_MAX_LENGTH}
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
          <PaginatedItemsTable
            key={JSON.stringify(filters)}
            filters={filters}
            enabled={isSearchReady}
            onMove={openMove}
            onDetails={openDetails}
          />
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
      {modal?.kind === 'details' ? (
        <ItemDetailsModal item={modal.item} onClose={closeModal} onMove={openMove} />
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
