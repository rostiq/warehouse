import { useEffect, useId, useMemo, useState } from 'react';
import {
  CreateItemSchema,
  type ItemWithRelationsDto,
  type LocationDto,
} from '@warehouse/shared';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ApiError } from '@/lib/api-client';
import { useCreateItemMutation } from '@/queries/warehouse-queries';

interface CreateItemModalProps {
  open: boolean;
  onClose: () => void;
  locations: readonly LocationDto[];
  allItemsForParentPicker: readonly ItemWithRelationsDto[];
  defaultLocationId: string | null;
}

const NO_PARENT_ITEM_SENTINEL = '__none__';

export function CreateItemModal({
  open,
  onClose,
  locations,
  allItemsForParentPicker,
  defaultLocationId,
}: CreateItemModalProps) {
  const titleId = useId();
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

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape' && !createMutation.isPending) {
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, createMutation.isPending]);

  if (!open) {
    return null;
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border bg-background p-5 shadow-lg"
      >
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            <h2 id={titleId} className="text-sm font-semibold">
              Нова позиція
            </h2>
            <p className="text-xs text-muted-foreground">
              Заповніть дані айтема
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Закрити"
            onClick={handleClose}
            disabled={createMutation.isPending}
          >
            <X className="size-4" />
          </Button>
        </div>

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
                Назва
              </label>
              <Input
                id="item-name"
                placeholder="Датчик температури"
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
                  К-сть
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
                  Од.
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
                Локація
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
                        ? (locationLabelMap.get(val) ?? 'Оберіть локацію')
                        : 'Оберіть локацію'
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
                Вкладено у (parentItemId)
              </label>
              <Select
                value={parentItemId}
                onValueChange={(value) => {
                  setParentItemId(value ?? NO_PARENT_ITEM_SENTINEL);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(val: unknown) => {
                      if (
                        typeof val !== 'string' ||
                        val === NO_PARENT_ITEM_SENTINEL
                      ) {
                        return 'Немає (верхній рівень)';
                      }
                      return itemLabelMap.get(val) ?? val;
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_PARENT_ITEM_SENTINEL}>
                    Немає (верхній рівень)
                  </SelectItem>
                  {allItemsForParentPicker.map((parent) => (
                    <SelectItem key={parent.id} value={parent.id}>
                      {parent.sku} — {parent.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {formError ? (
            <p className="text-xs text-destructive" role="alert">
              {formError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClose}
              disabled={createMutation.isPending}
            >
              Скасувати
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={createMutation.isPending || locations.length === 0}
            >
              {createMutation.isPending ? 'Збереження...' : 'Створити айтем'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
