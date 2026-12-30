import { Fragment, type Key, type ReactNode } from 'react';
import { TableDataRow } from './TableDataRow';
import {
  Table as TableRoot,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { alignment } from './table-constants';

export interface TableColumn<Row> {
  id: string;
  header: ReactNode;
  cell: (row: Row) => ReactNode;
  align?: keyof typeof alignment;
  cellClassName?: string;
  headerClassName?: string;
}

export type TableState =
  | { kind: 'loading'; message: string }
  | { kind: 'error'; message: string; action?: ReactNode };

export interface TableProps<Row> {
  label: string;
  rows: readonly Row[];
  getRowKey: (row: Row) => Key;
  columns: readonly TableColumn<Row>[];
  emptyMessage: string;
  state?: TableState;
  renderRow?: (row: Row) => ReactNode;
  trailingRows?: ReactNode;
  className?: string;
}

export function Table<Row>({
  label,
  rows,
  getRowKey,
  columns,
  emptyMessage,
  state,
  renderRow,
  trailingRows,
  className,
}: TableProps<Row>) {
  if (state?.kind === 'loading') {
    return (
      <p role="status" className="py-8 text-center text-xs text-muted-foreground">
        {state.message}
      </p>
    );
  }

  if (state?.kind === 'error') {
    return (
      <div
        role="alert"
        className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
      >
        <p>{state.message}</p>
        {state.action}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div
        role="status"
        className="rounded-lg border border-dashed py-8 text-center text-xs text-muted-foreground"
      >
        {emptyMessage}
      </div>
    );
  }

  return (
    <TableRoot aria-label={label} className={className}>
      <TableHeader className="bg-muted">
        <TableRow>
          {columns.map(({ id, header, align, headerClassName }) => (
            <TableHead key={id} scope="col" className={cn(alignment[align ?? 'left'], headerClassName)}>
              {header}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <Fragment key={getRowKey(row)}>
            {renderRow ? renderRow(row) : <TableDataRow row={row} columns={columns} />}
          </Fragment>
        ))}
        {trailingRows}
      </TableBody>
    </TableRoot>
  );
}
