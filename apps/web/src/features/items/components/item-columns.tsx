import { ArrowRightLeft, CornerDownRight } from 'lucide-react';
import type { TableColumn } from '@/components/common/Table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Messages } from '@/i18n/messages';
import type { ItemWithRelationsDto } from '@warehouse/shared';
import type { ReactNode } from 'react';

export interface ItemDisplayRow {
  item: ItemWithRelationsDto;
  depth: number;
  expandControl?: ReactNode;
}

export type MoveItemHandler = (itemId: string) => void;

export function buildItemColumns(
  t: Messages,
  onMove: MoveItemHandler,
): TableColumn<ItemDisplayRow>[] {
  return [
    {
      id: 'name',
      header: t.itemName,
      cellClassName: 'whitespace-normal',
      cell: ({ item, depth, expandControl }) => (
        <div className="flex items-center">
          {Array.from({ length: depth }, (_, level) => (
            <span key={level} aria-hidden="true" className="w-[18px] shrink-0" />
          ))}
          {depth > 0 ? (
            <CornerDownRight className="mr-1.5 size-3.5 shrink-0 text-muted-foreground" />
          ) : null}
          {expandControl}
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
      ),
    },
    {
      id: 'sku',
      header: 'SKU',
      cellClassName: 'font-mono text-xs',
      cell: ({ item }) => item.sku,
    },
    {
      id: 'location',
      header: t.location,
      cell: ({ item }) => (
        <Badge variant="outline">
          {item.location.code} · {item.location.name}
        </Badge>
      ),
    },
    {
      id: 'quantity',
      header: t.onHand,
      align: 'right',
      cellClassName: 'font-medium tabular-nums',
      cell: ({ item }) => `${item.quantity} ${item.unit}`,
    },
    {
      id: 'move',
      header: t.action,
      align: 'right',
      cell: ({ item }) => (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-haspopup="dialog"
          onClick={() => onMove(item.id)}
        >
          <ArrowRightLeft className="size-3" />
          {t.move}
        </Button>
      ),
    },
  ];
}
