import { useLanguage } from '@/i18n/useLanguage';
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
import { useFormError } from '@/i18n/errors';
import { useCreateStockMoveMutation } from '@/queries/warehouse-queries';

type MoveMode = 'transfer' | 'receipt' | 'dispatch';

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

function formatTimestamp(isoString: string, language: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleString(language, {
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
  const { t, language } = useLanguage();
  const [mode, setMode] = useState<MoveMode>('transfer');
  const [itemId, setItemId] = useState<string>('');
  const [fromLocationId, setFromLocationId] =
    useState<string>(NO_LOCATION_SENTINEL);
  const [toLocationId, setToLocationId] =
    useState<string>(NO_LOCATION_SENTINEL);
  const [quantity, setQuantity] = useState('1');
  const [note, setNote] = useState('');
  const { formError, setFormError } = useFormError();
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
  }, [preselectedItemId, itemMap, setFormError]);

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
      setFormError({ message: firstIssue?.message, fallback: 'checkMove' });
      return;
    }

    createMoveMutation.mutate(parsed.data, {
      onSuccess: (created) => {
        setNote('');
        setQuantity('1');
        setSuccessMessage(
          `${created.item.sku} (${created.quantity} ${created.item.unit})`,
        );
        if (created.toLocationId && mode !== 'receipt') {
          setFromLocationId(created.toLocationId);
        }
      },
      onError: (error: unknown) => {
        setFormError({ error, fallback: 'moveFailed' });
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
            <CardTitle>{t.stockMove}</CardTitle>
          </div>
          <CardDescription>
            {t.moveDescription}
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
                {t[moveMode]}
              </Button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <label className="block text-[11px] text-muted-foreground">
                  {t.item}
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
                          return t.chooseItem;
                        }
                        const item = itemMap.get(val);
                        return item
                          ? `${item.sku} — ${item.name} (${item.quantity} ${item.unit})`
                          : t.chooseItem;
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
                  {t.source}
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
                          return t.externalReceipt;
                        }
                        if (
                          typeof val !== 'string' ||
                          val === NO_LOCATION_SENTINEL
                        ) {
                          return t.unspecified;
                        }
                        const loc = locationMap.get(val);
                        return loc ? `${loc.code} — ${loc.name}` : val;
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_LOCATION_SENTINEL}>
                      {t.unspecified}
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
                  {t.destination}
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
                          return t.externalDispatch;
                        }
                        if (
                          typeof val !== 'string' ||
                          val === NO_LOCATION_SENTINEL
                        ) {
                          return t.chooseLocation;
                        }
                        const loc = locationMap.get(val);
                        return loc ? `${loc.code} — ${loc.name}` : val;
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_LOCATION_SENTINEL}>
                      {t.unspecified}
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
                  {t.quantity} ({selectedItem?.unit ?? t.units})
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
                  {t.optionalNote}
                </label>
                <Input
                  id="move-note"
                  placeholder={t.noteExample}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                disabled={createMoveMutation.isPending || items.length === 0}
              >
                {createMoveMutation.isPending
                  ? t.posting
                  : t.postMove}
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
                {t.movePosted} {successMessage}
              </div>
            ) : null}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b">
          <div className="flex items-center gap-2">
            <History className="size-4 text-muted-foreground" />
            <CardTitle>{t.history}</CardTitle>
          </div>
          <CardDescription>
            {t.latestFirst}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              {t.loadingHistory}
            </p>
          ) : isError ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {errorMessage ?? t.historyFailed}
            </div>
          ) : stockMoves.length === 0 ? (
            <div className="rounded-lg border border-dashed py-8 text-center text-xs text-muted-foreground">
              {t.noMoves}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.date}</TableHead>
                  <TableHead>{t.item}</TableHead>
                  <TableHead>{t.route}</TableHead>
                  <TableHead className="text-right">{t.quantity}</TableHead>
                  <TableHead>{t.performedBy}</TableHead>
                  <TableHead>{t.note}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stockMoves.map((move) => (
                  <TableRow key={move.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatTimestamp(move.createdAt, language)}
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
                          {move.fromLocation ? move.fromLocation.code : t.outside}
                        </Badge>
                        <ArrowRight className="size-3 text-muted-foreground" />
                        <Badge variant="secondary">
                          {move.toLocation ? move.toLocation.code : t.outside}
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
