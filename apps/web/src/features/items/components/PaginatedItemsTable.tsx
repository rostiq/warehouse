import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ItemLevelRow, ItemsQueryInput } from '@warehouse/shared';
import { Table, type TableColumn, type TableState } from '@/components/common/Table';
import { TableDataRow } from '@/components/common/TableDataRow';
import { Button } from '@/components/ui/button';
import { TableCell, TableRow } from '@/components/ui/table';
import { getErrorMessage } from '@/i18n/errors';
import { useLanguage } from '@/i18n/useLanguage';
import { useDesktopLayout } from '@/lib/useDesktopLayout';
import { useItemLevelQuery } from '@/queries/warehouse-queries';
import { buildItemColumns, type ItemDisplayRow, type MoveItemHandler, type ItemDetailsHandler } from './item-columns';

type LevelQuery = ReturnType<typeof useItemLevelQuery>;
type ItemColumns = readonly TableColumn<ItemDisplayRow>[];
interface LevelViewRow extends ItemDisplayRow {
  item: ItemLevelRow;
}

interface LevelStatusProps {
  query: LevelQuery;
  columnCount: number;
  parentName?: string;
}

function LevelStatus({ query, columnCount, parentName }: LevelStatusProps) {
  const { t, language } = useLanguage();
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const label = parentName ? `${t.loadMoreItems}: ${parentName}` : t.loadMoreItems;

  if (query.isPending || query.isFetchingNextPage) {
    return (
      <TableRow>
        <TableCell colSpan={columnCount}>
          <p role="status" className="py-2 text-center text-xs text-muted-foreground">{t.loadingItems}</p>
        </TableCell>
      </TableRow>
    );
  }

  if (query.isError) {
    return (
      <TableRow>
        <TableCell colSpan={columnCount}>
          <div role="alert" className="flex flex-wrap items-center justify-center gap-2 text-xs text-destructive">
            <span>{getErrorMessage(query.error, language) ?? t.itemsFailed}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={query.isFetching}
              onClick={() => void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())}
            >
              {t.retry}
            </Button>
          </div>
        </TableCell>
      </TableRow>
    );
  }

  if (query.hasNextPage) {
    return (
      <TableRow>
        <TableCell colSpan={columnCount} className="text-center">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={label}
            disabled={query.isFetching}
            onClick={() => void query.fetchNextPage()}
          >
            {t.loadMoreItems}
          </Button>
        </TableCell>
      </TableRow>
    );
  }

  if (items.length === 0) {
    return (
      <TableRow>
        <TableCell colSpan={columnCount}>
          <p role="status" className="py-2 text-center text-xs text-muted-foreground">{t.noItems}</p>
        </TableCell>
      </TableRow>
    );
  }

  return null;
}

interface ExpandableRowProps {
  item: ItemLevelRow;
  depth: number;
  columns: ItemColumns;
  filters: ItemsQueryInput;
  onDetails: ItemDetailsHandler;
  compact: boolean;
}

function ExpandableRow({ item, depth, columns, filters, onDetails, compact }: ExpandableRowProps) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(false);

  const expandControl = item.hasChildren ? (
    <Button
      type="button"
      size="icon-xs"
      variant="ghost"
      aria-label={`${expanded ? t.collapseItems : t.expandItems}: ${item.name}`}
      aria-expanded={expanded}
      onClick={() => setExpanded((value) => !value)}
    >
      {expanded ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
    </Button>
  ) : compact ? null : <span aria-hidden="true" className="size-6 shrink-0" />;

  return (
    <>
      <TableDataRow row={{ item, depth, expandControl }} columns={columns} onRowClick={({ item }) => onDetails(item)} />
      {item.hasChildren && expanded ? (
        <ChildLevel parent={item} depth={depth + 1} columns={columns} filters={filters} onDetails={onDetails} compact={compact} />
      ) : null}
    </>
  );
}

interface ChildLevelProps {
  parent: ItemLevelRow;
  depth: number;
  columns: ItemColumns;
  filters: ItemsQueryInput;
  onDetails: ItemDetailsHandler;
  compact: boolean;
}

function ChildLevel({ parent, depth, columns, filters, onDetails, compact }: ChildLevelProps) {
  const query = useItemLevelQuery(parent.id, filters);
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <>
      {items.map((item) => <ExpandableRow key={item.id} item={item} depth={depth} columns={columns} filters={filters} onDetails={onDetails} compact={compact} />)}
      <LevelStatus query={query} columnCount={columns.length} parentName={parent.name} />
    </>
  );
}

interface PaginatedItemsTableProps {
  onMove: MoveItemHandler;
  onDetails: ItemDetailsHandler;
  filters: ItemsQueryInput;
  enabled: boolean;
}

export function PaginatedItemsTable({ onMove, onDetails, filters, enabled }: PaginatedItemsTableProps) {
  const { t, language } = useLanguage();
  const query = useItemLevelQuery(undefined, filters, enabled);
  const compact = !useDesktopLayout();
  const columns = useMemo(() => buildItemColumns(t, onMove, { compact, onDetails }), [t, onMove, compact, onDetails]);
  const rows: LevelViewRow[] = query.data?.pages.flatMap((page) =>
    page.items.map((item) => ({ item, depth: 0 })),
  ) ?? [];

  const state: TableState | undefined = !enabled || query.isPending
    ? { kind: 'loading', message: t.loadingItems }
    : query.isError && !query.data
      ? {
          kind: 'error',
          message: getErrorMessage(query.error, language) ?? t.itemsFailed,
          action: <Button type="button" size="sm" variant="outline" onClick={() => void query.refetch()}>{t.retry}</Button>,
        }
      : undefined;

  const hasNestedMatches = enabled && !state &&
    Boolean(filters.locationId || filters.search) && rows.some(({ item }) => item.hasChildren);
  return (
    <>
      {hasNestedMatches ? (
        <p className="pb-2 text-xs text-muted-foreground">{t.nestedFilterHint}</p>
      ) : null}
      <Table<LevelViewRow>
        label={t.items}
        className={compact ? "table-fixed" : undefined}
        rows={rows}
        getRowKey={({ item }) => item.id}
        columns={columns}
        emptyMessage={t.noItems}
        state={state}
        renderRow={({ item, depth }) => <ExpandableRow item={item} depth={depth} columns={columns} filters={filters} onDetails={onDetails} compact={compact} />}
        trailingRows={<LevelStatus query={query} columnCount={columns.length} />}
      />
    </>
  );
}
