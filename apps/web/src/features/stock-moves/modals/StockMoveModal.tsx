import { FormDialog } from '@/components/common/FormDialog';
import { getErrorMessage } from '@/i18n/errors';
import { useLanguage } from '@/i18n/useLanguage';
import {
  useCreateStockMoveMutation,
  useItemsQuery,
  useLocationsQuery,
} from '@/queries/warehouse-queries';
import { StockMoveForm } from '../forms/StockMoveForm';

interface StockMoveModalProps {
  open: boolean;
  onClose: () => void;
  initialItemId?: string;
}

export function StockMoveModal({
  open,
  onClose,
  initialItemId,
}: StockMoveModalProps) {
  const { t, language } = useLanguage();
  const items = useItemsQuery({}, open);
  const locations = useLocationsQuery(open);
  const move = useCreateStockMoveMutation();

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      isPending={move.isPending}
      title={t.stockMove}
      description={t.moveDescription}
    >
      {items.isPending || locations.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          {items.isPending ? t.loadingItems : t.loadingLocations}
        </p>
      ) : items.isError || locations.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(items.error ?? locations.error, language) ??
            (items.isError ? t.itemsFailed : t.locationsFailed)}
        </p>
      ) : !items.data.length || !locations.data.length ? (
        <p className="text-sm text-muted-foreground">
          {!items.data.length ? t.noMoveItems : t.noLocations}
        </p>
      ) : (
        <StockMoveForm
          items={items.data}
          locations={locations.data}
          initialItemId={initialItemId}
          isPending={move.isPending}
          onSubmit={async (input) => {
            await move.mutateAsync(input);
            onClose();
          }}
        />
      )}
    </FormDialog>
  );
}
