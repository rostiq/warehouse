import { FormDialog } from '@/components/common/FormDialog';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/i18n/errors';
import { useLanguage } from '@/i18n/useLanguage';
import {
  useCreateStockMoveMutation,
  useItemMoveOptionQuery,
  useItemMoveOptionsPageQuery,
  useLocationsQuery,
} from '@/queries/warehouse-queries';
import { StockMoveForm } from '../forms/StockMoveForm';

interface StockMoveModalProps {
  open: boolean;
  onClose: () => void;
  initialItemId?: string;
}

export function StockMoveModal({ open, onClose, initialItemId }: StockMoveModalProps) {
  const { t, language } = useLanguage();
  const exactItem = useItemMoveOptionQuery(initialItemId, open);
  const itemPage = useItemMoveOptionsPageQuery('', open && !initialItemId);
  const initialQuery = initialItemId ? exactItem : itemPage;
  const initialItem = initialItemId ? exactItem.data : itemPage.data?.pages[0]?.items[0];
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
      {!open ? null : initialQuery.isPending || locations.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          {initialQuery.isPending ? t.loadingItems : t.loadingLocations}
        </p>
      ) : (initialQuery.isError && !initialItem) || locations.isError ? (
        <div role="alert" className="space-y-1 text-sm text-destructive">
          <p>{getErrorMessage(initialQuery.error ?? locations.error, language) ??
            (initialQuery.isError ? t.itemsFailed : t.locationsFailed)}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => {
            if (initialQuery.isError) void initialQuery.refetch();
            if (locations.isError) void locations.refetch();
          }}>{t.retry}</Button>
        </div>
      ) : !initialItem || !locations.data.length ? (
        <p className="text-sm text-muted-foreground">
          {!initialItem ? t.noMoveItems : t.noLocations}
        </p>
      ) : (
        <StockMoveForm
          initialItem={initialItem}
          locations={locations.data}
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
