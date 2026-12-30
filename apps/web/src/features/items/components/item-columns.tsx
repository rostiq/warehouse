import { ArrowRightLeft, CornerDownRight } from 'lucide-react';
import type { TableColumn } from '@/components/common/Table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Messages } from '@/i18n/messages';
import type { ItemWithRelationsDto } from '@warehouse/shared';
import type { ReactNode } from 'react';

export interface ItemDisplayRow {
  item: ItemWithRelationsDto;
  depth: number;
  expandControl?: ReactNode;
}

export type MoveItemHandler = (itemId: string) => void;
export type ItemDetailsHandler = (item: ItemWithRelationsDto) => void;

interface ItemColumnOptions {
  compact?: boolean;
  onDetails?: ItemDetailsHandler;
}

const COMPACT_MAX_INDENT = 1;

export function buildItemColumns(
  t: Messages,
  onMove: MoveItemHandler,
  { compact = false, onDetails }: ItemColumnOptions = {},
): TableColumn<ItemDisplayRow>[] {
  const columns: TableColumn<ItemDisplayRow>[] = [
    {
      id: 'name',
      header: compact ? t.name : t.itemName,
      headerClassName: compact ? 'w-[44%] px-1 whitespace-normal text-xs' : undefined,
      cellClassName: cn('whitespace-normal', compact && 'px-1'),
      cell: ({ item, depth, expandControl }) => (
        <div className="flex min-w-0 items-center">
          {Array.from({ length: compact ? Math.min(depth, COMPACT_MAX_INDENT) : depth }, (_, level) => (
            <span key={level} aria-hidden="true" className={compact ? "w-2 shrink-0" : "w-[18px] shrink-0"} />
          ))}
          {depth > 0 && !compact ? (
            <CornerDownRight className="mr-1.5 size-3.5 shrink-0 text-muted-foreground" />
          ) : null}
          {expandControl}
          <div className="min-w-0">
            {onDetails ? (
              <Button type="button" variant="link" size="xs"
                className={cn("h-auto min-w-0 max-w-full shrink justify-start px-0 text-left text-foreground whitespace-normal wrap-anywhere", !compact && "text-sm")}
                aria-label={`${t.viewItemDetails}: ${item.name}`}
                aria-haspopup="dialog" onClick={() => onDetails(item)}>
                {item.name}
              </Button>
            ) : <p className="font-medium">{item.name}</p>}
            {item.parentItem && !compact ? (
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
      headerClassName: compact ? 'w-[31%] px-1 text-xs' : undefined,
      cellClassName: cn('font-mono text-xs', compact && 'px-1 whitespace-normal wrap-anywhere'),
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
      headerClassName: compact ? 'w-1/4 px-1 whitespace-normal text-xs' : undefined,
      align: 'right',
      cellClassName: cn('font-medium tabular-nums', compact && 'px-1 text-xs whitespace-normal wrap-anywhere'),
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
  return compact ? columns.filter(({ id }) => id !== 'location' && id !== 'move') : columns;
}
