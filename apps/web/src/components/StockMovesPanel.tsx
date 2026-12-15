import { useEffect, useMemo, useState } from 'react';
import {
  CreateStockMoveSchema,
  type ItemWithRelationsDto,
  type LocationDto,
  type StockMoveWithRelationsDto,
} from '@warehouse/shared';
import { ArrowRight, ArrowRightLeft, History } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ApiError } from '@/lib/api-client';
import { useCreateStockMoveMutation } from '@/queries/warehouse-queries';

type MoveMode = 'transfer' | 'receipt' | 'dispatch';

const MOVE_MODE_LABELS: Record<MoveMode, string> = {
  transfer: 'Переміщення',
  receipt: 'Надходження',
  dispatch: 'Відвантаження',
};

interface StockMovesPanelProps {
  items: readonly ItemWithRelationsDto[];
  locations: readonly LocationDto[];
  stockMoves: readonly StockMoveWithRelationsDto[];
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  preselectedItemId: string | null;
}

const NO_LOCATION_SENTINEL = '__none__';

function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function StockMovesPanel({
  items,
  locations,
  stockMoves,
  isLoading,
  isError,
  errorMessage,
  preselectedItemId,
}: StockMovesPanelProps) {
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
  const selectedItem = effectiveItemId ? itemMap.get(effectiveItemId) : undefined;

  useEffect(() => {
    if (!preselectedItemId) {
      return;
    }
    setItemId(preselectedItemId);
    const targetItem = itemMap.get(preselectedItemId);
    if (targetItem) {
      setFromLocationId(targetItem.locationId);
    }
    setFormError(null);
    setSuccessMessage(null);
  }, [preselectedItemId, itemMap]);

  function handleSelectItem(nextItemId: string): void {
    setItemId(nextItemId);
    const found = itemMap.get(nextItemId);
    if (found && mode !== 'receipt') {
      setFromLocationId(found.locationId);
    }
    setFormError(null);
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

  return (
    <div className="space-y-6">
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

              <Button
                type="submit"
                disabled={
                  createMoveMutation.isPending || items.length === 0
                }
              >
                {createMoveMutation.isPending
                  ? 'Проведення...'
                  : 'Провести рух'}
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

      <Card>
        <CardHeader className="border-b">
          <div className="flex items-center gap-2">
            <History className="size-4 text-muted-foreground" />
            <CardTitle>Журнал рухів запасів</CardTitle>
          </div>
          <CardDescription>
            Останні операції у зворотному хронологічному порядку
          </CardDescription>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Завантаження журналу рухів...
            </p>
          ) : isError ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {errorMessage ?? 'Не вдалося завантажити журнал рухів'}
            </div>
          ) : stockMoves.length === 0 ? (
            <div className="rounded-lg border border-dashed py-8 text-center text-xs text-muted-foreground">
              Рухів товару ще немає
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Дата</TableHead>
                  <TableHead>Айтем</TableHead>
                  <TableHead>Маршрут</TableHead>
                  <TableHead className="text-right">Кількість</TableHead>
                  <TableHead>Виконав</TableHead>
                  <TableHead>Примітка</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stockMoves.map((move) => (
                  <TableRow key={move.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatTimestamp(move.createdAt)}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{move.item.name}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {move.item.sku}
                      </p>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs">
                        <Badge variant="outline">
                          {move.fromLocation
                            ? move.fromLocation.code
                            : 'Зовні'}
                        </Badge>
                        <ArrowRight className="size-3 text-muted-foreground" />
                        <Badge variant="secondary">
                          {move.toLocation ? move.toLocation.code : 'Зовні'}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {move.quantity} {move.item.unit}
                    </TableCell>
                    <TableCell className="text-xs">
                      <span className="font-medium">
                        {move.performedBy.name}
                      </span>{' '}
                      <span className="text-muted-foreground">
                        ({move.performedBy.role})
                      </span>
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                      {move.note ?? '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
