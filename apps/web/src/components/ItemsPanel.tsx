import { useMemo, useState } from 'react';
import {
  CreateItemSchema,
  type ItemWithRelationsDto,
  type LocationDto,
} from '@warehouse/shared';
import {
  ArrowRightLeft,
  CornerDownRight,
  Package,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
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
import { buildItemTree, flattenItemTree } from '@/lib/hierarchy';
import { useCreateItemMutation } from '@/queries/warehouse-queries';

interface ItemsPanelProps {
  items: readonly ItemWithRelationsDto[];
  allItemsForParentPicker: readonly ItemWithRelationsDto[];
  locations: readonly LocationDto[];
  selectedLocation: LocationDto | null;
  search: string;
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  canManage: boolean;
  onSearchChange: (value: string) => void;
  onClearLocationFilter: () => void;
  onSelectItemForMove: (item: ItemWithRelationsDto) => void;
}

const NO_PARENT_ITEM_SENTINEL = '__none__';

export function ItemsPanel({
  items,
  allItemsForParentPicker,
  locations,
  selectedLocation,
  search,
  isLoading,
  isError,
  errorMessage,
  canManage,
  onSearchChange,
  onClearLocationFilter,
  onSelectItemForMove,
}: ItemsPanelProps) {
  const [showForm, setShowForm] = useState(false);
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

  const nestedRows = useMemo(
    () => flattenItemTree(buildItemTree(items)),
    [items],
  );

  const effectiveLocationId =
    locationId || selectedLocation?.id || locations[0]?.id || '';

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

  function handleCreateItem(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);

    const parsedQuantity = Number(quantity);
    const parsed = CreateItemSchema.safeParse({
      sku,
      name,
      unit,
      quantity: parsedQuantity,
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
        setSku('');
        setName('');
        setQuantity('0');
        setParentItemId(NO_PARENT_ITEM_SENTINEL);
        setShowForm(false);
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

  return (
    <Card>
      <CardHeader className="border-b">
        <div className="flex items-center gap-2">
          <Package className="size-4 text-muted-foreground" />
          <CardTitle>Айтеми та вкладеність</CardTitle>
        </div>
        <CardDescription>
          {selectedLocation
            ? `Локація: ${selectedLocation.code} — ${selectedLocation.name}`
            : 'Усі локації складу (палети → коробки → одиниці)'}
        </CardDescription>
        {canManage ? (
          <CardAction>
            <Button
              type="button"
              variant={showForm ? 'ghost' : 'outline'}
              size="xs"
              onClick={() => {
                setShowForm((prev) => !prev);
                setFormError(null);
                if (!locationId && selectedLocation) {
                  setLocationId(selectedLocation.id);
                }
              }}
            >
              {showForm ? (
                <>
                  <X className="size-3" />
                  Скасувати
                </>
              ) : (
                <>
                  <Plus className="size-3" />
                  Айтем
                </>
              )}
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-52 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Пошук за SKU або назвою..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-8"
            />
          </div>

          {selectedLocation ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onClearLocationFilter}
            >
              {selectedLocation.code}
              <X className="size-3" />
            </Button>
          ) : null}
        </div>

        {canManage && showForm ? (
          <form
            onSubmit={handleCreateItem}
            className="space-y-3 rounded-lg border bg-muted/30 p-3"
          >
            <p className="text-xs font-medium">Новий айтем</p>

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
              <p className="text-xs text-destructive">{formError}</p>
            ) : null}

            <Button
              type="submit"
              size="sm"
              disabled={createMutation.isPending || locations.length === 0}
            >
              {createMutation.isPending ? 'Збереження...' : 'Створити айтем'}
            </Button>
          </form>
        ) : null}

        {isLoading ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            Завантаження айтемів...
          </p>
        ) : isError ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            {errorMessage ?? 'Не вдалося завантажити айтеми'}
          </div>
        ) : nestedRows.length === 0 ? (
          <div className="rounded-lg border border-dashed py-8 text-center text-xs text-muted-foreground">
            Айтемів за обраним фільтром не знайдено
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Назва / Вкладеність</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Локація</TableHead>
                <TableHead className="text-right">Залишок</TableHead>
                <TableHead className="text-right">Дія</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {nestedRows.map(({ item, depth }) => (
                <TableRow key={item.id}>
                  <TableCell className="whitespace-normal">
                    <div
                      className="flex items-center gap-1.5"
                      style={{ paddingLeft: `${depth * 18}px` }}
                    >
                      {depth > 0 ? (
                        <CornerDownRight className="size-3.5 shrink-0 text-muted-foreground" />
                      ) : null}
                      <div>
                        <p className="font-medium">{item.name}</p>
                        {item.parentItem ? (
                          <p className="text-[11px] text-muted-foreground">
                            У складі: {item.parentItem.name} (
                            {item.parentItem.sku})
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {item.sku}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {item.location.code} · {item.location.name}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {item.quantity} {item.unit}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => onSelectItemForMove(item)}
                    >
                      <ArrowRightLeft className="size-3" />
                      Рух
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
