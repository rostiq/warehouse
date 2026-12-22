import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  NO_PARENT_ITEM_SENTINEL,
  type useItemForm,
} from '../hooks/useItemForm';

interface ItemFormProps {
  form: ReturnType<typeof useItemForm>;
}

export function ItemForm({ form }: ItemFormProps) {
  const {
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
    isPending,
  } = form;
  return (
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
          disabled={isPending}
        >
          Скасувати
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isPending || locations.length === 0}
        >
          {isPending ? 'Збереження...' : 'Створити айтем'}
        </Button>
      </div>
    </form>
  );
}
