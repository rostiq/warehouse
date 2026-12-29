import { useMemo } from 'react';
import { FormDialog } from '@/components/common/FormDialog';
import { Table, type TableState } from '@/components/common/Table';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/i18n/errors';
import { useLanguage } from '@/i18n/useLanguage';
import { useStockMovesQuery } from '@/queries/warehouse-queries';
import { buildHistoryColumns } from './stock-move-history-columns';

interface StockMoveHistoryModalProps {
  open: boolean;
  onClose: () => void;
}

export function StockMoveHistoryModal({
  open,
  onClose,
}: StockMoveHistoryModalProps) {
  const { t, language } = useLanguage();
  const columns = useMemo(
    () => buildHistoryColumns(t, language),
    [t, language],
  );
  const history = useStockMovesQuery(open);
  const stockMoves = history.data?.pages.flatMap((page) => page.stockMoves) ?? [];

  let state: TableState | undefined;
  if (history.isPending) {
    state = { kind: 'loading', message: t.loadingHistory };
  } else if (history.isError && !history.data) {
    state = {
      kind: 'error',
      message: getErrorMessage(history.error, language) ?? t.historyFailed,
      action: (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="mt-2"
          disabled={history.isFetching}
          onClick={() => void history.refetch()}
        >
          {t.retry}
        </Button>
      ),
    };
  }

  return (
    <FormDialog
      wide
      open={open}
      onClose={onClose}
      isPending={false}
      title={t.history}
      description={t.latestFirst}
    >
      <div className="min-w-0">
        <Table
          label={t.history}
          rows={stockMoves}
          getRowKey={(move) => move.id}
          state={state}
          emptyMessage={t.noMoves}
          columns={columns}
        />
        {history.data && history.isError ? (
          <div role="alert" className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-destructive">
            <span>{getErrorMessage(history.error, language) ?? t.historyFailed}</span>
            <Button type="button" size="sm" variant="outline" disabled={history.isFetching}
              onClick={() => void (history.isFetchNextPageError ? history.fetchNextPage() : history.refetch())}>
              {t.retry}
            </Button>
          </div>
        ) : history.hasNextPage ? (
          <div className="mt-2 text-center">
            <Button type="button" size="sm" variant="outline" disabled={history.isFetching}
              onClick={() => void history.fetchNextPage()}>
              {history.isFetchingNextPage ? t.loadingHistory : t.loadMoreItems}
            </Button>
          </div>
        ) : null}
      </div>
    </FormDialog>
  );
}
