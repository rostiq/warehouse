import { TableCell, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import type { TableColumn } from './Table';
import type { MouseEvent } from 'react';
import { alignment } from './table-constants';

interface TableDataRowProps<Row> {
  row: Row;
  columns: readonly TableColumn<Row>[];
  onRowClick?: (row: Row) => void;
}

export function TableDataRow<Row>({ row, columns, onRowClick }: TableDataRowProps<Row>) {
  function handleClick(event: MouseEvent<HTMLTableRowElement>) {
    if (event.defaultPrevented || !(event.target instanceof Element) ||
      event.target.closest('button, a, input, select, textarea, [role="button"]')) return;
    onRowClick?.(row);
  }
  return (
    <TableRow className={onRowClick ? 'cursor-pointer' : undefined} onClick={onRowClick ? handleClick : undefined}>
      {columns.map(({ id, cell, align, cellClassName }) => (
        <TableCell key={id} className={cn(alignment[align ?? 'left'], cellClassName)}>
          {cell(row)}
        </TableCell>
      ))}
    </TableRow>
  );
}
