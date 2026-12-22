import { useMemo, useState } from 'react';
import {
  CreateItemSchema,
  type ItemWithRelationsDto,
  type LocationDto,
} from '@warehouse/shared';
import { ApiError } from '@/lib/api-client';
import { useCreateItemMutation } from '../api/items.queries';

interface ItemFormOptions {
  onClose: () => void;
  locations: readonly LocationDto[];
  allItemsForParentPicker: readonly ItemWithRelationsDto[];
  defaultLocationId: string | null;
}

export const NO_PARENT_ITEM_SENTINEL = '__none__';

export function useItemForm({
  onClose,
  locations,
  allItemsForParentPicker,
  defaultLocationId,
}: ItemFormOptions) {
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [quantity, setQuantity] = useState('0');
  const [locationId, setLocationId] = useState<string>('');
  const [parentItemId, setParentItemId] = useState<string>(
    NO_PARENT_ITEM_SENTINEL,
  );
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useCreateItemMutation();

  const locationLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const loc of locations) {
      map.set(loc.id, `${loc.code} — ${loc.name}`);
    }
    return map;
  }, [locations]);

  const itemLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of allItemsForParentPicker) {
      map.set(item.id, `${item.sku} — ${item.name}`);
    }
    return map;
  }, [allItemsForParentPicker]);

  const effectiveLocationId =
    locationId || defaultLocationId || locations[0]?.id || '';

  function resetForm(): void {
    setSku('');
    setName('');
    setUnit('pcs');
    setQuantity('0');
    setLocationId('');
    setParentItemId(NO_PARENT_ITEM_SENTINEL);
    setFormError(null);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);

    const parsed = CreateItemSchema.safeParse({
      sku,
      name,
      unit,
      quantity: Number(quantity),
      locationId: effectiveLocationId,
      parentItemId:
        parentItemId === NO_PARENT_ITEM_SENTINEL ? null : parentItemId,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setFormError(firstIssue?.message ?? 'Перевірте поля айтема');
      return;
    }

    createMutation.mutate(parsed.data, {
      onSuccess: () => {
        resetForm();
        onClose();
      },
      onError: (error: unknown) => {
        if (error instanceof ApiError) {
          setFormError(error.message);
          return;
        }
        setFormError('Помилка створення айтема');
      },
    });
  }

  function handleClose(): void {
    if (createMutation.isPending) {
      return;
    }
    resetForm();
    onClose();
  }

  return {
    sku,
    setSku,
    name,
    setName,
    quantity,
    setQuantity,
    unit,
    setUnit,
    effectiveLocationId,
    setLocationId,
    locationLabelMap,
    parentItemId,
    setParentItemId,
    itemLabelMap,
    locations,
    allItemsForParentPicker,
    formError,
    handleSubmit,
    handleClose,
    isPending: createMutation.isPending,
  };
}
