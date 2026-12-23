import { ArrowRight } from 'lucide-react';
import { FormDialog } from '@/components/common/FormDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/i18n/errors';
import { useLanguage } from '@/i18n/useLanguage';
import { useStockMovesQuery } from '@/queries/warehouse-queries';
import { Table, type TableState } from '@/components/common/Table';

interface StockMoveHistoryModalProps {
  open: boolean;
  onClose: () => void;
}

function formatTimestamp(isoString: string, language: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleString(language, {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function StockMoveHistoryModal({
  open,
  onClose,
}: StockMoveHistoryModalProps) {
  const { t, language } = useLanguage();
  const history = useStockMovesQuery(open);
  const stockMoves = history.data ?? [];

  let state: TableState | undefined;
  if (history.isPending) {
    state = { kind: 'loading', message: t.loadingHistory };
  } else if (history.isError) {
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
          columns={[
            {
              id: 'date',
              header: t.date,
              cellClassName: 'text-xs text-muted-foreground',
              cell: (move) => formatTimestamp(move.createdAt, language),
            },
            {
              id: 'item',
              header: t.item,
              cell: (move) => (
                <>
                  <p className="font-medium">{move.item.name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {move.item.sku}
                  </p>
                </>
              ),
            },
            {
              id: 'route',
              header: t.route,
              cell: (move) => (
                <div className="flex items-center gap-1.5 text-xs">
                  <Badge variant="outline">
                    {move.fromLocation ? move.fromLocation.code : t.outside}
                  </Badge>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <Badge variant="secondary">
                    {move.toLocation ? move.toLocation.code : t.outside}
                  </Badge>
                </div>
              ),
            },
            {
              id: 'quantity',
              header: t.quantity,
              align: 'right',
              cellClassName: 'font-medium tabular-nums',
              cell: (move) => `${move.quantity} ${move.item.unit}`,
            },
            {
              id: 'performedBy',
              header: t.performedBy,
              cellClassName: 'text-xs',
              cell: (move) => (
                <>
                  <span className="font-medium">{move.performedBy.name}</span>{' '}
                  <span className="text-muted-foreground">
                    ({move.performedBy.role})
                  </span>
                </>
              ),
            },
            {
              id: 'note',
              header: t.note,
              cellClassName: 'max-w-xs truncate text-xs text-muted-foreground',
              cell: (move) => move.note ?? '—',
            },
          ]}
        />
      </div>
    </FormDialog>
  );
}
