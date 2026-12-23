import { ArrowRight } from 'lucide-react';
import { FormDialog } from '@/components/common/FormDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/i18n/errors';
import { useLanguage } from '@/i18n/useLanguage';
import { useStockMovesQuery } from '@/queries/warehouse-queries';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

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
        {history.isPending ? (
          <p
            role="status"
            className="py-8 text-center text-xs text-muted-foreground"
          >
            {t.loadingHistory}
          </p>
        ) : history.isError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <p>{getErrorMessage(history.error, language) ?? t.historyFailed}</p>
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
          </div>
        ) : stockMoves.length === 0 ? (
          <div className="rounded-lg border border-dashed py-8 text-center text-xs text-muted-foreground">
            {t.noMoves}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.date}</TableHead>
                <TableHead>{t.item}</TableHead>
                <TableHead>{t.route}</TableHead>
                <TableHead className="text-right">{t.quantity}</TableHead>
                <TableHead>{t.performedBy}</TableHead>
                <TableHead>{t.note}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stockMoves.map((move) => (
                <TableRow key={move.id}>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatTimestamp(move.createdAt, language)}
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
                        {move.fromLocation ? move.fromLocation.code : t.outside}
                      </Badge>
                      <ArrowRight className="size-3 text-muted-foreground" />
                      <Badge variant="secondary">
                        {move.toLocation ? move.toLocation.code : t.outside}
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
        )}
      </div>
    </FormDialog>
  );
}
