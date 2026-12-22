import type { StockMoveWithRelationsDto } from '@warehouse/shared';
import { ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface StockMoveTableProps {
  stockMoves: readonly StockMoveWithRelationsDto[];
}

export function StockMoveTable({ stockMoves }: StockMoveTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Дата</TableHead>
          <TableHead>Айтем</TableHead>
          <TableHead>Маршрут</TableHead>
          <TableHead className="text-right">Кількість</TableHead>
          <TableHead>Виконав</TableHead>
          <TableHead>Примітка</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {stockMoves.map((move) => (
          <TableRow key={move.id}>
            <TableCell className="text-xs text-muted-foreground">
              {formatTimestamp(move.createdAt)}
            </TableCell>
            <TableCell>
              <p className="font-medium">{move.item.name}</p>
              <p className="font-mono text-[11px] text-muted-foreground">
                {move.item.sku}
              </p>
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-1.5 text-xs">
                <Badge variant="outline">
                  {move.fromLocation ? move.fromLocation.code : 'Зовні'}
                </Badge>
                <ArrowRight className="size-3 text-muted-foreground" />
                <Badge variant="secondary">
                  {move.toLocation ? move.toLocation.code : 'Зовні'}
                </Badge>
              </div>
            </TableCell>
            <TableCell className="text-right font-medium tabular-nums">
              {move.quantity} {move.item.unit}
            </TableCell>
            <TableCell className="text-xs">
              <span className="font-medium">{move.performedBy.name}</span>{' '}
              <span className="text-muted-foreground">
                ({move.performedBy.role})
              </span>
            </TableCell>
            <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
              {move.note ?? '—'}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
