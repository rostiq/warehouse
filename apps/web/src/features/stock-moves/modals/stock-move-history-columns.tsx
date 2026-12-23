import type { StockMoveWithRelationsDto } from '@warehouse/shared';
import { ArrowRight } from 'lucide-react';
import type { TableColumn } from '@/components/common/Table';
import { Badge } from '@/components/ui/badge';
import type { Language, Messages } from '@/i18n/messages';

function formatTimestamp(isoString: string, language: Language): string {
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

export function buildHistoryColumns(
  t: Messages,
  language: Language,
): TableColumn<StockMoveWithRelationsDto>[] {
  return [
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
  ];
}
