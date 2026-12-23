import { useMemo } from 'react';
import { Table, type TableState } from '@/components/common/Table';
import { useLanguage } from '@/i18n/useLanguage';
import type { ItemTreeNode } from '@/lib/hierarchy';
import { buildItemColumns, type MoveItemHandler } from './item-columns';

interface ItemsTableProps {
  rows: readonly ItemTreeNode[];
  state?: TableState;
  onMove: MoveItemHandler;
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
