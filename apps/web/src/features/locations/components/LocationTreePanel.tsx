import { useMemo, useState } from 'react';
import {
  CreateLocationSchema,
  LOCATION_TYPES,
  type LocationDto,
  type LocationType,
} from '@warehouse/shared';
import {
  Archive,
  Box,
  ChevronRight,
  FolderTree,
  Layers,
  Plus,
  Warehouse,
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
import { ApiError } from '@/lib/api-client';
import {
  buildLocationTree,
  LOCATION_TYPE_LABELS,
  type LocationTreeNode,
} from '../lib/location-tree';
import { useCreateLocationMutation } from '../api/locations.queries';

interface LocationTreePanelProps {
  locations: readonly LocationDto[];
  isLoading: boolean;
  isError: boolean;
  errorMessage: string | null;
  selectedLocationId: string | null;
  canManage: boolean;
  onSelectLocation: (locationId: string | null) => void;
}

const NO_PARENT_SENTINEL = '__none__';

function LocationTypeIcon({ type }: { type: LocationType }) {
  switch (type) {
    case 'warehouse':
      return <Warehouse className="size-3.5 text-primary" />;
    case 'rack':
      return <Layers className="size-3.5 text-amber-600" />;
    case 'bin':
      return <Box className="size-3.5 text-emerald-600" />;
    case 'virtual':
      return <Archive className="size-3.5 text-muted-foreground" />;
  }
}

interface TreeBranchProps {
  nodes: readonly LocationTreeNode[];
  selectedLocationId: string | null;
  onSelectLocation: (locationId: string | null) => void;
}

function LocationTreeBranch({
  nodes,
  selectedLocationId,
  onSelectLocation,
}: TreeBranchProps) {
  return (
    <ul className="space-y-1">
      {nodes.map((node) => {
        const isSelected = selectedLocationId === node.location.id;
        return (
          <li key={node.location.id}>
            <button
              type="button"
              onClick={() => onSelectLocation(node.location.id)}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                isSelected
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-muted'
              }`}
              style={{ paddingLeft: `${node.depth * 14 + 10}px` }}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                {node.depth > 0 ? (
                  <ChevronRight className="size-3 shrink-0 opacity-60" />
                ) : null}
                <LocationTypeIcon type={node.location.type} />
                <span className="truncate font-medium">
                  {node.location.name}
                </span>
                <span
                  className={`shrink-0 font-mono text-[11px] ${
                    isSelected
                      ? 'text-primary-foreground/80'
                      : 'text-muted-foreground'
                  }`}
                >
                  {node.location.code}
                </span>
              </span>

              <Badge
                variant={isSelected ? 'secondary' : 'outline'}
                className="shrink-0 text-[10px]"
              >
                {LOCATION_TYPE_LABELS[node.location.type]}
              </Badge>
            </button>

            {node.children.length > 0 ? (
              <div className="mt-1">
                <LocationTreeBranch
                  nodes={node.children}
                  selectedLocationId={selectedLocationId}
                  onSelectLocation={onSelectLocation}
                />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function LocationTreePanel({
  locations,
  isLoading,
  isError,
  errorMessage,
  selectedLocationId,
  canManage,
  onSelectLocation,
}: LocationTreePanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState<LocationType>('bin');
  const [parentId, setParentId] = useState<string>(NO_PARENT_SENTINEL);
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useCreateLocationMutation();
  const tree = useMemo(() => buildLocationTree(locations), [locations]);

  const locationLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const loc of locations) {
      map.set(loc.id, `${loc.code} — ${loc.name}`);
    }
    return map;
  }, [locations]);

  function handleCreateLocation(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError(null);

    const parsed = CreateLocationSchema.safeParse({
      code,
      name,
      type,
      parentId: parentId === NO_PARENT_SENTINEL ? null : parentId,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setFormError(firstIssue?.message ?? 'Перевірте поля локації');
      return;
    }

    createMutation.mutate(parsed.data, {
      onSuccess: (created) => {
        setCode('');
        setName('');
        setShowForm(false);
        onSelectLocation(created.id);
      },
      onError: (error: unknown) => {
        if (error instanceof ApiError) {
          setFormError(error.message);
          return;
        }
        setFormError('Помилка створення локації');
      },
    });
  }

  return (
    <Card className="h-fit">
      <CardHeader className="border-b">
        <div className="flex items-center gap-2">
          <FolderTree className="size-4 text-muted-foreground" />
          <CardTitle>Локації складу</CardTitle>
        </div>
        <CardDescription>Дерево: Склад → Стелаж → Комірка</CardDescription>
        {canManage ? (
          <CardAction>
            <Button
              type="button"
              variant={showForm ? 'ghost' : 'outline'}
              size="xs"
              onClick={() => {
                setShowForm((prev) => !prev);
                setFormError(null);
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
                  Локація
                </>
              )}
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-4">
        {canManage && showForm ? (
          <form
            onSubmit={handleCreateLocation}
            className="space-y-3 rounded-lg border bg-muted/30 p-3"
          >
            <p className="text-xs font-medium">Нова локація</p>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label
                  htmlFor="loc-code"
                  className="block text-[11px] text-muted-foreground"
                >
                  Код
                </label>
                <Input
                  id="loc-code"
                  placeholder="BIN-A2"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] text-muted-foreground">
                  Тип
                </label>
                <Select
                  value={type}
                  onValueChange={(value) => {
                    if (
                      value !== null &&
                      LOCATION_TYPES.includes(value as LocationType)
                    ) {
                      setType(value as LocationType);
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {(val: unknown) =>
                        typeof val === 'string' &&
                        LOCATION_TYPES.includes(val as LocationType)
                          ? LOCATION_TYPE_LABELS[val as LocationType]
                          : 'Тип'
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {LOCATION_TYPES.map((locType) => (
                      <SelectItem key={locType} value={locType}>
                        {LOCATION_TYPE_LABELS[locType]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="loc-name"
                className="block text-[11px] text-muted-foreground"
              >
                Назва
              </label>
              <Input
                id="loc-name"
                placeholder="Комірка A2"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-muted-foreground">
                Батьківська локація
              </label>
              <Select
                value={parentId}
                onValueChange={(value) => {
                  setParentId(value ?? NO_PARENT_SENTINEL);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(val: unknown) => {
                      if (
                        typeof val !== 'string' ||
                        val === NO_PARENT_SENTINEL
                      ) {
                        return 'Без батьківської (корінь)';
                      }
                      return locationLabelMap.get(val) ?? val;
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_PARENT_SENTINEL}>
                    Без батьківської (корінь)
                  </SelectItem>
                  {locations.map((loc) => (
                    <SelectItem key={loc.id} value={loc.id}>
                      {loc.code} — {loc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {formError ? (
              <p className="text-xs text-destructive">{formError}</p>
            ) : null}

            <Button
              type="submit"
              size="sm"
              className="w-full"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? 'Збереження...' : 'Створити локацію'}
            </Button>
          </form>
        ) : null}

        {isLoading ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            Завантаження локацій...
          </p>
        ) : isError ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            {errorMessage ?? 'Не вдалося завантажити локації'}
          </div>
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => onSelectLocation(null)}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                selectedLocationId === null
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-muted'
              }`}
            >
              <span>Усі локації</span>
              <Badge
                variant={selectedLocationId === null ? 'secondary' : 'outline'}
              >
                {locations.length}
              </Badge>
            </button>

            {tree.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                Локації ще не створені
              </p>
            ) : (
              <LocationTreeBranch
                nodes={tree}
                selectedLocationId={selectedLocationId}
                onSelectLocation={onSelectLocation}
              />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
