import { useLanguage } from '@/i18n/useLanguage';
import { useMemo, useState } from 'react';
import type { ItemWithRelationsDto, LocationDto } from '@warehouse/shared';
import {
  ArrowRightLeft,
  CornerDownRight,
  Package,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { CreateItemModal } from '../modals/CreateItemModal';
import { Badge } from '@/components/ui/badge';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { buildItemTree, flattenItemTree } from '@/lib/hierarchy';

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
  const { t } = useLanguage();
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
          <CardTitle>{t.items}</CardTitle>
        </div>
        <CardDescription>
          {selectedLocation
            ? `${t.location}: ${selectedLocation.code} — ${selectedLocation.name}`
            : t.itemHierarchy}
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
              {t.newItem}
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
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

        {isLoading ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            {t.loadingItems}
          </p>
        ) : isError ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            {errorMessage ?? t.itemsFailed}
          </div>
        ) : nestedRows.length === 0 ? (
          <div className="rounded-lg border border-dashed py-8 text-center text-xs text-muted-foreground">
            {t.noItems}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.itemName}</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>{t.location}</TableHead>
                <TableHead className="text-right">{t.onHand}</TableHead>
                <TableHead className="text-right">{t.action}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {nestedRows.map(({ item, depth }) => (
                <TableRow key={item.id}>
                  <TableCell className="whitespace-normal">
                    <div
                      className="flex items-center gap-1.5"
                      style={{ paddingLeft: `${depth * 18}px` }}
                    >
                      {depth > 0 ? (
                        <CornerDownRight className="size-3.5 shrink-0 text-muted-foreground" />
                      ) : null}
                      <div>
                        <p className="font-medium">{item.name}</p>
                        {item.parentItem ? (
                          <p className="text-[11px] text-muted-foreground">
                            {t.inside} {item.parentItem.name} (
                            {item.parentItem.sku})
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {item.sku}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {item.location.code} · {item.location.name}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {item.quantity} {item.unit}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => onSelectItemForMove(item)}
                    >
                      <ArrowRightLeft className="size-3" />
                      {t.move}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
