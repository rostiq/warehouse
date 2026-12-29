import { TableCell, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import type { TableColumn } from './Table';
import { alignment } from './table-constants';

interface TableDataRowProps<Row> {
  row: Row;
  columns: readonly TableColumn<Row>[];
}

export function TableDataRow<Row>({ row, columns }: TableDataRowProps<Row>) {
  return (
    <TableRow>
      {columns.map(({ id, cell, align, cellClassName }) => (
        <TableCell key={id} className={cn(alignment[align ?? 'left'], cellClassName)}>
          {cell(row)}
        </TableCell>
      ))}
    </TableRow>
  );
}
