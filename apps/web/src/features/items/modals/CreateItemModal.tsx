import { useLanguage } from '@/i18n/useLanguage';
import { useMemo, useState } from 'react';
import {
  CreateItemSchema,
  type LocationDto,
} from '@warehouse/shared';
import { FormDialog } from '@/components/common/FormDialog';
import { FormDialogActions } from '@/components/common/FormDialogActions';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getErrorMessage, useFormError } from '@/i18n/errors';
import { useCreateItemMutation, useItemParentOptionsQuery } from '@/queries/warehouse-queries';

interface CreateItemModalProps {
  open: boolean;
  onClose: () => void;
  locations: readonly LocationDto[];
  defaultLocationId: string | null;
}

const NO_PARENT_ITEM_SENTINEL = '__none__';

export function CreateItemModal({
  open,
  onClose,
  locations,
  defaultLocationId,
}: CreateItemModalProps) {
  const { t, language } = useLanguage();
  const itemsQuery = useItemParentOptionsQuery(open);
  const allItemsForParentPicker = itemsQuery.data;
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [quantity, setQuantity] = useState('0');
  const [locationId, setLocationId] = useState<string>('');
  const [parentItemId, setParentItemId] = useState<string>(
    NO_PARENT_ITEM_SENTINEL,
  );
  const { formError, setFormError } = useFormError();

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
    for (const item of allItemsForParentPicker ?? []) {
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
      setFormError({ message: firstIssue?.message, fallback: 'checkItem' });
      return;
    }

    createMutation.mutate(parsed.data, {
      onSuccess: () => {
        resetForm();
        onClose();
      },
      onError: (error: unknown) => {
        setFormError({ error, fallback: 'itemFailed' });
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

  return (
    <FormDialog
      open={open}
      onClose={handleClose}
      isPending={createMutation.isPending}
      title={t.newItem}
      description={t.itemDetails}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-4">
          <div className="space-y-1">
            <label
              htmlFor="item-sku"
              className="block text-[11px] text-muted-foreground"
            >
              SKU
            </label>
            <Input
              id="item-sku"
              placeholder="UNIT-001"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <label
              htmlFor="item-name"
              className="block text-[11px] text-muted-foreground"
            >
              {t.name}
            </label>
            <Input
              id="item-name"
              placeholder={t.sensorExample}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label
                htmlFor="item-qty"
                className="block text-[11px] text-muted-foreground"
              >
                {t.qty}
              </label>
              <Input
                id="item-qty"
                type="number"
                min="0"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="item-unit"
                className="block text-[11px] text-muted-foreground"
              >
                {t.unit}
              </label>
              <Input
                id="item-unit"
                placeholder="pcs"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                required
              />
            </div>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-[11px] text-muted-foreground">
              {t.location}
            </label>
            <Select
              value={effectiveLocationId}
              onValueChange={(value) => {
                if (value !== null) {
                  setLocationId(value);
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(val: unknown) =>
                    typeof val === 'string' && val.length > 0
                      ? (locationLabelMap.get(val) ?? t.chooseLocation)
                      : t.chooseLocation
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {locations.map((loc) => (
                  <SelectItem key={loc.id} value={loc.id}>
                    {loc.code} — {loc.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] text-muted-foreground">
              {t.parentItem}
            </label>
            <Select
              value={parentItemId}
              onValueChange={(value) => {
                setParentItemId(value ?? NO_PARENT_ITEM_SENTINEL);
              }}
            >
              <SelectTrigger className="w-full" aria-label={t.parentItem}>
                <SelectValue>
                  {(val: unknown) => {
                    if (
                      typeof val !== 'string' ||
                      val === NO_PARENT_ITEM_SENTINEL
                    ) {
                      return t.topLevel;
                    }
                    return itemLabelMap.get(val) ?? val;
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_PARENT_ITEM_SENTINEL}>
                  {t.topLevel}
                </SelectItem>
                {(allItemsForParentPicker ?? []).map((parent) => (
                  <SelectItem key={parent.id} value={parent.id}>
                    {parent.sku} — {parent.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {itemsQuery.isPending ? (
          <p role="status" className="text-xs text-muted-foreground">{t.loadingItems}</p>
        ) : itemsQuery.isError ? (
          <p role="alert" className="text-xs text-destructive">{getErrorMessage(itemsQuery.error, language) ?? t.itemsFailed}</p>
        ) : null}
        {formError ? (
          <p className="text-xs text-destructive" role="alert">
            {formError}
          </p>
        ) : null}
        <FormDialogActions
          isPending={createMutation.isPending}
          submitDisabled={locations.length === 0 || !itemsQuery.isSuccess}
          submitLabel={t.createItem}
        />
      </form>
    </FormDialog>
  );
}
