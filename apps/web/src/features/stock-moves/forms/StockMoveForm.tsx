import { ArrowRightLeft } from 'lucide-react';
import {
  type useStockMoveForm,
  NO_LOCATION_SENTINEL,
  type MoveMode,
} from '../hooks/useStockMoveForm';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const MOVE_MODE_LABELS: Record<MoveMode, string> = {
  transfer: 'Переміщення',
  receipt: 'Надходження',
  dispatch: 'Відвантаження',
};

interface StockMoveFormProps {
  form: ReturnType<typeof useStockMoveForm>;
}

export function StockMoveForm({ form }: StockMoveFormProps) {
  const { items, locations } = form;
  const {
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
    isPending,
  } = form;
  return (
    <Card>
      <CardHeader className="border-b">
        <div className="flex items-center gap-2">
          <ArrowRightLeft className="size-4 text-muted-foreground" />
          <CardTitle>Проведення руху запасів (StockMove)</CardTitle>
        </div>
        <CardDescription>
          Надходження, відвантаження або переміщення між локаціями
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {(['transfer', 'receipt', 'dispatch'] as const).map((moveMode) => (
            <Button
              key={moveMode}
              type="button"
              size="sm"
              variant={mode === moveMode ? 'default' : 'outline'}
              onClick={() => handleChangeMode(moveMode)}
            >
              {MOVE_MODE_LABELS[moveMode]}
            </Button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <label className="block text-[11px] text-muted-foreground">
                Айтем
              </label>
              <Select
                value={effectiveItemId}
                onValueChange={(value) => {
                  if (value !== null) {
                    handleSelectItem(value);
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(val: unknown) => {
                      if (typeof val !== 'string') {
                        return 'Оберіть айтем';
                      }
                      const item = itemMap.get(val);
                      return item
                        ? `${item.sku} — ${item.name} (${item.quantity} ${item.unit})`
                        : 'Оберіть айтем';
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {items.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.sku} — {item.name} ({item.quantity} {item.unit})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-muted-foreground">
                Звідки (fromLocationId)
              </label>
              <Select
                disabled={mode === 'receipt'}
                value={effectiveFromValue}
                onValueChange={(value) => {
                  setFromLocationId(value ?? NO_LOCATION_SENTINEL);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(val: unknown) => {
                      if (mode === 'receipt') {
                        return 'Зовнішнє надходження';
                      }
                      if (
                        typeof val !== 'string' ||
                        val === NO_LOCATION_SENTINEL
                      ) {
                        return 'Не вказано';
                      }
                      const loc = locationMap.get(val);
                      return loc ? `${loc.code} — ${loc.name}` : val;
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_LOCATION_SENTINEL}>
                    Не вказано
                  </SelectItem>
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
                Куди (toLocationId)
              </label>
              <Select
                disabled={mode === 'dispatch'}
                value={
                  mode === 'dispatch' ? NO_LOCATION_SENTINEL : toLocationId
                }
                onValueChange={(value) => {
                  setToLocationId(value ?? NO_LOCATION_SENTINEL);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(val: unknown) => {
                      if (mode === 'dispatch') {
                        return 'Зовнішнє відвантаження';
                      }
                      if (
                        typeof val !== 'string' ||
                        val === NO_LOCATION_SENTINEL
                      ) {
                        return 'Оберіть локацію';
                      }
                      const loc = locationMap.get(val);
                      return loc ? `${loc.code} — ${loc.name}` : val;
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_LOCATION_SENTINEL}>
                    Не вказано
                  </SelectItem>
                  {locations.map((loc) => (
                    <SelectItem key={loc.id} value={loc.id}>
                      {loc.code} — {loc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="move-qty"
                className="block text-[11px] text-muted-foreground"
              >
                Кількість ({selectedItem?.unit ?? 'од.'})
              </label>
              <Input
                id="move-qty"
                type="number"
                min="0.0001"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1">
              <label
                htmlFor="move-note"
                className="block text-[11px] text-muted-foreground"
              >
                Примітка (опційно)
              </label>
              <Input
                id="move-note"
                placeholder="Напр.: Переміщено у зону відбору"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={isPending || items.length === 0}>
              {isPending ? 'Проведення...' : 'Провести рух'}
            </Button>
          </div>

          {formError ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {formError}
            </div>
          ) : null}

          {successMessage ? (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
              {successMessage}
            </div>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
