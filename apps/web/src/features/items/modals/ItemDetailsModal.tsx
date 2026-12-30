import { ArrowRightLeft } from 'lucide-react';
import type { ItemWithRelationsDto } from '@warehouse/shared';
import { FormDialog } from '@/components/common/FormDialog';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/i18n/useLanguage';
import type { MoveItemHandler } from '../components/item-columns';

interface ItemDetailsModalProps {
  item: ItemWithRelationsDto;
  onClose: () => void;
  onMove: MoveItemHandler;
}

export function ItemDetailsModal({ item, onClose, onMove }: ItemDetailsModalProps) {
  const { t, language } = useLanguage();
  const formatDate = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
  const details = [
    { label: t.name, value: item.name },
    { label: 'SKU', value: item.sku },
    { label: t.onHand, value: `${item.quantity} ${item.unit}` },
    { label: t.location, value: `${item.location.code} · ${item.location.name}` },
    { label: t.type, value: t.locationTypes[item.location.type] },
    { label: t.parentItemDetails, value: item.parentItem
      ? `${item.parentItem.name} (${item.parentItem.sku})` : t.topLevel },
    { label: t.createdAt, value: formatDate.format(new Date(item.createdAt)) },
    { label: t.updatedAt, value: formatDate.format(new Date(item.updatedAt)) },
    { label: t.itemId, value: item.id },
    { label: t.createdById, value: item.createdById },
  ];

  return (
    <FormDialog open onClose={onClose} isPending={false} title={t.itemInformation}
      description={t.itemInformationDescription}>
      <dl className="grid min-w-0 gap-3 sm:grid-cols-2">
        {details.map(({ label, value }) => (
          <div key={label} className="min-w-0 space-y-1">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-medium wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex justify-end border-t pt-3">
        <Button type="button" onClick={() => onMove(item.id)} aria-haspopup="dialog">
          <ArrowRightLeft aria-hidden="true" />
          {t.stockMove}
        </Button>
      </div>
    </FormDialog>
  );
}
