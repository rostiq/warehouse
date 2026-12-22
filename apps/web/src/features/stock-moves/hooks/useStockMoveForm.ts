import { useMemo, useState } from 'react';
import {
  CreateStockMoveSchema,
  type ItemWithRelationsDto,
  type LocationDto,
} from '@warehouse/shared';
import { ApiError } from '@/lib/api-client';
import { useCreateStockMoveMutation } from '../api/stock-moves.queries';

export type MoveMode = 'transfer' | 'receipt' | 'dispatch';

export const NO_LOCATION_SENTINEL = '__none__';

interface StockMoveFormOptions {
  items: readonly ItemWithRelationsDto[];
  locations: readonly LocationDto[];
}

export function useStockMoveForm({ items, locations }: StockMoveFormOptions) {
  const [mode, setMode] = useState<MoveMode>('transfer');
  const [itemId, setItemId] = useState<string>('');
  const [fromLocationId, setFromLocationId] =
    useState<string>(NO_LOCATION_SENTINEL);
  const [toLocationId, setToLocationId] =
    useState<string>(NO_LOCATION_SENTINEL);
  const [quantity, setQuantity] = useState('1');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const createMoveMutation = useCreateStockMoveMutation();

  const itemMap = useMemo(() => {
    const map = new Map<string, ItemWithRelationsDto>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  const locationMap = useMemo(() => {
    const map = new Map<string, LocationDto>();
    for (const loc of locations) {
      map.set(loc.id, loc);
    }
    return map;
  }, [locations]);

  const effectiveItemId = itemId || items[0]?.id || '';
  const selectedItem = effectiveItemId
    ? itemMap.get(effectiveItemId)
    : undefined;

  function handleSelectItem(nextItemId: string): void {
    setItemId(nextItemId);
    const found = itemMap.get(nextItemId);
    if (found && mode !== 'receipt') {
      setFromLocationId(found.locationId);
    }
    setFormError(null);
    setSuccessMessage(null);
  }

  function handleChangeMode(nextMode: MoveMode): void {
    setMode(nextMode);
    setFormError(null);
    setSuccessMessage(null);

    if (nextMode === 'receipt') {
      setFromLocationId(NO_LOCATION_SENTINEL);
      if (toLocationId === NO_LOCATION_SENTINEL && selectedItem) {
        setToLocationId(selectedItem.locationId);
      }
      return;
    }

    if (selectedItem) {
      setFromLocationId(selectedItem.locationId);
    }

    if (nextMode === 'dispatch') {
      setToLocationId(NO_LOCATION_SENTINEL);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    const effectiveFrom =
      mode === 'receipt'
        ? null
        : fromLocationId === NO_LOCATION_SENTINEL
          ? (selectedItem?.locationId ?? null)
          : fromLocationId;

    const effectiveTo =
      mode === 'dispatch'
        ? null
        : toLocationId === NO_LOCATION_SENTINEL
          ? null
          : toLocationId;

    const trimmedNote = note.trim();
    const parsed = CreateStockMoveSchema.safeParse({
      itemId: effectiveItemId,
      fromLocationId: effectiveFrom,
      toLocationId: effectiveTo,
      quantity: Number(quantity),
      note: trimmedNote.length > 0 ? trimmedNote : undefined,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setFormError(firstIssue?.message ?? 'Перевірте параметри руху');
      return;
    }

    createMoveMutation.mutate(parsed.data, {
      onSuccess: (created) => {
        setNote('');
        setQuantity('1');
        setSuccessMessage(
          `Проведено рух для ${created.item.sku} (${created.quantity} ${created.item.unit})`,
        );
        if (created.toLocationId && mode !== 'receipt') {
          setFromLocationId(created.toLocationId);
        }
      },
      onError: (error: unknown) => {
        if (error instanceof ApiError) {
          setFormError(error.message);
          return;
        }
        setFormError('Не вдалося провести рух запасів');
      },
    });
  }

  const effectiveFromValue =
    mode === 'receipt'
      ? NO_LOCATION_SENTINEL
      : fromLocationId === NO_LOCATION_SENTINEL && selectedItem
        ? selectedItem.locationId
        : fromLocationId;

  return {
    items,
    locations,
    mode,
    handleChangeMode,
    handleSubmit,
    effectiveItemId,
    handleSelectItem,
    itemMap,
    locationMap,
    effectiveFromValue,
    setFromLocationId,
    toLocationId,
    setToLocationId,
    selectedItem,
    quantity,
    setQuantity,
    note,
    setNote,
    formError,
    successMessage,
    isPending: createMoveMutation.isPending,
  };
}
