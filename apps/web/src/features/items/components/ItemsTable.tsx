import type { ItemWithRelationsDto } from '@warehouse/shared';
import { ArrowRightLeft, CornerDownRight } from 'lucide-react';
import type { ItemTreeNode } from '../lib/item-tree';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface ItemsTableProps {
  nestedRows: readonly ItemTreeNode[];
  onSelectItemForMove: (item: ItemWithRelationsDto) => void;
}

export function ItemsTable({
  nestedRows,
  onSelectItemForMove,
}: ItemsTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Назва / Вкладеність</TableHead>
          <TableHead>SKU</TableHead>
          <TableHead>Локація</TableHead>
          <TableHead className="text-right">Залишок</TableHead>
          <TableHead className="text-right">Дія</TableHead>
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
                      У складі: {item.parentItem.name} ({item.parentItem.sku})
                    </p>
                  ) : null}
                </div>
              </div>
            </TableCell>
            <TableCell className="font-mono text-xs">{item.sku}</TableCell>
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
                Рух
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
