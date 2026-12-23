import { useMemo } from 'react';
import { ArrowRightLeft, CornerDownRight } from 'lucide-react';
import { Table, type TableColumn, type TableState } from '@/components/common/Table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Messages } from '@/i18n/messages';
import { useLanguage } from '@/i18n/useLanguage';
import type { ItemTreeNode } from '@/lib/hierarchy';

interface ItemsTableProps {
  rows: readonly ItemTreeNode[];
  state?: TableState;
  onMove: (itemId: string) => void;
}

function buildItemColumns(
  t: Messages,
  onMove: ItemsTableProps['onMove'],
): TableColumn<ItemTreeNode>[] {
  return [
    {
      id: 'name',
      header: t.itemName,
      cellClassName: 'whitespace-normal',
      cell: ({ item, depth }) => (
        <div className="flex items-center">
          {Array.from({ length: depth }, (_, level) => (
            <span key={level} aria-hidden="true" className="w-[18px] shrink-0" />
          ))}
          {depth > 0 ? (
            <CornerDownRight className="mr-1.5 size-3.5 shrink-0 text-muted-foreground" />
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

export function ItemsTable({ rows, state, onMove }: ItemsTableProps) {
  const { t } = useLanguage();
  const columns = useMemo(() => buildItemColumns(t, onMove), [t, onMove]);

  return (
    <Table
      label={t.items}
      rows={rows}
      getRowKey={({ item }) => item.id}
      state={state}
      emptyMessage={t.noItems}
      columns={columns}
    />
  );
}
