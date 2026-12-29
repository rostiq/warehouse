import { useRef, useState, type FormEvent } from 'react';
import {
  CreateStockMoveSchema,
  type CreateStockMoveInput,
  type ItemMoveOptionDto,
  type LocationDto,
} from '@warehouse/shared';
import { Button } from '@/components/ui/button';
import { FormDialogActions } from '@/components/common/FormDialogActions';
import { Input } from '@/components/ui/input';
import { getErrorMessage, useFormError } from '@/i18n/errors';
import { useLanguage } from '@/i18n/useLanguage';
import { ApiError } from '@/lib/api-client';
import { MoveSelect } from './MoveSelect';
import { StockMoveItemPicker } from './StockMoveItemPicker';
import { useItemMoveOptionQuery } from '@/queries/warehouse-queries';
import { moveModes } from '../constants';

type MoveMode = (typeof moveModes)[number];

interface StockMoveFormProps {
  initialItem: ItemMoveOptionDto;
  locations: readonly LocationDto[];
  isPending: boolean;
  onSubmit: (input: CreateStockMoveInput) => Promise<void>;
}

export function StockMoveForm({
  initialItem,
  locations,
  isPending,
  onSubmit,
}: StockMoveFormProps) {
  const { t, language } = useLanguage();
  const { formError, setFormError } = useFormError();
  const [mode, setMode] = useState<MoveMode>('transfer');
  const [selected, setSelected] = useState(initialItem);
  const [source, setSource] = useState<string | null>(null);
  const [destination, setDestination] = useState<string | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [note, setNote] = useState('');
  const lastAttempt = useRef<{ signature: string; operationId: string } | null>(null);

  const itemQuery = useItemMoveOptionQuery(selected.id, true);
  const item = itemQuery.data ?? selected;
  const itemReady = itemQuery.isSuccess && !itemQuery.isFetching;
  const fromLocationId =
    mode === 'receipt' ? null : (source ?? item.locationId);
  const isTransfer = mode === 'transfer';
  const receiptWithStock = mode === 'receipt' && item.quantity > 0;
  const toLocationId =
    mode === 'dispatch' ? null : receiptWithStock ? item.locationId : destination;
  const moveQuantity = isTransfer ? String(item.quantity) : quantity;
  const locationOptions = locations.map(({ id, code, name }) => ({
    id,
    label: `${code} — ${name}`,
  }));

  const destinationOptions = receiptWithStock
    ? locationOptions.filter((option) => option.id === item.locationId)
    : locationOptions;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending || !itemReady) return;
    setFormError(null);
    if (mode !== 'dispatch' && !toLocationId) {
      setFormError({ message: undefined, fallback: 'chooseLocation' });
      return;
    }
    const parsed = CreateStockMoveSchema.safeParse({
      itemId: item.id,
      fromLocationId,
      toLocationId,
      quantity: Number(moveQuantity),
      note: note.trim() || undefined,
    });
    if (!parsed.success) {
      setFormError({
        message: parsed.error.issues[0]?.message,
        fallback: 'checkMove',
      });
      return;
    }
    try {
      const signature = JSON.stringify(parsed.data);
      if (lastAttempt.current?.signature !== signature) {
        lastAttempt.current = { signature, operationId: crypto.randomUUID() };
      }
      await onSubmit({ ...parsed.data, operationId: lastAttempt.current.operationId });
    } catch (error) {
      if (error instanceof ApiError && error.code && error.status >= 400 && error.status < 500) {
        setFormError({ error, fallback: 'moveFailed' });
      } else {
        setFormError({ message: undefined, fallback: 'moveUncertainFailed' });
      }
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="min-w-0 space-y-4"
      aria-busy={isPending}
    >
      <fieldset disabled={isPending} className="min-w-0 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {moveModes.map((next) => (
            <Button
              key={next}
              type="button"
              size="sm"
              aria-pressed={mode === next}
              variant={mode === next ? 'default' : 'outline'}
              onClick={() => {
                if (next === mode) return;
                setMode(next);
                setSource(null);
                setDestination(
                  next === 'receipt' ? item.locationId : null,
                );
                setFormError(null);
              }}
            >
              {t[next]}
            </Button>
          ))}
        </div>
        <StockMoveItemPicker
          value={item}
          onChange={(next) => {
            if (next.id === item.id) return;
            setSelected(next);
            setSource(null);
            if (mode === 'receipt') setDestination(next.locationId);
            setFormError(null);
          }}
        />
        {itemQuery.isFetching ? (
          <p role="status" className="text-xs text-muted-foreground">{t.loadingItems}</p>
        ) : itemQuery.isError ? (
          <div role="alert" className="space-y-1 text-xs text-destructive">
            <p>{getErrorMessage(itemQuery.error, language) ?? t.itemsFailed}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void itemQuery.refetch()}>
              {t.retry}
            </Button>
          </div>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <MoveSelect
            label={t.source}
            options={locationOptions}
            disabled={mode === 'receipt'}
            placeholder={
              mode === 'receipt' ? t.externalReceipt : t.chooseLocation
            }
            value={fromLocationId}
            onChange={setSource}
          />
          <MoveSelect
            label={t.destination}
            options={destinationOptions}
            disabled={mode === 'dispatch' || receiptWithStock}
            placeholder={
              mode === 'dispatch' ? t.externalDispatch : t.chooseLocation
            }
            value={toLocationId}
            onChange={setDestination}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="move-qty" className="block text-xs font-medium">
            {t.quantity} ({item.unit})
          </label>
          <Input
            id="move-qty"
            type="number"
            min={isTransfer ? undefined : '0.0001'}
            step="any"
            value={moveQuantity}
            readOnly={isTransfer}
            aria-describedby={isTransfer ? 'move-qty-hint' : undefined}
            onChange={(event) => setQuantity(event.target.value)}
            required
          />
          {isTransfer && (
            <p id="move-qty-hint" className="text-xs text-muted-foreground">
              {t.fullTransferHint}
            </p>
          )}
        </div>
        <div className="space-y-1">
          <label htmlFor="move-note" className="block text-xs font-medium">
            {t.optionalNote}
          </label>
          <Input
            id="move-note"
            placeholder={t.noteExample}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
      </fieldset>
      {formError && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {formError}
        </div>
      )}
      <FormDialogActions
        isPending={isPending}
        submitLabel={t.postMove}
        submitDisabled={!itemReady || (isTransfer && item.quantity === 0)}
      />
    </form>
  );
}
